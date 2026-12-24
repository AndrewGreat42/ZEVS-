ALTER TABLE auth_tokens DROP COLUMN access_token_hash, DROP COLUMN access_expires_at;
ALTER TABLE auth_tokens ADD COLUMN revoked_at TIMESTAMPTZ;
ALTER TABLE auth_tokens RENAME TO refresh_sessions;
ALTER TABLE refresh_sessions RENAME COLUMN refresh_token_hash TO token_hash;
ALTER TABLE refresh_sessions RENAME COLUMN refresh_expires_at TO expires_at;
ALTER TABLE refresh_sessions RENAME CONSTRAINT auth_tokens_pkey TO refresh_sessions_pkey;
ALTER INDEX auth_tokens_refresh_expires_at_idx RENAME TO refresh_sessions_expires_at_idx;
