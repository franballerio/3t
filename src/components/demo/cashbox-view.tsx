'use client';

import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  buildDelinquentsCsv,
  formatArs,
  formatDisplayDate,
  getOpenChargesForPlayer,
} from '@/lib/cashbox-engine';
import type { PlayerFinancialRow } from '@/lib/types';
import { useDemo } from './demo-context';

export function CashboxView() {
  const { state, cashboxSummary, playerRows, reversePayment, showToast } = useDemo();
  const [filterTab, setFilterTab] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [reversalReasons, setReversalReasons] = useState<Record<string, string>>({});

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playerRows.filter((row) => {
      if (filterTab === 'MOROSOS' && !row.isDelinquent) return false;
      if (filterTab !== 'ALL' && filterTab !== 'MOROSOS' && row.categoryId !== filterTab) {
        return false;
      }
      if (q && !row.fullName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [playerRows, filterTab, query]);

  const selectedPlayer: PlayerFinancialRow | null = useMemo(
    () => playerRows.find((r) => r.playerId === selectedPlayerId) ?? null,
    [playerRows, selectedPlayerId]
  );

  const selectedOpenCharges = useMemo(
    () => (selectedPlayerId ? getOpenChargesForPlayer(state, selectedPlayerId) : []),
    [state, selectedPlayerId]
  );

  const selectedPayments = useMemo(
    () =>
      selectedPlayerId
        ? state.payments
            .filter((p) => p.playerId === selectedPlayerId)
            .sort((a, b) => b.paidOn.localeCompare(a.paidOn))
        : [],
    [state.payments, selectedPlayerId]
  );

  const handleExportCsv = () => {
    const csv = buildDelinquentsCsv(playerRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `morosos-3t-${state.seasonYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(
      'success',
      `CSV exportado con ${cashboxSummary.delinquentCount} jugadores morosos.`
    );
  };

  return (
    <div className="space-y-6">
      {/* 4 Elevated Material KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="m3-card flex flex-col justify-center p-5">
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            Saldo Total Caja
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums sm:text-[26px] dark:text-[#F1F5F9]">
            {formatArs(cashboxSummary.totalBalanceArs)}
          </p>
        </div>

        <div className="m3-card flex flex-col justify-center p-5">
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            Saldo Banco / Transferencias
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums sm:text-[26px] dark:text-[#F1F5F9]">
            {formatArs(cashboxSummary.bankBalanceArs)}
          </p>
        </div>

        <div className="m3-card flex flex-col justify-center p-5">
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            Saldo Efectivo
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums sm:text-[26px] dark:text-[#F1F5F9]">
            {formatArs(cashboxSummary.cashBalanceArs)}
          </p>
        </div>

        <div className="m3-card flex flex-col justify-between p-5">
          <div>
            <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
              Deuda Vencida Total
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#D9383A] tabular-nums sm:text-[26px] dark:text-[#F87171]">
              {formatArs(cashboxSummary.totalOverdueArs)}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              {cashboxSummary.delinquentCount} jugadores morosos
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="mt-3 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#134E2E] hover:text-[#134E2E] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
          >
            Exportar Morosos CSV
          </button>
        </div>
      </section>

      {/* Elevated Roster Table Card */}
      <section className="m3-card overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4 lg:flex-row lg:items-center dark:border-[#263241]">
          <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Estado Financiero del Plantel
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar jugador..."
                className="w-full rounded-full border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#134E2E] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#4ADE80]"
              />
            </div>

            {/* Segmented Material Pill Filter */}
            <div className="inline-flex flex-wrap items-center rounded-full border border-[#CBD5E1] bg-white p-0.5 dark:border-[#334155] dark:bg-[#1C2530]">
              <button
                type="button"
                onClick={() => setFilterTab('ALL')}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                  filterTab === 'ALL'
                    ? 'bg-[#134E2E] text-white dark:bg-[#1F7A4C]'
                    : 'text-[#334155] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Todas
              </button>

              {state.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilterTab(cat.id)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                    filterTab === cat.id
                      ? 'bg-[#134E2E] font-semibold text-white dark:bg-[#1F7A4C]'
                      : 'text-[#334155] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setFilterTab('MOROSOS')}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                  filterTab === 'MOROSOS'
                    ? 'bg-[#134E2E] font-semibold text-white dark:bg-[#1F7A4C]'
                    : 'text-[#334155] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Solo Morosos
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569] dark:border-[#263241] dark:bg-[#1C2530] dark:text-[#94A3B8]">
                <th className="py-3.5 pr-4 pl-5 font-semibold">Jugador</th>
                <th className="px-4 py-3.5 font-semibold">Categoría</th>
                <th className="px-4 py-3.5 font-semibold">Membresía</th>
                <th className="px-4 py-3.5 font-semibold">Total Facturado</th>
                <th className="px-4 py-3.5 font-semibold">Total Pagado</th>
                <th className="px-4 py-3.5 font-semibold">Deuda Vencida</th>
                <th className="py-3.5 pr-5 pl-4 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#263241]">
              {filteredRows.map((row) => (
                <tr
                  key={row.playerId}
                  onClick={() => setSelectedPlayerId(row.playerId)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#1C2530]/70"
                >
                  <td className="py-3.5 pr-4 pl-5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    <div>{row.fullName}</div>
                    {row.joinedOn > '2026-05-01' && (
                      <span className="text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                        Alta {formatDisplayDate(row.joinedOn)} · paga desde junio
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-[#334155] dark:text-[#CBD5E1]">
                    {row.categoryName}
                  </td>
                  <td className="px-4 py-3.5 text-[#334155] dark:text-[#CBD5E1]">
                    {row.membershipStatus === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatArs(row.totalChargedArs)}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatArs(row.totalPaidArs)}
                  </td>
                  <td
                    className={`px-4 py-3.5 font-medium tabular-nums ${
                      row.overdueDebtArs > 0
                        ? 'text-[#D9383A] dark:text-[#F87171]'
                        : 'text-[#0F172A] dark:text-[#F1F5F9]'
                    }`}
                  >
                    {formatArs(row.overdueDebtArs)}
                  </td>
                  <td className="py-3.5 pr-5 pl-4">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold text-white ${
                        row.isDelinquent ? 'bg-[#E04F4F]' : 'bg-[#1F9D55]'
                      }`}
                    >
                      {row.isDelinquent ? 'Moroso' : 'Al día'}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]"
                  >
                    No se encontraron jugadores con ese filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Player financial breakdown Material drawer */}
      {selectedPlayer && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40 backdrop-blur-[1px] dark:bg-black/60">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-[#151C24]">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] bg-[#134E2E] px-6 py-5 text-white dark:border-[#263241] dark:bg-[#133323]">
              <div>
                <p className="text-xs font-medium text-[#BBE5CA]">
                  {selectedPlayer.categoryName} ·{' '}
                  {selectedPlayer.membershipStatus === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                </p>
                <h3 className="mt-1 text-lg font-bold">{selectedPlayer.fullName}</h3>
                <p className="font-mono text-xs text-[#D1FAE5]">{selectedPlayer.phoneE164}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayerId(null)}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto bg-[#F4F6F8] px-6 py-5 dark:bg-[#0C1116]">
              <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs dark:border-[#263241] dark:bg-[#151C24]">
                <div>
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Facturado
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatArs(selectedPlayer.totalChargedArs)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Pagado
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatArs(selectedPlayer.totalPaidArs)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Vencido
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      selectedPlayer.overdueDebtArs > 0
                        ? 'text-[#D9383A] dark:text-[#F87171]'
                        : 'text-[#1F9D55] dark:text-[#4ADE80]'
                    }`}
                  >
                    {formatArs(selectedPlayer.overdueDebtArs)}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8]">
                  Cargos abiertos ({selectedOpenCharges.length})
                </h4>
                {selectedOpenCharges.length === 0 ? (
                  <p className="mt-2 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm text-[#475569] dark:border-[#263241] dark:bg-[#151C24] dark:text-[#94A3B8]">
                    Sin deuda pendiente.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white dark:divide-[#263241] dark:border-[#263241] dark:bg-[#151C24]">
                    {selectedOpenCharges.map((chg) => (
                      <li
                        key={chg.chargeId}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {chg.title}
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                            Vence {formatDisplayDate(chg.dueDate)}
                            {chg.isOverdue ? ' · Vencida' : ' · Por vencer'}
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {formatArs(chg.pendingAmountArs)}
                          </p>
                          {chg.allocatedAmountArs > 0 && (
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              de {formatArs(chg.originalAmountArs)}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8]">
                  Historial de pagos ({selectedPayments.length})
                </h4>
                <ul className="mt-2 space-y-2.5">
                  {selectedPayments.map((pay) => (
                    <li
                      key={pay.id}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm shadow-2xs dark:border-[#263241] dark:bg-[#151C24]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                            {formatArs(pay.amountArs)}
                          </span>
                          <span className="rounded-full bg-[#E6F6EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#134E2E] dark:bg-[#133323] dark:text-[#6EE7B7]">
                            {pay.method === 'BANK_TRANSFER' ? 'Banco' : 'Efectivo'}
                          </span>
                          {pay.status === 'REVERSED' && (
                            <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B] dark:bg-[#3B181E] dark:text-[#FCA5A5]">
                              Revertido
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {formatDisplayDate(pay.paidOn)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {pay.operationNumber ? `Op #${pay.operationNumber} · ` : ''}
                        {pay.notes}
                      </p>

                      {pay.status === 'ACTIVE' && (
                        <div className="mt-3 flex items-center gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#263241]">
                          <input
                            type="text"
                            value={reversalReasons[pay.id] ?? ''}
                            onChange={(e) =>
                              setReversalReasons((prev) => ({
                                ...prev,
                                [pay.id]: e.target.value,
                              }))
                            }
                            placeholder="Motivo de reversión..."
                            className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              reversePayment({
                                paymentId: pay.id,
                                reason: reversalReasons[pay.id] || 'Reversión administrativa',
                              })
                            }
                            className="rounded-lg border border-[#DC2626] px-3 py-1.5 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:border-[#F87171] dark:text-[#F87171] dark:hover:bg-[#3B181E]"
                          >
                            Revertir pago
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                  {selectedPayments.length === 0 && (
                    <li className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm text-[#64748B] dark:border-[#263241] dark:bg-[#151C24] dark:text-[#94A3B8]">
                      Sin pagos registrados aún.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
