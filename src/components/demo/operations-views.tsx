'use client';

import React, { useState } from 'react';
import { formatArs, formatDisplayDate } from '@/lib/cashbox-engine';
import type { BillingKind, TargetScope } from '@/lib/types';
import { useDemo } from './demo-context';

export function RosterView() {
  const { state, playerRows, togglePlayerMembership, addMidMonthPlayer, addCategory } =
    useDemo();

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+5491150099901');
  const [newCategoryId, setNewCategoryId] = useState(state.categories[0]?.id ?? 'cat_primera');
  const [newJoinedOn, setNewJoinedOn] = useState('2026-05-15');
  const [categoryInput, setCategoryInput] = useState('');

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = addMidMonthPlayer({
      fullName: newName,
      phoneE164: newPhone,
      categoryId: newCategoryId,
      joinedOn: newJoinedOn,
    });
    if (ok) {
      setNewName('');
      setNewPhone(`+549115009${Math.floor(1000 + Math.random() * 8999)}`);
    }
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (addCategory(categoryInput)) setCategoryInput('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <form onSubmit={handleAddPlayer} className="m3-card space-y-4 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Alta de jugador en {state.seasonName}
            </h3>
            <span className="rounded-full bg-[#E6F6EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
              joined_on &gt; día 1 → paga el mes siguiente
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre y apellido"
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
            <input
              type="text"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+54911..."
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
            <select
              value={newCategoryId}
              onChange={(e) => setNewCategoryId(e.target.value)}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            >
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={newJoinedOn}
              onChange={(e) => setNewJoinedOn(e.target.value)}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
          >
            Agregar jugador
          </button>
        </form>

        <form onSubmit={handleAddCategory} className="m3-card space-y-3 p-5">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Categorías configurables
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Sin restricciones fijas en SQL: cada club define sus propias categorías por temporada.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {state.categories.map((c) => (
              <span
                key={c.id}
                className="rounded-full bg-[#E6F6EC] px-3 py-1 text-xs font-semibold text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]"
              >
                {c.name}
              </span>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              placeholder="Ej: Quinta o Mami Hockey"
              className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
            <button
              type="submit"
              className="rounded-xl border border-[#134E2E] bg-white px-3.5 py-2 text-xs font-semibold text-[#134E2E] hover:bg-[#E6F6EC] dark:border-[#4ADE80] dark:bg-[#1C2530] dark:text-[#4ADE80] dark:hover:bg-[#133323]"
            >
              Crear
            </button>
          </div>
        </form>
      </div>

      <div className="m3-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569] dark:border-[#263241] dark:bg-[#1C2530] dark:text-[#94A3B8]">
                <th className="py-3.5 pr-4 pl-5 font-semibold">Jugador</th>
                <th className="px-4 py-3.5 font-semibold">Teléfono WhatsApp</th>
                <th className="px-4 py-3.5 font-semibold">Categoría</th>
                <th className="px-4 py-3.5 font-semibold">Ingreso</th>
                <th className="px-4 py-3.5 font-semibold">Deuda vencida</th>
                <th className="py-3.5 pr-5 pl-4 font-semibold">Membresía</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#263241]">
              {playerRows.map((row) => (
                <tr key={row.playerId} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1C2530]/70">
                  <td className="py-3.5 pr-4 pl-5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    {row.fullName}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[#475569] dark:text-[#94A3B8]">
                    {row.phoneE164}
                  </td>
                  <td className="px-4 py-3.5 text-[#334155] dark:text-[#CBD5E1]">
                    {row.categoryName}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]">
                    {formatDisplayDate(row.joinedOn)}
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
                    <button
                      type="button"
                      onClick={() =>
                        togglePlayerMembership(
                          row.playerId,
                          row.membershipStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
                        )
                      }
                      className={`rounded-full px-3 py-0.5 text-xs font-semibold transition-colors ${
                        row.membershipStatus === 'ACTIVE'
                          ? 'bg-[#1F9D55] text-white hover:bg-[#134E2E]'
                          : 'bg-[#E2E8F0] text-[#334155] hover:bg-[#CBD5E1] dark:bg-[#263241] dark:text-[#CBD5E1] dark:hover:bg-[#334155]'
                      }`}
                    >
                      {row.membershipStatus === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function BillingView() {
  const { state, emitBillingItem } = useDemo();
  const [kind, setKind] = useState<BillingKind>('MONTHLY_3T');
  const [title, setTitle] = useState('Cuota 3T Junio');
  const [amount, setAmount] = useState('28000');
  const [periodStart, setPeriodStart] = useState('2026-06-01');
  const [dueDate, setDueDate] = useState('2026-06-10');
  const [selectedIds, setSelectedIds] = useState<string[]>(['p1', 'p2', 'p6']);

  const targetScope: TargetScope = kind === 'EXTRA_ONE_OFF' ? 'SELECTED_PLAYERS' : 'ACTIVE_ROSTER';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountArs = Number(amount);
    if (!Number.isFinite(amountArs) || amountArs <= 0) return;

    emitBillingItem({
      kind,
      title,
      billingMonth: kind === 'EXTRA_ONE_OFF' ? null : Number(periodStart.slice(5, 7)),
      periodStart,
      periodEnd: periodStart.slice(0, 8) + '30',
      dueDate,
      amountArs,
      targetScope,
      participantPlayerIds: targetScope === 'SELECTED_PLAYERS' ? selectedIds : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="m3-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Emitir nueva cuota o cargo
          </h3>
          <span className="rounded-full bg-[#E6F6EC] px-3 py-0.5 text-xs font-semibold text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
            Sin saldo a favor · Imputación directa
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={kind}
            onChange={(e) => {
              const nextKind = e.target.value as BillingKind;
              setKind(nextKind);
              if (nextKind === 'EXTRA_ONE_OFF') setTitle('Tercer Tiempo Fecha 8');
              if (nextKind === 'MONTHLY_3T') setTitle('Cuota 3T Junio');
              if (nextKind === 'EXTRA_INSTALLMENT') setTitle('Cuota Bochas (2/2)');
            }}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
          >
            <option value="MONTHLY_3T">Cuota mensual 3T (Plantel activo)</option>
            <option value="EXTRA_INSTALLMENT">Cuota extraordinaria (Plantel activo)</option>
            <option value="EXTRA_ONE_OFF">Pago único (Seleccionados)</option>
          </select>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Concepto"
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
          />

          <input
            type="number"
            required
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monto ARS"
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs tabular-nums focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
          />

          <input
            type="date"
            required
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
          />

          <input
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
          />
        </div>

        {targetScope === 'SELECTED_PLAYERS' && (
          <div className="flex flex-wrap gap-2 pt-1">
            {state.players.slice(0, 10).map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    checked
                      ? 'border-[#134E2E] bg-[#134E2E] text-white dark:border-[#1F7A4C] dark:bg-[#1F7A4C]'
                      : 'border-[#CBD5E1] bg-white text-[#334155] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                      )
                    }
                    className="sr-only"
                  />
                  {p.fullName}
                </label>
              );
            })}
          </div>
        )}

        <button
          type="submit"
          className="rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
        >
          Emitir cargos
        </button>
      </form>

      <div className="m3-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569] dark:border-[#263241] dark:bg-[#1C2530] dark:text-[#94A3B8]">
                <th className="py-3.5 pr-4 pl-5 font-semibold">Concepto</th>
                <th className="px-4 py-3.5 font-semibold">Tipo</th>
                <th className="px-4 py-3.5 font-semibold">Alcance</th>
                <th className="px-4 py-3.5 font-semibold">Vencimiento</th>
                <th className="py-3.5 pr-5 pl-4 font-semibold">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#263241]">
              {state.billingItems.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1C2530]/70">
                  <td className="py-3.5 pr-4 pl-5 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {item.title}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[#475569] dark:text-[#94A3B8]">
                    {item.kind}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                    {item.targetScope === 'ACTIVE_ROSTER'
                      ? 'Plantel activo (corte día 1)'
                      : 'Participantes seleccionados'}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]">
                    {formatDisplayDate(item.dueDate)}
                  </td>
                  <td className="py-3.5 pr-5 pl-4 font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatArs(item.amountArs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const EXPENSE_LABELS: Record<string, string> = {
  TERCER_TIEMPO: 'Tercer Tiempo',
  MATERIALS: 'Materiales',
  EVENT: 'Evento',
  REIMBURSEMENT: 'Reintegro a jugador',
  OTHER: 'Otro',
};

export function ExpensesView({ onOpenExpenseModal }: { onOpenExpenseModal: () => void }) {
  const { state, cashboxSummary, voidExpense } = useDemo();
  const playerById = new Map(state.players.map((p) => [p.id, p.fullName]));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="m3-card p-5">
          <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Egresos Banco
          </span>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
            {formatArs(cashboxSummary.totalExpensesBankArs)}
          </p>
        </div>
        <div className="m3-card p-5">
          <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Egresos Efectivo
          </span>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
            {formatArs(cashboxSummary.totalExpensesCashArs)}
          </p>
        </div>
        <div className="m3-card flex items-center justify-between p-5">
          <div>
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              Nuevo egreso
            </span>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
              Gasto operativo o devolución
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenExpenseModal}
            className="rounded-xl bg-[#134E2E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
          >
            + Registrar
          </button>
        </div>
      </div>

      <div className="m3-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569] dark:border-[#263241] dark:bg-[#1C2530] dark:text-[#94A3B8]">
                <th className="py-3.5 pr-4 pl-5 font-semibold">Fecha</th>
                <th className="px-4 py-3.5 font-semibold">Categoría</th>
                <th className="px-4 py-3.5 font-semibold">Descripción</th>
                <th className="px-4 py-3.5 font-semibold">Medio</th>
                <th className="px-4 py-3.5 font-semibold">Monto</th>
                <th className="py-3.5 pr-5 pl-4 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#263241]">
              {state.expenses.map((exp) => (
                <tr
                  key={exp.id}
                  className={
                    exp.status === 'VOIDED'
                      ? 'opacity-50'
                      : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1C2530]/70'
                  }
                >
                  <td className="py-3.5 pr-4 pl-5 text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]">
                    {formatDisplayDate(exp.occurredOn)}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {EXPENSE_LABELS[exp.category] ?? exp.category}
                    {exp.reimbursedToPlayerId && (
                      <span className="mt-0.5 block font-normal text-[#134E2E] dark:text-[#4ADE80]">
                        Reintegro a: {playerById.get(exp.reimbursedToPlayerId)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-[#0F172A] dark:text-[#F1F5F9]">
                    {exp.description}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                    {exp.method === 'BANK_TRANSFER' ? 'Banco' : 'Efectivo'}
                  </td>
                  <td className="px-4 py-3.5 font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatArs(exp.amountArs)}
                  </td>
                  <td className="py-3.5 pr-5 pl-4">
                    {exp.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => voidExpense({ expenseId: exp.id, reason: 'Anulado en demo' })}
                        className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs font-semibold text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:border-[#F87171] dark:hover:text-[#F87171]"
                      >
                        Anular
                      </button>
                    ) : (
                      <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B] dark:bg-[#3B181E] dark:text-[#FCA5A5]">
                        Anulado
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
