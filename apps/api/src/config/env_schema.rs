//! API configuration parsed from environment variables. See `docs/env.md`. The `AUTH_*`
//! variables are rsauth's, parsed by `rsauth::AuthConfig` in the composition root.

use indifit_core::{Environment, LogLevel};
use indifit_database::{DbConfig, Env, EnvError, EnvParser};
use indifit_middleware::origin;

/// The secrets committed in `.env.sample`.
const SAMPLE_SECRETS: [(&str, &str); 4] = [
    ("AUTH_SETUP_TOKEN", "local-setup-token-change-me"),
    (
        "AUTH_ENCRYPTION_KEY",
        "uuS3d787OllBk5B_upbNRbsYSQ292YYgdVBFZ9RWJXw",
    ),
    ("AUTH_OPAQUE_SETUP", SAMPLE_OPAQUE_SETUP),
    ("AUTH_OPAQUE_SETUP_PREVIOUS", SAMPLE_OPAQUE_SETUP),
];
const SAMPLE_OPAQUE_SETUP: &str = "opaque-v1:yKjmpZjitlF1NezvvHF4jhtB7u9SN-fzDLm-1pbrCBgyyZQ96BdzTMSZE6QBEQz3d9PcNCiTZMtEVQY5oRnk5r4jTwsnZYq883MXG0le-VDRcMmQnricYWd7rQ4-PkwNNvFHw8_PwLVyY2LMzg2UcUbQg45m1O1jFM6jSNqzCgI";

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AppConfig {
    pub environment: Environment,
    pub host: String,
    pub port: u16,
    pub log_level: LogLevel,
    pub auto_migrate: bool,
    /// Exact origins browsers may call the API from, besides localhost in `local`.
    pub cors_allowed_origins: Vec<String>,
    pub db: DbConfig,
}

impl AppConfig {
    pub fn parse(env: &Env) -> Result<Self, EnvError> {
        let mut parser = EnvParser::new(env);
        let environment = parser.parse::<Environment>("ENVIRONMENT");
        let host = parser
            .optional("HOST")
            .unwrap_or_else(|| "127.0.0.1".to_owned());
        let port = parser.parse_or::<u16>("PORT", 3000);
        let log_level = parser.parse_or("LOG_LEVEL", LogLevel::Info);
        let auto_migrate = parser.parse_or("AUTO_MIGRATE", true);
        let cors_entries = parser
            .optional("CORS_ALLOWED_ORIGINS")
            .map(|value| comma_list(&value))
            .unwrap_or_default();
        let cors_allowed_origins: Vec<String> = cors_entries
            .iter()
            .filter_map(|entry| origin(entry))
            .collect();

        if port == 0 {
            parser.reject("PORT");
        }
        // One bad entry refuses the whole list, so a typo never narrows or widens it unnoticed.
        if cors_allowed_origins.len() != cors_entries.len() {
            parser.reject("CORS_ALLOWED_ORIGINS");
        }
        // The sample's secrets are public, so only a developer's machine may use them.
        if !environment.is_local() {
            for (name, sample) in SAMPLE_SECRETS {
                // rsauth also reads padded base64url.
                let value = parser.optional(name).unwrap_or_default();
                if value.trim_end_matches('=') == sample {
                    parser.reject(name);
                }
            }
        }
        parser.finish("api.config.env.invalid")?;

        Ok(Self {
            environment,
            host,
            port,
            log_level,
            auto_migrate,
            cors_allowed_origins,
            db: DbConfig::parse(env)?,
        })
    }
}

fn comma_list(value: &str) -> Vec<String> {
    value
        .split(',')
        .map(str::trim)
        .filter(|entry| !entry.is_empty())
        .map(str::to_owned)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const DB: [(&str, &str); 5] = [
        ("DB_HOST", "localhost"),
        ("DB_PORT", "5432"),
        ("DB_NAME", "indifit"),
        ("DB_USER", "postgres"),
        ("DB_PASSWORD", "postgres"),
    ];

    fn env(extra: &[(&str, &str)]) -> Env {
        DB.iter()
            .chain(extra)
            .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
            .collect()
    }

    #[test]
    fn applies_defaults() {
        let config = AppConfig::parse(&env(&[("ENVIRONMENT", "local")])).expect("valid");
        assert_eq!(config.host, "127.0.0.1");
        assert_eq!(config.port, 3000);
        assert_eq!(config.log_level, LogLevel::Info);
        assert!(config.auto_migrate);
        assert!(config.cors_allowed_origins.is_empty());
    }

    #[test]
    fn parses_auto_migrate() {
        let parse = |value| {
            AppConfig::parse(&env(&[
                ("ENVIRONMENT", "production"),
                ("AUTO_MIGRATE", value),
            ]))
        };
        assert!(parse("true").expect("enabled").auto_migrate);
        assert!(!parse("false").expect("manual mode").auto_migrate);
        assert_eq!(
            parse("never").expect_err("invalid").fields,
            ["AUTO_MIGRATE"]
        );
    }

    #[test]
    fn refuses_the_sample_secrets_outside_local() {
        let sample = include_str!("../../.env.sample");
        for (name, secret) in SAMPLE_SECRETS {
            if name != "AUTH_OPAQUE_SETUP_PREVIOUS" {
                assert!(sample.contains(&format!("{name}={secret}\n")), "{name}");
            }
            let parse = |environment| {
                AppConfig::parse(&env(&[("ENVIRONMENT", environment), (name, secret)]))
            };
            assert!(parse("local").is_ok());
            assert_eq!(parse("production").expect_err("refused").fields, [name]);
        }
    }

    #[test]
    fn reports_invalid_values() {
        let error = AppConfig::parse(&env(&[
            ("ENVIRONMENT", "qa"),
            ("PORT", "http"),
            ("LOG_LEVEL", "loud"),
        ]))
        .expect_err("invalid");
        assert_eq!(error.fields, vec!["ENVIRONMENT", "PORT", "LOG_LEVEL"]);
    }

    #[test]
    fn splits_cors_origins() {
        let config = AppConfig::parse(&env(&[
            ("ENVIRONMENT", "local"),
            (
                "CORS_ALLOWED_ORIGINS",
                "https://app.example.com, tauri://localhost,",
            ),
        ]))
        .expect("valid");
        assert_eq!(
            config.cors_allowed_origins,
            vec!["https://app.example.com", "tauri://localhost"]
        );
    }

    #[test]
    fn refuses_cors_entries_that_are_not_origins() {
        let error = AppConfig::parse(&env(&[
            ("ENVIRONMENT", "local"),
            (
                "CORS_ALLOWED_ORIGINS",
                "https://app.example.com,.example.org",
            ),
        ]))
        .expect_err("refused");
        assert_eq!(error.fields, vec!["CORS_ALLOWED_ORIGINS"]);
    }
}
