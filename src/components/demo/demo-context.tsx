'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  approveSubmission as engineApproveSubmission,
  computeCashboxSummary,
  computePlayerFinancialRows,
  emitBillingItem as engineEmitBillingItem,
  expirePlayerSelection as engineExpirePlayerSelection,
  formatArs,
  recordCashPayment as engineRecordCashPayment,
  recordTeamExpense as engineRecordTeamExpense,
  rejectSubmission as engineRejectSubmission,
  replyPlayerDebtSelection as engineReplyPlayerDebtSelection,
  reversePayment as engineReversePayment,
  submitWahaReceipt as engineSubmitWahaReceipt,
  togglePlayerMembershipStatus as engineToggleMembership,
  voidTeamExpense as engineVoidTeamExpense,
  type ReceiptOcrInput,
} from '@/lib/cashbox-engine';
import { createInitialDemoState } from '@/lib/seed-data';
import type {
  BillingKind,
  DemoState,
  ExpenseCategory,
  MembershipStatus,
  PaymentMethod,
  PlayerFinancialRow,
  TargetScope,
  TeamCashboxSummary,
} from '@/lib/types';

export interface DemoToast {
  id: number;
  tone: 'success' | 'warning' | 'error';
  text: string;
}

interface DemoContextValue {
  state: DemoState;
  cashboxSummary: TeamCashboxSummary;
  playerRows: PlayerFinancialRow[];
  pendingCount: number;
  toast: DemoToast | null;
  dismissToast: () => void;
  showToast: (tone: DemoToast['tone'], text: string) => void;
  approveSubmission: (params: {
    submissionId: string;
    approvedAmountArs: number;
    allocations: Array<{ playerChargeId: string; amountArs: number }>;
    adminId?: string;
    channel?: 'WEB' | 'WHATSAPP_REACTION';
  }) => boolean;
  rejectSubmission: (params: {
    submissionId: string;
    reason: string;
    adminId?: string;
  }) => boolean;
  reactThumbsUpOnWaha: (submissionId: string, adminId: string) => boolean;
  simulatePlayerWahaReceipt: (params: {
    playerId: string;
    ocr: ReceiptOcrInput;
    timestamp?: string;
  }) => void;
  replyPlayerDebtSelection: (params: {
    playerId: string;
    rawText: string;
    timestamp?: string;
  }) => void;
  triggerSelectionTimeout: (playerId: string) => void;
  recordCashPayment: (params: {
    playerId: string;
    amountArs: number;
    paidOn: string;
    allocations: Array<{ playerChargeId: string; amountArs: number }>;
    notes?: string;
  }) => boolean;
  reversePayment: (params: { paymentId: string; reason: string }) => boolean;
  recordExpense: (params: {
    category: ExpenseCategory;
    method: PaymentMethod;
    amountArs: number;
    description: string;
    occurredOn: string;
    reimbursedToPlayerId: string | null;
  }) => boolean;
  voidExpense: (params: { expenseId: string; reason: string }) => void;
  emitBillingItem: (params: {
    kind: BillingKind;
    title: string;
    billingMonth: number | null;
    periodStart: string;
    periodEnd: string;
    dueDate: string;
    amountArs: number;
    targetScope: TargetScope;
    participantPlayerIds?: string[];
  }) => boolean;
  togglePlayerMembership: (playerId: string, nextStatus: MembershipStatus) => void;
  addMidMonthPlayer: (params: {
    fullName: string;
    phoneE164: string;
    categoryId: string;
    joinedOn: string;
  }) => boolean;
  addCategory: (name: string) => boolean;
  toggleWahaConnection: () => void;
  resetDemo: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState>(() => createInitialDemoState());
  const [toast, setToast] = useState<DemoToast | null>(null);

  const showToast = useCallback((tone: DemoToast['tone'], text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const cashboxSummary = useMemo(() => computeCashboxSummary(state), [state]);
  const playerRows = useMemo(() => computePlayerFinancialRows(state), [state]);
  const pendingCount = useMemo(
    () => state.submissions.filter((s) => s.status === 'PENDING_APPROVAL').length,
    [state.submissions]
  );

  const approveSubmission = useCallback<DemoContextValue['approveSubmission']>(
    (params) => {
      try {
        const adminId = params.adminId ?? state.admins[0].id;
        const result = engineApproveSubmission(state, {
          submissionId: params.submissionId,
          approvedAmountArs: params.approvedAmountArs,
          allocations: params.allocations,
          adminId,
          channel: params.channel ?? 'WEB',
        });
        setState(result.state);
        showToast(
          'success',
          `Pago aprobado por ${formatArs(params.approvedAmountArs)} e imputado al 100%.`
        );
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'No se pudo aprobar el pago');
        return false;
      }
    },
    [state, showToast]
  );

  const rejectSubmission = useCallback<DemoContextValue['rejectSubmission']>(
    (params) => {
      try {
        const adminId = params.adminId ?? state.admins[0].id;
        const next = engineRejectSubmission(state, {
          submissionId: params.submissionId,
          reason: params.reason,
          adminId,
        });
        setState(next);
        showToast('warning', 'Comprobante rechazado y jugador notificado por WhatsApp.');
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'No se pudo rechazar');
        return false;
      }
    },
    [state, showToast]
  );

  const reactThumbsUpOnWaha = useCallback<DemoContextValue['reactThumbsUpOnWaha']>(
    (submissionId, adminId) => {
      const sub = state.submissions.find((s) => s.id === submissionId);
      if (!sub) return false;

      if (sub.status !== 'PENDING_APPROVAL') {
        showToast('warning', 'Este pago ya fue procesado por otro administrador.');
        return false;
      }

      if (!sub.fastApprovalEligible || sub.ocrAmountArs === null) {
        showToast(
          'warning',
          'Reacción 👍 bloqueada: este comprobante requiere revisión e imputación en la Web App.'
        );
        return false;
      }

      try {
        const result = engineApproveSubmission(state, {
          submissionId: sub.id,
          approvedAmountArs: sub.ocrAmountArs,
          allocations: sub.proposedAllocations.map((a) => ({
            playerChargeId: a.playerChargeId,
            amountArs: a.amountArs,
          })),
          adminId,
          channel: 'WHATSAPP_REACTION',
        });
        setState(result.state);
        const admin = state.admins.find((a) => a.id === adminId);
        showToast(
          'success',
          `Pago #${sub.paymentNumber} aprobado con 👍 por ${admin?.fullName ?? 'Admin'}. Avisos sincronizados.`
        );
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Error al aprobar con 👍');
        return false;
      }
    },
    [state, showToast]
  );

  const simulatePlayerWahaReceipt = useCallback<DemoContextValue['simulatePlayerWahaReceipt']>(
    (params) => {
      if (state.wahaSessionStatus !== 'CONNECTED') {
        showToast(
          'error',
          'Sesión WAHA desconectada. Reconecta WhatsApp o registra el comprobante por la Web App.'
        );
        return;
      }
      try {
        const res = engineSubmitWahaReceipt(state, params);
        setState(res.state);
        if (res.submission.status === 'AUTO_REJECTED') {
          showToast(
            'error',
            res.submission.autoRejectReason === 'WRONG_RECIPIENT'
              ? 'Rechazo automático: CBU/Alias/CUIT destino inválido. Aviso enviado al jugador.'
              : 'Rechazo automático: comprobante duplicado detectado.'
          );
        } else if (res.submission.status === 'PENDING_PLAYER_SELECTION') {
          showToast('warning', 'El bot solicitó al jugador indicar qué deuda está pagando.');
        } else {
          showToast('success', 'Comprobante procesado por OCR y enviado a los 3 administradores.');
        }
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Error simulando comprobante');
      }
    },
    [state, showToast]
  );

  const replyPlayerDebtSelection = useCallback<DemoContextValue['replyPlayerDebtSelection']>(
    (params) => {
      const next = engineReplyPlayerDebtSelection(state, params);
      setState(next);
      const stillWaiting = Boolean(next.activeDebtSelectionByPlayer[params.playerId]);
      if (stillWaiting) {
        showToast('warning', 'El monto no coincide con las deudas seleccionadas; el bot pidió aclaración.');
      } else {
        showToast('success', 'Imputación confirmada por chat y notificada a los administradores.');
      }
    },
    [state, showToast]
  );

  const triggerSelectionTimeout = useCallback<DemoContextValue['triggerSelectionTimeout']>(
    (playerId) => {
      const next = engineExpirePlayerSelection(state, playerId);
      setState(next);
      showToast(
        'warning',
        'Timeout de 30m ejecutado: pasó a Pendientes como "Imputación pendiente (30m)".'
      );
    },
    [state, showToast]
  );

  const recordCashPayment = useCallback<DemoContextValue['recordCashPayment']>(
    (params) => {
      try {
        const next = engineRecordCashPayment(state, {
          ...params,
          adminName: state.admins[0].fullName,
        });
        setState(next);
        showToast('success', `Pago en efectivo por ${formatArs(params.amountArs)} acreditado.`);
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Error registrando efectivo');
        return false;
      }
    },
    [state, showToast]
  );

  const reversePayment = useCallback<DemoContextValue['reversePayment']>(
    (params) => {
      try {
        const next = engineReversePayment(state, {
          ...params,
          adminName: state.admins[0].fullName,
        });
        setState(next);
        showToast('warning', 'Pago revertido. Las deudas asociadas volvieron a quedar abiertas.');
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Error al revertir pago');
        return false;
      }
    },
    [state, showToast]
  );

  const recordExpense = useCallback<DemoContextValue['recordExpense']>(
    (params) => {
      try {
        const next = engineRecordTeamExpense(state, {
          ...params,
          adminName: state.admins[0].fullName,
        });
        setState(next);
        showToast('success', `Gasto registrado por ${formatArs(params.amountArs)}.`);
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Error registrando gasto');
        return false;
      }
    },
    [state, showToast]
  );

  const voidExpense = useCallback<DemoContextValue['voidExpense']>(
    (params) => {
      const next = engineVoidTeamExpense(state, params);
      setState(next);
      showToast('warning', 'Gasto anulado en caja simple.');
    },
    [state, showToast]
  );

  const emitBillingItem = useCallback<DemoContextValue['emitBillingItem']>(
    (params) => {
      try {
        const res = engineEmitBillingItem(state, params);
        setState(res.state);
        showToast(
          'success',
          `Cuota "${res.billingItem.title}" emitida a ${res.createdCount} jugadores elegibles.`
        );
        return true;
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Error emitiendo cuota');
        return false;
      }
    },
    [state, showToast]
  );

  const togglePlayerMembership = useCallback<DemoContextValue['togglePlayerMembership']>(
    (playerId, nextStatus) => {
      const next = engineToggleMembership(state, playerId, nextStatus);
      setState(next);
      showToast(
        'success',
        nextStatus === 'INACTIVE'
          ? 'Jugador pasado a Inactivo. Deudas previas conservadas.'
          : 'Jugador reactivado en temporada 2026.'
      );
    },
    [state, showToast]
  );

  const addMidMonthPlayer = useCallback<DemoContextValue['addMidMonthPlayer']>(
    (params) => {
      const fullName = params.fullName.trim();
      const phoneE164 = params.phoneE164.trim();
      if (!fullName || !/^\+[1-9][0-9]{7,14}$/.test(phoneE164)) {
        showToast('error', 'Ingresa nombre completo y teléfono válido en formato +549...');
        return false;
      }
      if (state.players.some((p) => p.phoneE164 === phoneE164)) {
        showToast('error', 'Ya existe un jugador registrado con ese número de teléfono.');
        return false;
      }
      const nextId = `p${state.players.length + 1}`;
      setState((prev) => ({
        ...prev,
        players: [
          ...prev.players,
          {
            id: nextId,
            fullName,
            phoneE164,
            categoryId: params.categoryId,
            membershipStatus: 'ACTIVE',
            joinedOn: params.joinedOn,
            leftOn: null,
          },
        ],
      }));
      showToast(
        'success',
        params.joinedOn > '2026-05-01'
          ? `${fullName} incorporado el ${params.joinedOn}. Por corte del día 1 comienza a pagar el mes siguiente.`
          : `${fullName} incorporado al plantel activo.`
      );
      return true;
    },
    [state.players, showToast]
  );

  const addCategory = useCallback<DemoContextValue['addCategory']>(
    (name) => {
      const trimmed = name.trim();
      if (!trimmed) return false;
      if (state.categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
        showToast('error', 'Esa categoría ya existe en el plantel.');
        return false;
      }
      setState((prev) => ({
        ...prev,
        categories: [
          ...prev.categories,
          {
            id: `cat_${prev.categories.length + 1}`,
            name: trimmed,
            sortOrder: prev.categories.length + 1,
            isActive: true,
          },
        ],
      }));
      showToast('success', `Categoría "${trimmed}" agregada al plantel.`);
      return true;
    },
    [state.categories, showToast]
  );

  const toggleWahaConnection = useCallback(() => {
    setState((prev) => ({
      ...prev,
      wahaSessionStatus: prev.wahaSessionStatus === 'CONNECTED' ? 'DISCONNECTED' : 'CONNECTED',
    }));
  }, []);

  const resetDemo = useCallback(() => {
    setState(createInitialDemoState());
    showToast('success', 'Demo restaurada al estado inicial de Temporada 2026.');
  }, [showToast]);

  const value = useMemo<DemoContextValue>(
    () => ({
      state,
      cashboxSummary,
      playerRows,
      pendingCount,
      toast,
      dismissToast,
      showToast,
      approveSubmission,
      rejectSubmission,
      reactThumbsUpOnWaha,
      simulatePlayerWahaReceipt,
      replyPlayerDebtSelection,
      triggerSelectionTimeout,
      recordCashPayment,
      reversePayment,
      recordExpense,
      voidExpense,
      emitBillingItem,
      togglePlayerMembership,
      addMidMonthPlayer,
      addCategory,
      toggleWahaConnection,
      resetDemo,
    }),
    [
      state,
      cashboxSummary,
      playerRows,
      pendingCount,
      toast,
      dismissToast,
      showToast,
      approveSubmission,
      rejectSubmission,
      reactThumbsUpOnWaha,
      simulatePlayerWahaReceipt,
      replyPlayerDebtSelection,
      triggerSelectionTimeout,
      recordCashPayment,
      reversePayment,
      recordExpense,
      voidExpense,
      emitBillingItem,
      togglePlayerMembership,
      addMidMonthPlayer,
      addCategory,
      toggleWahaConnection,
      resetDemo,
    ]
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo must be used inside DemoProvider');
  return ctx;
}
