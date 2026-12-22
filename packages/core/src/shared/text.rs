//! Checks for text people type or a data set supplies.

use url::Url;

use crate::shared::errors::{DomainError, DomainResult};

const LINK_LENGTH: usize = 2048;

/// Trims `value`, replaces line breaks and control characters with spaces, and collapses runs of
/// white space. Fails when nothing is left or more than `max` characters are.
pub fn line(value: &str, field: &str, max: usize) -> DomainResult<String> {
    let clean = value
        .split(|symbol: char| symbol.is_whitespace() || symbol.is_control())
        .filter(|word| !word.is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    if clean.is_empty() {
        return Err(DomainError::validation("This field is required.").with_field(field));
    }
    if clean.chars().count() > max {
        return Err(
            DomainError::validation(format!("Use at most {max} characters."))
                .with_field(field)
                .with_context("max", max),
        );
    }
    Ok(clean)
}

/// [`line()`] for a field that may be empty.
pub fn optional_line(value: Option<&str>, field: &str, max: usize) -> DomainResult<Option<String>> {
    value
        .filter(|value| !value.trim().is_empty())
        .map(|value| line(value, field, max))
        .transpose()
}

/// A list of short texts without blanks or repeats, ignoring case.
pub fn lines(
    values: &[String],
    field: &str,
    count: usize,
    max: usize,
) -> DomainResult<Vec<String>> {
    let mut clean: Vec<String> = Vec::new();
    for value in values.iter().filter(|value| !value.trim().is_empty()) {
        let value = line(value, field, max)?;
        if !clean
            .iter()
            .any(|known| known.to_lowercase() == value.to_lowercase())
        {
            clean.push(value);
        }
    }
    if clean.len() > count {
        return Err(
            DomainError::validation(format!("Use at most {count} entries."))
                .with_field(field)
                .with_context("max", count),
        );
    }
    Ok(clean)
}

/// A public `https` address without credentials. The server never opens it, people do.
pub fn link(value: &str, field: &str) -> DomainResult<Url> {
    let refused = || {
        DomainError::validation("Enter a full web address that starts with https://.")
            .with_field(field)
    };
    if value.len() > LINK_LENGTH {
        return Err(refused());
    }
    let mut url = Url::parse(value.trim()).map_err(|_| refused())?;
    let named = url
        .domain()
        .is_some_and(|domain| domain.trim_end_matches('.').contains('.'));
    if url.scheme() != "https"
        || !named
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
    {
        return Err(refused());
    }
    url.set_fragment(None);
    Ok(url)
}

/// The words of a text in lower case. Everything but letters and digits separates them.
pub(crate) fn words(text: &str) -> impl Iterator<Item = String> + '_ {
    text.split(|symbol: char| !symbol.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(str::to_lowercase)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_lines() {
        assert_eq!(
            line("  Masala \n Oats\u{0} ", "name", 20).expect("valid"),
            "Masala Oats"
        );
        assert!(line(" \n ", "name", 20).is_err());
        assert!(line("abc", "name", 2).is_err());
        assert_eq!(optional_line(Some("  "), "brand", 5).expect("valid"), None);
    }

    #[test]
    fn drops_repeated_entries() {
        let values = ["Aam", "", "aam", "Mango"].map(str::to_owned);
        assert_eq!(
            lines(&values, "aliases", 5, 20).expect("valid"),
            ["Aam", "Mango"]
        );
        assert!(lines(&values, "aliases", 1, 20).is_err());
    }

    #[test]
    fn accepts_only_public_https_links() {
        assert_eq!(
            link(" https://example.com/a?b=1#part ", "url")
                .expect("valid")
                .as_str(),
            "https://example.com/a?b=1"
        );
        for refused in [
            "http://example.com",
            "javascript:alert(1)",
            "https://localhost/a",
            "https://127.0.0.1/a",
            "https://[::1]/a",
            "https://user:secret@example.com",
            "https://example.com:8443/",
            "example.com",
        ] {
            assert!(link(refused, "url").is_err(), "{refused}");
        }
    }
}
