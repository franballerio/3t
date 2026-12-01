'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  CopyCheck,
  Mic,
  Plus,
  Send,
  ShieldAlert,
  ThumbsUp,
} from 'lucide-react';
import { formatArs, getOpenChargesForPlayer } from '@/lib/cashbox-engine';
import { useDemo } from './demo-context';

export function WhatsAppSimulatorView({
  onOpenPendingTab,
}: {
  onOpenPendingTab: () => void;
}) {
  const {
    state,
    simulatePlayerWahaReceipt,
    replyPlayerDebtSelection,
    triggerSelectionTimeout,
    reactThumbsUpOnWaha,
  } = useDemo();

  const [selectedPlayerId, setSelectedPlayerId] = useState('p6');
  const [selectedAdminId, setSelectedAdminId] = useState(state.admins[0]?.id ?? 'adm_1');
  const [chatInput, setChatInput] = useState('');
  const [simSeq, setSimSeq] = useState(1);

  const selectedPlayer = useMemo(
    () => state.players.find((p) => p.id === selectedPlayerId) ?? state.players[0],
    [state.players, selectedPlayerId]
  );

  const openCharges = useMemo(
    () => getOpenChargesForPlayer(state, selectedPlayer.id),
    [state, selectedPlayer.id]
  );

  const chatMessages = state.playerChats[selectedPlayer.id] ?? [];
  const activeSelection = state.activeDebtSelectionByPlayer[selectedPlayer.id];
  const primaryBank = state.bankAccounts[0];

  const handleSendValidReceipt = (amountArs: number) => {
    const seq = simSeq;
    setSimSeq((prev) => prev + 1);
    simulatePlayerWahaReceipt({
      playerId: selectedPlayer.id,
      ocr: {
        ocrStatus: 'SUCCEEDED',
        amountArs,
        transferDate: state.referenceDate,
        operationNumber: `88392${100 + seq}`,
        recipientCbuCvu: primaryBank.cbuCvu,
        recipientAlias: primaryBank.alias,
        recipientCuit: primaryBank.holderCuit,
        payerCuit: '20351112224',
        payerName: selectedPlayer.fullName,
        mediaSha256: `sim_sha_${selectedPlayer.id}_${seq}_${amountArs}`,
      },
      timestamp: '16:25',
    });
  };

  const handleSendWrongRecipient = () => {
    const seq = simSeq;
    setSimSeq((prev) => prev + 1);
    simulatePlayerWahaReceipt({
      playerId: selectedPlayer.id,
      ocr: {
        ocrStatus: 'SUCCEEDED',
        amountArs: 25_000,
        transferDate: state.referenceDate,
        operationNumber: `77400${100 + seq}`,
        recipientCbuCvu: '0000007900201111222233',
        recipientAlias: 'kiosco.ejemplo.mp',
        recipientCuit: '20112223334',
        payerCuit: '20351112224',
        payerName: selectedPlayer.fullName,
        mediaSha256: `sim_wrong_${seq}`,
      },
      timestamp: '16:25',
    });
  };

  const handleSendDuplicateOp = () => {
    const seq = simSeq;
    setSimSeq((prev) => prev + 1);
    simulatePlayerWahaReceipt({
      playerId: selectedPlayer.id,
      ocr: {
        ocrStatus: 'SUCCEEDED',
        amountArs: 40_000,
        transferDate: '2026-05-10',
        operationNumber: '904827163',
        recipientCbuCvu: primaryBank.cbuCvu,
        recipientAlias: primaryBank.alias,
        recipientCuit: primaryBank.holderCuit,
        payerCuit: '20384910224',
        payerName: selectedPlayer.fullName,
        mediaSha256: `sim_dup_${seq}`,
      },
      timestamp: '16:25',
    });
  };

  const handleSendChatReply = (textOverride?: string) => {
    const text = (textOverride ?? chatInput).trim();
    if (!text) return;
    replyPlayerDebtSelection({
      playerId: selectedPlayer.id,
      rawText: text,
      timestamp: '16:27',
    });
    if (!textOverride) setChatInput('');
  };

  const isDisconnected = state.wahaSessionStatus !== 'CONNECTED';

  return (
    <div className="space-y-6">
      {/* Simulator scenario controls */}
      <div className="m3-card p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Jugador remitente:
              <select
                value={selectedPlayer.id}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                className="ml-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
              >
                {state.players.slice(0, 8).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </label>
            <span className="rounded-full bg-[#E6F6EC] px-3 py-1 text-xs font-semibold text-[#134E2E] dark:border dark:border-[#1E563B] dark:bg-[#133323] dark:text-[#6EE7B7]">
              Deudas abiertas: {openCharges.length} (
              {formatArs(openCharges.reduce((a, c) => a + c.pendingAmountArs, 0))})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSendValidReceipt(35_000)}
              className="rounded-xl bg-[#134E2E] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0E3B22] dark:bg-[#1F7A4C] dark:hover:bg-[#25915A]"
            >
              Enviar comprobante ARS 35.000
            </button>
            <button
              type="button"
              onClick={handleSendWrongRecipient}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1] dark:hover:border-[#F87171] dark:hover:text-[#F87171]"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[#EF4444] dark:text-[#F87171]" />
              CBU destino inválido
            </button>
            <button
              type="button"
              onClick={handleSendDuplicateOp}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:border-[#DC2626] hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1] dark:hover:border-[#F87171] dark:hover:text-[#F87171]"
            >
              <CopyCheck className="h-3.5 w-3.5 text-[#EF4444] dark:text-[#F87171]" />
              Op# duplicada
            </button>
            {activeSelection && (
              <button
                type="button"
                onClick={() => triggerSelectionTimeout(selectedPlayer.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#D97706]"
              >
                <Clock className="h-3.5 w-3.5" />
                Simular timeout 30m
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dual iPhone simulator with full WhatsApp Dark Mode */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Left phone: Player flow */}
        <div className="flex flex-col items-center">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Flujo del Jugador — Selección de Deuda
            </h3>
            {activeSelection && (
              <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[11px] font-semibold text-[#111827]">
                30m
              </span>
            )}
          </div>

          <div className="flex h-[590px] w-full max-w-[348px] flex-col overflow-hidden rounded-[42px] border-[8px] border-[#1E293B] bg-[#EFEAE2] shadow-xl dark:border-[#334155] dark:bg-[#0B141A]">
            {/* iPhone Dynamic Island + WhatsApp App Bar */}
            <div className="bg-[#075E54] px-4 pt-2.5 pb-3 text-white dark:bg-[#1F2C34]">
              <div className="mx-auto mb-2.5 h-4 w-24 rounded-full bg-[#0B141A]" />
              <div className="flex items-center gap-2.5">
                <ArrowLeft className="h-4 w-4 text-white/90" />
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#043933] text-xs font-bold text-white dark:bg-[#134E2E]">
                  3T
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight">
                    Bot 3T Plantel
                  </p>
                  <p className="text-[11px] text-[#D1FAE5]">
                    {isDisconnected ? 'desconectado' : 'en línea'}
                  </p>
                </div>
              </div>
            </div>

            {/* WhatsApp chat wallpaper */}
            <div className="wa-chat-canvas flex-1 space-y-2.5 overflow-y-auto px-3 py-3 text-xs">
              {chatMessages.map((msg) => {
                if (msg.direction === 'INBOUND_PLAYER') {
                  if (msg.kind === 'RECEIPT_CARD') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="w-[82%] rounded-xl rounded-tr-xs bg-[#D9FDD3] p-2 shadow-xs dark:bg-[#005C4B]">
                          <div className="relative rounded-lg border border-[#BAE6FD] bg-white px-3 py-3 text-center dark:border-[#263241] dark:bg-[#151C24]">
                            <span className="inline-block rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-semibold text-[#0369A1] dark:bg-[#1C2530] dark:text-[#38BDF8]">
                              Transferencia enviada
                            </span>
                            <p className="mt-1.5 text-lg font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                              {msg.receiptAmountArs
                                ? formatArs(msg.receiptAmountArs)
                                : 'Comprobante'}
                            </p>
                            {msg.receiptMeta && (
                              <p className="mt-0.5 font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                                {msg.receiptMeta}
                              </p>
                            )}
                            <CheckCircle2 className="mx-auto mt-1.5 h-4 w-4 text-[#1F9D55] dark:text-[#4ADE80]" />
                          </div>
                          <p className="mt-1 text-right text-[10px] text-[#475569] dark:text-[#CBD5E1]">
                            {msg.timestamp} <span className="text-[#0284C7] dark:text-[#53BDEB]">✓✓</span>
                          </p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[78%] rounded-xl rounded-tr-xs bg-[#D9FDD3] px-3 py-2 text-[#111827] shadow-xs dark:bg-[#005C4B] dark:text-[#E9EDEF]">
                        <span>{msg.body}</span>
                        <span className="ml-2 text-[10px] text-[#475569] dark:text-[#CBD5E1]">
                          {msg.timestamp} <span className="text-[#0284C7] dark:text-[#53BDEB]">✓✓</span>
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[86%] rounded-xl rounded-tl-xs bg-white px-3 py-2.5 whitespace-pre-line text-[#111827] shadow-xs dark:bg-[#202C33] dark:text-[#E9EDEF]">
                      <p className="leading-relaxed">{msg.body}</p>
                      <p className="mt-1 text-right text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                        {msg.timestamp}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeSelection && (
              <div className="flex flex-wrap gap-1.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#263241] dark:bg-[#151C24]">
                <button
                  type="button"
                  onClick={() => handleSendChatReply('1 y 3')}
                  className="rounded-full bg-[#134E2E] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#1F7A4C]"
                >
                  Responder &quot;1 y 3&quot;
                </button>
                <button
                  type="button"
                  onClick={() => handleSendChatReply('1 y 2')}
                  className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9]"
                >
                  Responder &quot;1 y 2&quot;
                </button>
                <button
                  type="button"
                  onClick={() => handleSendChatReply('2')}
                  className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#475569] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#94A3B8]"
                >
                  Probar &quot;2&quot;
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChatReply();
              }}
              className="flex items-center gap-2 border-t border-[#CBD5E1] bg-[#F0F2F5] px-3 py-2.5 dark:border-[#263241] dark:bg-[#1F2C34]"
            >
              <Plus className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
              <input
                type="text"
                disabled={!activeSelection}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={activeSelection ? 'Ej: 1 y 3' : 'Message'}
                className="flex-1 rounded-full border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#134E2E] focus:outline-none disabled:opacity-75 dark:border-[#3B4A54] dark:bg-[#2A3942] dark:text-[#E9EDEF] dark:placeholder:text-[#8696A0]"
              />
              {activeSelection && chatInput.trim() ? (
                <button
                  type="submit"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#134E2E] text-white dark:bg-[#1F7A4C]"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              ) : (
                <div className="flex items-center gap-2 text-[#475569] dark:text-[#8696A0]">
                  <Camera className="h-4 w-4" />
                  <Mic className="h-4 w-4" />
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Right phone: Admin 👍 approval flow */}
        <div className="flex flex-col items-center">
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Flujo del Administrador — Aprobación con 👍
            </h3>
            <select
              value={selectedAdminId}
              onChange={(e) => setSelectedAdminId(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-0.5 text-xs font-semibold text-[#0F172A] focus:border-[#134E2E] focus:outline-none dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#F1F5F9] dark:focus:border-[#4ADE80]"
            >
              {state.admins.map((adm) => (
                <option key={adm.id} value={adm.id}>
                  Admin: {adm.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex h-[590px] w-full max-w-[348px] flex-col overflow-hidden rounded-[42px] border-[8px] border-[#1E293B] bg-[#EFEAE2] shadow-xl dark:border-[#334155] dark:bg-[#0B141A]">
            <div className="bg-[#075E54] px-4 pt-2.5 pb-3 text-white dark:bg-[#1F2C34]">
              <div className="mx-auto mb-2.5 h-4 w-24 rounded-full bg-[#0B141A]" />
              <div className="flex items-center gap-2.5">
                <ArrowLeft className="h-4 w-4 text-white/90" />
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#043933] text-xs font-bold text-white dark:bg-[#134E2E]">
                  3T
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight">
                    Bot 3T Plantel
                  </p>
                  <p className="text-[11px] text-[#D1FAE5]">
                    {isDisconnected ? 'desconectado' : 'en línea'}
                  </p>
                </div>
              </div>
            </div>

            <div className="wa-chat-canvas flex-1 space-y-3 overflow-y-auto px-3 py-3 text-xs">
              {state.adminNotices.map((notice) => {
                if (notice.status !== 'ACTIVE') {
                  return (
                    <div key={notice.id} className="space-y-1">
                      <div className="relative rounded-xl rounded-tl-xs bg-white px-3 py-2.5 text-[#111827] shadow-xs dark:bg-[#202C33] dark:text-[#E9EDEF]">
                        <p className="font-medium leading-relaxed">{notice.decisionSummary}</p>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#64748B] dark:text-[#8696A0]">
                          <span>
                            {notice.reactionCount > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#0F172A] dark:border-[#3B4A54] dark:bg-[#2A3942] dark:text-[#E9EDEF]">
                                👍 {notice.reactionCount}
                              </span>
                            )}
                          </span>
                          <span>Editado · {notice.editedAt}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={notice.id} className="space-y-1">
                    <div className="rounded-xl rounded-tl-xs bg-white px-3 py-2.5 text-[#111827] shadow-xs dark:bg-[#202C33] dark:text-[#E9EDEF]">
                      <p className="font-semibold">
                        Nuevo pago #{notice.paymentNumber} — {notice.playerName}
                      </p>
                      <p className="mt-1 text-[#334155] tabular-nums dark:text-[#CBD5E1]">
                        Monto OCR:{' '}
                        {notice.amountArs ? formatArs(notice.amountArs) : 'No legible'}
                        <br />•{' '}
                        {notice.operationNumber ? `Op #${notice.operationNumber}` : 'Sin Op#'}
                        <br />
                        Destino verificado {notice.recipientValidated ? '✅' : '❌'}
                      </p>

                      <p className="mt-2 leading-relaxed text-[#0F172A] dark:text-[#E9EDEF]">
                        Imputación: {notice.allocationSummary}
                      </p>

                      {notice.warnings.length > 0 && (
                        <div className="mt-2 rounded-lg bg-[#FEE2E2] px-2.5 py-1.5 text-[11px] font-medium text-[#991B1B] dark:bg-[#3B181E] dark:text-[#FCA5A5]">
                          {notice.warnings[0]}
                        </div>
                      )}

                      <p className="mt-2 leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                        {notice.fastApprovalEligible ? (
                          <>
                            Reacciona con 👍 para aprobar o abre{' '}
                            <button
                              type="button"
                              onClick={onOpenPendingTab}
                              className="font-medium text-[#0284C7] underline dark:text-[#53BDEB]"
                            >
                              app.3thockey.ar/p/{notice.paymentNumber}
                            </button>
                          </>
                        ) : (
                          <>
                            👍 bloqueado. Revisar en{' '}
                            <button
                              type="button"
                              onClick={onOpenPendingTab}
                              className="font-medium text-[#0284C7] underline dark:text-[#53BDEB]"
                            >
                              app.3thockey.ar/p/{notice.paymentNumber}
                            </button>
                          </>
                        )}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between border-t border-[#F1F5F9] pt-2 dark:border-[#334155]">
                        <button
                          type="button"
                          onClick={() =>
                            reactThumbsUpOnWaha(notice.submissionId, selectedAdminId)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                            notice.fastApprovalEligible
                              ? 'bg-[#E6F6EC] text-[#134E2E] hover:bg-[#134E2E] hover:text-white dark:bg-[#133323] dark:text-[#6EE7B7] dark:hover:bg-[#1F7A4C] dark:hover:text-white'
                              : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#2A3942] dark:text-[#8696A0]'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          Reaccionar 👍
                        </button>
                        <span className="text-[10px] text-[#64748B] dark:text-[#8696A0]">
                          {notice.timestamp}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 border-t border-[#CBD5E1] bg-[#F0F2F5] px-3 py-2.5 text-xs text-[#64748B] dark:border-[#263241] dark:bg-[#1F2C34] dark:text-[#8696A0]">
              <Plus className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
              <div className="flex-1 rounded-full border border-[#CBD5E1] bg-white px-3 py-1.5 dark:border-[#3B4A54] dark:bg-[#2A3942]">
                Message
              </div>
              <Camera className="h-4 w-4 text-[#475569] dark:text-[#8696A0]" />
              <Mic className="h-4 w-4 text-[#475569] dark:text-[#8696A0]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
