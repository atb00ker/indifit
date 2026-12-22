use serde::{Deserialize, Serialize};
use url::Url;
use uuid::Uuid;

use crate::shared::codes::codes;
use crate::shared::text::link;
use crate::{DomainError, DomainResult};

codes! {
    Retailer, "retailer" {
        Amazon = "amazon",
        BigBasket = "bigbasket",
        Blinkit = "blinkit",
        Flipkart = "flipkart",
        JioMart = "jiomart",
        Zepto = "zepto",
    }
}

/// A product's page in a shop. The shop's own product number identifies it, and the address is
/// kept without the tracking parts of the one somebody copied.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Listing {
    pub retailer: Retailer,
    pub key: String,
    pub url: String,
}

/// A listing linked to a product.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ProductListing {
    pub id: Uuid,
    pub listing: Listing,
}

impl Listing {
    /// Reads the shop and its product number from the address of a product page.
    pub fn parse(address: &str) -> DomainResult<Self> {
        let url = link(address, "url")?;
        recognize(&url).ok_or_else(|| {
            DomainError::validation(
                "This is not a product page of a supported shop (Amazon.in, BigBasket, Blinkit, Flipkart, JioMart, Zepto).",
            )
            .with_field("url")
        })
    }
}

fn recognize(url: &Url) -> Option<Listing> {
    let host = url.domain()?;
    let host = ["www.", "m.", "dl."]
        .iter()
        .find_map(|prefix| host.strip_prefix(prefix))
        .unwrap_or(host);
    let parts: Vec<&str> = url
        .path_segments()?
        .filter(|part| !part.is_empty())
        .collect();
    let after = |marker: &str| {
        let position = parts.iter().position(|part| *part == marker)?;
        parts.get(position + 1).copied()
    };
    let (retailer, key, url) = match host {
        "amazon.in" => {
            let key = after("dp")
                .or_else(|| after("product").filter(|_| parts.contains(&"gp")))
                .filter(|key| key.len() == 10 && is_token(key))?
                .to_ascii_uppercase();
            let url = format!("https://www.amazon.in/dp/{key}");
            (Retailer::Amazon, key, url)
        }
        "flipkart.com" => {
            after("p")?;
            let key = url
                .query_pairs()
                .find(|(name, _)| name == "pid")
                .map(|(_, value)| value.to_ascii_uppercase())
                .filter(|key| (10..=20).contains(&key.len()) && is_token(key))?;
            let url = format!("https://www.flipkart.com/{}?pid={key}", parts.join("/"));
            (Retailer::Flipkart, key, url)
        }
        "blinkit.com" => numbered(
            Retailer::Blinkit,
            "https://blinkit.com",
            &parts,
            after("prid")?,
        )?,
        "bigbasket.com" => numbered(
            Retailer::BigBasket,
            "https://www.bigbasket.com",
            &parts,
            after("pd")?,
        )?,
        "jiomart.com" => {
            after("p")?;
            numbered(
                Retailer::JioMart,
                "https://www.jiomart.com",
                &parts,
                parts.last()?,
            )?
        }
        "zepto.com" | "zeptonow.com" => {
            let key = Uuid::parse_str(after("pvid")?).ok()?.to_string();
            let url = format!("https://www.zepto.com/{}", parts.join("/"));
            (Retailer::Zepto, key, url)
        }
        _ => return None,
    };
    Some(Listing { retailer, key, url })
}

fn numbered(
    retailer: Retailer,
    site: &str,
    parts: &[&str],
    key: &str,
) -> Option<(Retailer, String, String)> {
    let valid = (1..=20).contains(&key.len()) && key.bytes().all(|digit| digit.is_ascii_digit());
    valid.then(|| {
        (
            retailer,
            key.to_owned(),
            format!("{site}/{}", parts.join("/")),
        )
    })
}

fn is_token(text: &str) -> bool {
    text.bytes().all(|symbol| symbol.is_ascii_alphanumeric())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_product_pages() {
        let zepto = "https://www.zepto.com/pn/oats/pvid/0b0d1f3a-6c1a-4b43-9f5e-2d3c8c1f0a11";
        for (address, retailer, key, url) in [
            (
                "https://www.amazon.in/Maggi-Noodles/dp/b00abcd123/ref=sr_1_1?tag=x&qid=1",
                Retailer::Amazon,
                "B00ABCD123",
                "https://www.amazon.in/dp/B00ABCD123",
            ),
            (
                "https://www.amazon.in/gp/product/B00ABCD123?psc=1",
                Retailer::Amazon,
                "B00ABCD123",
                "https://www.amazon.in/dp/B00ABCD123",
            ),
            (
                "https://www.flipkart.com/oats/p/itm123?pid=CKBFFGHZ12345678&lid=LST&marketplace=G",
                Retailer::Flipkart,
                "CKBFFGHZ12345678",
                "https://www.flipkart.com/oats/p/itm123?pid=CKBFFGHZ12345678",
            ),
            (
                "https://blinkit.com/prn/maggi-noodles/prid/1234?utm_source=x",
                Retailer::Blinkit,
                "1234",
                "https://blinkit.com/prn/maggi-noodles/prid/1234",
            ),
            (
                "https://www.bigbasket.com/pd/266109/maggi-noodles/?nc=1",
                Retailer::BigBasket,
                "266109",
                "https://www.bigbasket.com/pd/266109/maggi-noodles",
            ),
            (
                "https://www.jiomart.com/p/groceries/maggi/490001234",
                Retailer::JioMart,
                "490001234",
                "https://www.jiomart.com/p/groceries/maggi/490001234",
            ),
            (
                zepto,
                Retailer::Zepto,
                "0b0d1f3a-6c1a-4b43-9f5e-2d3c8c1f0a11",
                zepto,
            ),
        ] {
            let listing = Listing::parse(address).expect(address);
            assert_eq!(listing.retailer, retailer);
            assert_eq!(listing.key, key);
            assert_eq!(listing.url, url);
        }
    }

    #[test]
    fn refuses_other_pages() {
        for address in [
            "https://www.amazon.in/s?k=maggi",
            "https://www.amazon.com/dp/B00ABCD123",
            "https://amazon.in.example.com/dp/B00ABCD123",
            "https://www.flipkart.com/oats/p/itm123",
            "https://blinkit.com/prn/maggi/prid/abc",
            "https://example.com/dp/B00ABCD123",
        ] {
            assert!(Listing::parse(address).is_err(), "{address}");
        }
    }
}
