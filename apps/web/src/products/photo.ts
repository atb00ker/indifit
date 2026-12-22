/** The server refuses larger files. */
const SIZE_MAX = 8 * 1024 * 1024;
const EDGE_MAX = 2400;

/** A photo the server accepts, made smaller only where it has to be. */
export async function fitPhoto(photo: File): Promise<Blob> {
  if (photo.size <= SIZE_MAX) return photo;
  const bitmap = await createImageBitmap(photo);
  const scale = Math.min(1, EDGE_MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? photo), "image/jpeg", 0.85);
  });
}
