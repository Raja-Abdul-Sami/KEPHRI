
BEGIN;

-- =========================================================
-- 1. ORGANIZATIONS
-- =========================================================

CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_organizations_name UNIQUE (name)
);

-- =========================================================
-- 2. ROLES
-- =========================================================

CREATE TABLE IF NOT EXISTS roles (
    id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_name VARCHAR(40) NOT NULL UNIQUE,
    description TEXT
);

INSERT INTO roles (role_name, description)
VALUES
    ('system_admin', 'Platform-wide administrator'),
    ('org_admin', 'Organization administrator'),
    ('issuer', 'Authorized document issuer'),
    ('verifier', 'Document verification user'),
    ('auditor', 'Read-only audit access')
ON CONFLICT (role_name) DO NOTHING;

-- =========================================================
-- 3. USERS
-- =========================================================

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id)
        ON DELETE RESTRICT,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_users_organization
ON users (organization_id);

-- =========================================================
-- 4. USER ROLE ASSIGNMENTS
-- =========================================================

CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID NOT NULL REFERENCES users(id)
        ON DELETE CASCADE,
    role_id SMALLINT NOT NULL REFERENCES roles(id)
        ON DELETE RESTRICT,
    assigned_by UUID REFERENCES users(id)
        ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role
ON user_roles (role_id);

-- =========================================================
-- 5. DOCUMENT REGISTRY
-- =========================================================

CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL REFERENCES organizations(id)
        ON DELETE RESTRICT,

    issuer_id UUID NOT NULL REFERENCES users(id)
        ON DELETE RESTRICT,

    title VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),

    -- Random server-side storage identifier.
    -- Never store the actual document on the blockchain.
    storage_key VARCHAR(255) NOT NULL UNIQUE,

    sha256_hash VARCHAR(64) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'REGISTERED'
        CHECK (status IN ('REGISTERED', 'REVOKED')),

    blockchain_chain_id BIGINT,
    blockchain_tx_hash VARCHAR(66),
    blockchain_contract_address VARCHAR(42),
    blockchain_block_number BIGINT,

    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES users(id)
        ON DELETE RESTRICT,
    revocation_reason TEXT,

    CONSTRAINT chk_document_sha256
        CHECK (sha256_hash ~ '^[0-9a-f]{64}$'),

    CONSTRAINT chk_document_revocation
        CHECK (
            (status = 'REGISTERED'
                AND revoked_at IS NULL
                AND revoked_by IS NULL)
            OR
            (status = 'REVOKED'
                AND revoked_at IS NOT NULL
                AND revoked_by IS NOT NULL)
        ),

    CONSTRAINT chk_blockchain_block
        CHECK (
            blockchain_block_number IS NULL
            OR blockchain_block_number >= 0
        ),

    CONSTRAINT uq_organization_document_hash
        UNIQUE (organization_id, sha256_hash)
);

CREATE INDEX IF NOT EXISTS idx_documents_organization
ON documents (organization_id);

CREATE INDEX IF NOT EXISTS idx_documents_issuer
ON documents (issuer_id);

CREATE INDEX IF NOT EXISTS idx_documents_registered_at
ON documents (registered_at DESC);

CREATE INDEX IF NOT EXISTS idx_documents_status
ON documents (status);

CREATE INDEX IF NOT EXISTS idx_documents_hash
ON documents (sha256_hash);

-- =========================================================
-- 6. BLOCKCHAIN TRANSACTION HISTORY
-- =========================================================

CREATE TABLE IF NOT EXISTS blockchain_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    document_id UUID NOT NULL REFERENCES documents(id)
        ON DELETE RESTRICT,

    transaction_type VARCHAR(20) NOT NULL
        CHECK (transaction_type IN ('REGISTER', 'REVOKE')),

    chain_id BIGINT NOT NULL,
    transaction_hash VARCHAR(66) UNIQUE,
    contract_address VARCHAR(42) NOT NULL,
    block_number BIGINT,

    transaction_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (
            transaction_status IN (
                'PENDING',
                'CONFIRMED',
                'FAILED'
            )
        ),

    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ,

    CONSTRAINT chk_transaction_block
        CHECK (block_number IS NULL OR block_number >= 0)
);

CREATE INDEX IF NOT EXISTS idx_blockchain_document
ON blockchain_transactions (document_id);

CREATE INDEX IF NOT EXISTS idx_blockchain_status
ON blockchain_transactions (transaction_status);

-- =========================================================
-- 7. DOCUMENT VERIFICATION HISTORY
-- =========================================================

CREATE TABLE IF NOT EXISTS verification_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    document_id UUID REFERENCES documents(id)
        ON DELETE SET NULL,

    organization_id UUID REFERENCES organizations(id)
        ON DELETE SET NULL,

    verified_by UUID REFERENCES users(id)
        ON DELETE SET NULL,

    submitted_hash VARCHAR(64) NOT NULL,

    verification_result VARCHAR(20) NOT NULL
        CHECK (
            verification_result IN (
                'MATCH',
                'MISMATCH',
                'NOT_FOUND',
                'REVOKED',
                'ERROR'
            )
        ),

    verification_source VARCHAR(30) NOT NULL DEFAULT 'WEB',
    client_ip INET,
    details JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_verification_hash
        CHECK (submitted_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_verification_document
ON verification_logs (document_id);

CREATE INDEX IF NOT EXISTS idx_verification_created
ON verification_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_verification_result
ON verification_logs (verification_result);

CREATE INDEX IF NOT EXISTS idx_verification_details
ON verification_logs USING GIN (details);

-- =========================================================
-- 8. AUDIT LOGS
-- =========================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    organization_id UUID REFERENCES organizations(id)
        ON DELETE SET NULL,

    actor_id UUID REFERENCES users(id)
        ON DELETE SET NULL,

    action VARCHAR(60) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id UUID,

    details JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_organization
ON audit_logs (organization_id);

CREATE INDEX IF NOT EXISTS idx_audit_actor
ON audit_logs (actor_id);

CREATE INDEX IF NOT EXISTS idx_audit_created
ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_details
ON audit_logs USING GIN (details);

-- =========================================================
-- 9. AUTOMATIC UPDATED_AT TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION fn_update_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION fn_update_timestamp();

-- =========================================================
-- 10. AUTOMATIC DOCUMENT AUDIT TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION fn_audit_document_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_actor UUID;
    v_action VARCHAR(60);
    v_document_id UUID;
    v_organization_id UUID;
    v_details JSONB;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_document_id := NEW.id;
        v_organization_id := NEW.organization_id;
        v_actor := NEW.issuer_id;
        v_action := 'DOCUMENT_REGISTERED';

        v_details := jsonb_build_object(
            'title', NEW.title,
            'sha256_hash', NEW.sha256_hash,
            'status', NEW.status
        );

    ELSE
        v_document_id := NEW.id;
        v_organization_id := NEW.organization_id;

        v_actor := COALESCE(
            NULLIF(
                current_setting('app.user_id', TRUE),
                ''
            )::UUID,
            NEW.issuer_id
        );

        IF OLD.status <> NEW.status
           AND NEW.status = 'REVOKED' THEN
            v_action := 'DOCUMENT_REVOKED';
        ELSE
            v_action := 'DOCUMENT_UPDATED';
        END IF;

        v_details := jsonb_build_object(
            'old_status', OLD.status,
            'new_status', NEW.status,
            'sha256_hash', NEW.sha256_hash
        );
    END IF;

    INSERT INTO audit_logs (
        organization_id,
        actor_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        v_organization_id,
        v_actor,
        v_action,
        'DOCUMENT',
        v_document_id,
        v_details
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_documents_audit ON documents;

CREATE TRIGGER trg_documents_audit
AFTER INSERT OR UPDATE ON documents
FOR EACH ROW
EXECUTE FUNCTION fn_audit_document_changes();

-- =========================================================
-- 11. PROTECT AUDIT LOGS AGAINST NORMAL MODIFICATIONS
-- =========================================================

CREATE OR REPLACE FUNCTION fn_prevent_audit_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'Audit records cannot be updated or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_immutable ON audit_logs;

CREATE TRIGGER trg_audit_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION fn_prevent_audit_modification();

-- =========================================================
-- 12. DOCUMENT REGISTRY VIEW
-- =========================================================

CREATE OR REPLACE VIEW v_document_registry AS
SELECT
    d.id AS document_id,
    d.title,
    d.original_filename,
    d.sha256_hash,
    d.status,
    d.registered_at,
    d.blockchain_tx_hash,
    d.blockchain_block_number,
    o.name AS organization_name,
    u.full_name AS issuer_name,
    u.email AS issuer_email
FROM documents d
JOIN organizations o
    ON o.id = d.organization_id
JOIN users u
    ON u.id = d.issuer_id;

-- =========================================================
-- 13. VERIFICATION SUMMARY VIEW
-- =========================================================

CREATE OR REPLACE VIEW v_verification_summary AS
SELECT
    d.id AS document_id,
    d.title,
    d.sha256_hash,
    COUNT(v.id) AS total_verifications,

    COUNT(v.id) FILTER (
        WHERE v.verification_result = 'MATCH'
    ) AS successful_verifications,

    COUNT(v.id) FILTER (
        WHERE v.verification_result = 'MISMATCH'
    ) AS failed_match_attempts,

    COUNT(v.id) FILTER (
        WHERE v.verification_result = 'REVOKED'
    ) AS revoked_attempts

FROM documents d
LEFT JOIN verification_logs v
    ON v.document_id = d.id
GROUP BY d.id, d.title, d.sha256_hash;

-- =========================================================
-- 14. ORGANIZATION STATISTICS MATERIALIZED VIEW
-- =========================================================

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_organization_stats AS
SELECT
    o.id AS organization_id,
    o.name AS organization_name,

    COUNT(d.id) AS total_documents,

    COUNT(d.id) FILTER (
        WHERE d.status = 'REGISTERED'
    ) AS active_documents,

    COUNT(d.id) FILTER (
        WHERE d.status = 'REVOKED'
    ) AS revoked_documents,

    MAX(d.registered_at) AS latest_registration

FROM organizations o
LEFT JOIN documents d
    ON d.organization_id = o.id
GROUP BY o.id, o.name;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_org_stats_id
ON mv_organization_stats (organization_id);

-- =========================================================
-- 15. STORED FUNCTION FOR DOCUMENT LOOKUP
-- =========================================================

CREATE OR REPLACE FUNCTION fn_find_document_by_hash(
    p_sha256_hash VARCHAR(64)
)
RETURNS TABLE (
    document_id UUID,
    document_title VARCHAR(255),
    document_status VARCHAR(20),
    registered_at TIMESTAMPTZ,
    organization_name VARCHAR(150)
)
LANGUAGE SQL
STABLE
AS $$
    SELECT
        d.id,
        d.title,
        d.status,
        d.registered_at,
        o.name
    FROM documents d
    JOIN organizations o
        ON o.id = d.organization_id
    WHERE d.sha256_hash = LOWER(p_sha256_hash)
    ORDER BY d.registered_at DESC;
$$;

-- =========================================================
-- 16. MATERIALIZED VIEW REFRESH FUNCTION
-- =========================================================

CREATE OR REPLACE FUNCTION fn_refresh_organization_stats()
RETURNS VOID
LANGUAGE SQL
AS $$
    REFRESH MATERIALIZED VIEW mv_organization_stats;
$$;

COMMIT;
