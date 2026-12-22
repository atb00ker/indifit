-- Typing errors in a search still find the product.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Uploaded photos, already cleaned. Not public until a product uses them.
CREATE TABLE photos (
  created_at timestamptz NOT NULL DEFAULT now(),
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid        REFERENCES auth.users (id) ON DELETE SET NULL,
  content    bytea       NOT NULL
);

CREATE INDEX photos_owner ON photos (owner_id, created_at);

-- `details` is the core's `Details`; the generated columns are the parts queries look at.
CREATE TABLE products (
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  corrected_at      timestamptz,
  hidden_at         timestamptz,
  source_updated_at timestamptz,
  revision          integer     NOT NULL DEFAULT 1,
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id          uuid        GENERATED ALWAYS AS ((details ->> 'photo_id')::uuid) STORED
                                REFERENCES photos (id),
  kind              text        NOT NULL GENERATED ALWAYS AS (details ->> 'kind') STORED,
  category          text        NOT NULL GENERATED ALWAYS AS (details ->> 'category') STORED,
  name              text        NOT NULL GENERATED ALWAYS AS (lower(details ->> 'name')) STORED,
  barcode           text        GENERATED ALWAYS AS (details ->> 'barcode') STORED,
  source            text        NOT NULL,
  source_reference  text,
  source_url        text,
  image_url         text,
  hidden_reason     text,
  search_text       text        NOT NULL,
  title_words       text[]      NOT NULL,
  details           jsonb       NOT NULL,
  UNIQUE (source, source_reference),
  CHECK ((hidden_at IS NULL) = (hidden_reason IS NULL))
);

CREATE UNIQUE INDEX products_barcode ON products (barcode) WHERE hidden_at IS NULL;
CREATE INDEX products_name ON products (name, id) WHERE hidden_at IS NULL;
CREATE INDEX products_category ON products (category) WHERE hidden_at IS NULL;
CREATE INDEX products_photo ON products (photo_id) WHERE photo_id IS NOT NULL;
CREATE INDEX products_search ON products USING gin (search_text gin_trgm_ops);
CREATE INDEX products_title ON products USING gin (title_words);

-- Every version a change replaced.
CREATE TABLE product_revisions (
  replaced_at timestamptz NOT NULL DEFAULT now(),
  revision    integer     NOT NULL,
  product_id  uuid        NOT NULL REFERENCES products (id),
  photo_id    uuid        GENERATED ALWAYS AS ((details ->> 'photo_id')::uuid) STORED
                          REFERENCES photos (id),
  reason      text        NOT NULL,
  details     jsonb       NOT NULL,
  PRIMARY KEY (product_id, revision)
);

CREATE INDEX product_revisions_photo ON product_revisions (photo_id) WHERE photo_id IS NOT NULL;

-- `draft` is the core's `ReportDraft`.
CREATE TABLE reports (
  created_at       timestamptz NOT NULL DEFAULT now(),
  retracted_at     timestamptz,
  published_on     date        NOT NULL,
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id       uuid        NOT NULL REFERENCES products (id),
  kind             text        NOT NULL GENERATED ALWAYS AS (draft ->> 'kind') STORED,
  verdict          text        NOT NULL GENERATED ALWAYS AS (draft ->> 'verdict') STORED,
  url              text        NOT NULL GENERATED ALWAYS AS (draft ->> 'url') STORED,
  outdated_reason  text,
  retracted_reason text,
  draft            jsonb       NOT NULL,
  UNIQUE (product_id, url),
  CHECK ((retracted_at IS NULL) = (retracted_reason IS NULL))
);

CREATE INDEX reports_latest ON reports (published_on DESC, id) WHERE retracted_at IS NULL;

-- Pages of products in shops.
CREATE TABLE listings (
  created_at timestamptz NOT NULL DEFAULT now(),
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid        NOT NULL REFERENCES products (id),
  retailer   text        NOT NULL,
  key        text        NOT NULL,
  url        text        NOT NULL,
  UNIQUE (retailer, key)
);

CREATE INDEX listings_product ON listings (product_id);

-- What people submit, with the decision. `change` is the core's `Change`.
CREATE TABLE submissions (
  created_at  timestamptz NOT NULL DEFAULT now(),
  decided_at  timestamptz,
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id   uuid        REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewer_id uuid        REFERENCES auth.users (id) ON DELETE SET NULL,
  product_id  uuid        REFERENCES products (id),
  automatic   boolean     NOT NULL DEFAULT false,
  status      text        NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  note        text,
  change      jsonb       NOT NULL,
  CHECK ((status = 'pending') = (decided_at IS NULL))
);

CREATE INDEX submissions_author ON submissions (author_id, created_at);
CREATE INDEX submissions_status ON submissions (status, created_at);

-- People whose changes are published without a review.
CREATE TABLE trusted_contributors (
  granted_at timestamptz NOT NULL DEFAULT now(),
  user_id    uuid        PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  granted_by uuid        REFERENCES auth.users (id) ON DELETE SET NULL
);
