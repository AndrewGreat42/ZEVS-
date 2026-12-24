CREATE TABLE auth_tokens (
    refresh_token_hash CHAR(64) PRIMARY KEY,
    access_token_hash CHAR(64) NOT NULL UNIQUE,
    username VARCHAR(254) NOT NULL,
    access_expires_at TIMESTAMPTZ NOT NULL,
    refresh_expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX auth_tokens_refresh_expires_at_idx ON auth_tokens (refresh_expires_at);
