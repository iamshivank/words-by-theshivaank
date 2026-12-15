-- Only the digest is persisted. Any account change that increments token_version
-- also invalidates every outstanding link.
CREATE TABLE password_reset (
    token_hash    bytea PRIMARY KEY,
    token_version integer NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    expires_at    timestamptz NOT NULL DEFAULT now() + interval '15 minutes'
);
