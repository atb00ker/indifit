//! The contribution flow over HTTP, with real accounts on a throwaway database.

use std::io::Cursor;

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use image::{ImageFormat, RgbImage};
use indifit_database::operations::migrate;
use rsauth::opaque::{Registration, generate_setup};
use rsauth::{ClientInfo, RsAuth};
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::create_app;
use crate::helpers::bootstrap::wire;
use crate::helpers::testing::{SETUP_TOKEN, TestResponse, auth_config, config, get, send};

const PASSWORD: &str = "correct horse battery";

struct Api {
    app: Router,
    auth: RsAuth,
}

struct Account {
    id: String,
    token: String,
}

impl Api {
    async fn start(pool: PgPool) -> Self {
        migrate::prepare(&pool, true).await.expect("migrated");
        let auth = RsAuth::builder()
            .pool(pool.clone())
            .config(auth_config(&generate_setup()))
            .build()
            .await
            .expect("built");
        let app = create_app(wire(config(), pool, auth.clone()));
        Self { app, auth }
    }

    /// The first account is the administrator.
    async fn register(&self, username: &str) -> Account {
        let opaque = self.auth.opaque().expect("password sign-in");
        let (registration, request) = Registration::start(PASSWORD).expect("starts");
        let step = opaque
            .register_start(username, &request)
            .await
            .expect("answered");
        let finished = registration
            .finish(PASSWORD, &step.response)
            .expect("finishes");
        let signed_in = opaque
            .register_finish(
                step.token.expose(),
                username,
                Some(SETUP_TOKEN),
                &finished.upload,
                &ClientInfo::new(None, "test"),
            )
            .await
            .expect("registered");
        Account {
            id: signed_in.user.id.to_string(),
            token: signed_in.token.expose().to_owned(),
        }
    }

    async fn call(
        &self,
        account: &Account,
        method: Method,
        path: &str,
        body: Option<Value>,
    ) -> TestResponse {
        let request = Request::builder()
            .method(method)
            .uri(path)
            .header("authorization", format!("Bearer {}", account.token))
            .header("content-type", "application/json")
            .body(body.map_or_else(Body::empty, |body| Body::from(body.to_string())))
            .expect("request");
        send(self.app.clone(), request).await
    }

    async fn post(&self, account: &Account, path: &str, body: Value) -> TestResponse {
        self.call(account, Method::POST, path, Some(body)).await
    }

    async fn submit(&self, account: &Account, change: Value) -> TestResponse {
        self.post(account, "/api/v1/submissions", change).await
    }

    async fn approve(&self, moderator: &Account, submission: &TestResponse) -> TestResponse {
        assert_eq!(
            submission.status,
            StatusCode::CREATED,
            "{}",
            submission.body
        );
        let id = text(&submission.body["data"]["id"]);
        let path = format!("/api/v1/review/submissions/{id}/approve");
        self.post(moderator, &path, json!({})).await
    }

    async fn public(&self, path: &str) -> TestResponse {
        get(self.app.clone(), path).await
    }
}

fn text(value: &Value) -> &str {
    value.as_str().expect("text")
}

fn noodles(photo: Option<&str>) -> Value {
    json!({
        "kind": "packaged",
        "category": "noodles-pasta",
        "name": "Masala Noodles",
        "brand": "Example",
        "quantity": "70 g",
        "barcode": "8901058000290",
        "ingredients": "Wheat flour, palm oil, salt",
        "nutrition": {
            "basis": "g",
            "amounts": { "energy": 427, "fat": 15.7, "saturated-fat": 7.3, "sodium": 1028.6 }
        },
        "serving": 70,
        "photoId": photo,
    })
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn publishes_reviewed_contributions(pool: PgPool) {
    let api = Api::start(pool).await;
    let admin = api.register("asha").await;
    let person = api.register("bala").await;
    let other = api.register("chitra").await;

    // A photo is private until its product is published.
    let mut picture = Cursor::new(Vec::new());
    RgbImage::new(40, 30)
        .write_to(&mut picture, ImageFormat::Png)
        .expect("encoded");
    let mut picture = picture.into_inner();
    // Larger than the 2 MB that the guard reads by default.
    picture.resize(3 * 1024 * 1024, 0);
    let upload = Request::post("/api/v1/photos")
        .header("authorization", format!("Bearer {}", person.token))
        .body(Body::from(picture))
        .expect("request");
    let uploaded = send(api.app.clone(), upload).await;
    assert_eq!(uploaded.status, StatusCode::CREATED, "{}", uploaded.body);
    let photo = text(&uploaded.body["data"]["id"]);
    let public_photo = format!("/api/v1/photos/{photo}");
    let preview = format!("{public_photo}/preview");
    assert_eq!(
        api.public(&public_photo).await.status,
        StatusCode::NOT_FOUND
    );
    for (account, expected) in [
        (&person, StatusCode::OK),
        (&admin, StatusCode::OK),
        (&other, StatusCode::NOT_FOUND),
    ] {
        let shown = api.call(account, Method::GET, &preview, None).await;
        assert_eq!(shown.status, expected);
    }

    let change = json!({ "type": "product", "details": noodles(Some(photo)) });
    let submitted = api.submit(&person, change).await;
    assert_eq!(submitted.body["data"]["status"], "pending");
    assert_eq!(submitted.body["data"]["author"]["name"], "bala");
    let own = format!(
        "/api/v1/submissions/{}",
        text(&submitted.body["data"]["id"])
    );
    let hidden = api.call(&other, Method::GET, &own, None).await;
    assert_eq!(hidden.status, StatusCode::NOT_FOUND);
    let refused = api.approve(&person, &submitted).await;
    assert_eq!(refused.status, StatusCode::FORBIDDEN);
    assert_eq!(api.public("/api/v1/products").await.body["total"], 0);

    let approved = api.approve(&admin, &submitted).await;
    assert_eq!(approved.status, StatusCode::OK, "{}", approved.body);
    let product = text(&approved.body["data"]["productId"]);
    assert_eq!(
        api.approve(&admin, &submitted).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    let shown = api.public(&public_photo).await;
    assert_eq!(shown.status, StatusCode::OK);
    assert_eq!(shown.headers["content-type"], "image/jpeg");

    // Only the source's own verdicts are counted, and only once published.
    let report = json!({ "type": "report", "report": {
        "productId": product,
        "kind": "test",
        "verdict": "negative",
        "title": "Lead above the limit in one batch",
        "summary": "The laboratory found more lead than allowed.",
        "publisher": "Example Food Authority",
        "testedBy": "Example Laboratory",
        "sample": "Batch 42",
        "url": "https://example.org/reports/42",
        "publishedOn": "2026-05-20",
    }});
    let reported = api.submit(&person, report).await;
    assert_eq!(reported.body["data"]["productName"], "Masala Noodles");
    let page = format!("/api/v1/products/{product}");
    let before = api.public(&page).await.body;
    assert_eq!(before["data"]["evidence"]["standing"], "untested");
    api.approve(&admin, &reported).await;
    let after = api.public(&page).await.body;
    assert_eq!(after["data"]["evidence"]["standing"], "failed");
    assert_eq!(after["data"]["reports"][0]["sample"], "Batch 42");
    let levels = after["data"]["guidance"]["levels"].as_array();
    assert!(levels.expect("levels").contains(&json!({
        "nutrient": "saturated-fat", "level": "high"
    })));
    let failed = api.public("/api/v1/products?tests=failed").await.body;
    assert_eq!(failed["items"][0]["id"], product);
    let feed = api.public("/api/v1/reports?verdict=negative").await.body;
    assert_eq!(feed["items"][0]["productName"], "Masala Noodles");
}

#[sqlx::test(migrations = false)]
#[ignore = "requires Postgres; see the local checks in CLAUDE.md"]
async fn matches_shop_pages_and_removes_what_is_wrong(pool: PgPool) {
    let api = Api::start(pool).await;
    let admin = api.register("asha").await;
    let person = api.register("bala").await;
    let trust = format!("/api/v1/contributors/{}/trust", person.id);
    let body = Some(json!({ "trusted": true }));
    let refused = api
        .call(&person, Method::PUT, &trust, body.clone())
        .await
        .status;
    assert_eq!(refused, StatusCode::FORBIDDEN);
    let trusted = api.call(&admin, Method::PUT, &trust, body).await.status;
    assert_eq!(trusted, StatusCode::NO_CONTENT);

    let change = json!({ "type": "product", "details": noodles(None) });
    let submitted = api.submit(&person, change).await.body;
    assert_eq!(submitted["data"]["status"], "approved");
    assert_eq!(submitted["data"]["automatic"], true);
    let product = text(&submitted["data"]["productId"]);

    let found = api.public("/api/v1/products/barcode/8901058000290").await;
    assert_eq!(found.body["data"]["id"], product);
    let search = api.public("/api/v1/products?query=masala%20nodles").await;
    assert_eq!(search.body["items"][0]["id"], product);

    let shop = "https://www.amazon.in/Example-Noodles/dp/B00EXAMPLE?tag=someone";
    let look = || async {
        api.post(&person, "/api/v1/listings/match", json!({ "url": shop }))
            .await
            .body
    };
    assert_eq!(look().await["data"]["confidence"], "none");
    let link = json!({ "type": "listing", "productId": product, "url": shop });
    assert_eq!(
        api.submit(&person, link).await.body["data"]["status"],
        "approved"
    );
    let matched = look().await;
    assert_eq!(matched["data"]["confidence"], "confirmed");
    assert_eq!(matched["data"]["products"][0]["id"], product);
    assert!(!text(&matched["data"]["url"]).contains("tag="));

    let hide = format!("/api/v1/review/products/{product}/hide");
    let reason = json!({ "reason": "Not sold any more" });
    let refused = api.post(&person, &hide, reason.clone()).await;
    assert_eq!(refused.status, StatusCode::FORBIDDEN);
    let hidden = api.post(&admin, &hide, reason).await;
    assert_eq!(hidden.status, StatusCode::NO_CONTENT);
    let gone = api.public(&format!("/api/v1/products/{product}")).await;
    assert_eq!(gone.status, StatusCode::NOT_FOUND);
    assert_eq!(look().await["data"]["confidence"], "none");

    let people = api.call(&admin, Method::GET, "/api/v1/contributors", None);
    let people = people.await.body;
    assert_eq!(people["items"][0]["person"]["name"], "bala");
    assert_eq!(people["items"][0]["approved"], 2);
}
