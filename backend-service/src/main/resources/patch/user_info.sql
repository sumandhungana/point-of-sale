-- User Info Table Patch (includes Own KhataBook-only scoping support)
CREATE TABLE IF NOT EXISTS user_info (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_name          VARCHAR(255),
    user_id            VARCHAR(255) CONSTRAINT uk_users_user_id UNIQUE,
    password           VARCHAR(255),
    phone_number       VARCHAR(255),
    email              VARCHAR(255) CONSTRAINT uk_users_email UNIQUE,
    enable             BOOLEAN DEFAULT TRUE,
    own_khatabook_only BOOLEAN NOT NULL DEFAULT FALSE,
    permission         TEXT,
    role               VARCHAR(255),
    created_at         TIMESTAMP,
    updated_at         TIMESTAMP,
    created_by         VARCHAR(255),
    updated_by         VARCHAR(255)
);

-- Add own_khatabook_only column on existing deployments
ALTER TABLE IF EXISTS user_info
    ADD COLUMN IF NOT EXISTS own_khatabook_only BOOLEAN DEFAULT FALSE;

-- Backfill NULL values and enforce safe defaults
UPDATE user_info
SET own_khatabook_only = FALSE
WHERE own_khatabook_only IS NULL;

ALTER TABLE IF EXISTS user_info
    ALTER COLUMN own_khatabook_only SET DEFAULT FALSE;

ALTER TABLE IF EXISTS user_info
    ALTER COLUMN enable SET DEFAULT TRUE;

-- Ensure lookup indexes exist
CREATE INDEX IF NOT EXISTS idx_user_info_user_name ON user_info (user_name);
CREATE INDEX IF NOT EXISTS idx_user_info_role ON user_info (role);
CREATE INDEX IF NOT EXISTS idx_user_info_own_khatabook_only ON user_info (own_khatabook_only);

-- Ensure unique constraints exist if table pre-dated member.sql
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_users_user_id'
    ) THEN
        ALTER TABLE user_info ADD CONSTRAINT uk_users_user_id UNIQUE (user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_users_email'
    ) THEN
        ALTER TABLE user_info ADD CONSTRAINT uk_users_email UNIQUE (email);
    END IF;
END $$;
