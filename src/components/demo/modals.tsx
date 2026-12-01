'use client';

import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { formatArs, getOpenChargesForPlayer } from '@/lib/cashbox-engine';
import type { ExpenseCategory, PaymentMethod } from '@/lib/types';
import { useDemo } from './demo-context';

export function CashPaymentModal({ onClose }: { onClose: () => void }) {
  const { state, recordCashPayment } = useDemo();
  const [playerId, setPlayerId] = useState('p6');
  const [selectedChargeId, setSelectedChargeId] = useState('');
  const [amountInput, setAmountInput] = useState('25000');
  const [notes, setNotes] = useState('Pago en efectivo al cierre de jornada');

  const openCharges = useMemo(
    () => getOpenChargesForPlayer(state, playerId),
    [state, playerId]
  );

  const activeCharge =
    openCharges.find((c) => c.chargeId === selectedChargeId) ?? openCharges[0] ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCharge) return;
    const amount = Number(amountInput);
    const ok = recordCashPayment({
      playerId,
      amountArs: amount,
      paidOn: state.referenceDate,
      allocations: [{ playerChargeId: activeCharge.chargeId, amountArs: amount }],
      notes,
    });
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-[1px] dark:bg-black/65">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#263241] dark:bg-[#151C24]">
        <div className="flex items-center justify-between bg-[#134E2E] px-6 py-4 text-white dark:bg-[#133323]">
          <h3 className="text-base font-bold">Registrar Pago Efectivo</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Jugador
            </label>
            <select
              value={playerId}
              onChange={(e) => {
                setPlayerId(e.target.value);
                setSelectedChargeId('');
              }}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            >
              {state.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Cargo a imputar (100% asignado)
            </label>
            {openCharges.length === 0 ? (
              <p className="mt-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B] dark:border-[#263241] dark:bg-[#1C2530] dark:text-[#94A3B8]">
                Sin cargos abiertos (no se permite saldo a favor).
              </p>
            ) : (
              <select
                value={activeCharge?.chargeId ?? ''}
                onChange={(e) => {
                  setSelectedChargeId(e.target.value);
                  const chg = openCharges.find((c) => c.chargeId === e.target.value);
                  if (chg) setAmountInput(String(chg.pendingAmountArs));
                }}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
              >
                {openCharges.map((chg) => (
                  <option key={chg.chargeId} value={chg.chargeId}>
                    {chg.title} — Pendiente {formatArs(chg.pendingAmountArs)}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Monto recibido (ARS exacto o parcial)
            </label>
            <input
              type="number"
              required
              min={1}
              max={activeCharge?.pendingAmountArs}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Notas
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1C2530]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!activeCharge}
              className="rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E3B22] disabled:opacity-45 dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
            >
              Acreditar efectivo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExpenseModal({ onClose }: { onClose: () => void }) {
  const { state, recordExpense } = useDemo();
  const [category, setCategory] = useState<ExpenseCategory>('REIMBURSEMENT');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [amountInput, setAmountInput] = useState('18000');
  const [reimbursedToPlayerId, setReimbursedToPlayerId] = useState('p5');
  const [description, setDescription] = useState('Devolución compra hielo y gaseosas 3T');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = recordExpense({
      category,
      method,
      amountArs: Number(amountInput),
      description,
      occurredOn: state.referenceDate,
      reimbursedToPlayerId: category === 'REIMBURSEMENT' ? reimbursedToPlayerId : null,
    });
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-[1px] dark:bg-black/65">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#263241] dark:bg-[#151C24]">
        <div className="flex items-center justify-between bg-[#134E2E] px-6 py-4 text-white dark:bg-[#133323]">
          <h3 className="text-base font-bold">Registrar Gasto / Reintegro</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
              >
                <option value="REIMBURSEMENT">Reintegro a jugador</option>
                <option value="TERCER_TIEMPO">Tercer Tiempo</option>
                <option value="MATERIALS">Materiales / Bochas</option>
                <option value="EVENT">Evento</option>
                <option value="OTHER">Otro</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                Medio
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
              >
                <option value="BANK_TRANSFER">Transferencia bancaria</option>
                <option value="CASH">Efectivo</option>
              </select>
            </div>
          </div>

          {category === 'REIMBURSEMENT' && (
            <div>
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                Devolver gasto a jugador
              </label>
              <select
                value={reimbursedToPlayerId}
                onChange={(e) => setReimbursedToPlayerId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
              >
                {state.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Monto (ARS)
            </label>
            <input
              type="number"
              required
              min={1}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Descripción
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1C2530]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#134E2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
            >
              Guardar egreso
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
