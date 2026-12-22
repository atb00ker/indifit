use std::fmt;
use std::str::FromStr;

use serde::{Deserialize, Serialize};

use crate::{DomainError, DomainResult};

/// A product's global barcode (GTIN): 8, 13 or 14 digits with a valid check digit. A 12-digit
/// UPC-A code is the same number as its 13-digit form, so both name one product.
#[derive(Clone, Debug, Deserialize, Eq, Hash, PartialEq, Serialize)]
pub struct Barcode(String);

impl Barcode {
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for Barcode {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

impl FromStr for Barcode {
    type Err = DomainError;

    fn from_str(text: &str) -> DomainResult<Self> {
        let digits: String = text
            .chars()
            .filter(|symbol| !matches!(symbol, ' ' | '-'))
            .collect();
        let refused = |message: &str| DomainError::validation(message).with_field("barcode");
        if !matches!(digits.len(), 8 | 12 | 13 | 14)
            || !digits.bytes().all(|digit| digit.is_ascii_digit())
        {
            return Err(refused("A barcode has 8, 12, 13 or 14 digits."));
        }
        if !has_valid_check(&digits) {
            return Err(refused(
                "The barcode has a typing error: its last digit does not match.",
            ));
        }
        let number = digits.trim_start_matches('0');
        let code = match number.len() {
            0 => return Err(refused("The barcode is empty.")),
            1..=8 => format!("{number:0>8}"),
            9..=13 => format!("{number:0>13}"),
            _ => number.to_owned(),
        };
        if is_store_code(&code) {
            return Err(refused(
                "This is a shop's own code. Other shops use the same number for other products.",
            ));
        }
        Ok(Self(code))
    }
}

/// GS1's check digit: weights 3 and 1 from the right, so leading zeros change nothing.
fn has_valid_check(digits: &str) -> bool {
    let sum: u32 = digits
        .bytes()
        .rev()
        .enumerate()
        .map(|(index, digit)| u32::from(digit - b'0') * if index % 2 == 0 { 1 } else { 3 })
        .sum();
    sum.is_multiple_of(10)
}

/// GS1 leaves these ranges to each shop (weighed food, own labels), so they do not identify a
/// product.
fn is_store_code(code: &str) -> bool {
    match code.len() {
        8 => code.starts_with(['0', '2']),
        13 => code.starts_with('2') || code.starts_with("02") || code.starts_with("04"),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_equal_numbers() {
        for text in [
            "036000291452",
            "0036000291452",
            "00036000291452",
            "0 36000-29145 2",
        ] {
            let barcode: Barcode = text.parse().expect("valid");
            assert_eq!(barcode.as_str(), "0036000291452", "{text}");
        }
        let short: Barcode = "96385074".parse().expect("valid");
        assert_eq!(short.as_str(), "96385074");
    }

    #[test]
    fn refuses_codes_that_do_not_name_one_product() {
        for text in [
            "8901058000291",
            "123",
            "89010580002x9",
            "00000000",
            "",
            "2000000000008",
            "00024907",
        ] {
            assert!(text.parse::<Barcode>().is_err(), "{text}");
        }
    }
}
