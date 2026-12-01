'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { DemoProvider } from '@/components/demo/demo-context';
import { DemoShell, type DemoTabId } from '@/components/demo/demo-shell';

const VALID_TABS: DemoTabId[] = ['caja', 'pendientes', 'whatsapp', 'padron', 'cuotas', 'gastos'];

function DemoWithQueryTab() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab') as DemoTabId | null;
  const initialTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'caja';
  return <DemoShell initialTab={initialTab} />;
}

export default function DemoPage() {
  return (
    <DemoProvider>
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-6 py-12 text-sm text-[#71717A]">
            Cargando entorno interactivo...
          </div>
        }
      >
        <DemoWithQueryTab />
      </Suspense>
    </DemoProvider>
  );
}
