import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  MessageSquare,
  ScanSearch,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { InteractivePreview } from '@/components/landing/interactive-preview';
import { ThemeToggle } from '@/components/theme-provider';

export default function LandingPage() {
  const spreadsheetPainPoints = [
    {
      before: 'Nombres tipeados a mano y categorías cruzadas entre 7 hojas',
      after: 'Identidad única por teléfono (+E.164) y categorías configurables por temporada',
      detail:
        'Evita duplicados como "Crespo, Autista" o cambios retroactivos de categoría al pasar de Intermedia a Primera.',
    },
    {
      before: 'Celdas "P" o vacías que confunden morosidad con altas tardías',
      after: 'Membresía Activo / Inactivo y corte automático al día 1 del mes',
      detail:
        'Quien ingresa a mitad de mes comienza a pagar el mes siguiente. Si pasa a Inactivo, conserva sus deudas previas exigibles.',
    },
    {
      before: 'Comprobantes perdidos en chats personales y dobles aprobaciones',
      after: 'Ingesta por WhatsApp (WAHA) + OCR antifraude + lock atómico en Postgres',
      detail:
        'Valida CBU/Alias/CUIT destino, nro. de operación y SHA-256 antes de notificar a los hasta 3 administradores.',
    },
    {
      before: 'Saldo a favor ambiguo y discusiones sobre qué cuota se pagó',
      after: 'Caja simple imputada al 100% sobre la deuda elegida por el jugador',
      detail:
        'Admite pago exacto o parcial sin saldo a favor sin asignar. Si el jugador no responde en 30 minutos, escala a revisión Web.',
    },
  ];

  const workflowSteps = [
    {
      step: '01',
      title: 'Comprobante por WhatsApp',
      icon: MessageSquare,
      description:
        'El jugador envía la captura o PDF al bot WAHA del plantel. El webhook persiste el evento de forma idempotente sin bloquear la respuesta.',
    },
    {
      step: '02',
      title: 'OCR y filtro antifraude',
      icon: ScanSearch,
      description:
        'Extrae monto, fecha, operación, CUIT origen y CBU/Alias/CUIT destino. Rechaza automáticamente destinos ajenos o comprobantes duplicados avisando al jugador.',
    },
    {
      step: '03',
      title: 'Imputación sin ambigüedades',
      icon: CheckCircle2,
      description:
        'Si debe 1 cargo o paga el total exacto, se auto-imputa. Si tiene varias deudas abiertas, el bot le pide elegir por chat (con timeout seguro de 30m).',
    },
    {
      step: '04',
      title: 'Aprobación Web o con 👍',
      icon: Lock,
      description:
        'Notifica a los hasta 3 admins. Los envíos limpios permiten aprobar con 👍 desde WhatsApp; los casos con alertas exigen resolución en la Web App.',
    },
  ];

  const roadmapItems = [
    {
      tag: 'Disponible en v1',
      title: 'Multi-tenant listo para clubes',
      description:
        'Aislamiento por plantel mediante claves compuestas, categorías configurables, cuentas bancarias propias y exportación instantánea de morosos en CSV.',
    },
    {
      tag: 'Post-v1 · Deportivo',
      title: 'Arbitrajes y Handicap',
      description:
        'Gestión de fechas, asignaciones de 5ta/6ta y sorteo acoplado en vivo al estado derivado de morosidad sin mantener planillas paralelas.',
    },
    {
      tag: 'Post-v1 · Logística y Disciplina',
      title: 'Grupos, Encuestas y Tarjetas',
      description:
        'Armado de grupos mensuales por disponibilidad de auto y registro disciplinario de tarjetas por partido sobre la misma membresía de temporada.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#0F172A] dark:bg-[#0C1116] dark:text-[#F1F5F9]">
      {/* Sticky Material Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 shadow-2xs backdrop-blur-xs dark:border-[#263241] dark:bg-[#151C24]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <span className="hidden rounded-full bg-[#E6F6EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#134E2E] sm:inline-block dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
                MVP v1
              </span>
            </Link>

            <nav className="hidden items-center gap-6 text-xs font-semibold text-[#475569] md:flex dark:text-[#94A3B8]">
              <a
                href="#problema"
                className="transition-colors hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
              >
                Problema
              </a>
              <a
                href="#flujo"
                className="transition-colors hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
              >
                Cómo funciona
              </a>
              <a
                href="#reglas"
                className="transition-colors hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
              >
                Reglas de Caja
              </a>
              <a
                href="#roadmap"
                className="transition-colors hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
              >
                Multi-Club
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle compact />
            <Link
              href="/demo?tab=whatsapp"
              className="hidden rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#134E2E] hover:text-[#134E2E] sm:inline-flex dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
            >
              Probar Bot WhatsApp
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
            >
              Abrir Demo Interactiva
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero section */}
        <section className="border-b border-[#E2E8F0] bg-gradient-to-b from-white to-[#F4F6F8] dark:border-[#263241] dark:from-[#111822] dark:to-[#0C1116]">
          <div className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E6F6EC] px-3.5 py-1 text-xs font-semibold text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
                <span className="h-2 w-2 rounded-full bg-[#1F9D55] dark:bg-[#4ADE80]" />
                Tesorería y padrón para planteles de hockey sobre césped
              </div>

              <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#0F172A] sm:text-5xl sm:leading-[1.08] dark:text-[#F1F5F9]">
                Deja atrás las planillas rotas. Controla la caja del plantel directo desde WhatsApp.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg dark:text-[#CBD5E1]">
                Los jugadores envían su comprobante por WhatsApp (
                <span className="font-mono text-sm font-semibold text-[#134E2E] dark:text-[#4ADE80]">
                  WAHA
                </span>
                ), el OCR valida cuenta destino y duplicados, el jugador elige qué deuda paga y los
                administradores aprueban en la Web o con un{' '}
                <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">👍</span>.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#134E2E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
                >
                  Abrir Demo Interactiva
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/demo?tab=whatsapp"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] shadow-2xs transition-colors hover:border-[#134E2E] hover:text-[#134E2E] dark:border-[#334155] dark:bg-[#151C24] dark:text-[#F1F5F9] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                >
                  Simular envío por WhatsApp
                </Link>
              </div>
            </div>

            {/* Interactive embedded Material preview */}
            <div className="mt-12">
              <InteractivePreview />
            </div>
          </div>
        </section>

        {/* Problem comparison section */}
        <section
          id="problema"
          className="border-b border-[#E2E8F0] bg-[#F4F6F8] dark:border-[#263241] dark:bg-[#0C1116]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-wider text-[#134E2E] uppercase dark:text-[#4ADE80]">
                Diagnóstico real
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
                De la planilla rota a reglas verificables en PostgreSQL
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                Diseñado a partir de errores reales detectados en planteles de 37+ jugadores:
                nombres mal escritos entre hojas, altas a mitad de mes sin criterio y pagos
                imposibles de auditar.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              {spreadsheetPainPoints.map((item) => (
                <div key={item.after} className="m3-card flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-start gap-2.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#E04F4F] dark:text-[#F87171]" />
                      <span className="line-through">{item.before}</span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.after}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4-step workflow & OCR anti-fraud */}
        <section
          id="flujo"
          className="border-b border-[#E2E8F0] bg-white dark:border-[#263241] dark:bg-[#111822]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-wider text-[#134E2E] uppercase dark:text-[#4ADE80]">
                  Flujo completo
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
                  Cada peso trazado desde la captura hasta la caja simple
                </h2>
              </div>
              <Link
                href="/demo?tab=pendientes"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E6F6EC] px-3.5 py-2 text-xs font-semibold text-[#134E2E] transition-colors hover:bg-[#D5F0DF] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7] dark:hover:bg-[#1A4630]"
              >
                Probar bandeja de revisión OCR
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {workflowSteps.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 shadow-2xs dark:border-[#263241] dark:bg-[#151C24]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#134E2E] dark:text-[#4ADE80]">
                        {item.step}
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E6F6EC] text-[#134E2E] dark:bg-[#133323] dark:text-[#6EE7B7]">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Simple Cashbox invariants */}
        <section
          id="reglas"
          className="border-b border-[#E2E8F0] bg-[#F4F6F8] dark:border-[#263241] dark:bg-[#0C1116]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <p className="text-xs font-bold tracking-wider text-[#134E2E] uppercase dark:text-[#4ADE80]">
                  Arquitectura de Caja Simple
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
                  Sin sobre-ingeniería contable. Con invariantes garantizados por base de datos.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                  Operación casi 100% bancaria con opción manual excepcional en efectivo. Todos
                  pagan su cuota normal y cualquier compra del plantel se devuelve registrando un
                  egreso auditable.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-[#0F172A] dark:text-[#CBD5E1]">
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F9D55] dark:text-[#4ADE80]" />
                    <span>
                      <strong className="dark:text-[#F1F5F9]">Imputación al 100%:</strong> admite
                      pagos exactos o parciales, pero nunca saldo a favor sin asignar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F9D55] dark:text-[#4ADE80]" />
                    <span>
                      <strong className="dark:text-[#F1F5F9]">Sin doble acreditación:</strong>{' '}
                      hasta 3 administradores reciben el aviso; el primero en aprobar bloquea la fila
                      atómicamente y actualiza los chats restantes.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F9D55] dark:text-[#4ADE80]" />
                    <span>
                      <strong className="dark:text-[#F1F5F9]">Reacción 👍 segura:</strong>{' '}
                      habilitada solo cuando el OCR leyó monto y destino válidos, sin alertas de
                      duplicado y con imputación resuelta.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F9D55] dark:text-[#4ADE80]" />
                    <span>
                      <strong className="dark:text-[#F1F5F9]">Contingencia garantizada:</strong>{' '}
                      aunque la sesión WAHA se desconecte, la Web App mantiene operativa toda la
                      gestión y cobranza.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="m3-card p-6">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#263241]">
                    <span className="font-mono text-xs font-bold text-[#134E2E] dark:text-[#4ADE80]">
                      Invariantes de Modelo (ARS BIGINT)
                    </span>
                    <Users className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" />
                  </div>
                  <div className="mt-4 space-y-3 font-mono text-xs text-[#475569] dark:text-[#94A3B8]">
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#263241] dark:bg-[#1C2530]">
                      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        1. Imputación completa al COMMIT
                      </p>
                      <p className="mt-1">
                        SUM(payment_allocations.amount_ars) == payment.amount_ars
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#263241] dark:bg-[#1C2530]">
                      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        2. Corte de incorporación mensual
                      </p>
                      <p className="mt-1">
                        status = &apos;ACTIVE&apos; AND joined_on &lt;= period_start
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#263241] dark:bg-[#1C2530]">
                      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        3. Antiduplicados en vuelo y activos
                      </p>
                      <p className="mt-1">
                        UNIQUE (team_id, ocr_operation_number) &amp; (team_id, media_sha256)
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#263241] dark:bg-[#1C2530]">
                      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        4. Morosidad derivada
                      </p>
                      <p className="mt-1">
                        EXISTS (charge ACTIVE con due_date &lt; hoy y saldo &gt; 0)
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Multi-club & roadmap */}
        <section id="roadmap" className="bg-white dark:bg-[#111822]">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-wider text-[#134E2E] uppercase dark:text-[#4ADE80]">
                Escalabilidad
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
                Listo para tu plantel hoy. Preparado para más clubes mañana.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {roadmapItems.map((item) => (
                <div key={item.title} className="m3-card p-6">
                  <span className="inline-block rounded-full bg-[#E6F6EC] px-3 py-0.5 text-[11px] font-semibold text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
                    {item.tag}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#134E2E] px-6 py-8 text-white shadow-md sm:flex-row sm:items-center sm:px-8 dark:border dark:border-[#1E563B] dark:bg-[#133323]">
              <div>
                <h3 className="text-lg font-bold">
                  Explora el flujo completo con datos reales de Temporada 2026
                </h3>
                <p className="mt-1 text-sm text-[#D1FAE5]">
                  Prueba aprobar un pago por WhatsApp con 👍, resolver un timeout de 30 minutos o
                  emitir la cuota de junio.
                </p>
              </div>
              <Link
                href="/demo"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#134E2E] shadow-xs transition-colors hover:bg-[#E6F6EC] dark:bg-[#1F7A4C] dark:text-white dark:hover:bg-[#25915A]"
              >
                Abrir Demo Interactiva
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#F4F6F8] dark:border-[#263241] dark:bg-[#0C1116]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-[#64748B] sm:flex-row sm:items-center sm:px-6 dark:text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span>· Gestión financiera y padrón de planteles deportivos</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link
              href="/demo"
              className="hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
            >
              Demo Caja Simple
            </Link>
            <Link
              href="/demo?tab=pendientes"
              className="hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
            >
              Revisión OCR
            </Link>
            <Link
              href="/demo?tab=whatsapp"
              className="hover:text-[#134E2E] dark:hover:text-[#4ADE80]"
            >
              Simulador WAHA
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
