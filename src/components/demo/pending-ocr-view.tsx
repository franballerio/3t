'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Landmark } from 'lucide-react';
import {
  formatArs,
  formatDisplayDate,
  getOpenChargesForPlayer,
  validateDebtSelection,
} from '@/lib/cashbox-engine';
import type { PaymentSubmission } from '@/lib/types';
import { useDemo } from './demo-context';

function getQueueChip(sub: PaymentSubmission): { className: string; label: string } {
  if (sub.hasDuplicateWarning) {
    return {
      className:
        'bg-[#FEE2E2] text-[#991B1B] dark:border dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]',
      label: 'Posible duplicado',
    };
  }
  if (sub.fastApprovalEligible) {
    return {
      className: 'bg-[#1F9D55] text-white',
      label: 'Apto aprobación 👍',
    };
  }
  if (sub.allocationStatus === 'UNRESOLVED_TIMEOUT') {
    return {
      className: 'bg-[#F59E0B] text-[#111827]',
      label: 'Imputación pendiente (30m)',
    };
  }
  if (sub.ocrStatus === 'FAILED') {
    return {
      className: 'bg-[#F59E0B] text-[#111827]',
      label: 'OCR manual requerido',
    };
  }
  if (sub.hasOverpaymentWarning) {
    return {
      className: 'bg-[#E04F4F] text-white',
      label: 'Supera deuda abierta',
    };
  }
  return {
    className: 'bg-[#F59E0B] text-[#111827]',
    label: 'Requiere revisión Web',
  };
}

export function PendingOcrView() {
  const { state, approveSubmission, rejectSubmission } = useDemo();

  const pendingSubmissions = useMemo(
    () => state.submissions.filter((s) => s.status === 'PENDING_APPROVAL'),
    [state.submissions]
  );

  const [selectedSubId, setSelectedSubId] = useState<string>(
    () => pendingSubmissions[0]?.id ?? ''
  );
  const [manualAmountById, setManualAmountById] = useState<Record<string, string>>({});
  const [selectedChargesById, setSelectedChargesById] = useState<Record<string, string[]>>({});
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const activeSub = useMemo(() => {
    const found = pendingSubmissions.find((s) => s.id === selectedSubId);
    return found ?? pendingSubmissions[0] ?? null;
  }, [pendingSubmissions, selectedSubId]);

  useEffect(() => {
    if (activeSub && !selectedChargesById[activeSub.id]) {
      const initialIds = activeSub.proposedAllocations.map((a) => a.playerChargeId);
      setSelectedChargesById((prev) => ({
        ...prev,
        [activeSub.id]: initialIds,
      }));
    }
  }, [activeSub, selectedChargesById]);

  const openCharges = useMemo(
    () => (activeSub ? getOpenChargesForPlayer(state, activeSub.playerId) : []),
    [activeSub, state]
  );

  const effectiveAmount = useMemo(() => {
    if (!activeSub) return 0;
    const raw = manualAmountById[activeSub.id];
    if (raw !== undefined) {
      const parsed = Number(raw.replace(/[^0-9]/g, ''));
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return activeSub.ocrAmountArs ?? 0;
  }, [activeSub, manualAmountById]);

  const checkedIds = activeSub ? selectedChargesById[activeSub.id] ?? [] : [];

  const allocationPreview = useMemo(() => {
    if (!activeSub || effectiveAmount <= 0) {
      return {
        valid: false,
        allocations: [] as Array<{ playerChargeId: string; amountArs: number }>,
        remaining: effectiveAmount,
      };
    }
    const validation = validateDebtSelection(effectiveAmount, checkedIds, openCharges);
    if (validation.ok) {
      return {
        valid: true,
        allocations: validation.allocations.map((a) => ({
          playerChargeId: a.playerChargeId,
          amountArs: a.amountArs,
        })),
        remaining: 0,
      };
    }
    let rem = effectiveAmount;
    const partialList: Array<{ playerChargeId: string; amountArs: number }> = [];
    for (const id of checkedIds) {
      const chg = openCharges.find((c) => c.chargeId === id);
      if (!chg || rem <= 0) continue;
      const take = Math.min(rem, chg.pendingAmountArs);
      partialList.push({ playerChargeId: id, amountArs: take });
      rem -= take;
    }
    return { valid: false, allocations: partialList, remaining: rem };
  }, [activeSub, effectiveAmount, checkedIds, openCharges]);

  const allocatedByChargeId = useMemo(
    () => new Map(allocationPreview.allocations.map((a) => [a.playerChargeId, a.amountArs])),
    [allocationPreview]
  );

  const toggleCharge = (chargeId: string) => {
    if (!activeSub) return;
    setSelectedChargesById((prev) => {
      const current = prev[activeSub.id] ?? [];
      const exists = current.includes(chargeId);
      return {
        ...prev,
        [activeSub.id]: exists
          ? current.filter((id) => id !== chargeId)
          : [...current, chargeId],
      };
    });
  };

  if (!activeSub) {
    return (
      <div className="m3-card px-6 py-16 text-center">
        <p className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          No hay comprobantes pendientes de revisión.
        </p>
        <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94A3B8]">
          Envía un nuevo comprobante desde Flujo WhatsApp (WAHA) o reinicia la demo para volver a
          probar.
        </p>
      </div>
    );
  }

  const totalAllocated = allocationPreview.allocations.reduce((acc, a) => acc + a.amountArs, 0);
  const cbuTail = activeSub.ocrRecipientCbuCvu
    ? `...${activeSub.ocrRecipientCbuCvu.slice(-4)}`
    : 'Sin dato';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Column 1: Review Queue Cards */}
      <section className="space-y-3 lg:col-span-4">
        <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Cola de Revisión ({pendingSubmissions.length})
        </h2>

        <div className="space-y-3">
          {pendingSubmissions.map((sub) => {
            const player = state.players.find((p) => p.id === sub.playerId);
            const chip = getQueueChip(sub);
            const isSelected = sub.id === activeSub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSelectedSubId(sub.id);
                  setRejectOpen(false);
                }}
                className={`block w-full rounded-2xl p-4 text-left transition-all ${
                  isSelected
                    ? 'border-2 border-[#134E2E] bg-[#F3FAF6] shadow-sm dark:border-[#4ADE80] dark:bg-[#132A20]'
                    : 'border border-[#E2E8F0] bg-white shadow-2xs hover:border-[#CBD5E1] dark:border-[#263241] dark:bg-[#151C24] dark:hover:border-[#334155]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {player?.fullName ?? 'Jugador'}
                  </span>
                  <span className="rounded-full bg-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-medium text-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1]">
                    {sub.source === 'WHATSAPP' ? 'WhatsApp' : 'Web'}
                  </span>
                </div>

                <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                  {sub.ocrAmountArs ? formatArs(sub.ocrAmountArs) : 'Sin monto OCR'}
                </p>

                <div className="mt-2.5">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${chip.className}`}
                  >
                    {chip.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Column 2: Attached Receipt Preview */}
      <section className="space-y-3 lg:col-span-4">
        <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Comprobante Adjunto
        </h2>

        <div className="flex min-h-[430px] items-center justify-center rounded-2xl border border-[#CBD5E1] bg-[#E9EEF4] p-5 dark:border-[#263241] dark:bg-[#111822]">
          <div className="relative w-full max-w-[300px] bg-white shadow-md dark:bg-[#1C2530]">
            <div className="px-5 pt-6 pb-8">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#134E2E] text-white dark:bg-[#1F7A4C]">
                <Landmark className="h-5 w-5" />
              </div>

              <p className="mt-3 text-center text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Comprobante de Transferencia
              </p>

              <p className="mt-2 text-center text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                {activeSub.ocrAmountArs ? formatArs(activeSub.ocrAmountArs) : 'Monto ilegible'}
              </p>

              <div className="my-4 border-t border-[#E2E8F0] dark:border-[#334155]" />

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">Fecha:</dt>
                  <dd className="font-mono font-medium text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {formatDisplayDate(activeSub.ocrTransferDate)}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">CBU Destino:</dt>
                  <dd className="break-all font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeSub.ocrRecipientCbuCvu ?? 'No detectado'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">CUIT Origen:</dt>
                  <dd className="font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeSub.ocrPayerCuit ?? 'No detectado'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">Operación:</dt>
                  <dd className="font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeSub.ocrOperationNumber ? `#${activeSub.ocrOperationNumber}` : 'No legible'}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="receipt-serrated-bottom h-3 w-full bg-[#E9EEF4] dark:bg-[#111822]" />
          </div>
        </div>
      </section>

      {/* Column 3: OCR Validations & Charge Allocations */}
      <section className="space-y-4 lg:col-span-4">
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Validaciones Automáticas OCR
          </h2>

          <div className="space-y-1.5">
            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium ${
                activeSub.recipientValidated
                  ? 'bg-[#E6F6EC] text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]'
                  : 'bg-[#FEE2E2] text-[#991B1B] dark:border dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]'
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Cuenta Destino Verificada (CBU Plantel {cbuTail})</span>
            </div>

            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium ${
                activeSub.ocrOperationNumber
                  ? 'bg-[#E6F6EC] text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]'
                  : 'bg-[#FEF3C7] text-[#92400E] dark:border dark:border-[#78350F] dark:bg-[#3B2A11] dark:text-[#FCD34D]'
              }`}
            >
              {activeSub.ocrOperationNumber ? (
                <Check className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {activeSub.ocrOperationNumber
                  ? `Nro. Operación Único (#${activeSub.ocrOperationNumber})`
                  : 'Sin nro. de operación legible'}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#E6F6EC] px-3.5 py-2 text-xs font-medium text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>CUIT Pagador: {activeSub.ocrPayerCuit ?? 'No informado'}</span>
            </div>

            {activeSub.hasDuplicateWarning && activeSub.duplicateWarningReason && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-2 text-xs font-medium text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3B181E] dark:text-[#FCA5A5]">
                {activeSub.duplicateWarningReason}
              </div>
            )}

            {activeSub.ocrStatus === 'FAILED' && (
              <div className="rounded-xl border border-[#CBD5E1] bg-white p-3 dark:border-[#334155] dark:bg-[#151C24]">
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                  Ingresar monto real (ARS)
                </label>
                <input
                  type="number"
                  value={manualAmountById[activeSub.id] ?? ''}
                  onChange={(e) =>
                    setManualAmountById((prev) => ({
                      ...prev,
                      [activeSub.id]: e.target.value,
                    }))
                  }
                  placeholder="Ej: 25000"
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm tabular-nums focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9]"
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Imputación a Cargos Abiertos{' '}
            <span className="font-normal text-[#475569] dark:text-[#94A3B8]">
              (Sin saldo a favor)
            </span>
          </h3>

          <div className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs dark:divide-[#263241] dark:border-[#263241] dark:bg-[#151C24]">
            {openCharges.map((chg) => {
              const isChecked = checkedIds.includes(chg.chargeId);
              const allocatedAmt = allocatedByChargeId.get(chg.chargeId) ?? 0;
              const isFull = isChecked && allocatedAmt === chg.pendingAmountArs;
              const isPartial =
                isChecked && allocatedAmt > 0 && allocatedAmt < chg.pendingAmountArs;

              return (
                <label
                  key={chg.chargeId}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCharge(chg.chargeId)}
                      className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#134E2E] dark:border-[#334155] dark:accent-[#4ADE80]"
                    />
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          isChecked
                            ? 'text-[#0F172A] dark:text-[#F1F5F9]'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {chg.title}
                        {chg.isOverdue ? ' (Vencida)' : ''}
                      </p>
                      <p className="text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                        Pendiente: {formatArs(chg.pendingAmountArs)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#0F172A] tabular-nums dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9]">
                      Asignado: {formatArs(isChecked ? allocatedAmt : 0)}
                    </span>
                    {isFull && (
                      <span className="rounded-full bg-[#1F9D55] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Pago total
                      </span>
                    )}
                    {isPartial && (
                      <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-semibold text-[#111827]">
                        Pago parcial
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
            {openCharges.length === 0 && (
              <p className="p-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
                Este jugador no tiene cargos abiertos para imputar.
              </p>
            )}
          </div>

          {/* Allocation balance banner */}
          <div
            className={`rounded-xl px-3.5 py-2.5 text-center text-xs font-semibold tabular-nums ${
              allocationPreview.valid
                ? 'bg-[#DDF3E4] text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]'
                : 'bg-[#FEF3C7] text-[#92400E] dark:border dark:border-[#78350F] dark:bg-[#3B2A11] dark:text-[#FCD34D]'
            }`}
          >
            Asignado: {formatArs(totalAllocated)} de {formatArs(effectiveAmount)} (Restante:{' '}
            {formatArs(Math.max(0, allocationPreview.remaining))}{' '}
            {allocationPreview.valid ? '✓' : '!'})
          </div>

          {rejectOpen ? (
            <div className="space-y-2 rounded-2xl border border-[#FECACA] bg-white p-3 dark:border-[#7F1D1D] dark:bg-[#151C24]">
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Motivo del rechazo para el jugador..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#DC2626] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9]"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    rejectSubmission({
                      submissionId: activeSub.id,
                      reason: rejectReason || 'Comprobante inválido o duplicado',
                    });
                    setRejectOpen(false);
                    setRejectReason('');
                  }}
                  className="rounded-xl bg-[#DC2626] py-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                >
                  Confirmar rechazo
                </button>
                <button
                  type="button"
                  onClick={() => setRejectOpen(false)}
                  className="rounded-xl border border-[#CBD5E1] py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1C2530]"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={!allocationPreview.valid}
                onClick={() =>
                  approveSubmission({
                    submissionId: activeSub.id,
                    approvedAmountArs: effectiveAmount,
                    allocations: allocationPreview.allocations,
                    channel: 'WEB',
                  })
                }
                className="rounded-xl bg-[#134E2E] px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0E3B22] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
              >
                Aprobar Pago ({formatArs(effectiveAmount)})
              </button>
              <button
                type="button"
                onClick={() => setRejectOpen(true)}
                className="rounded-xl border border-[#DC2626] bg-white px-3 py-2.5 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] dark:border-[#F87171] dark:bg-[#151C24] dark:text-[#F87171] dark:hover:bg-[#3B181E]"
              >
                Rechazar Comprobante
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
