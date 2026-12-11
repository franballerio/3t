import { useSearchParams } from 'react-router';
import { DemoProvider } from '@/components/demo/demo-context';
import { DemoShell, type DemoTabId } from '@/components/demo/demo-shell';

const VALID_TABS: DemoTabId[] = ['caja', 'pendientes', 'whatsapp', 'padron', 'cuotas', 'gastos'];

function DemoWithQueryTab() {
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as DemoTabId | null;
  const initialTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'caja';
  return <DemoShell initialTab={initialTab} />;
}

export default function DemoPage() {
  return (
    <DemoProvider>
      <DemoWithQueryTab />
    </DemoProvider>
  );
}
