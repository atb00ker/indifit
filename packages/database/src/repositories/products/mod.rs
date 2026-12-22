mod sqlx_product_repository;

pub use crate::repositories::products::sqlx_product_repository::SqlxProductRepository;
pub(crate) use crate::repositories::products::sqlx_product_repository::{
    insert_product, replace_details,
};
