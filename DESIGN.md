# Sistema de Diseño UI/UX — 3T Hockey (DESIGN.md)

Sistema visual **Material Design 3 adaptado a tesorería deportiva** sobre React 19 + Vite + Tailwind CSS v4, con soporte nativo **Light / Dark Mode** sin FOUC, verde institucional de cancha (`#134E2E` / `#1F7A4C`), superficies elevadas redondeadas (`.m3-card`), tipografía tabular estricta para montos en `ARS` y simulador fiel de WhatsApp (`WAHA`).

---

## Ruta rápida: Cómo construir una nueva pantalla

Para agregar nuevos módulos del roadmap (`Arbitrajes y Handicap`, `Grupos`, `Tarjetas`) manteniendo consistencia visual y de dominio:

1. **Ubicar la vista en el shell:** integrar el tab o ruta dentro de `frontend/src/components/demo/demo-shell.tsx` sobre el lienzo base `bg-[#F4F6F8] dark:bg-[#0C1116]`.
2. **Componer con tarjetas y jerarquía Material:** agrupar bloques con `.m3-card` (`rounded-2xl`), usar botones primarios `rounded-xl bg-[#134E2E] dark:bg-[#1F7A4C]` y reservar `rounded-full` exclusivamente para chips de estado y filtros segmentados.
3. **Formatear montos e identificadores:** renderizar todo importe entero mediante `formatArs()` (`frontend/src/lib/cashbox-engine.ts`) acompañado de `.tabular-nums`, y usar `font-mono` (`GeistMono`) para `CBU/CVU`, `CUIT`, teléfonos `+E.164` y números de operación.
4. **Validar ambos temas:** alternar `<ThemeToggle />` (`frontend/src/components/theme-provider.tsx`) verificando contraste sobre `.dark` (`#0C1116` / `#151C24`) y legibilidad de controles nativos (`<select>`, `<input type="date">`).

---

## 1. Fundamentos y Arquitectura de Tema (Light & Dark)

| Aspecto | Implementación exacta | Archivo fuente |
| :--- | :--- | :--- |
| Variante por clase en Tailwind v4 | `@custom-variant dark (&:where(.dark, .dark *));` inmediatamente debajo de `@import "tailwindcss";` | `frontend/src/index.css` |
| Controles nativos del navegador | `html { color-scheme: light; }` y `html.dark { color-scheme: dark; }` para datepickers, selects y scrollbars | `frontend/src/index.css` |
| Inicialización sin parpadeo (FOUC) | Script síncrono en `<head>` leyendo `localStorage['3t-theme']` con fallback a `prefers-color-scheme: dark` | `frontend/index.html` |
| Toggle determinista | `<ThemeToggle />` alterna visibilidad de `Moon` (`dark:hidden`) y `Sun` (`hidden dark:inline`) mediante CSS puro | `frontend/src/components/theme-provider.tsx` |

---

## 2. Tokens de Color (Referencia Exacta Light vs. Dark)

### 2.1 Superficies y Bordes

| Rol | Light | Dark | Uso principal |
| :--- | :--- | :--- | :--- |
| **App Canvas** | `#F4F6F8` | `#0C1116` | Fondo global de `/demo`, secciones alternas de `/` y body de drawers |
| **Card / Sidebar / Modal (`.m3-card`)** | `#FFFFFF` · borde `#E2E8F0` | `#151C24` · borde `#263241` | Tarjetas KPI, tabla de plantel, cola OCR, sidebar desktop y modales |
| **Secondary Container / Inputs / Table Header** | `#F8FAFC` / `#F1F5F9` · borde `#CBD5E1` | `#1C2530` · borde `#334155` | Encabezados de tabla, inputs, selectores de temporada y bloques de código |
| **OCR Receipt Viewport** | `#E9EEF4` · papel `#FFFFFF` | `#111822` · papel `#1C2530` | Contenedor del comprobante adjunto con borde dentado inferior |

### 2.2 Jerarquía Tipográfica

| Rol | Light | Dark | Uso principal |
| :--- | :--- | :--- | :--- |
| **Primary Ink** | `#0F172A` | `#F1F5F9` | Títulos, cifras KPI, nombres de jugadores y texto principal |
| **Secondary Ink** | `#334155` / `#475569` | `#CBD5E1` / `#94A3B8` | Subtítulos, categorías, descripciones y navegación inactiva |
| **Muted / Labels** | `#64748B` | `#94A3B8` | Etiquetas de campos, fechas secundarias y metadatos |

### 2.3 Marca (`Hockey Turf Green`) y Estados Semánticos

| Rol | Light | Dark | Uso principal |
| :--- | :--- | :--- | :--- |
| **Primary Action / Active Nav** | `#134E2E` (hover `#0E3B22`) · texto `#FFFFFF` | `#1F7A4C` (hover `#25915A`) · texto `#FFFFFF` | Ítem activo del sidebar, botones primarios, pill activo en filtros y CTAs |
| **Brand Icon & Accent Text** | `#134E2E` | `#4ADE80` | Ícono SVG de `BrandLogo`, etiquetas de sección y links internos |
| **Tonal Green Badge / Banner** | `#E6F6EC` · texto `#134E2E` | `#133323` · texto `#6EE7B7` · borde `#1E563B` | Pill `WAHA Conectado`, validaciones OCR aprobadas y barra de asignación completa |
| **Selected Queue Card** | `#F3FAF6` · borde `2px #134E2E` | `#132A20` · borde `2px #4ADE80` | Tarjeta seleccionada en la cola de revisión OCR |
| **Success Chip** | `#1F9D55` · texto `#FFFFFF` | `#1F9D55` · texto `#FFFFFF` | Chips `Al día`, `Pago total`, `Apto aprobación 👍` y membresía `Activo` |
| **Danger / Delinquent Chip** | `#E04F4F` · texto `#FFFFFF` (KPI `#D9383A`) | `#E04F4F` · texto `#FFFFFF` (KPI `#F87171`) | Chip `Moroso`, cifra `Deuda Vencida Total` y botón outlined `Rechazar Comprobante` (`#DC2626` / `#F87171`) |
| **Danger Tonal Alert** | `#FEE2E2` · texto `#991B1B` | `#3B181E` · texto `#FCA5A5` · borde `#7F1D1D` | Chip `Posible duplicado`, banner de contingencia WAHA y alertas de rechazo |
| **Warning / Partial Chip** | `#F59E0B` · texto `#111827` | `#F59E0B` · texto `#111827` | Chips `Imputación pendiente (30m)`, `Pago parcial` y botón `Simular timeout 30m` |
| **Warning Tonal Banner** | `#FEF3C7` · texto `#92400E` | `#3B2A11` · texto `#FCD34D` · borde `#78350F` | Avisos de OCR sin número de operación o saldo restante distinto de cero |

### 2.4 Tokens del Simulador WhatsApp (`WAHA`)

| Elemento | Light | Dark | Archivo fuente |
| :--- | :--- | :--- | :--- |
| **App Bar WhatsApp** | `#075E54` · texto `#FFFFFF` | `#1F2C34` · texto `#FFFFFF` | `frontend/src/components/demo/whatsapp-simulator-view.tsx` |
| **Chat Canvas (`.wa-chat-canvas`)** | `#EFEAE2` con patrón punteado sutil | `#0B141A` con patrón punteado sutil | `frontend/src/index.css` |
| **Outbound Player Bubble** | `#D9FDD3` · texto `#111827` | `#005C4B` · texto `#E9EDEF` | `frontend/src/components/demo/whatsapp-simulator-view.tsx` |
| **Inbound Bot / Admin Bubble** | `#FFFFFF` · texto `#111827` | `#202C33` · texto `#E9EDEF` | `frontend/src/components/demo/whatsapp-simulator-view.tsx` |
| **Composer Bar & Input** | Barra `#F0F2F5` · input `#FFFFFF` | Barra `#1F2C34` · input `#2A3942` · borde `#3B4A54` | `frontend/src/components/demo/whatsapp-simulator-view.tsx` |

---

## 3. Tipografía, Escala y Reglas Numéricas

Las fuentes se cargan localmente mediante `@fontsource-variable/geist` y `@fontsource-variable/geist-mono` (importadas en `frontend/src/main.tsx` y mapeadas en `frontend/src/index.css`) para garantizar compilación determinista sin dependencias externas en runtime.

| Nivel | Familia | Tamaño / Peso | Regla obligatoria |
| :--- | :--- | :--- | :--- |
| **Hero / H1 Landing** | `GeistSans` | `30px–48px` (`text-3xl sm:text-5xl`), `font-bold`, `tracking-tight` | Máximo contraste sobre fondo limpio |
| **Título de Vista Demo / KPI** | `GeistSans` | `24px–26px` (`text-2xl sm:text-[26px]`), `font-bold` | En montos `ARS`: agregar siempre `.tabular-nums` |
| **Título de Tarjeta / H3** | `GeistSans` | `14px–16px` (`text-sm` / `text-base`), `font-bold` | — |
| **Cuerpo / Celdas de Tabla** | `GeistSans` | `14px` (`text-sm`), `font-normal` / `font-medium` | Celdas monetarias alineadas visualmente con `.tabular-nums` |
| **Badges / Etiquetas** | `GeistSans` | `11px–12px` (`text-[11px]` / `text-xs`), `font-semibold` | — |
| **Datos Bancarios / Teléfonos / Código** | `GeistMono` | `10px–12px` (`font-mono`) | Obligatorio para `CBU/CVU`, `CUIT`, `+549...` y `#Operación` |

> **Regla de formato monetario:** utilizar exclusivamente `formatArs(amount)` (`ARS 1.485.000` con separador de miles `.` por regex determinista) para evitar diferencias de hidratación entre Node.js y el navegador.

---

## 4. Geometría, Elevación y Recetas de Componentes

### Jerarquía de Radios y Utilidades CSS

* **Tarjetas, contenedores de recibos, drawers y modales:** `rounded-2xl` (`16px`). La clase `.m3-card` aplica borde de `1px` y doble sombra Material suave (`rgba(15,23,42,0.04)` en Light; `rgba(0,0,0,0.35)` en Dark).
* **Botones de acción, inputs, selects e ítems del rail lateral:** `rounded-xl` (`12px`).
* **Chips de estado, pills de filtros segmentados y badges WAHA:** `rounded-full`.
* **Comprobante bancario en revisión OCR:** borde inferior dentado mediante `.receipt-serrated-bottom` sobre el viewport `#E9EEF4` / `#111822`.
* **Bisel de teléfonos en simulador WAHA:** `rounded-[42px]` con `border-[8px]` y Dynamic Island superior.

### Recetas Rápidas

| Componente | Clases base recomendadas | Referencia |
| :--- | :--- | :--- |
| **BrandLogo** | `<BrandLogo variant="single \| crossed" size="sm \| md" />` | `frontend/src/components/brand-logo.tsx` |
| **Botón Primario** | `rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]` | `frontend/src/components/demo/demo-shell.tsx` |
| **Botón Secundario** | `rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#134E2E] dark:border-[#334155] dark:bg-[#151C24] dark:text-[#F1F5F9]` | `frontend/src/components/demo/demo-shell.tsx` |
| **Botón Rechazo / Reversión** | `rounded-xl border border-[#DC2626] bg-white text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] dark:border-[#F87171] dark:bg-[#151C24] dark:text-[#F87171] dark:hover:bg-[#3B181E]` | `frontend/src/components/demo/pending-ocr-view.tsx` |
| **Segmented Pill Filter** | Contenedor `rounded-full border p-0.5`; opción activa `rounded-full bg-[#134E2E] text-white dark:bg-[#1F7A4C]` | `frontend/src/components/demo/cashbox-view.tsx` |
| **Input / Select Material** | `rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9]` | `frontend/src/components/demo/operations-views.tsx` |

---

## 5. Patrones de Layout y Reglas UX de Dominio

| Pantalla / Componente | Estructura de Layout | Regla UX de Dominio que hace cumplir |
| :--- | :--- | :--- |
| **Shell de Aplicación** (`frontend/src/components/demo/demo-shell.tsx`) | Sidebar fijo `w-68` en `lg:` + header y rail horizontal desplazable en móvil | Visibilidad permanente del estado de sesión `WAHA` y banner de contingencia Web al desconectarse |
| **Caja y Resumen** (`frontend/src/components/demo/cashbox-view.tsx`) | Grilla de 4 KPI cards (`1/2/4 cols`) + tabla filtrable + drawer lateral de jugador | Exportación CSV inmediata de morosos; los jugadores `Inactivo` muestran su deuda vencida exigible; permite reversión de pagos |
| **Pendientes OCR** (`frontend/src/components/demo/pending-ocr-view.tsx`) | Mesa de trabajo en 3 columnas iguales (`4+4+4`) sobre `lg:` | **Cero saldo a favor:** deshabilita `Aprobar Pago` mientras `Restante !== ARS 0` y muestra chip `Pago total` / `Pago parcial` |
| **Simulador WhatsApp** (`frontend/src/components/demo/whatsapp-simulator-view.tsx`) | Barra de escenarios + 2 teléfonos lado a lado (Jugador vs. Administrador) | Selección numerada de deudas, timeout a 30m y bloqueo de reacción `👍` cuando `fastApprovalEligible === false` |
| **Padrón, Cuotas y Gastos** (`frontend/src/components/demo/operations-views.tsx`, `frontend/src/components/demo/modals.tsx`) | Formularios superiores en cards + tablas completas y modales con header `#134E2E` | Corte mensual al día 1 (`joined_on > día 1 → paga el mes siguiente`), categorías dinámicas y reintegros sin compensar cuotas |
| **Landing + Preview** (`frontend/src/pages/landing-page.tsx`, `frontend/src/components/landing/interactive-preview.tsx`) | Secciones alternadas (`white` / `#F4F6F8`) + preview embebido de 3 tabs en el Hero | Permite operar Caja, OCR y WhatsApp directamente desde `/` antes de pasar a `/demo` |

---

## Checklist de verificación UI

- [ ] **Coherencia Light / Dark:** la nueva vista usa tokens `#F4F6F8` / `#0C1116` (canvas) y `.m3-card` (`#FFFFFF` / `#151C24`) sin fondos blancos duros en modo oscuro.
- [ ] **Tipografía tabular:** todos los montos `ARS` usan `formatArs()` y `.tabular-nums`; los `CBU`, `CUIT` y teléfonos usan `font-mono`.
- [ ] **Invariante sin saldo a favor:** ningún flujo de pago permite confirmar si queda dinero sin asignar o si excede los cargos seleccionados.
- [ ] **Guard de aprobación rápida:** la aprobación con `👍` solo se habilita cuando `fastApprovalEligible === true`.
- [ ] **Accesibilidad de formularios:** todos los `<select>` e `<input>` mantienen contraste adecuado bajo `color-scheme: dark`.

---

## Próximo paso

Al implementar el backend y conectar los módulos futuros sobre esta interfaz, consultar la especificación de dominio en [dominio_y_requerimientos.md](file:///home/fballerio/Projects/3t/dominio_y_requerimientos.md), el esquema relacional en [schema_postgresql_y_contratos.md](file:///home/fballerio/Projects/3t/schema_postgresql_y_contratos.md) y los flujos concurrentes en [flujos_de_ejecuci_n_y_concurrencia.md](file:///home/fballerio/Projects/3t/flujos_de_ejecuci_n_y_concurrencia.md).
