//! Registry of application tables and what the `readonly` role may read from them.
//!
//! Register each table as domains are added so readonly grants stay in sync. `migrate` revokes
//! `SELECT` on every table, then grants it back only for tables listed here.

/// A column the readonly role must not read, with the reason (for example a secret or token).
#[derive(Clone, Copy, Debug)]
pub struct OmittedColumn {
    pub name: &'static str,
    pub reason: &'static str,
}

#[derive(Clone, Copy, Debug)]
pub struct TableDoc {
    pub name: &'static str,
    pub summary: &'static str,
    pub omitted_columns: &'static [OmittedColumn],
}

pub const SCHEMA_TABLES: &[TableDoc] = &[
    TableDoc {
        name: "products",
        summary: "The catalog: details, where each record comes from, and hidden products",
        omitted_columns: &[],
    },
    TableDoc {
        name: "product_revisions",
        summary: "Earlier versions of products and why they changed",
        omitted_columns: &[],
    },
    TableDoc {
        name: "reports",
        summary: "Source-linked tests and news about products, retracted ones included",
        omitted_columns: &[],
    },
    TableDoc {
        name: "listings",
        summary: "Pages of products in shops",
        omitted_columns: &[],
    },
    TableDoc {
        name: "submissions",
        summary: "Changes people submitted and their review",
        omitted_columns: &[
            OmittedColumn {
                name: "change",
                reason: "text that waits for review or was rejected",
            },
            OmittedColumn {
                name: "note",
                reason: "a message from the reviewer to the author",
            },
        ],
    },
    TableDoc {
        name: "trusted_contributors",
        summary: "Accounts whose changes are published without a review",
        omitted_columns: &[],
    },
    TableDoc {
        name: "photos",
        summary: "When photos were uploaded and by whom",
        omitted_columns: &[OmittedColumn {
            name: "content",
            reason: "the photo itself, which may not be public",
        }],
    },
];
