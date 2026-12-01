'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { CashboxView } from '@/components/demo/cashbox-view';
import { DemoProvider, useDemo } from '@/components/demo/demo-context';
import { PendingOcrView } from '@/components/demo/pending-ocr-view';
import { WhatsAppSimulatorView } from '@/components/demo/whatsapp-simulator-view';

type PreviewKey = 'caja' | 'ocr' | 'whatsapp';

function PreviewFrameInner() {
  const [active, setActive] = useState<PreviewKey>('caja');
  const { pendingCount, state, toggleWahaConnection } = useDemo();

  const tabs: Array<{ key: PreviewKey; label: string; route: string }> = [
    { key: 'caja', label: '01 · Caja y Morosidad', route: '/demo?tab=caja' },
    {
      key: 'ocr',
      label: `02 · Revisión OCR (${pendingCount})`,
      route: '/demo?tab=pendientes',
    },
    { key: 'whatsapp', label: '03 · Flujo WhatsApp + 👍', route: '/demo?tab=whatsapp' },
  ];

  const activeRoute = tabs.find((t) => t.key === active)?.route ?? '/demo';
  const isConnected = state.wahaSessionStatus === 'CONNECTED';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-full border border-[#CBD5E1] bg-white p-1 shadow-2xs dark:border-[#334155] dark:bg-[#151C24]">
          {tabs.map((tab) => {
            const isSelected = active === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActive(tab.key)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-[#134E2E] text-white shadow-2xs dark:bg-[#1F7A4C]'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <Link
          href={activeRoute}
          className="inline-flex items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#134E2E] transition-colors hover:border-[#134E2E] hover:bg-[#E6F6EC] dark:border-[#334155] dark:bg-[#151C24] dark:text-[#4ADE80] dark:hover:border-[#4ADE80] dark:hover:bg-[#133323]"
        >
          Abrir pantalla completa en /demo
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Elevated Material Live Preview Window */}
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F4F6F8] shadow-lg dark:border-[#263241] dark:bg-[#0C1116]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-5 py-3 dark:border-[#263241] dark:bg-[#151C24]">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-medium text-[#475569] dark:bg-[#1C2530] dark:text-[#94A3B8]">
              {state.teamName} · {state.seasonName}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleWahaConnection}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
              isConnected
                ? 'bg-[#E6F6EC] text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]'
                : 'bg-[#FEE2E2] text-[#991B1B] dark:border dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-[#1F9D55] dark:bg-[#4ADE80]' : 'bg-[#EF4444]'
              }`}
            />
            {isConnected ? 'WAHA Conectado • +54 9 11 4582-9100' : 'WAHA Contingencia Web'}
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {active === 'caja' && <CashboxView />}
          {active === 'ocr' && <PendingOcrView />}
          {active === 'whatsapp' && (
            <WhatsAppSimulatorView onOpenPendingTab={() => setActive('ocr')} />
          )}
        </div>
      </div>
    </div>
  );
}

export function InteractivePreview() {
  return (
    <DemoProvider>
      <PreviewFrameInner />
    </DemoProvider>
  );
}
