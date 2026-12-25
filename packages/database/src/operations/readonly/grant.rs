//! Creates a database-specific reporting role with `SELECT` on registered tables.

use sqlx::{AssertSqlSafe, PgConnection};

use crate::operations::describe::SCHEMA_TABLES;
use crate::types::{DbPool, ReadonlyConfig};

const STATEMENT_TIMEOUT: &str = "30s";

// Shared dependencies cover database ACLs and ownership, and grants on objects inside other databases.
// PUBLIC privileges have no dependency on an individual role.
const CHECK_ROLE: &str = "
    SELECT rolname = current_user OR NOT rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole
        OR rolreplication OR rolbypassrls
        OR EXISTS (SELECT FROM pg_catalog.pg_auth_members WHERE member = role.oid)
        OR EXISTS (
            SELECT FROM pg_catalog.pg_shdepend AS dependency
            CROSS JOIN pg_catalog.pg_database AS target
            WHERE target.datname = current_database()
              AND dependency.refclassid = 'pg_catalog.pg_authid'::regclass
              AND dependency.refobjid = role.oid
              AND (
                dependency.deptype = 'o'
                OR (dependency.dbid <> 0 AND dependency.dbid <> target.oid)
                OR (dependency.classid = 'pg_catalog.pg_database'::regclass
                    AND dependency.objid <> target.oid)
              )
        )
    FROM pg_catalog.pg_roles AS role WHERE rolname = $1";

/// Hands the password to the server as a bound value, readable until the transaction ends. sqlx
/// logs the text of every statement at `debug`, and of slow ones at `warn`, but never the bound
/// values.
const SET_PASSWORD: &str = "SELECT set_config('migrate.readonly_password', $1, true)";

#[derive(Debug, thiserror::Error)]
pub enum GrantError {
    #[error("database.readonly.invalid-identifier")]
    InvalidIdentifier,
    #[error("database.readonly.role-conflict")]
    RoleConflict,
    #[error("database.readonly.connect-privileges")]
    ConnectPrivileges,
    #[error("database.readonly.unknown-omitted-column")]
    UnknownOmittedColumn,
    #[error("database.readonly.no-selectable-columns")]
    NoSelectableColumns,
    #[error("database.readonly.query.failed")]
    Query(#[from] sqlx::Error),
}

/// `GRANT SELECT` for one table, limited to the columns that are not omitted.
fn select_grant(
    role: &str,
    table: &str,
    all_columns: &[String],
    omitted_columns: &[&str],
) -> Result<String, GrantError> {
    let quoted_table = quote(table)?;
    if omitted_columns.is_empty() {
        return Ok(format!("GRANT SELECT ON TABLE {quoted_table} TO {role};"));
    }

    if omitted_columns
        .iter()
        .any(|omitted| !all_columns.iter().any(|column| column == omitted))
    {
        return Err(GrantError::UnknownOmittedColumn);
    }

    let selectable = all_columns
        .iter()
        .filter(|column| !omitted_columns.contains(&column.as_str()))
        .map(|column| quote(column))
        .collect::<Result<Vec<_>, _>>()?;
    if selectable.is_empty() {
        return Err(GrantError::NoSelectableColumns);
    }

    Ok(format!(
        "GRANT SELECT ({}) ON {quoted_table} TO {role};",
        selectable.join(", ")
    ))
}

fn statements(role: &str, table_grants: Vec<String>) -> Vec<String> {
    let mut statements = vec![
        format!("GRANT USAGE ON SCHEMA public TO {role};"),
        format!("REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM {role};"),
    ];
    statements.extend(table_grants);
    statements.extend([
        format!("GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO {role};"),
        format!("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO {role};"),
        format!("ALTER ROLE {role} SET default_transaction_read_only = on;"),
        format!("ALTER ROLE {role} SET statement_timeout = '{STATEMENT_TIMEOUT}';"),
        "REVOKE ALL ON FUNCTION pg_catalog.pg_sleep(double precision) FROM PUBLIC;".to_owned(),
        "REVOKE ALL ON FUNCTION pg_catalog.pg_terminate_backend(integer, bigint) FROM PUBLIC;"
            .to_owned(),
        format!("REVOKE ALL ON FUNCTION pg_catalog.pg_sleep(double precision) FROM {role};"),
        format!(
            "REVOKE ALL ON FUNCTION pg_catalog.pg_terminate_backend(integer, bigint) FROM {role};"
        ),
    ]);
    statements
}

/// Applies every statement for the tables in `SCHEMA_TABLES`.
pub async fn grant(pool: &DbPool, config: &ReadonlyConfig) -> Result<(), GrantError> {
    if !valid_role_name(&config.username) {
        return Err(GrantError::InvalidIdentifier);
    }
    let role = quote(&config.username)?;
    let mut transaction = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED")
        .execute(&mut *transaction)
        .await?;
    match sqlx::query_scalar(CHECK_ROLE)
        .bind(&config.username)
        .fetch_optional(&mut *transaction)
        .await?
    {
        Some(true) => return Err(GrantError::RoleConflict),
        Some(false) => (),
        None => {
            sqlx::raw_sql(AssertSqlSafe(format!(
                "CREATE USER {role} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;"
            )))
            .execute(&mut *transaction)
            .await?;
        }
    }
    sqlx::query(SET_PASSWORD)
        .bind(&config.password)
        .execute(&mut *transaction)
        .await?;
    // ALTER USER locks the shared role row. Recheck after a concurrent grant can have committed.
    sqlx::raw_sql(AssertSqlSafe(format!(
        "DO $$ BEGIN EXECUTE format('ALTER USER {role} WITH PASSWORD %L', \
          current_setting('migrate.readonly_password')); END $$;"
    )))
    .execute(&mut *transaction)
    .await?;
    if sqlx::query_scalar(CHECK_ROLE)
        .bind(&config.username)
        .fetch_one(&mut *transaction)
        .await?
    {
        return Err(GrantError::RoleConflict);
    }

    restrict_database_connect(&mut transaction, &role, &config.username).await?;
    let mut table_grants = Vec::with_capacity(SCHEMA_TABLES.len());
    for table in SCHEMA_TABLES {
        let omitted: Vec<&str> = table
            .omitted_columns
            .iter()
            .map(|column| column.name)
            .collect();
        let columns = if omitted.is_empty() {
            Vec::new()
        } else {
            sqlx::query_scalar(
                "SELECT column_name::text FROM information_schema.columns \
                 WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
            )
            .bind(table.name)
            .fetch_all(&mut *transaction)
            .await?
        };
        table_grants.push(select_grant(&role, table.name, &columns, &omitted)?);
    }

    for statement in statements(&role, table_grants) {
        sqlx::raw_sql(AssertSqlSafe(statement))
            .execute(&mut *transaction)
            .await?;
    }
    transaction.commit().await?;
    Ok(())
}

async fn restrict_database_connect(
    connection: &mut PgConnection,
    quoted_role: &str,
    role: &str,
) -> Result<(), GrantError> {
    let database: String = sqlx::query_scalar("SELECT quote_ident(current_database())")
        .fetch_one(&mut *connection)
        .await?;
    sqlx::raw_sql(AssertSqlSafe(format!(
        "GRANT CONNECT ON DATABASE {database} TO CURRENT_USER, {quoted_role}; \
         REVOKE CONNECT ON DATABASE {database} FROM PUBLIC;"
    )))
    .execute(&mut *connection)
    .await?;

    // PostgreSQL may only warn when the migration account cannot change a grant.
    let isolated = sqlx::query_scalar(
        "SELECT has_database_privilege($1::name, current_database(), 'CONNECT')
            AND NOT EXISTS (
                SELECT FROM pg_catalog.pg_database AS database
                CROSS JOIN LATERAL pg_catalog.aclexplode(
                    coalesce(database.datacl, pg_catalog.acldefault('d', database.datdba))
                ) AS privilege
                WHERE database.datname = current_database()
                  AND privilege.grantee = 0 AND privilege.privilege_type = 'CONNECT'
            )",
    )
    .bind(role)
    .fetch_one(connection)
    .await?;
    if isolated {
        Ok(())
    } else {
        Err(GrantError::ConnectPrivileges)
    }
}

pub(crate) fn valid_role_name(name: &str) -> bool {
    valid_identifier(name) && !name.starts_with("pg_")
}

fn valid_identifier(identifier: &str) -> bool {
    let mut chars = identifier.chars();
    identifier.len() <= 63
        && chars
            .next()
            .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
        && chars.all(|rest| rest.is_ascii_alphanumeric() || rest == '_')
}

fn quote(identifier: &str) -> Result<String, GrantError> {
    if valid_identifier(identifier) {
        Ok(format!("\"{identifier}\""))
    } else {
        Err(GrantError::InvalidIdentifier)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    use indifit_core::BoxError;
    use sqlx::PgPool;
    use sqlx::postgres::PgPoolOptions;

    use crate::operations::migrate;

    const ROLE: &str = "\"indifit_readonly\"";

    fn sql() -> String {
        statements(ROLE, Vec::new()).join("\n")
    }

    fn names(columns: &[&str]) -> Vec<String> {
        columns.iter().map(|column| (*column).to_owned()).collect()
    }

    #[sqlx::test(migrations = false)]
    #[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
    async fn isolates_readonly_logins(first: PgPool) -> Result<(), BoxError> {
        let suffix: String = sqlx::query_scalar("SELECT replace(gen_random_uuid()::text, '-', '')")
            .fetch_one(&first)
            .await?;
        let second_name = format!("reporting_{suffix}");
        let first_role = ReadonlyConfig {
            username: format!("reader_{suffix}_first"),
            password: r"pa'ss\'$$".to_owned(),
        };
        let second_role = ReadonlyConfig {
            username: format!("reader_{suffix}_second"),
            password: "different password".to_owned(),
        };
        let quoted_second = quote(&second_name)?;
        sqlx::raw_sql(AssertSqlSafe(format!("CREATE DATABASE {quoted_second}")))
            .execute(&first)
            .await?;
        let second = PgPoolOptions::new().connect_lazy_with(
            first
                .connect_options()
                .as_ref()
                .clone()
                .database(&second_name),
        );

        let result = check_isolated_logins(&first, &second, &first_role, &second_role).await;

        second.close().await;
        sqlx::raw_sql(AssertSqlSafe(format!(
            "DROP DATABASE {quoted_second} WITH (FORCE)"
        )))
        .execute(&first)
        .await?;
        let first_name = quote(&first_role.username)?;
        let second_name = quote(&second_role.username)?;
        if sqlx::query_scalar::<_, bool>("SELECT EXISTS (SELECT FROM pg_roles WHERE rolname = $1)")
            .bind(&first_role.username)
            .fetch_one(&first)
            .await?
        {
            sqlx::raw_sql(AssertSqlSafe(format!("DROP OWNED BY {first_name}")))
                .execute(&first)
                .await?;
        }
        sqlx::raw_sql(AssertSqlSafe(format!(
            "DROP ROLE IF EXISTS {first_name}, {second_name}"
        )))
        .execute(&first)
        .await?;
        result
    }

    async fn check_isolated_logins(
        first: &DbPool,
        second: &DbPool,
        first_role: &ReadonlyConfig,
        second_role: &ReadonlyConfig,
    ) -> Result<(), BoxError> {
        migrate::prepare(first, true).await?;
        migrate::prepare(second, true).await?;
        let mut transaction = first.begin().await?;
        let unprivileged_role = quote(&first_role.username)?;
        sqlx::raw_sql(AssertSqlSafe(format!(
            "CREATE ROLE {unprivileged_role}; SET LOCAL ROLE {unprivileged_role};"
        )))
        .execute(&mut *transaction)
        .await?;
        assert!(matches!(
            restrict_database_connect(&mut transaction, &unprivileged_role, &first_role.username)
                .await,
            Err(GrantError::ConnectPrivileges)
        ));
        transaction.rollback().await?;

        grant(first, first_role).await?;
        grant(second, second_role).await?;
        grant(first, first_role).await?;

        let conflict = ReadonlyConfig {
            username: first_role.username.clone(),
            password: second_role.password.clone(),
        };
        assert!(matches!(
            grant(second, &conflict).await,
            Err(GrantError::RoleConflict)
        ));

        for (database, other_database, config) in
            [(first, second, first_role), (second, first, second_role)]
        {
            let reader = PgPoolOptions::new()
                .max_connections(1)
                .connect_with(
                    database
                        .connect_options()
                        .as_ref()
                        .clone()
                        .username(&config.username)
                        .password(&config.password),
                )
                .await?;
            let result = async {
                sqlx::query("SELECT id FROM products")
                    .execute(&reader)
                    .await?;
                let denied = sqlx::query("SELECT content FROM photos")
                    .execute(&reader)
                    .await
                    .expect_err("omitted column");
                assert_insufficient_privilege(&denied);
                sqlx::query("SET default_transaction_read_only = off")
                    .execute(&reader)
                    .await?;
                let denied = sqlx::query("DELETE FROM products")
                    .execute(&reader)
                    .await
                    .expect_err("write privilege");
                assert_insufficient_privilege(&denied);
                Ok::<(), sqlx::Error>(())
            }
            .await;
            reader.close().await;
            result?;
            let denied = PgPoolOptions::new()
                .connect_with(
                    other_database
                        .connect_options()
                        .as_ref()
                        .clone()
                        .username(&config.username)
                        .password(&config.password),
                )
                .await
                .expect_err("cross-database login");
            assert_insufficient_privilege(&denied);
            sqlx::query("SELECT 1").execute(database).await?;
        }
        Ok(())
    }

    fn assert_insufficient_privilege(error: &sqlx::Error) {
        let code = error.as_database_error().and_then(|error| error.code());
        assert_eq!(code.as_deref(), Some("42501"), "{error}");
    }

    #[test]
    fn includes_read_only_grants_and_session_limits() {
        let sql = sql();
        assert!(
            sql.contains("REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM \"indifit_readonly\"")
        );
        assert!(!sql.contains("GRANT SELECT ON TABLES"));
        assert!(sql.contains("default_transaction_read_only = on"));
        assert!(sql.contains("statement_timeout = '30s'"));
        assert!(
            sql.contains(
                "REVOKE ALL ON FUNCTION pg_catalog.pg_sleep(double precision) FROM PUBLIC"
            )
        );
    }

    #[test]
    fn grants_only_non_omitted_columns() {
        let statement =
            select_grant(ROLE, "users", &names(&["id", "token"]), &["token"]).expect("valid");
        assert_eq!(
            statement,
            "GRANT SELECT (\"id\") ON \"users\" TO \"indifit_readonly\";"
        );
    }

    #[test]
    fn grants_full_table_when_nothing_is_omitted() {
        let statement = select_grant(ROLE, "teams", &names(&["id"]), &[]).expect("valid");
        assert_eq!(
            statement,
            "GRANT SELECT ON TABLE \"teams\" TO \"indifit_readonly\";"
        );
    }

    #[test]
    fn rejects_unknown_omitted_columns() {
        let error = select_grant(ROLE, "users", &names(&["id"]), &["token"]).expect_err("invalid");
        assert_eq!(
            error.to_string(),
            "database.readonly.unknown-omitted-column"
        );
    }

    #[test]
    fn rejects_omitting_every_column() {
        let error =
            select_grant(ROLE, "users", &names(&["token"]), &["token"]).expect_err("invalid");
        assert_eq!(error.to_string(), "database.readonly.no-selectable-columns");
    }

    #[test]
    fn rejects_invalid_identifiers() {
        let error = select_grant(ROLE, "bad-name", &names(&["id"]), &["id"]).expect_err("invalid");
        assert_eq!(error.to_string(), "database.readonly.invalid-identifier");
    }
}
