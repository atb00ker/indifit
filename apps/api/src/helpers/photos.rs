//! Turns uploads into clean JPEGs with the `image` crate.

use std::io::Cursor;

use async_trait::async_trait;
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageDecoder, ImageReader, Limits};
use indifit_core::{DomainError, DomainResult, PhotoCleaner};
use tokio::sync::Semaphore;

/// The longest side of a stored photo, enough to read a nutrition label.
const SIDE: u32 = 1600;
const QUALITY: u8 = 82;
/// The largest side and memory of a picture that is decoded, against decompression bombs.
const DECODED_SIDE: u32 = 12_000;
const DECODED_BYTES: u64 = 256 * 1024 * 1024;
/// Pictures decoded at once, which bounds memory.
const WORKERS: usize = 2;

pub struct JpegCleaner {
    workers: Semaphore,
}

impl Default for JpegCleaner {
    fn default() -> Self {
        Self {
            workers: Semaphore::new(WORKERS),
        }
    }
}

#[async_trait]
impl PhotoCleaner for JpegCleaner {
    async fn clean(&self, content: Vec<u8>) -> DomainResult<Vec<u8>> {
        let failed = "api.photos.clean.failed";
        let _worker = self
            .workers
            .acquire()
            .await
            .map_err(|error| DomainError::internal(failed, error))?;
        tokio::task::spawn_blocking(move || clean(&content))
            .await
            .map_err(|error| DomainError::internal(failed, error))?
            .map_err(|error| {
                tracing::debug!(error = %error, "api.photos.refused");
                DomainError::validation("Upload a JPEG, PNG or WebP picture.").with_field("photo")
            })
    }
}

/// Only pixels survive: a new file has none of the old one's metadata.
fn clean(content: &[u8]) -> image::ImageResult<Vec<u8>> {
    let mut limits = Limits::default();
    limits.max_image_width = Some(DECODED_SIDE);
    limits.max_image_height = Some(DECODED_SIDE);
    limits.max_alloc = Some(DECODED_BYTES);
    let mut reader = ImageReader::new(Cursor::new(content)).with_guessed_format()?;
    reader.limits(limits);
    let mut decoder = reader.into_decoder()?;
    let orientation = decoder.orientation()?;
    let mut picture = DynamicImage::from_decoder(decoder)?;
    picture.apply_orientation(orientation);
    if picture.width().max(picture.height()) > SIDE {
        picture = picture.resize(SIDE, SIDE, FilterType::CatmullRom);
    }
    let mut cleaned = Vec::new();
    JpegEncoder::new_with_quality(&mut cleaned, QUALITY).encode_image(&picture.to_rgb8())?;
    Ok(cleaned)
}

#[cfg(test)]
mod tests {
    use image::{ImageFormat, RgbImage};

    use super::*;

    fn encoded(width: u32, height: u32, format: ImageFormat) -> Vec<u8> {
        let mut file = Cursor::new(Vec::new());
        RgbImage::new(width, height)
            .write_to(&mut file, format)
            .expect("encoded");
        file.into_inner()
    }

    /// A JPEG with an Exif block that says "turn right" and names a camera.
    fn photographed(width: u32, height: u32) -> Vec<u8> {
        let mut exif = b"Exif\0\0II*\0\x08\0\0\0\x02\0".to_vec();
        exif.extend(b"\x0f\x01\x02\0\x04\0\0\0Cam\0");
        exif.extend(b"\x12\x01\x03\0\x01\0\0\0\x06\0\0\0");
        exif.extend([0; 4]);
        let length = u16::try_from(exif.len() + 2).expect("short").to_be_bytes();
        let plain = encoded(width, height, ImageFormat::Jpeg);
        [&plain[..2], &[0xff, 0xe1], &length, &exif, &plain[2..]].concat()
    }

    #[tokio::test]
    async fn turns_shrinks_and_strips_a_photo() {
        let photo = photographed(3200, 1000);
        assert!(photo.windows(4).any(|part| part == b"Exif"));
        let cleaned = JpegCleaner::default().clean(photo).await.expect("cleaned");
        assert!(!cleaned.windows(4).any(|part| part == b"Exif"));
        let picture = image::load_from_memory_with_format(&cleaned, ImageFormat::Jpeg);
        let picture = picture.expect("a JPEG");
        assert_eq!((picture.width(), picture.height()), (500, 1600));
    }

    #[tokio::test]
    async fn accepts_other_formats_and_refuses_other_files() {
        let cleaner = JpegCleaner::default();
        for format in [ImageFormat::Png, ImageFormat::WebP] {
            assert!(cleaner.clean(encoded(20, 10, format)).await.is_ok());
        }
        let huge = encoded(DECODED_SIDE + 1, 1, ImageFormat::Png);
        for refused in [huge, b"<svg/>".to_vec(), Vec::new()] {
            let error = cleaner.clean(refused).await.expect_err("refused");
            assert_eq!(error.code(), "VALIDATION_ERROR");
        }
    }
}
