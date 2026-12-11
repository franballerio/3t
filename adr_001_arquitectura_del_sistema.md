# 02 — Architecture Decision Record (ADR-001)

* **Estado:** Aprobado
* **Alcance:** Arquitectura base MVP v1 (Caja Simple, WAHA + OCR y preparación SaaS multi-club post-v1)

---

## 1. Contexto

Se requiere una plataforma web y bot de WhatsApp para gestionar el padrón, la facturación, la validación de comprobantes y la caja de un plantel inicial de hockey sobre césped (~37 a 50 jugadores, hasta 3 administradores), dejando la base preparada para comercializar el sistema a otros clubes luego de validar el MVP v1 (proyectando un pico de 100 usuarios concurrentes).

El desafío principal de ingeniería es lograr **cero fricción operativa** manteniendo **integridad financiera y prevención de fraude/duplicados**:
* Evitar doble acreditación de pagos cuando hasta 3 administradores aprueban en simultáneo desde la Web App o WhatsApp.
* Imputar cada pago al 100% de su valor sobre deudas elegidas (exacto o parcial, sin saldo a favor ni huérfanos).
* Validar automáticamente cuenta destino y duplicados mediante `OCR` antes de molestar a los administradores.
* Soportar un esquema multi-tenant limpio sin arrastrar supuestos hardcodeados del primer club (`Primera`/`Intermedia` o calendario fijo).

---

## 2. Opciones de Arquitectura y Modelo Financiero Evaluadas

### 2.1 Topología de Aplicación y Persistencia

| Opción | Topología | Multi-Tenancy | Trade-off Principal |
| :--- | :--- | :--- | :--- |
| **A. Modular Monolith + Single PostgreSQL + WAHA Self-Hosted (Elegida)** | 1 backend modular (`roster`, `billing`, `cashbox`, `intake`, `whatsapp`) + 1 instancia PostgreSQL + Object Storage + contenedor `WAHA`. Cola de jobs nativa en Postgres (`FOR UPDATE SKIP LOCKED`). | Shared Schema (`team_id` + FKs compuestas `(team_id, id)` + categorías y cuentas bancarias configurables). | Exige disciplina de scoping por `team_id` en todas las queries; a cambio ofrece despliegue simple, transacciones ACID locales y cero infraestructura distribuida innecesaria. |
| **B. Modular Monolith + Schema-per-Tenant** | 1 backend + 1 PostgreSQL con un schema por plantel. | Schema isolation. | Migraciones de DDL `O(N)` al sumar clubes y menor eficiencia del pool de conexiones sin ganancia real de seguridad en esta escala. |
| **C. Microservicios + Redis + Message Broker** | Servicios separados + RabbitMQ/Kafka + caché externa. | Variable. | Sobre-ingeniería severa para ~50–100 usuarios; introduce transacciones distribuidas y fallos parciales de red sin cuello de botella medido. |

### 2.2 Caja Simple vs. Libro Mayor de Doble Partida

Durante el diseño se evaluó implementar un libro mayor contable de doble partida append-only (`DEBIT`/`CREDIT` con trigger diferido en `COMMIT`) en paralelo a los cargos del jugador y una cuenta de pasivo por saldo a favor.

**Decisión:** se **descarta la doble partida y se elimina el saldo a favor**, adoptando un modelo de **Caja Simple** compuesto por 4 tablas: `player_charges`, `payments`, `payment_allocations` y `team_expenses`.

**Justificación:**
* Mantener un general ledger paralelo a `player_charges` creaba dos fuentes de verdad difíciles de mantener sincronizadas ante anulaciones, pagos parciales y gastos.
* El negocio no necesita contabilidad patrimonial de partida doble, sino saber con certeza matemática: quién debe qué, qué pago canceló qué deuda y cuánta plata entró y salió de la caja del plantel.
* Al exigir que todo pago activo quede imputado al 100% sobre cargos abiertos (`SUM(payment_allocations) == payment.amount_ars`, sin saldo a favor), las invariantes se verifican directamente con constraints y triggers simples sobre las tablas operativas.

---

## 3. Alternativas Evaluadas para Ingesta y Mensajería

| # | Mecanismo | Fricción Jugador | Fricción Admin | Costo Directo | Riesgo Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Subida únicamente en Web App + OCR | Media | Baja | Bajo (OCR) | Menor adopción del jugador al salir de WhatsApp. |
| 2 | Links de pago (ej. Mercado Pago) + Webhook | Mínima | Casi nula | Comisiones + retenciones | Costo financiero directo sobre la caja del plantel. |
| 3 | Meta WhatsApp Cloud API oficial + Botones interactivos | Mínima | Media-Baja | Templates pagos en USD | Regla de ventana de 24h obliga a pagar hasta 3 *Utility Templates* por comprobante y deja botones obsoletos vivos en los otros chats. |
| **4** | **`WAHA` Self-Hosted + OCR async + Aprobación Web o `👍` (Elegida)** | **Mínima** | **Mínima** | **Solo hosting + OCR** | **Riesgo de caída de sesión QR o bloqueo de número por usar protocolo no oficial de WhatsApp Web.** |

### Decisiones Clave de Mensajería

1. **Reacción `👍` sobre `waha_message_id` frente a botones interactivos:** en clientes no oficiales (`WAHA`), los botones interactivos sufren bloqueos y cambios frecuentes de protocolo en WhatsApp. En cambio, los eventos `message.reaction` son estables y permiten mapear una reacción `👍` del administrador directamente al mensaje registrado en `submission_admin_notifications`. Como una reacción no admite ingresar montos ni elegir cargos, la aprobación por `👍` se restringe a casos 100% limpios (`fast_approval_eligible = true`); cualquier caso ambiguo exige usar el enlace de la Web App.
2. **Sesión `WAHA` dedicada `1:1` por plantel (`team_id NOT NULL`):** en v1 cada plantel tiene su propia línea/sesión en `whatsapp_channels`. Esto elimina flujos de desambiguación de equipo por chat y mantiene aislado el riesgo operativo entre clubes cuando se sume más de un plantel post-v1.

---

## 4. Decisión Arquitectónica

Adoptar **Opción A (Modular Monolith + Single PostgreSQL + `WAHA` Self-Hosted)** con **Caja Simple** bajo seis pilares técnicos:

1. **Aislamiento multi-tenant estricto sin hardcodes del plantel inicial:** todas las tablas de negocio llevan `team_id` y claves foráneas compuestas `(team_id, parent_id)`. Las categorías (`team_categories`), cuentas bancarias destino (`team_bank_accounts`) y meses de facturación (`1..12`) son datos configurables por plantel, no restricciones fijas en DDL.
2. **Invariantes de Caja Simple garantizados en PostgreSQL:**
   * Todo pago activo tiene imputado exactamente el 100% de su `amount_ars` al hacer `COMMIT` (`CONSTRAINT TRIGGER DEFERRABLE INITIALLY DEFERRED`).
   * Ningún cargo puede recibir imputaciones activas superiores a su `amount_ars`, ni pasar a `VOIDED` si tiene pagos activos asociados.
   * Un trigger con lock sobre `teams` garantiza un máximo de **3 administradores activos** por plantel.
3. **Validación antifraude y antiduplicado en ingesta (`OCR` + Índices `UNIQUE`):**
   * Se extraen cuenta destino (`CBU/CVU`, `Alias`, `CUIT`), `CUIT` del pagador, fecha y número de operación, además del `SHA-256` del archivo.
   * Si la cuenta destino extraída es legible y no pertenece a `team_bank_accounts`, o si colisiona `operation_number` / `media_sha256`, la presentación se rechaza automáticamente (`AUTO_REJECTED`) avisando al jugador.
4. **Imputación dirigida por el jugador con salida segura:**
   * Auto-imputación inmediata cuando hay 1 único cargo abierto o el monto iguala exactamente la deuda total abierta.
   * Selección interactiva por WhatsApp cuando hay múltiples deudas abiertas, validando consistencia del monto, con **timeout de 30 minutos** (`EXPIRE_PLAYER_SELECTION`) que deriva a revisión manual en la Web App sin bloquear el cobro.
5. **Control de concurrencia explícito entre Web App y `👍`:**
   * Lock pesimista por jugador (`SELECT id FROM players ... FOR UPDATE`) seguido de transición atómica condicional (`UPDATE payment_submissions ... WHERE status = 'PENDING_APPROVAL' RETURNING ...`).
   * Clave de idempotencia única por `(team_id, idempotency_key)` y `(team_id, submission_id)` en `payments`.
   * Edición/respuesta automática posterior de los mensajes enviados a los otros 2 administradores informando quién aprobó.
6. **Workers desacoplados con transacciones cortas y `visibility timeout`:**
   * El reclamo en `job_queue` (`FOR UPDATE SKIP LOCKED`) marca `status = 'RUNNING'` y `locked_at = now()` en una transacción corta, ejecuta el I/O externo (`WAHA`, S3, `OCR`) fuera de la transacción de DB, y vuelve a abrir una transacción corta para persistir el resultado. Los jobs colgados por caída del worker se rescatan automáticamente por expiración de `locked_at`.

---

## 5. Consecuencias y Riesgos Aceptados

* **Operación simple y predecible:** un único artefacto backend + PostgreSQL + Object Storage (S3/R2/compatible) + servicio `WAHA`.
* **Riesgo aceptado sobre `WAHA`:** el equipo asume explícitamente el riesgo de desconexión de sesión QR o eventual restricción/baneo de la línea por uso de automatización sobre WhatsApp Web. Para contener el impacto:
  * Todo el envío y recepción pasa detrás del puerto `MessagingAdapter`, permitiendo cambiar a Meta Cloud API u otro proveedor sin tocar el dominio ni la caja.
  * El tráfico saliente se mantiene bajo (respuesta al jugador remitente y 1 mensaje por comprobante a hasta 3 admins).
  * `whatsapp_channels.session_status` monitorea el estado de la sesión para alertar desconexiones.
  * **La Web App opera como canal completo de contingencia:** tanto el envío de comprobantes como la aprobación, gestión de pagos excepcionales en efectivo (`CASH`) y registro de gastos/reintegros funcionan íntegramente desde la Web aunque WhatsApp esté caído.
* **Contención controlada en facturación mensual:** la emisión de `MONTHLY_3T` y `EXTRA_INSTALLMENT` procesa los jugadores elegibles ordenados por `player_id ASC` para prevenir deadlocks circulares con aprobaciones concurrentes.
