-- ============================================================================
-- VOLT.FIT — V1: Schema Inicial (PostgreSQL 16 / Hibernate 6)
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
                                     id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    email       VARCHAR(255) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    role        VARCHAR(20)  NOT NULL CHECK (role IN ('USER', 'ADMIN')),
    goal        VARCHAR(120),
    weekly_goal INTEGER      NOT NULL DEFAULT 4,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS account_requests (
                                                id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name             VARCHAR(255) NOT NULL,
    email            VARCHAR(255) NOT NULL,
    password_hash    VARCHAR(255) NOT NULL,
    goal             VARCHAR(120) NOT NULL,
    status           VARCHAR(20)  NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    requested_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    reviewed_at      TIMESTAMPTZ,
    reviewed_by      VARCHAR(255),
    rejection_reason VARCHAR(500)
    );

CREATE TABLE IF NOT EXISTS app_notifications (
                                                 id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_role     VARCHAR(20)  NOT NULL CHECK (recipient_role IN ('USER', 'ADMIN')),
    title              VARCHAR(255) NOT NULL,
    message            VARCHAR(500) NOT NULL,
    related_request_id UUID,
    read               BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS routines (
                                        id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id   UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name      VARCHAR(255) NOT NULL,
    split_tag VARCHAR(80),
    exercises JSONB        NOT NULL
    );

CREATE TABLE IF NOT EXISTS workout_sessions (
                                                id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID             NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    routine_id   UUID,
    routine_name VARCHAR(255)     NOT NULL,
    date         DATE             NOT NULL,
    duration_min INTEGER          NOT NULL DEFAULT 0,
    total_volume DOUBLE PRECISION NOT NULL DEFAULT 0,
    exercises    JSONB            NOT NULL
    );

CREATE TABLE IF NOT EXISTS body_metrics (
                                            id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id   UUID             NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date      DATE             NOT NULL,
    weight_kg DOUBLE PRECISION NOT NULL,
    waist_cm  DOUBLE PRECISION,
    arm_cm    DOUBLE PRECISION,
    chest_cm  DOUBLE PRECISION
    );

CREATE TABLE IF NOT EXISTS mail_settings (
                                             id                 BIGINT PRIMARY KEY,
                                             enabled            BOOLEAN      NOT NULL DEFAULT FALSE,
                                             notification_email VARCHAR(500),
    smtp_host          VARCHAR(255),
    smtp_port          INTEGER      NOT NULL DEFAULT 587,
    smtp_username      VARCHAR(255),
    smtp_password      VARCHAR(255),
    from_address       VARCHAR(255),
    smtp_auth          BOOLEAN      NOT NULL DEFAULT TRUE,
    starttls           BOOLEAN      NOT NULL DEFAULT TRUE,
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );

CREATE INDEX IF NOT EXISTS idx_account_requests_email ON account_requests (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_app_notifications_role_read ON app_notifications (recipient_role, read);
CREATE INDEX IF NOT EXISTS idx_routines_user ON routines (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON workout_sessions (user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_user_date ON body_metrics (user_id, date DESC);