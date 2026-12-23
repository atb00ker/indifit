//! CORS for the Android app, the only client whose pages do not come from the server's own address.

use axum::http::{HeaderValue, Method};
use tower_http::cors::{AllowHeaders, CorsLayer};

use crate::request_id::REQUEST_ID_HEADER;

/// Where Tauri serves the pages of an Android app. No website can have this address.
const APP: HeaderValue = HeaderValue::from_static("http://tauri.localhost");

pub fn cors() -> CorsLayer {
    CorsLayer::new()
        .allow_origin(APP)
        .allow_methods([
            Method::GET,
            Method::HEAD,
            Method::PUT,
            Method::POST,
            Method::DELETE,
            Method::PATCH,
        ])
        .allow_headers(AllowHeaders::mirror_request())
        .expose_headers([REQUEST_ID_HEADER])
}

#[cfg(test)]
mod tests {
    use axum::Router;
    use axum::body::Body;
    use axum::http::{Request, header};
    use axum::routing::get;
    use tower::ServiceExt;

    use super::*;

    #[tokio::test]
    async fn answers_a_browser_that_only_the_app_may_read() {
        let app = Router::new().route("/", get(|| async {})).layer(cors());
        let request = Request::builder()
            .header(header::ORIGIN, "https://example.com")
            .body(Body::empty())
            .expect("request");
        let response = app.oneshot(request).await.expect("response");
        assert_eq!(
            response.headers()[header::ACCESS_CONTROL_ALLOW_ORIGIN],
            "http://tauri.localhost"
        );
    }
}
