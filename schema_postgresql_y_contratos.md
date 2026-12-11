# 03 — PostgreSQL Schema DDL y Contratos de Dominio

## 1. Modelo de Caja Simple e Invariantes Contables

El sistema abandona la contabilidad de doble partida y el saldo a favor, operando sobre **4 entidades financieras simples y auditables** en pesos argentinos enteros (`ARS`, `BIGINT`):

| Entidad | Rol en la Caja | Invariante Principal |
| :--- | :--- | :--- |
| `player_charges` | Obligaciones emitidas a jugadores (`MONTHLY_3T`, `EXTRA_INSTALLMENT`, `EXTRA_ONE_OFF`). | Nunca puede pasar a `VOIDED` si tiene imputaciones de pagos `ACTIVE`. |
| `payments` | Ingresos reales confirmados (`BANK_TRANSFER` tras aprobar comprobante, o `CASH` excepcional cargado por admin). | Todo pago `ACTIVE` debe tener el 100% de su monto imputado al confirmar la transacción (`COMMIT`). |
| `payment_allocations` | Puente `N:M` que asigna el monto de un pago a uno o más cargos abiertos del mismo jugador. | La suma de imputaciones activas de un cargo nunca supera `player_charges.amount_ars` (cero saldo a favor). |
| `team_expenses` | Egresos operativos y devoluciones a jugadores (`TERCER_TIEMPO`, `MATERIALS`, `EVENT`, `REIMBURSEMENT`, `OTHER`). | Los reintegros de gastos se pagan desde caja; nunca se compensan contra cuotas. |

### Fórmulas Derivadas (Sin Estado Duplicado)
* **Saldo pendiente de un cargo (`ACTIVE`):** `charge.amount_ars - COALESCE(SUM(pa.amount_ars), 0)` filtrando `payments.status = 'ACTIVE'`.
* **Deuda exigible del jugador:** suma de saldos pendientes de todos sus cargos `ACTIVE`.
* **Morosidad (`isDelinquent`):** `true` si existe al menos un cargo `ACTIVE` con `due_date < CURRENT_DATE` y saldo pendiente `> 0`.
* **Saldo de caja del plantel (`TeamCashboxSummary`):**
  * **Saldo Banco:** `SUM(payments.amount_ars WHERE status = 'ACTIVE' AND method = 'BANK_TRANSFER') - SUM(team_expenses.amount_ars WHERE status = 'ACTIVE' AND method = 'BANK_TRANSFER')`
  * **Saldo Efectivo:** `SUM(payments.amount_ars WHERE status = 'ACTIVE' AND method = 'CASH') - SUM(team_expenses.amount_ars WHERE status = 'ACTIVE' AND method = 'CASH')`

---

## 2. PostgreSQL Schema DDL

```sql
-- ============================================================================
-- 1. CORE TENANCY, BANK ACCOUNTS, CATEGORIES, IDENTITY & ROSTER
-- ============================================================================

CREATE TABLE teams (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    currency    CHAR(3) NOT NULL DEFAULT 'ARS' CHECK (currency = 'ARS'),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE team_bank_accounts (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL REFERENCES teams(id),
    label       TEXT NOT NULL,
    cbu_cvu     CHAR(22) NOT NULL CHECK (cbu_cvu ~ '^[0-9]{22}$'),
    alias       TEXT,
    holder_cuit CHAR(11) NOT NULL CHECK (holder_cuit ~ '^[0-9]{11}$'),
    holder_name TEXT NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (team_id, id),
    UNIQUE (team_id, cbu_cvu)
);

CREATE UNIQUE INDEX uq_team_bank_accounts_alias
    ON team_bank_accounts (team_id, lower(alias))
    WHERE alias IS NOT NULL AND is_active = true;

CREATE TABLE team_categories (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL REFERENCES teams(id),
    name        TEXT NOT NULL,
    sort_order  SMALLINT NOT NULL DEFAULT 0,
    is_active   BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (team_id, id),
    UNIQUE (team_id, name)
);

CREATE TABLE users (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name       TEXT NOT NULL,
    email           TEXT UNIQUE,
    phone_e164      TEXT NOT NULL UNIQUE CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
    password_hash   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE team_memberships (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL REFERENCES teams(id),
    user_id     BIGINT NOT NULL REFERENCES users(id),
    role        TEXT NOT NULL CHECK (role IN ('ADMIN', 'PLAYER')),
    is_active   BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (team_id, user_id),
    UNIQUE (team_id, id)
);

-- Enforce at most 3 active ADMIN memberships per team
CREATE OR REPLACE FUNCTION enforce_max_three_admins()
RETURNS TRIGGER AS $$
DECLARE
    v_admin_count BIGINT;
BEGIN
    IF NEW.role = 'ADMIN' AND NEW.is_active = true THEN
        PERFORM 1 FROM teams WHERE id = NEW.team_id FOR UPDATE;

        SELECT COUNT(*)
        INTO v_admin_count
        FROM team_memberships
        WHERE team_id = NEW.team_id
          AND role = 'ADMIN'
          AND is_active = true
          AND id IS DISTINCT FROM NEW.id;

        IF v_admin_count >= 3 THEN
            RAISE EXCEPTION 'Team % already has the maximum of 3 active ADMIN users', NEW.team_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_max_three_admins
    BEFORE INSERT OR UPDATE OF role, is_active, team_id ON team_memberships
    FOR EACH ROW
    EXECUTE FUNCTION enforce_max_three_admins();

CREATE TABLE players (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL REFERENCES teams(id),
    user_id     BIGINT NOT NULL REFERENCES users(id),
    is_active   BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (team_id, id),
    UNIQUE (team_id, user_id),
    FOREIGN KEY (team_id, user_id) REFERENCES team_memberships(team_id, user_id)
);

CREATE TABLE seasons (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL REFERENCES teams(id),
    year        SMALLINT NOT NULL CHECK (year BETWEEN 2020 AND 2100),
    name        TEXT NOT NULL,
    starts_on   DATE NOT NULL,
    ends_on     DATE NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (ends_on >= starts_on),
    UNIQUE (team_id, year),
    UNIQUE (team_id, id)
);

CREATE TABLE season_memberships (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL,
    season_id   BIGINT NOT NULL,
    player_id   BIGINT NOT NULL,
    category_id BIGINT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    joined_on   DATE NOT NULL,
    left_on     DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (left_on IS NULL OR left_on >= joined_on),
    CHECK ((status = 'ACTIVE' AND left_on IS NULL) OR status = 'INACTIVE'),
    UNIQUE (team_id, season_id, player_id),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, season_id) REFERENCES seasons(team_id, id),
    FOREIGN KEY (team_id, player_id) REFERENCES players(team_id, id),
    FOREIGN KEY (team_id, category_id) REFERENCES team_categories(team_id, id)
);

-- ============================================================================
-- 2. BILLING & PLAYER CHARGES
-- ============================================================================

CREATE TABLE billing_series (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id     BIGINT NOT NULL,
    season_id   BIGINT NOT NULL,
    kind        TEXT NOT NULL CHECK (kind IN ('MONTHLY_3T', 'EXTRA_INSTALLMENT', 'EXTRA_ONE_OFF')),
    name        TEXT NOT NULL,
    start_month SMALLINT CHECK (start_month BETWEEN 1 AND 12),
    end_month   SMALLINT CHECK (end_month BETWEEN 1 AND 12),
    created_by  BIGINT NOT NULL REFERENCES users(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        (kind = 'EXTRA_ONE_OFF' AND start_month IS NULL AND end_month IS NULL)
        OR (
            kind IN ('MONTHLY_3T', 'EXTRA_INSTALLMENT')
            AND start_month IS NOT NULL
            AND end_month IS NOT NULL
            AND end_month >= start_month
        )
    ),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, season_id) REFERENCES seasons(team_id, id)
);

CREATE TABLE billing_items (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id         BIGINT NOT NULL,
    season_id       BIGINT NOT NULL,
    series_id       BIGINT,
    kind            TEXT NOT NULL CHECK (kind IN ('MONTHLY_3T', 'EXTRA_INSTALLMENT', 'EXTRA_ONE_OFF')),
    title           TEXT NOT NULL,
    billing_month   SMALLINT CHECK (billing_month BETWEEN 1 AND 12),
    period_start    DATE NOT NULL,
    period_end      DATE NOT NULL,
    due_date        DATE NOT NULL,
    amount_ars      BIGINT NOT NULL CHECK (amount_ars > 0),
    target_scope    TEXT NOT NULL CHECK (target_scope IN ('ACTIVE_ROSTER', 'SELECTED_PLAYERS')),
    created_by      BIGINT NOT NULL REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (period_end >= period_start),
    CHECK (
        (kind IN ('MONTHLY_3T', 'EXTRA_INSTALLMENT') AND billing_month BETWEEN 1 AND 12 AND target_scope = 'ACTIVE_ROSTER')
        OR (kind = 'EXTRA_ONE_OFF' AND target_scope = 'SELECTED_PLAYERS')
    ),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, season_id) REFERENCES seasons(team_id, id),
    FOREIGN KEY (team_id, series_id) REFERENCES billing_series(team_id, id)
);

-- Prevents duplicate MONTHLY_3T item for the same season and month
CREATE UNIQUE INDEX uq_billing_items_monthly_3t
    ON billing_items (team_id, season_id, billing_month)
    WHERE kind = 'MONTHLY_3T';

CREATE TABLE player_charges (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id         BIGINT NOT NULL,
    season_id       BIGINT NOT NULL,
    billing_item_id BIGINT NOT NULL,
    player_id       BIGINT NOT NULL,
    amount_ars      BIGINT NOT NULL CHECK (amount_ars > 0),
    due_date        DATE NOT NULL,
    status          TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'VOIDED')),
    voided_at       TIMESTAMPTZ,
    voided_by       BIGINT REFERENCES users(id),
    void_reason     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        (status = 'ACTIVE' AND voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
        OR (status = 'VOIDED' AND voided_at IS NOT NULL AND voided_by IS NOT NULL)
    ),
    UNIQUE (team_id, billing_item_id, player_id),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, season_id) REFERENCES seasons(team_id, id),
    FOREIGN KEY (team_id, billing_item_id) REFERENCES billing_items(team_id, id),
    FOREIGN KEY (team_id, player_id) REFERENCES players(team_id, id)
);

-- Supports open-charge lookup and derived delinquency queries
CREATE INDEX idx_player_charges_open_lookup
    ON player_charges (team_id, player_id, due_date ASC, created_at ASC, id ASC)
    WHERE status = 'ACTIVE';

-- ============================================================================
-- 3. WAHA INTAKE, OCR VALIDATION & PAYMENT SUBMISSIONS
-- ============================================================================

CREATE TABLE whatsapp_channels (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id             BIGINT NOT NULL UNIQUE REFERENCES teams(id),
    waha_session_name   TEXT NOT NULL UNIQUE,
    display_phone_e164  TEXT NOT NULL UNIQUE CHECK (display_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
    session_status      TEXT NOT NULL DEFAULT 'SCAN_QR_REQUIRED'
                        CHECK (session_status IN ('CONNECTED', 'SCAN_QR_REQUIRED', 'DISCONNECTED')),
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (team_id, id)
);

CREATE TABLE whatsapp_inbox (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id         BIGINT NOT NULL,
    channel_id      BIGINT NOT NULL,
    waha_event_id   TEXT NOT NULL,
    event_type      TEXT NOT NULL CHECK (event_type IN ('MESSAGE', 'REACTION')),
    waha_message_id TEXT NOT NULL,
    from_phone_e164 TEXT NOT NULL,
    payload_json    JSONB NOT NULL,
    status          TEXT NOT NULL DEFAULT 'RECEIVED'
                    CHECK (status IN ('RECEIVED', 'PROCESSED', 'FAILED', 'IGNORED')),
    received_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ,
    UNIQUE (channel_id, waha_event_id),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, channel_id) REFERENCES whatsapp_channels(team_id, id)
);

CREATE TABLE payment_submissions (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id                 BIGINT NOT NULL,
    player_id               BIGINT NOT NULL,
    source                  TEXT NOT NULL CHECK (source IN ('WHATSAPP', 'WEB')),
    inbox_message_id        BIGINT,
    media_storage_key       TEXT NOT NULL,
    media_sha256            CHAR(64) NOT NULL,
    ocr_status              TEXT NOT NULL DEFAULT 'PENDING'
                            CHECK (ocr_status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'SKIPPED')),
    ocr_amount_ars          BIGINT CHECK (ocr_amount_ars > 0),
    ocr_transfer_date       DATE,
    ocr_operation_number    TEXT,
    ocr_recipient_cbu_cvu   CHAR(22),
    ocr_recipient_alias     TEXT,
    ocr_recipient_cuit      CHAR(11),
    ocr_payer_cuit          CHAR(11),
    ocr_payer_name          TEXT,
    ocr_raw_json            JSONB,
    recipient_validated     BOOLEAN NOT NULL DEFAULT false,
    matched_bank_account_id BIGINT,
    has_duplicate_warning   BOOLEAN NOT NULL DEFAULT false,
    has_overpayment_warning BOOLEAN NOT NULL DEFAULT false,
    allocation_status       TEXT NOT NULL DEFAULT 'UNRESOLVED'
                            CHECK (allocation_status IN (
                                'UNRESOLVED',
                                'AUTO_MATCHED',
                                'PLAYER_SELECTED',
                                'UNRESOLVED_TIMEOUT',
                                'ADMIN_ASSIGNED'
                            )),
    selection_deadline_at   TIMESTAMPTZ,
    fast_approval_eligible  BOOLEAN NOT NULL DEFAULT false,
    approved_amount_ars     BIGINT CHECK (approved_amount_ars > 0),
    status                  TEXT NOT NULL DEFAULT 'PROCESSING_OCR'
                            CHECK (status IN (
                                'PROCESSING_OCR',
                                'PENDING_PLAYER_SELECTION',
                                'PENDING_APPROVAL',
                                'APPROVED',
                                'REJECTED',
                                'AUTO_REJECTED'
                            )),
    auto_reject_reason      TEXT CHECK (auto_reject_reason IN ('WRONG_RECIPIENT', 'DUPLICATE_RECEIPT')),
    reviewed_by             BIGINT REFERENCES users(id),
    reviewed_at             TIMESTAMPTZ,
    approval_channel        TEXT CHECK (approval_channel IN ('WEB', 'WHATSAPP_REACTION')),
    rejection_reason        TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        fast_approval_eligible = false
        OR (
            ocr_status = 'SUCCEEDED'
            AND ocr_amount_ars IS NOT NULL
            AND recipient_validated = true
            AND has_duplicate_warning = false
            AND has_overpayment_warning = false
            AND allocation_status IN ('AUTO_MATCHED', 'PLAYER_SELECTED')
        )
    ),
    CHECK (
        (
            status IN ('PROCESSING_OCR', 'PENDING_PLAYER_SELECTION', 'PENDING_APPROVAL')
            AND approved_amount_ars IS NULL
            AND reviewed_by IS NULL
            AND reviewed_at IS NULL
            AND approval_channel IS NULL
            AND auto_reject_reason IS NULL
        )
        OR (
            status = 'APPROVED'
            AND approved_amount_ars IS NOT NULL
            AND reviewed_by IS NOT NULL
            AND reviewed_at IS NOT NULL
            AND approval_channel IS NOT NULL
            AND auto_reject_reason IS NULL
        )
        OR (
            status = 'REJECTED'
            AND approved_amount_ars IS NULL
            AND reviewed_by IS NOT NULL
            AND reviewed_at IS NOT NULL
            AND approval_channel IS NULL
            AND auto_reject_reason IS NULL
        )
        OR (
            status = 'AUTO_REJECTED'
            AND approved_amount_ars IS NULL
            AND reviewed_by IS NULL
            AND approval_channel IS NULL
            AND auto_reject_reason IS NOT NULL
        )
    ),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, player_id) REFERENCES players(team_id, id),
    FOREIGN KEY (team_id, inbox_message_id) REFERENCES whatsapp_inbox(team_id, id),
    FOREIGN KEY (team_id, matched_bank_account_id) REFERENCES team_bank_accounts(team_id, id)
);

CREATE INDEX idx_payment_submissions_pending
    ON payment_submissions (team_id, created_at ASC)
    WHERE status IN ('PENDING_PLAYER_SELECTION', 'PENDING_APPROVAL');

CREATE UNIQUE INDEX uq_submissions_active_op_num
    ON payment_submissions (team_id, ocr_operation_number)
    WHERE ocr_operation_number IS NOT NULL
      AND status IN ('PROCESSING_OCR', 'PENDING_PLAYER_SELECTION', 'PENDING_APPROVAL', 'APPROVED');

CREATE UNIQUE INDEX uq_submissions_active_media_hash
    ON payment_submissions (team_id, media_sha256)
    WHERE status IN ('PROCESSING_OCR', 'PENDING_PLAYER_SELECTION', 'PENDING_APPROVAL', 'APPROVED');

CREATE INDEX idx_payment_submissions_heuristic_dup
    ON payment_submissions (team_id, ocr_payer_cuit, ocr_transfer_date, ocr_amount_ars)
    WHERE ocr_payer_cuit IS NOT NULL
      AND ocr_transfer_date IS NOT NULL
      AND ocr_amount_ars IS NOT NULL
      AND status IN ('PENDING_PLAYER_SELECTION', 'PENDING_APPROVAL', 'APPROVED');

CREATE TABLE submission_proposed_allocations (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id             BIGINT NOT NULL,
    submission_id       BIGINT NOT NULL,
    player_charge_id    BIGINT NOT NULL,
    amount_ars          BIGINT NOT NULL CHECK (amount_ars > 0),
    sequence_order      SMALLINT NOT NULL CHECK (sequence_order > 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (submission_id, player_charge_id),
    UNIQUE (submission_id, sequence_order),
    FOREIGN KEY (team_id, submission_id) REFERENCES payment_submissions(team_id, id) ON DELETE CASCADE,
    FOREIGN KEY (team_id, player_charge_id) REFERENCES player_charges(team_id, id)
);

CREATE TABLE whatsapp_player_sessions (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id                 BIGINT NOT NULL,
    channel_id              BIGINT NOT NULL,
    player_id               BIGINT NOT NULL,
    active_submission_id    BIGINT,
    state                   TEXT NOT NULL DEFAULT 'IDLE'
                            CHECK (state IN ('IDLE', 'AWAITING_DEBT_SELECTION')),
    prompted_charges_json   JSONB NOT NULL DEFAULT '[]'::jsonb,
    expires_at              TIMESTAMPTZ,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        (state = 'IDLE' AND active_submission_id IS NULL)
        OR (state = 'AWAITING_DEBT_SELECTION' AND active_submission_id IS NOT NULL AND expires_at IS NOT NULL)
    ),
    UNIQUE (team_id, player_id),
    FOREIGN KEY (team_id, channel_id) REFERENCES whatsapp_channels(team_id, id),
    FOREIGN KEY (team_id, player_id) REFERENCES players(team_id, id),
    FOREIGN KEY (team_id, active_submission_id) REFERENCES payment_submissions(team_id, id)
);

CREATE TABLE submission_admin_notifications (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id         BIGINT NOT NULL,
    submission_id   BIGINT NOT NULL,
    admin_user_id   BIGINT NOT NULL REFERENCES users(id),
    channel_id      BIGINT NOT NULL,
    waha_message_id TEXT NOT NULL,
    delivery_status TEXT NOT NULL DEFAULT 'SENT'
                    CHECK (delivery_status IN ('SENT', 'UPDATED_AFTER_DECISION', 'FAILED')),
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (channel_id, waha_message_id),
    UNIQUE (submission_id, admin_user_id),
    FOREIGN KEY (team_id, channel_id) REFERENCES whatsapp_channels(team_id, id),
    FOREIGN KEY (team_id, submission_id) REFERENCES payment_submissions(team_id, id)
);

-- ============================================================================
-- 4. SIMPLE CASHBOX: PAYMENTS, ALLOCATIONS & TEAM EXPENSES
-- ============================================================================

CREATE TABLE payments (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id             BIGINT NOT NULL REFERENCES teams(id),
    player_id           BIGINT NOT NULL,
    submission_id       BIGINT,
    method              TEXT NOT NULL CHECK (method IN ('BANK_TRANSFER', 'CASH')),
    amount_ars          BIGINT NOT NULL CHECK (amount_ars > 0),
    paid_on             DATE NOT NULL,
    operation_number    TEXT,
    payer_cuit          CHAR(11),
    notes               TEXT,
    idempotency_key     TEXT NOT NULL,
    status              TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVERSED')),
    reversed_at         TIMESTAMPTZ,
    reversed_by         BIGINT REFERENCES users(id),
    reversal_reason     TEXT,
    created_by          BIGINT NOT NULL REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        (method = 'BANK_TRANSFER' AND submission_id IS NOT NULL)
        OR (method = 'CASH' AND submission_id IS NULL)
    ),
    CHECK (
        (status = 'ACTIVE' AND reversed_at IS NULL AND reversed_by IS NULL AND reversal_reason IS NULL)
        OR (status = 'REVERSED' AND reversed_at IS NOT NULL AND reversed_by IS NOT NULL AND reversal_reason IS NOT NULL)
    ),
    UNIQUE (team_id, idempotency_key),
    UNIQUE (team_id, submission_id),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, player_id) REFERENCES players(team_id, id),
    FOREIGN KEY (team_id, submission_id) REFERENCES payment_submissions(team_id, id)
);

CREATE UNIQUE INDEX uq_payments_active_op_num
    ON payments (team_id, operation_number)
    WHERE operation_number IS NOT NULL AND status = 'ACTIVE';

CREATE TABLE payment_allocations (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id             BIGINT NOT NULL,
    payment_id          BIGINT NOT NULL,
    player_charge_id    BIGINT NOT NULL,
    amount_ars          BIGINT NOT NULL CHECK (amount_ars > 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (payment_id, player_charge_id),
    FOREIGN KEY (team_id, payment_id) REFERENCES payments(team_id, id),
    FOREIGN KEY (team_id, player_charge_id) REFERENCES player_charges(team_id, id)
);

CREATE INDEX idx_payment_allocations_charge
    ON payment_allocations (team_id, player_charge_id);

CREATE INDEX idx_payment_allocations_payment
    ON payment_allocations (team_id, payment_id);

-- 1) Validate allocation belongs to same active player/charge and does not over-allocate charge
CREATE OR REPLACE FUNCTION validate_payment_allocation()
RETURNS TRIGGER AS $$
DECLARE
    v_payment_player_id BIGINT;
    v_payment_status    TEXT;
    v_charge_player_id  BIGINT;
    v_charge_amount     BIGINT;
    v_charge_status     TEXT;
    v_allocated_ars     BIGINT;
BEGIN
    SELECT player_id, status
    INTO v_payment_player_id, v_payment_status
    FROM payments
    WHERE id = NEW.payment_id AND team_id = NEW.team_id
    FOR UPDATE;

    IF NOT FOUND OR v_payment_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Payment % is missing or not ACTIVE', NEW.payment_id;
    END IF;

    SELECT player_id, amount_ars, status
    INTO v_charge_player_id, v_charge_amount, v_charge_status
    FROM player_charges
    WHERE id = NEW.player_charge_id AND team_id = NEW.team_id
    FOR UPDATE;

    IF NOT FOUND OR v_charge_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Player charge % is missing or not ACTIVE', NEW.player_charge_id;
    END IF;

    IF v_payment_player_id <> v_charge_player_id THEN
        RAISE EXCEPTION 'Payment % player (%) differs from charge % player (%)',
            NEW.payment_id, v_payment_player_id, NEW.player_charge_id, v_charge_player_id;
    END IF;

    SELECT COALESCE(SUM(pa.amount_ars), 0)
    INTO v_allocated_ars
    FROM payment_allocations pa
    JOIN payments p ON p.id = pa.payment_id AND p.team_id = pa.team_id
    WHERE pa.team_id = NEW.team_id
      AND pa.player_charge_id = NEW.player_charge_id
      AND p.status = 'ACTIVE'
      AND pa.id IS DISTINCT FROM NEW.id;

    IF v_allocated_ars + NEW.amount_ars > v_charge_amount THEN
        RAISE EXCEPTION 'Allocation over-allocates charge % (existing: %, new: %, max: %)',
            NEW.player_charge_id, v_allocated_ars, NEW.amount_ars, v_charge_amount;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_payment_allocation
    BEFORE INSERT OR UPDATE ON payment_allocations
    FOR EACH ROW
    EXECUTE FUNCTION validate_payment_allocation();

-- 2) Enforce 100% allocation on COMMIT (zero unallocated credit balance)
CREATE OR REPLACE FUNCTION enforce_payment_fully_allocated()
RETURNS TRIGGER AS $$
DECLARE
    v_total_allocated BIGINT;
BEGIN
    IF NEW.status <> 'ACTIVE' THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(SUM(amount_ars), 0)
    INTO v_total_allocated
    FROM payment_allocations
    WHERE team_id = NEW.team_id
      AND payment_id = NEW.id;

    IF v_total_allocated <> NEW.amount_ars THEN
        RAISE EXCEPTION 'Payment % must be 100%% allocated (amount: %, allocated: %)',
            NEW.id, NEW.amount_ars, v_total_allocated;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_enforce_payment_fully_allocated
    AFTER INSERT ON payments
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION enforce_payment_fully_allocated();

-- 3) Forbid voiding a charge that still has active payment allocations
CREATE OR REPLACE FUNCTION forbid_voiding_allocated_charge()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'VOIDED' AND OLD.status <> 'VOIDED' THEN
        IF EXISTS (
            SELECT 1
            FROM payment_allocations pa
            JOIN payments p ON p.id = pa.payment_id AND p.team_id = pa.team_id
            WHERE pa.team_id = NEW.team_id
              AND pa.player_charge_id = NEW.id
              AND p.status = 'ACTIVE'
        ) THEN
            RAISE EXCEPTION 'Cannot void player_charge % while active payment allocations exist', NEW.id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_forbid_voiding_allocated_charge
    BEFORE UPDATE OF status ON player_charges
    FOR EACH ROW
    EXECUTE FUNCTION forbid_voiding_allocated_charge();

CREATE TABLE team_expenses (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id                 BIGINT NOT NULL REFERENCES teams(id),
    season_id               BIGINT NOT NULL,
    category                TEXT NOT NULL CHECK (
                                category IN ('TERCER_TIEMPO', 'MATERIALS', 'EVENT', 'REIMBURSEMENT', 'OTHER')
                            ),
    method                  TEXT NOT NULL CHECK (method IN ('BANK_TRANSFER', 'CASH')),
    amount_ars              BIGINT NOT NULL CHECK (amount_ars > 0),
    description             TEXT NOT NULL,
    occurred_on             DATE NOT NULL,
    reimbursed_to_user_id   BIGINT REFERENCES users(id),
    receipt_storage_key     TEXT,
    idempotency_key         TEXT NOT NULL,
    status                  TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'VOIDED')),
    voided_at               TIMESTAMPTZ,
    voided_by               BIGINT REFERENCES users(id),
    void_reason             TEXT,
    created_by              BIGINT NOT NULL REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (category <> 'REIMBURSEMENT' OR reimbursed_to_user_id IS NOT NULL),
    CHECK (
        (status = 'ACTIVE' AND voided_at IS NULL AND voided_by IS NULL)
        OR (status = 'VOIDED' AND voided_at IS NOT NULL AND voided_by IS NOT NULL)
    ),
    UNIQUE (team_id, idempotency_key),
    UNIQUE (team_id, id),
    FOREIGN KEY (team_id, season_id) REFERENCES seasons(team_id, id)
);

-- ============================================================================
-- 5. POSTGRES JOB QUEUE
-- ============================================================================

CREATE TABLE job_queue (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id         BIGINT REFERENCES teams(id),
    job_type        TEXT NOT NULL CHECK (
                        job_type IN (
                            'PROCESS_WAHA_WEBHOOK',
                            'EXPIRE_PLAYER_SELECTION',
                            'NOTIFY_ADMINS_SUBMISSION',
                            'SYNC_ADMIN_APPROVAL_NOTICES',
                            'SEND_WAHA_MESSAGE'
                        )
                    ),
    idempotency_key TEXT UNIQUE,
    payload_json    JSONB NOT NULL,
    status          TEXT NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'DEAD_LETTER')),
    attempts        SMALLINT NOT NULL DEFAULT 0,
    max_attempts    SMALLINT NOT NULL DEFAULT 5,
    run_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_at       TIMESTAMPTZ,
    last_error      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_job_queue_claimable
    ON job_queue (run_at ASC, id ASC)
    WHERE status IN ('PENDING', 'RUNNING');
```

---

## 3. Domain & Port Type Contracts (TypeScript)

> **Nota sobre `BIGINT` en `node-postgres` (`pg`):** por defecto `node-postgres` devuelve columnas `BIGINT` (`int8`, OID `20`) y resultados de `SUM(BIGINT)` como `string`. En el bootstrap de conexión se registra un parser personalizado para OID `20` que convierte a `number` validando `Number.isSafeInteger(parsed)`, evitando desbordes silenciosos o errores de tipado en runtime.

```typescript
// --- Domain Commands ---

export interface CreateBillingItemCmd {
  teamId: number;
  seasonId: number;
  seriesId?: number;
  kind: 'MONTHLY_3T' | 'EXTRA_INSTALLMENT' | 'EXTRA_ONE_OFF';
  title: string;
  billingMonth?: number; // 1..12 for MONTHLY_3T and EXTRA_INSTALLMENT
  periodStart: string;   // ISO date YYYY-MM-DD (day 1 for monthly roster cutoff)
  periodEnd: string;     // ISO date YYYY-MM-DD
  dueDate: string;       // ISO date YYYY-MM-DD
  amountArs: number;     // positive integer
  targetScope: 'ACTIVE_ROSTER' | 'SELECTED_PLAYERS';
  participantPlayerIds?: number[]; // required for EXTRA_ONE_OFF or manual mid-month override
  actorUserId: number;
}

export interface SelectSubmissionDebtsCmd {
  teamId: number;
  submissionId: number;
  playerId: number;
  selectedChargeIds: number[]; // ordered list chosen by player via WhatsApp
}

export interface ApproveSubmissionCmd {
  teamId: number;
  submissionId: number;
  approvedAmountArs: number; // positive integer; exact or partial against selected charges
  allocations: Array<{
    playerChargeId: number;
    amountArs: number;
  }>;
  actorUserId: number; // must have active ADMIN role in teamId
  channel: 'WEB' | 'WHATSAPP_REACTION';
}

export interface RejectSubmissionCmd {
  teamId: number;
  submissionId: number;
  reason: string;
  actorUserId: number; // rejected from WEB
}

export interface RecordCashPaymentCmd {
  teamId: number;
  playerId: number;
  amountArs: number; // positive integer
  paidOn: string;    // ISO date YYYY-MM-DD
  allocations: Array<{
    playerChargeId: number;
    amountArs: number;
  }>;
  notes?: string;
  idempotencyKey: string;
  actorUserId: number; // must have active ADMIN role in teamId
}

export interface ReversePaymentCmd {
  teamId: number;
  paymentId: number;
  reason: string;
  actorUserId: number;
}

export interface RecordTeamExpenseCmd {
  teamId: number;
  seasonId: number;
  category: 'TERCER_TIEMPO' | 'MATERIALS' | 'EVENT' | 'REIMBURSEMENT' | 'OTHER';
  method: 'BANK_TRANSFER' | 'CASH';
  amountArs: number; // positive integer
  description: string;
  occurredOn: string; // ISO date YYYY-MM-DD
  reimbursedToUserId?: number; // required when category === 'REIMBURSEMENT'
  receiptStorageKey?: string;
  idempotencyKey: string;
  actorUserId: number;
}

// --- Read Models ---

export interface PlayerFinancialStatus {
  playerId: number;
  fullName: string;
  categoryName: string;
  membershipStatus: 'ACTIVE' | 'INACTIVE';
  totalChargedArs: number;
  totalAllocatedArs: number;
  totalDebtArs: number;
  overdueDebtArs: number;
  isDelinquent: boolean; // derived: overdueDebtArs > 0
}

export interface TeamCashboxSummary {
  teamId: number;
  totalCollectedBankArs: number;
  totalCollectedCashArs: number;
  totalExpensesBankArs: number;
  totalExpensesCashArs: number;
  bankBalanceArs: number;
  cashBalanceArs: number;
  totalBalanceArs: number;
  totalOutstandingDebtArs: number;
}

// --- External Boundary Ports ---

export interface MessagingAdapter {
  verifyWebhookSignature(headers: Record<string, string>, rawBody: Buffer): boolean;
  downloadMedia(sessionName: string, wahaMessageId: string): Promise<{ bytes: Buffer; mimeType: string }>;
  sendAdminApprovalNotice(params: {
    sessionName: string;
    toPhoneE164: string;
    submissionId: number;
    playerName: string;
    ocrAmountArs: number | null;
    ocrOperationNumber: string | null;
    ocrTransferDate: string | null;
    ocrPayerCuit: string | null;
    proposedAllocationSummary: string;
    warnings: string[];
    fastApprovalEligible: boolean;
    webReviewUrl: string;
  }): Promise<{ wahaMessageId: string }>;
  updateMessageText(params: {
    sessionName: string;
    chatPhoneE164: string;
    wahaMessageId: string;
    newBody: string;
  }): Promise<void>;
  sendText(params: {
    sessionName: string;
    toPhoneE164: string;
    body: string;
  }): Promise<{ wahaMessageId: string }>;
}

export interface OcrAdapter {
  extractReceipt(bytes: Buffer, mimeType: string): Promise<{
    amountArs: number | null;
    transferDate: string | null;
    operationNumber: string | null;
    recipientCbuCvu: string | null;
    recipientAlias: string | null;
    recipientCuit: string | null;
    payerCuit: string | null;
    payerName: string | null;
    rawPayload: Record<string, unknown>;
  }>;
}

export interface ObjectStorageAdapter {
  putObject(key: string, bytes: Buffer, contentType: string): Promise<void>;
  getSignedReadUrl(key: string, ttlSeconds: number): Promise<string>;
}
```
