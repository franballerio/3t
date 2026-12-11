# 01 — Dominio, Diagnóstico Inicial y Requerimientos (v1)

## 1. Propósito del Proyecto

Plataforma web y bot de WhatsApp para la gestión de tesorería y padrón de planteles de hockey sobre césped. El núcleo del **MVP v1** resuelve exclusivamente el padrón de jugadores por temporada, la facturación de cuotas ordinarias y extraordinarias, la recepción y validación automatizada de comprobantes, el seguimiento de morosidad y una **caja simple** de ingresos y egresos del plantel (incluyendo vista y exportación rápida de jugadores morosos).

El modelo de datos se diseña desde el inicio preparado para operar como **multi-tenant (`team_id`)** con el objetivo de comercializar la plataforma a otros clubes una vez validada la v1 en producción con el plantel inicial.

---

## 2. Diagnóstico del Workbook Actual (`cabgebab 2026`)

El análisis de las 7 hojas del workbook original (`Jugadores`, `Amorosos`, `Arbitrajes`, `Handicap`, `Grupos`, `Form` y `Tarjetas`) evidenció problemas estructurales propios de mantener estado relacional en planillas sin restricciones de integridad:

* **Identidad rota por strings libres:** en `Jugadores` hay 37 jugadores reales (22 en `Intermedia`, 15 en `Primera`) más una fila `N/A`. En `Arbitrajes` y `Handicap` aparece `"Crespo, Autista"`, mientras que en `Jugadores` y en el resumen de `Arbitrajes` figura `"Crespo, Bautista"` (computando 0 arbitrajes).
* **Desincronización entre hojas:** `"Ibarra, Juan"` aparece en `Jugadores`, `Amorosos`, `Form`, `Grupos` y arbitra la Fecha 7, pero no figura en `Tarjetas`, `Handicap` ni en el resumen de `Arbitrajes`. Además, `"Avalos, Francisco"` y `"Gallardo, Fermin"` figuran como `Intermedia` en `Jugadores` y `Grupos`, pero bajo `Primera` en `Handicap`.
* **Datos ambiguos y sin tipado estricto:** `Arbitrajes` mezcla formatos de fecha (`14/06/2026` frente a `2026-05-07`) y presenta dos bloques de fechas separados (18 y 11 filas).
* **Sobrecarga semántica en pagos (`Amorosos`):** usar únicamente `P` o celda vacía no permite distinguir entre deuda impaga, exención o meses en los que el jugador aún no formaba parte del plantel (por ejemplo, `"Ibarra, Juan"` tiene `P` recién desde Julio y `"Gallardo, Fermin"` solo hasta Julio).

---

## 3. Reglas de Negocio e Invariantes (v1)

### 3.1 Moneda y Caja Simple
* Todos los valores se expresan en **pesos argentinos enteros (`ARS`)**, almacenados como enteros de 64 bits (`BIGINT`, sin decimales).
* Se implementa una **caja simple auditada** sin contabilidad de doble partida ni cuentas contables paralelas. La caja se compone de:
  * **Cargos emitidos (`player_charges`):** deudas asignadas a jugadores.
  * **Pagos confirmados (`payments`) e imputaciones (`payment_allocations`):** ingresos reales aplicados directamente a cargos abiertos.
  * **Gastos y reintegros (`team_expenses`):** egresos operativos del plantel (Tercer Tiempo, bochas/materiales, eventos y devoluciones a jugadores que pagaron algo de su bolsillo).
* **Medios de pago:** la operación normal es **100% transferencia bancaria / billetera (`BANK_TRANSFER`)**. Se habilita la opción manual en la Web App para que un administrador registre excepcionalmente pagos en efectivo (`CASH`).
* **Sin compensación automática de gastos contra cuotas:** todos los jugadores pagan sus cuotas normales. Cuando un jugador adelanta un gasto adicional para el plantel, se le devuelve el dinero desde la caja y se registra el egreso correspondiente en `team_expenses` (`REIMBURSEMENT`).
* **Sin recargos ni intereses por mora.**

### 3.2 Tipos de Cargos y Regla de Corte Mensual
1. **Cuota mensual ordinaria (`MONTHLY_3T` / `3t`):**
   * Convención operativa habitual de **febrero a noviembre** con monto variable definido mes a mes (el esquema acepta cualquier mes `1..12` para adaptarse a otros clubes).
   * Vence el **día 10 de cada mes**.
   * Aplica al plantel activo según la regla de corte mensual.
2. **Cuota extraordinaria (`EXTRA_INSTALLMENT`):**
   * Cuotas con duración definida **desde–hasta** (por ejemplo: fiesta, bochas).
   * Aplica al plantel activo aplicando la misma regla de corte mensual en cada período emitido.
3. **Pago extraordinario (`EXTRA_ONE_OFF`):**
   * Pago único (por ejemplo: asados, cenas).
   * Se genera deuda únicamente para los **participantes seleccionados**.

**Regla determinista de incorporación a mitad de mes ("paga el mes siguiente"):**
* En las emisiones automáticas sobre plantel activo (`MONTHLY_3T`, `EXTRA_INSTALLMENT`), ingresan únicamente los jugadores en estado `ACTIVE` cuya fecha de incorporación sea menor o igual al primer día del período facturado (`joined_on <= period_start`) y no estén dados de baja antes de esa fecha (`left_on IS NULL OR left_on >= period_start`).
* Si un jugador ingresa después del día 1 del mes (`joined_on > period_start`), no se le devenga el mes en curso y **comienza a pagar automáticamente el mes siguiente**, salvo que un administrador decida incluirlo manualmente de forma explícita.

### 3.3 Imputación Elegida por el Jugador, Pagos Parciales y Cero Saldo a Favor
* **Solo jugadores registrados:** en v1 únicamente se procesan pagos de jugadores existentes en el padrón del plantel, identificados en WhatsApp mediante su teléfono registrado (`phone_e164`). Los pagos enviados por terceros no jugadores quedan fuera de v1.
* **Sin `FIFO` ciego y sin saldo a favor:** se admiten **pagos exactos y pagos parciales** sobre cargos abiertos, pero **no existe saldo a favor**. Todo pago aprobado debe imputarse al 100% de su monto sobre uno o más cargos abiertos del jugador (`SUM(payment_allocations) == payment.amount_ars`), sin superar nunca el saldo pendiente de cada cargo.
* **Resolución de imputación tras validar el comprobante:**
  1. **Auto-imputación sin preguntar (`AUTO_MATCHED`):** si el jugador tiene **1 solo cargo abierto** (y el monto del comprobante es menor o igual a su saldo pendiente) o si el monto coincide **exactamente con la suma total** de todos sus cargos abiertos, el sistema asigna la imputación automáticamente sin hacer preguntas adicionales.
  2. **Selección por chat (`PENDING_PLAYER_SELECTION`):** si el jugador tiene múltiples deudas abiertas y el monto no iguala la suma total (o el OCR no pudo extraer el monto), el bot le informa sus deudas abiertas numeradas con su saldo pendiente y le pide indicar a cuál(es) imputar el pago.
  3. **Consistencia entre monto y deudas elegidas:** cuando el jugador selecciona una o más deudas (`[c_1..c_k]`), el sistema valida que el monto del comprobante cubra completamente los cargos previos (si eligió más de uno) y sea exacto o parcial respecto del último cargo elegido (`SUM(pendientes previos) < monto <= SUM(pendientes elegidos)`). Si falta cubrir monto y quedan otras deudas abiertas, el bot solicita elegir otra deuda; si el monto supera el total adeudado por el jugador o hay inconsistencia, marca advertencia de sobrepago/revisión (`fast_approval_eligible = false`) para resolución manual en la Web App.
  4. **Timeout de 30 minutos:** si el jugador no responde a la selección de deudas dentro de los **30 minutos**, el comprobante pasa igual a la cola de los administradores (`PENDING_APPROVAL`) marcado como **"Imputación pendiente"** (`UNRESOLVED_TIMEOUT`) para que se resuelva desde la Web App sin frenar el cobro.
* **Morosidad derivada:** cualquier cargo activo vencido (`due_date < fecha actual`) con saldo pendiente mayor a cero coloca al jugador en estado moroso. Nunca se almacena como bandera booleana mutable. La Web App expone una vista/exportación clara de morosos al día para asistir al armado de fechas hasta incorporar los módulos deportivos.

### 3.4 Ciclo de Vida, Estados y Estrategia Multi-Tenant
* **Temporadas:** soporte multi-temporada (`2026`, `2027`, etc.) conservando el historial financiero y los cargos de años anteriores.
* **Categorías configurables por plantel:** cada equipo define sus propias categorías (`team_categories`, por ejemplo `Primera`, `Intermedia`, `Quinta`, `Mami Hockey`) y la categoría se registra en la membresía de temporada (`season_memberships.category_id`), evitando sobrescribir el historial cuando un jugador cambia de categoría en otra temporada.
* **Solo dos estados de membresía (`ACTIVE` / `INACTIVE`):**
  * No existen estados especiales de beca ni exención; **las lesiones no eximen del pago** mientras el jugador siga `ACTIVE`.
  * Cuando un jugador deja el plantel se registra `left_on` y pasa a `INACTIVE`: deja de recibir nuevos cargos automáticos (`MONTHLY_3T` / `EXTRA_INSTALLMENT`), pero **conserva exigibles todas sus deudas abiertas previas**.
* **Escala y roles:**
  * Inicio en v1 con **1 plantel** (~37–50 personas), estructura preparada multi-tenant (`team_id`) para sumar más clubes después de v1.
  * Carga pico proyectada: **100 usuarios concurrentes**.
  * Roles por plantel: todos los jugadores cuentan con rol `PLAYER` y hasta un máximo de **3 administradores (`ADMIN`)** por plantel.

### 3.5 Ingesta y Validación de Pagos (`WAHA` + `OCR` + Web / `👍`)
* Cada plantel opera en v1 con **1 línea/sesión dedicada de WhatsApp vía `WAHA`**.
* Los jugadores envían el comprobante (imagen o PDF) por WhatsApp o lo suben desde la Web App.
* Un worker asíncrono almacena el archivo en Object Storage, calcula `SHA-256` y ejecuta `OCR` para extraer:
  * **Monto** (`amount_ars`)
  * **Fecha de transferencia** (`transfer_date`)
  * **Número de operación / referencia** (`operation_number`)
  * **Cuenta destino** (`recipient_cbu_cvu`, `recipient_alias`, `recipient_cuit`)
  * **Datos del pagador** (`payer_cuit`, `payer_name`)
* **Validaciones automáticas antifraude y antiduplicado:**
  1. **Validación de cuenta destino:** si el OCR extrae CBU/CVU, Alias o CUIT destino y **no coincide** con ninguna cuenta bancaria activa configurada para el plantel (`team_bank_accounts`), el comprobante se rechaza automáticamente (`AUTO_REJECTED` / `WRONG_RECIPIENT`) y el bot **avisa al jugador** de inmediato.
  2. **Validación estricta de comprobantes duplicados:** si el `media_sha256` o el `operation_number` ya existen en un comprobante en curso/aprobado o en un pago activo del mismo plantel, el sistema lo rechaza automáticamente (`AUTO_REJECTED` / `DUPLICATE_RECEIPT`) y **avisa al jugador**. Si el comprobante no trae número de operación legible, se aplica una detección heurística por `(payer_cuit, transfer_date, amount_ars)` que levanta una alerta visible para los administradores.
* **Notificación a administradores y doble vía de aprobación:**
  * Cuando un comprobante queda listo para revisión (`PENDING_APPROVAL`), el bot envía **1 mensaje individual a cada administrador activo (máx. 3)** con los datos extraídos, la imputación propuesta (o aviso de imputación pendiente) y el enlace directo a la Web App.
  * Un administrador puede aprobar tanto desde la **Web App** como respondiendo con una **reacción `👍`** al aviso de WhatsApp.
  * **Regla de seguridad para aprobación con `👍`:** la reacción `👍` únicamente se habilita cuando `fast_approval_eligible = true` (`OCR` exitoso con monto válido, cuenta destino validada, sin alertas de duplicado ni sobrepago e imputación ya resuelta). Cualquier caso con `OCR` fallido, monto dudoso, alerta heurística o imputación pendiente bloquea la aprobación rápida con `👍` y exige resolverlo en la Web App.
  * El primer administrador que aprueba consolida el pago en caja simple y el sistema actualiza automáticamente los avisos enviados a los otros administradores indicando quién aprobó.

---

## 4. Roadmap Post-v1 (Fuera del MVP v1)

Una vez validado el núcleo de padrón, cobros y caja simple con el plantel inicial, se planifican las siguientes iteraciones:

* **Comercialización SaaS Multi-Club:** onboarding self-service de nuevos planteles y gestión de múltiples sesiones `WAHA` sobre la base `team_id` ya incorporada en el esquema.
* **Pagos desde cuentas de terceros no registrados:** conciliación de comprobantes enviados por familiares o terceros ajenos al padrón.
* **`Arbitrajes` y `Handicap`:** gestión de torneos/fechas, asignaciones y cálculo de probabilidad de sorteo acoplado en vivo al estado derivado de morosidad.
* **`Grupos` y `Form`:** encuesta de ubicación/disponibilidad de auto y rotación de grupos mensuales.
* **`Tarjetas`:** registro disciplinario por partido y reglas asociadas.
