'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  CircleDollarSign,
  FileText,
  LayoutGrid,
  MessageSquare,
  Receipt,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-provider';
import { CashboxView } from './cashbox-view';
import { useDemo } from './demo-context';
import { CashPaymentModal, ExpenseModal } from './modals';
import { BillingView, ExpensesView, RosterView } from './operations-views';
import { PendingOcrView } from './pending-ocr-view';
import { WhatsAppSimulatorView } from './whatsapp-simulator-view';

export type DemoTabId = 'caja' | 'pendientes' | 'whatsapp' | 'padron' | 'cuotas' | 'gastos';

const TAB_HEADER_COPY: Record<
  DemoTabId,
  { title: string; subtitle?: string; breadcrumb?: string }
> = {
  caja: {
    title: 'Caja del Plantel y Morosidad',
  },
  pendientes: {
    breadcrumb: 'Comprobantes Pendientes',
    title: 'Comprobantes Pendientes',
    subtitle: 'Revisión de comprobantes OCR e imputación manual',
  },
  whatsapp: {
    title: 'Flujo WhatsApp (WAHA)',
    subtitle: 'Simulador en vivo de selección de deudas y aprobación con 👍',
  },
  padron: {
    title: 'Padrón y Categorías',
    subtitle: 'Membresías Activo / Inactivo, categorías configurables y corte al día 1',
  },
  cuotas: {
    title: 'Cuotas y Cargos',
    subtitle: 'Emisión de cuotas ordinarias, extraordinarias y cargos puntuales',
  },
  gastos: {
    title: 'Gastos y Reintegros',
    subtitle: 'Registro de egresos operativos y devoluciones a jugadores desde caja',
  },
};

export function DemoShell({
  embedded = false,
  initialTab = 'caja',
}: {
  embedded?: boolean;
  initialTab?: DemoTabId;
}) {
  const {
    state,
    pendingCount,
    toast,
    dismissToast,
    toggleWahaConnection,
    resetDemo,
  } = useDemo();

  const [activeTab, setActiveTab] = useState<DemoTabId>(initialTab);
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => dismissToast(), 4500);
    return () => clearTimeout(timer);
  }, [toast, dismissToast]);

  const navItems: Array<{
    id: DemoTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'caja', label: 'Caja y Resumen', icon: Wallet },
    { id: 'pendientes', label: `Comprobantes Pendientes (${pendingCount})`, icon: FileText },
    { id: 'whatsapp', label: 'Flujo WhatsApp (WAHA)', icon: MessageSquare },
    { id: 'padron', label: 'Padrón y Categorías', icon: LayoutGrid },
    { id: 'cuotas', label: 'Cuotas y Cargos', icon: CircleDollarSign },
    { id: 'gastos', label: 'Gastos y Reintegros', icon: Receipt },
  ];

  const isConnected = state.wahaSessionStatus === 'CONNECTED';
  const headerCopy = TAB_HEADER_COPY[activeTab];

  if (embedded) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F4F6F8] shadow-sm dark:border-[#263241] dark:bg-[#0C1116]">
        <div className="p-5 sm:p-6">
          {activeTab === 'caja' && <CashboxView />}
          {activeTab === 'pendientes' && <PendingOcrView />}
          {activeTab === 'whatsapp' && (
            <WhatsAppSimulatorView onOpenPendingTab={() => setActiveTab('pendientes')} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F8] lg:flex-row dark:bg-[#0C1116]">
      {/* Persistent Material Sidebar (Desktop) */}
      <aside className="hidden w-68 shrink-0 flex-col justify-between border-r border-[#E2E8F0] bg-white px-4 py-6 lg:flex dark:border-[#263241] dark:bg-[#151C24]">
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link href="/" className="inline-block transition-opacity hover:opacity-80">
              <BrandLogo />
            </Link>
            <ThemeToggle compact />
          </div>

          <div className="space-y-2.5 px-1">
            <div className="flex items-center justify-between rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9]">
              <span>{state.seasonName}</span>
              <ChevronDown className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" />
            </div>

            <button
              type="button"
              onClick={toggleWahaConnection}
              title="Simular estado de sesión WAHA"
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                isConnected
                  ? 'bg-[#E6F6EC] text-[#134E2E] hover:bg-[#D5F0DF] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7] dark:hover:bg-[#1A4630]'
                  : 'bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA] dark:border dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isConnected ? 'bg-[#1F9D55] dark:bg-[#4ADE80]' : 'bg-[#EF4444]'
                }`}
              />
              <span className="truncate">
                {isConnected
                  ? 'WAHA Conectado • +54 9 11 4582-9100'
                  : 'WAHA Desconectado • Contingencia'}
              </span>
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#134E2E] text-white shadow-xs dark:bg-[#1F7A4C]'
                      : 'text-[#1E293B] hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1C2530]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  />
                  <span className="leading-snug">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#E2E8F0] pt-4 dark:border-[#263241]">
          <button
            type="button"
            onClick={resetDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#334155] transition-colors hover:border-[#134E2E] hover:text-[#134E2E] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar Demo
          </button>
        </div>
      </aside>

      {/* Mobile Header + Scrollable Nav Rail */}
      <div className="border-b border-[#E2E8F0] bg-white px-4 py-3 lg:hidden dark:border-[#263241] dark:bg-[#151C24]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/">
            <BrandLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={toggleWahaConnection}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                isConnected
                  ? 'bg-[#E6F6EC] text-[#134E2E] dark:bg-[#133323] dark:text-[#6EE7B7]'
                  : 'bg-[#FEE2E2] text-[#991B1B] dark:bg-[#3B181E] dark:text-[#FCA5A5]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? 'bg-[#1F9D55] dark:bg-[#4ADE80]' : 'bg-[#EF4444]'
                }`}
              />
              WAHA
            </button>
            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#334155] dark:border-[#334155] dark:text-[#CBD5E1]"
            >
              <RotateCcw className="h-3 w-3" />
              Reiniciar
            </button>
          </div>
        </div>

        <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#134E2E] text-white dark:bg-[#1F7A4C]'
                    : 'bg-[#F1F5F9] text-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Contingency banner when WAHA session is simulated as disconnected */}
        {!isConnected && (
          <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-center text-xs font-medium text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]">
            Sesión WAHA desconectada (contingencia activa): la Web App sigue operando al 100% para
            aprobar pagos pendientes, registrar efectivo y cargar gastos.{' '}
            <button
              type="button"
              onClick={toggleWahaConnection}
              className="ml-1 font-semibold underline"
            >
              Reconectar WAHA
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {/* Dynamic Material Page Header */}
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              {headerCopy.breadcrumb ? (
                <div className="flex items-center gap-2">
                  <BrandLogo variant="crossed" size="sm" />
                  <span className="text-lg text-[#94A3B8]">›</span>
                  <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl dark:text-[#F1F5F9]">
                    {headerCopy.breadcrumb}
                  </h1>
                </div>
              ) : (
                <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-[26px] dark:text-[#F1F5F9]">
                  {headerCopy.title}
                </h1>
              )}
              {headerCopy.subtitle && (
                <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
                  {headerCopy.subtitle}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCashModalOpen(true)}
                className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors hover:border-[#134E2E] hover:text-[#134E2E] sm:text-sm dark:border-[#334155] dark:bg-[#151C24] dark:text-[#F1F5F9] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
              >
                + Registrar Pago Efectivo
              </button>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(true)}
                className="rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0E3B22] sm:text-sm dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
              >
                + Registrar Gasto / Reintegro
              </button>
            </div>
          </div>

          {activeTab === 'caja' && <CashboxView />}
          {activeTab === 'pendientes' && <PendingOcrView />}
          {activeTab === 'whatsapp' && (
            <WhatsAppSimulatorView onOpenPendingTab={() => setActiveTab('pendientes')} />
          )}
          {activeTab === 'padron' && <RosterView />}
          {activeTab === 'cuotas' && <BillingView />}
          {activeTab === 'gastos' && (
            <ExpensesView onOpenExpenseModal={() => setExpenseModalOpen(true)} />
          )}
        </main>
      </div>

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed right-5 bottom-5 z-50 flex max-w-md items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.tone === 'success'
              ? 'border-[#BBE5CA] bg-[#E6F6EC] text-[#134E2E] dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]'
              : toast.tone === 'warning'
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-[#78350F] dark:bg-[#3B2A11] dark:text-[#FCD34D]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={dismissToast} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {cashModalOpen && <CashPaymentModal onClose={() => setCashModalOpen(false)} />}
      {expenseModalOpen && <ExpenseModal onClose={() => setExpenseModalOpen(false)} />}
    </div>
  );
}
