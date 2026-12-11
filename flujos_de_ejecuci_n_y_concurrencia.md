# 04 — Flujos de Ejecución, Concurrencia y Recuperación ante Fallos

## 1. Diagrama de Secuencia (Ingesta WAHA, Validación OCR, Selección de Deuda y Aprobación Concurrente Web vs `👍`)

```mermaid
sequenceDiagram
    autonumber
    participant P as Jugador (WhatsApp)
    participant WH as Webhook API (WAHA)
    participant DB as PostgreSQL
    participant W as Postgres Worker
    participant OCR as Storage + OCR
    participant A1 as Admin 1 (Web / WAHA)
    participant A2 as Admin 2 (WAHA)

    %% Fase A: Recepcion e Inbox Idempotente
    P->>WH: Envia comprobante (imagen o PDF)
    WH->>DB: INSERT whatsapp_inbox (ON CONFLICT DO NOTHING) + enqueue PROCESS_WAHA_WEBHOOK
    WH-->>P: 200 OK (ack inmediato)

    %% Fase B: Reclamo Corto + Descarga + OCR + Validaciones
    W->>DB: BEGIN -> Claim job (FOR UPDATE SKIP LOCKED, status='RUNNING', locked_at=now()) -> COMMIT
    W->>DB: Lookup player por phone_e164 del plantel
    W->>OCR: Descargar media desde WAHA, calcular SHA-256, subir a Storage, ejecutar OCR
    W->>DB: Validar cuenta destino (team_bank_accounts) y unicidad (operation_number / media_sha256)

    alt Destino invalido o comprobante duplicado
        W->>DB: INSERT payment_submissions (status='AUTO_REJECTED', auto_reject_reason=...)
        W-->>P: Aviso automatico por WhatsApp ("Cuenta destino invalida" / "Comprobante duplicado")
    else Comprobante valido con 1 deuda o monto exacto total
        W->>DB: INSERT payment_submissions (status='PENDING_APPROVAL', allocation_status='AUTO_MATCHED') + proposed_allocations
        W->>DB: Enqueue NOTIFY_ADMINS_SUBMISSION
    else Multiples deudas abiertas sin coincidencia total
        W->>DB: INSERT payment_submissions (status='PENDING_PLAYER_SELECTION') + whatsapp_player_sessions (AWAITING_DEBT_SELECTION)
        W->>DB: Enqueue EXPIRE_PLAYER_SELECTION (run_at = now() + 30 min)
        W-->>P: Lista numerada de deudas abiertas ("Responde que deuda pagas")
        P->>WH: Responde seleccion de deuda (ej. "2" o "1, 3")
        WH->>DB: Enqueue PROCESS_WAHA_WEBHOOK
        W->>DB: Validar consistencia monto vs deudas elegidas -> update PENDING_APPROVAL + proposed_allocations
        W->>DB: Enqueue NOTIFY_ADMINS_SUBMISSION
    end

    %% Fase C: Notificacion a los 3 Admins y Carrera Concurrente (Web vs 👍)
    W-->>A1: Mensaje individual WAHA (datos OCR + imputacion + link Web + aviso 👍 si eligible)
    W-->>A2: Mensaje individual WAHA
    Note over DB: Se guarda waha_message_id por admin en submission_admin_notifications

    par Aprobacion Concurrente
        A1->>DB: BEGIN -> SELECT players FOR UPDATE -> UPDATE payment_submissions WHERE status='PENDING_APPROVAL' RETURNING ...
        and
        A2->>WH: Reacciona con 👍 al aviso de WAHA
        WH->>DB: Enqueue PROCESS_WAHA_WEBHOOK (REACTION)
        W->>DB: BEGIN -> SELECT players FOR UPDATE -> UPDATE payment_submissions WHERE status='PENDING_APPROVAL' RETURNING ...
    end

    Note over DB: Admin 1 toma lock de fila primero; la reaccion de Admin 2 espera en lock
    A1->>DB: Validar saldos abiertos de player_charges -> INSERT payments + payment_allocations
    A1->>DB: COMMIT (trigger diferido verifica SUM(allocations) == payment.amount_ars)
    A1->>DB: Enqueue SYNC_ADMIN_APPROVAL_NOTICES + SEND_WAHA_MESSAGE (confirmacion al jugador)

    Note over DB: Lock liberado -> EvalPlanQual ve status='APPROVED' -> 0 filas para Admin 2
    W->>DB: 0 rows returned -> ROLLBACK (no acredita doble)
    W-->>A2: Aviso / edicion: "Ya aprobado por Admin 1"
```

---

## 2. Garantías de Concurrencia en PostgreSQL

### 2.1 Reclamo de Jobs en Transacciones Cortas y Visibility Timeout Reaper
Nunca se mantiene una transacción abierta ni un lock de fila durante llamadas HTTP lentas (`WAHA`, descarga de adjuntos, Object Storage u `OCR`). El worker reclama el job en una transacción corta, ejecuta el I/O externo fuera de DB y persiste el resultado en otra transacción corta:

```sql
WITH next_job AS (
    SELECT id
    FROM job_queue
    WHERE (
        status = 'PENDING'
        AND run_at <= now()
    ) OR (
        status = 'RUNNING'
        AND locked_at < now() - interval '5 minutes'
    )
    ORDER BY run_at ASC, id ASC
    FOR UPDATE SKIP LOCKED
    LIMIT 1
)
UPDATE job_queue jq
SET status = 'RUNNING',
    locked_at = now(),
    attempts = jq.attempts + 1
FROM next_job
WHERE jq.id = next_job.id
RETURNING jq.*;
```

* Si un proceso muere por deploy o OOM mientras corría I/O externo, a los 5 minutos otro worker rescata el job automáticamente gracias a la cláusula `locked_at < now() - interval '5 minutes'`.
* Al superar `max_attempts = 5`, el worker marca `status = 'DEAD_LETTER'` con el detalle en `last_error`.

### 2.2 Aprobación Atómica Concurrente (Web App vs. Reacción `👍` en WhatsApp)
Tanto el clic de aprobación en la Web App como el evento `message.reaction` con `👍` proveniente de `WAHA` convergen en el mismo comando transaccional `ApproveSubmissionCmd`:

1. **Verificación previa para `👍`:** si el origen es `WHATSAPP_REACTION`, el handler exige `submission.fast_approval_eligible = true` y usa las imputaciones ya guardadas en `submission_proposed_allocations`. Si `fast_approval_eligible = false`, ignora la reacción y responde al administrador por WhatsApp indicando que debe resolverlo en la Web App.
2. **Lock pesimista por jugador:**
   ```sql
   SELECT id
   FROM players
   WHERE id = $1 AND team_id = $2
   FOR UPDATE;
   ```
3. **Transición condicional atómica (`READ COMMITTED`):**
   ```sql
   UPDATE payment_submissions
   SET status = 'APPROVED',
       approved_amount_ars = $1,
       reviewed_by = $2,
       reviewed_at = now(),
       approval_channel = $3,
       updated_at = now()
   WHERE id = $4
     AND team_id = $5
     AND status = 'PENDING_APPROVAL'
   RETURNING id, player_id, approved_amount_ars, ocr_operation_number, ocr_payer_cuit, ocr_transfer_date;
   ```
   * El primer administrador adquiere el lock de fila y actualiza a `'APPROVED'`.
   * Cualquier administrador concurrente queda bloqueado; tras el `COMMIT`, PostgreSQL re-evalúa `status = 'PENDING_APPROVAL'` (`EvalPlanQual`), devuelve `0 rows`, ejecuta `ROLLBACK` y retorna `409 Conflict` en Web (o silencio/aviso de ya aprobado si vino por reacción).
4. **Inserción en Caja Simple:**
   * Se bloquean los `player_charges` destino ordenados por `id ASC` (`FOR UPDATE`), validando que sigan `ACTIVE` y con saldo abierto suficiente.
   * Se inserta el registro en `payments` (`method = 'BANK_TRANSFER'`, `idempotency_key = 'submission:' || submission_id`) y las filas en `payment_allocations` cuya suma equivale al 100% de `approved_amount_ars`.
   * Al `COMMIT`, `trg_enforce_payment_fully_allocated` confirma `SUM(payment_allocations.amount_ars) = payments.amount_ars`.
5. **Sincronización post-commit:** el job `SYNC_ADMIN_APPROVAL_NOTICES` actualiza/edita los mensajes enviados a los otros 2 administradores (vía `submission_admin_notifications.waha_message_id`) indicando quién aprobó y el monto final, y notifica la confirmación al jugador.

### 2.3 Emisión Mensual Ordenada y Regla de Corte ("Paga el Mes Siguiente")
En `CreateBillingItemCmd` para emisiones automáticas sobre plantel (`MONTHLY_3T` o `EXTRA_INSTALLMENT`):

1. **Universo elegible con corte al día 1 del período:**
   ```sql
   SELECT sm.player_id
   FROM season_memberships sm
   WHERE sm.team_id = $1
     AND sm.season_id = $2
     AND sm.status = 'ACTIVE'
     AND sm.joined_on <= $3::date -- billing_item.period_start (dia 1 del mes)
     AND (sm.left_on IS NULL OR sm.left_on >= $3::date)
   ORDER BY sm.player_id ASC;
   ```
   * Quienes ingresaron después del día 1 (`joined_on > period_start`) quedan excluidos automáticamente de ese mes y comienzan a devengar en la emisión del mes siguiente, salvo inclusión manual explícita del administrador.
   * Las bajas (`status = 'INACTIVE'`) no reciben nuevos cargos, conservando intactas sus deudas anteriores.
2. **Orden determinista:** para prevenir deadlocks con aprobaciones concurrentes, la inserción en `player_charges` procesa los jugadores en orden `player_id ASC`, tomando `SELECT id FROM players WHERE id = $1 AND team_id = $2 FOR UPDATE` por jugador o lote pequeño.

---

## 3. Reglas de Validación, Casos Borde y Recuperación

### 3.1 Validación de Monto vs. Deuda Elegida (Exacto o Parcial, Sin Saldo a Favor)
Cuando un jugador responde en el chat seleccionando uno o más cargos `[c_1..c_k]` con saldos pendientes `[p_1..p_k]` (en el orden elegido por el jugador):

* **Sin deuda abierta:** si el jugador no tiene ningún cargo `ACTIVE` con saldo pendiente `> 0`, la presentación pasa a `PENDING_APPROVAL` con `has_overpayment_warning = true` y `fast_approval_eligible = false`, avisando al jugador que un administrador revisará el envío manualmente.
* **Auto-imputación (`AUTO_MATCHED`):**
  * Si tiene **1 único cargo abierto** con saldo `p_1` y `ocr_amount_ars <= p_1`, se propone imputar `ocr_amount_ars` a `c_1` sin repreguntar.
  * Si tiene múltiples cargos abiertos y `ocr_amount_ars == SUM(p_i)`, se propone cancelar el 100% de todos ellos sin repreguntar.
* **Selección explícita (`PENDING_PLAYER_SELECTION` -> `PLAYER_SELECTED`):**
  * Para los cargos elegidos `[c_1..c_k]`, se asigna secuencialmente `alloc_i = MIN(restante, p_i)`.
  * Debe cumplirse que todos los cargos elegidos excepto eventualmente el último queden cubiertos al 100% y que no sobre dinero sin imputar (`SUM(p_1..p_{k-1}) < ocr_amount_ars <= SUM(p_1..p_k)`).
  * Si sobra dinero tras cubrir los cargos elegidos y el jugador aún tiene otras deudas abiertas, el bot responde indicando el remanente y pide elegir qué deuda adicional cubrir.
  * Si `ocr_amount_ars` supera la deuda total abierta del jugador, se marca `has_overpayment_warning = true`, `fast_approval_eligible = false` y pasa a revisión manual de los admins en la Web App (para corregir monto o crear un cargo faltante antes de aprobar, dado que **no existe saldo a favor**).
* **Timeout de 30 minutos (`EXPIRE_PLAYER_SELECTION`):**
  * Si el jugador no responde antes de `selection_deadline_at`, el job actualiza atómicamente solo si `status = 'PENDING_PLAYER_SELECTION'`, pasa la presentación a `PENDING_APPROVAL` con `allocation_status = 'UNRESOLVED_TIMEOUT'` y `fast_approval_eligible = false`, limpia `whatsapp_player_sessions` a `IDLE`, y encola `NOTIFY_ADMINS_SUBMISSION` marcándola como **"Imputación pendiente (Web)"**.

### 3.2 Rechazos Automáticos al Jugador y Fallos de WAHA / OCR
* **Remitente no registrado:** en v1 no se aceptan pagos de terceros no registrados. Si `from_phone_e164` no corresponde a un jugador del plantel en `users` + `players`, el bot responde informando que el número no está registrado como jugador y marca el mensaje de inbox como `IGNORED`.
* **Cuenta destino incorrecta (`WRONG_RECIPIENT`):** si el `OCR` extrae `recipient_cbu_cvu`, `recipient_cuit` o `recipient_alias` y ninguno coincide con una fila activa de `team_bank_accounts` del `team_id`, la presentación se guarda en `AUTO_REJECTED` y se avisa al jugador indicando la cuenta correcta del plantel.
* **Comprobante duplicado (`DUPLICATE_RECEIPT`):** si falla el `UNIQUE` parcial sobre `(team_id, ocr_operation_number)` o `(team_id, media_sha256)` contra otra presentación activa/aprobada o un pago activo en `payments`, la presentación pasa a `AUTO_REJECTED` y el bot avisa al jugador que ese comprobante ya fue presentado o acreditado.
* **Detección heurística sin número de operación:** si `ocr_operation_number IS NULL` pero existe coincidencia en `(team_id, ocr_payer_cuit, ocr_transfer_date, ocr_amount_ars)`, se activa `has_duplicate_warning = true` y `fast_approval_eligible = false` para revisión obligatoria en Web App.
* **Fallo de parsing OCR:** si el comprobante es ilegible o el OCR no logra extraer monto (`ocr_status = 'FAILED'`), la presentación se conserva en `PENDING_APPROVAL` (`fast_approval_eligible = false`) adjuntando la vista previa en la Web App para que el administrador ingrese el monto y las imputaciones manualmente.
* **Contingencia ante caída de `WAHA`:** si una sesión se desconecta (`SCAN_QR_REQUIRED` o `DISCONNECTED`) o hay interrupción del servicio, los jugadores pueden subir comprobantes directamente en la Web App (`source = 'WEB'`), manteniendo operativo el circuito de aprobación e imputación.

### 3.3 Pagos Excepcionales en Efectivo, Reintegros de Gastos y Reversión de Pagos
* **Pago manual en efectivo (`RecordCashPaymentCmd`):** disponible solo para administradores desde la Web App. Adquiere `SELECT ... FROM players FOR UPDATE`, inserta en `payments` (`method = 'CASH'`, `submission_id = NULL`) y en `payment_allocations` cubriendo el 100% del monto en la misma transacción.
* **Gastos y reintegros (`RecordTeamExpenseCmd`):** cuando un jugador compra insumos del plantel (bebidas, comida, bochas), paga sus cuotas con normalidad y el tesorero registra la devolución en `team_expenses` con `category = 'REIMBURSEMENT'` y `reimbursed_to_user_id`.
* **Reversión de pagos (`ReversePaymentCmd`):**
  1. Adquiere `SELECT ... FROM players FOR UPDATE`.
  2. Valida que el pago esté `ACTIVE` y lo actualiza a `status = 'REVERSED'` registrando `reversed_at`, `reversed_by` y `reversal_reason`.
  3. Como las consultas y triggers de deuda filtran `payments.status = 'ACTIVE'`, las filas de `payment_allocations` asociadas dejan de computar de inmediato, reabriendo automáticamente el saldo pendiente de los cargos originales sin borrar registros históricos.
  4. Si el pago provenía de un comprobante (`submission_id IS NOT NULL`), permite auditar o volver a enviar un comprobante válido sin quedar bloqueado por el índice parcial `WHERE status = 'ACTIVE'` en `payments`.
