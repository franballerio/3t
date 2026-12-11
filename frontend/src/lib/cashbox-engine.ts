import type {
  AdminWahaNotice,
  ApprovalChannel,
  AutoRejectReason,
  BillingItem,
  BillingKind,
  DemoState,
  ExpenseCategory,
  MembershipStatus,
  OcrStatus,
  OpenChargeSummary,
  Payment,
  PaymentAllocation,
  PaymentMethod,
  PaymentSubmission,
  PlayerCharge,
  PlayerFinancialRow,
  ProposedAllocation,
  RosterPlayer,
  TargetScope,
  TeamCashboxSummary,
  TeamExpense,
  WhatsAppChatMessage,
} from './types.ts';

export function formatArs(amount: number): string {
  const negative = amount < 0;
  const absInt = Math.round(Math.abs(amount));
  const formatted = String(absInt).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return negative ? `-ARS ${formatted}` : `ARS ${formatted}`;
}

export function formatDisplayDate(isoDate: string | null): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function computeFastApprovalEligible(input: {
  ocrStatus: OcrStatus;
  ocrAmountArs: number | null;
  recipientValidated: boolean;
  hasDuplicateWarning: boolean;
  hasOverpaymentWarning: boolean;
  allocationStatus: PaymentSubmission['allocationStatus'];
}): boolean {
  return (
    input.ocrStatus === 'SUCCEEDED' &&
    input.ocrAmountArs !== null &&
    input.ocrAmountArs > 0 &&
    input.recipientValidated &&
    !input.hasDuplicateWarning &&
    !input.hasOverpaymentWarning &&
    (input.allocationStatus === 'AUTO_MATCHED' || input.allocationStatus === 'PLAYER_SELECTED')
  );
}

export function getOpenChargesForPlayer(
  state: DemoState,
  playerId: string
): OpenChargeSummary[] {
  const activePaymentIds = new Set(
    state.payments.filter((p) => p.status === 'ACTIVE').map((p) => p.id)
  );

  const allocatedByCharge = new Map<string, number>();
  for (const alloc of state.allocations) {
    if (!activePaymentIds.has(alloc.paymentId)) continue;
    allocatedByCharge.set(
      alloc.playerChargeId,
      (allocatedByCharge.get(alloc.playerChargeId) ?? 0) + alloc.amountArs
    );
  }

  return state.charges
    .filter((c) => c.playerId === playerId && c.status === 'ACTIVE')
    .map((c) => {
      const allocatedAmountArs = allocatedByCharge.get(c.id) ?? 0;
      const pendingAmountArs = Math.max(0, c.amountArs - allocatedAmountArs);
      return {
        chargeId: c.id,
        title: c.title,
        kind: c.kind,
        dueDate: c.dueDate,
        originalAmountArs: c.amountArs,
        allocatedAmountArs,
        pendingAmountArs,
        isOverdue: pendingAmountArs > 0 && c.dueDate < state.referenceDate,
      };
    })
    .filter((c) => c.pendingAmountArs > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.chargeId.localeCompare(b.chargeId));
}

export function computePlayerFinancialRows(state: DemoState): PlayerFinancialRow[] {
  const categoryNameById = new Map(state.categories.map((c) => [c.id, c.name]));
  const activePaymentIds = new Set(
    state.payments.filter((p) => p.status === 'ACTIVE').map((p) => p.id)
  );

  const allocatedByCharge = new Map<string, number>();
  for (const alloc of state.allocations) {
    if (!activePaymentIds.has(alloc.paymentId)) continue;
    allocatedByCharge.set(
      alloc.playerChargeId,
      (allocatedByCharge.get(alloc.playerChargeId) ?? 0) + alloc.amountArs
    );
  }

  return state.players.map((player) => {
    const activeCharges = state.charges.filter(
      (c) => c.playerId === player.id && c.status === 'ACTIVE'
    );
    let totalChargedArs = 0;
    let totalPaidArs = 0;
    let overdueDebtArs = 0;

    for (const charge of activeCharges) {
      const allocated = allocatedByCharge.get(charge.id) ?? 0;
      const pending = Math.max(0, charge.amountArs - allocated);
      totalChargedArs += charge.amountArs;
      totalPaidArs += allocated;
      if (pending > 0 && charge.dueDate < state.referenceDate) {
        overdueDebtArs += pending;
      }
    }

    const totalDebtArs = Math.max(0, totalChargedArs - totalPaidArs);
    return {
      playerId: player.id,
      fullName: player.fullName,
      phoneE164: player.phoneE164,
      categoryId: player.categoryId,
      categoryName: categoryNameById.get(player.categoryId) ?? 'Sin categoría',
      membershipStatus: player.membershipStatus,
      joinedOn: player.joinedOn,
      leftOn: player.leftOn,
      totalChargedArs,
      totalPaidArs,
      totalDebtArs,
      overdueDebtArs,
      isDelinquent: overdueDebtArs > 0,
    };
  });
}

export function computeCashboxSummary(state: DemoState): TeamCashboxSummary {
  let totalCollectedBankArs = 0;
  let totalCollectedCashArs = 0;
  for (const payment of state.payments) {
    if (payment.status !== 'ACTIVE') continue;
    if (payment.method === 'BANK_TRANSFER') totalCollectedBankArs += payment.amountArs;
    if (payment.method === 'CASH') totalCollectedCashArs += payment.amountArs;
  }

  let totalExpensesBankArs = 0;
  let totalExpensesCashArs = 0;
  for (const expense of state.expenses) {
    if (expense.status !== 'ACTIVE') continue;
    if (expense.method === 'BANK_TRANSFER') totalExpensesBankArs += expense.amountArs;
    if (expense.method === 'CASH') totalExpensesCashArs += expense.amountArs;
  }

  const bankBalanceArs = totalCollectedBankArs - totalExpensesBankArs;
  const cashBalanceArs = totalCollectedCashArs - totalExpensesCashArs;
  const rows = computePlayerFinancialRows(state);

  let totalOverdueArs = 0;
  let totalOutstandingDebtArs = 0;
  let delinquentCount = 0;
  for (const row of rows) {
    totalOverdueArs += row.overdueDebtArs;
    totalOutstandingDebtArs += row.totalDebtArs;
    if (row.isDelinquent) delinquentCount += 1;
  }

  return {
    totalCollectedBankArs,
    totalCollectedCashArs,
    totalExpensesBankArs,
    totalExpensesCashArs,
    bankBalanceArs,
    cashBalanceArs,
    totalBalanceArs: bankBalanceArs + cashBalanceArs,
    totalOverdueArs,
    totalOutstandingDebtArs,
    delinquentCount,
  };
}

export type DebtSelectionValidationResult =
  | { ok: true; allocations: ProposedAllocation[] }
  | {
      ok: false;
      reason:
        | 'NO_CHARGES_SELECTED'
        | 'UNKNOWN_CHARGE'
        | 'AMOUNT_EXCEEDS_SELECTED'
        | 'REDUNDANT_SELECTED_CHARGE';
      remainingUnallocatedArs?: number;
    };

export function validateDebtSelection(
  amountArs: number,
  selectedChargeIds: string[],
  openCharges: Array<{ chargeId: string; pendingAmountArs: number }>
): DebtSelectionValidationResult {
  const uniqueIds = Array.from(new Set(selectedChargeIds));
  if (uniqueIds.length === 0) {
    return { ok: false, reason: 'NO_CHARGES_SELECTED' };
  }

  const chargeMap = new Map(openCharges.map((c) => [c.chargeId, c.pendingAmountArs]));
  let remaining = amountArs;
  const allocations: ProposedAllocation[] = [];

  for (let i = 0; i < uniqueIds.length; i += 1) {
    const chargeId = uniqueIds[i];
    const pending = chargeMap.get(chargeId);
    if (pending === undefined || pending <= 0) {
      return { ok: false, reason: 'UNKNOWN_CHARGE' };
    }
    if (remaining <= 0) {
      return { ok: false, reason: 'REDUNDANT_SELECTED_CHARGE' };
    }
    const allocate = Math.min(remaining, pending);
    allocations.push({
      playerChargeId: chargeId,
      amountArs: allocate,
      sequenceOrder: i + 1,
    });
    remaining -= allocate;
  }

  if (remaining > 0) {
    return {
      ok: false,
      reason: 'AMOUNT_EXCEEDS_SELECTED',
      remainingUnallocatedArs: remaining,
    };
  }

  return { ok: true, allocations };
}

export interface ReceiptOcrInput {
  ocrStatus: OcrStatus;
  amountArs: number | null;
  transferDate: string | null;
  operationNumber: string | null;
  recipientCbuCvu: string | null;
  recipientAlias: string | null;
  recipientCuit: string | null;
  payerCuit: string | null;
  payerName: string | null;
  mediaSha256: string;
}

export interface ReceiptEvaluationResult {
  recipientValidated: boolean;
  matchedBankAccountId: string | null;
  autoRejectReason: AutoRejectReason | null;
  hasDuplicateWarning: boolean;
  duplicateWarningReason: string | null;
}

function normalizeDigits(value: string | null): string | null {
  if (!value) return null;
  const digits = value.replace(/[^0-9]/g, '');
  return digits.length > 0 ? digits : null;
}

export function evaluateReceiptOcr(
  state: DemoState,
  ocr: ReceiptOcrInput
): ReceiptEvaluationResult {
  const activeAccounts = state.bankAccounts.filter((a) => a.isActive);
  const cbu = normalizeDigits(ocr.recipientCbuCvu);
  const cuit = normalizeDigits(ocr.recipientCuit);
  const alias = ocr.recipientAlias ? ocr.recipientAlias.trim().toLowerCase() : null;

  const hasAnyRecipientInfo = Boolean(cbu || cuit || alias);
  let matchedBankAccountId: string | null = null;

  if (hasAnyRecipientInfo) {
    const matched = activeAccounts.find((account) => {
      const cbuMatches = cbu ? account.cbuCvu === cbu : true;
      const cuitMatches = cuit ? normalizeDigits(account.holderCuit) === cuit : true;
      const aliasMatches = alias ? account.alias.trim().toLowerCase() === alias : true;
      return cbuMatches && cuitMatches && aliasMatches;
    });

    if (!matched) {
      return {
        recipientValidated: false,
        matchedBankAccountId: null,
        autoRejectReason: 'WRONG_RECIPIENT',
        hasDuplicateWarning: false,
        duplicateWarningReason: null,
      };
    }
    matchedBankAccountId = matched.id;
  }

  const inFlightOrApprovedStatuses = new Set([
    'PROCESSING_OCR',
    'PENDING_PLAYER_SELECTION',
    'PENDING_APPROVAL',
    'APPROVED',
  ]);

  const opNum = ocr.operationNumber?.trim() || null;
  const hashCollision = state.submissions.some(
    (s) => inFlightOrApprovedStatuses.has(s.status) && s.mediaSha256 === ocr.mediaSha256
  );
  const opCollision =
    opNum !== null &&
    (state.submissions.some(
      (s) => inFlightOrApprovedStatuses.has(s.status) && s.ocrOperationNumber === opNum
    ) ||
      state.payments.some((p) => p.status === 'ACTIVE' && p.operationNumber === opNum));

  if (hashCollision || opCollision) {
    return {
      recipientValidated: matchedBankAccountId !== null,
      matchedBankAccountId,
      autoRejectReason: 'DUPLICATE_RECEIPT',
      hasDuplicateWarning: true,
      duplicateWarningReason: opCollision
        ? `Número de operación #${opNum} ya registrado`
        : 'Archivo de comprobante idéntico ya presentado',
    };
  }

  let hasDuplicateWarning = false;
  let duplicateWarningReason: string | null = null;
  const normalizedPayerCuit = normalizeDigits(ocr.payerCuit);
  if (opNum === null && normalizedPayerCuit && ocr.transferDate && ocr.amountArs) {
    const heuristicMatch =
      state.submissions.some(
        (s) =>
          ['PENDING_PLAYER_SELECTION', 'PENDING_APPROVAL', 'APPROVED'].includes(s.status) &&
          normalizeDigits(s.ocrPayerCuit) === normalizedPayerCuit &&
          s.ocrTransferDate === ocr.transferDate &&
          s.ocrAmountArs === ocr.amountArs
      ) ||
      state.payments.some(
        (p) =>
          p.status === 'ACTIVE' &&
          normalizeDigits(p.payerCuit) === normalizedPayerCuit &&
          p.paidOn === ocr.transferDate &&
          p.amountArs === ocr.amountArs
      );
    if (heuristicMatch) {
      hasDuplicateWarning = true;
      duplicateWarningReason = 'Coincidencia sin nro. de operación (mismo CUIT, fecha y monto)';
    }
  }

  return {
    recipientValidated: matchedBankAccountId !== null,
    matchedBankAccountId,
    autoRejectReason: null,
    hasDuplicateWarning,
    duplicateWarningReason,
  };
}

export function buildAllocationSummary(
  state: DemoState,
  allocations: ProposedAllocation[]
): string {
  if (allocations.length === 0) return 'Imputación pendiente (Web)';
  const chargeById = new Map(state.charges.map((c) => [c.id, c]));
  return allocations
    .map((a) => {
      const charge = chargeById.get(a.playerChargeId);
      return `${charge?.title ?? 'Cargo'} (${formatArs(a.amountArs)})`;
    })
    .join(' + ');
}

function nextId(prefix: string, existingIds: string[]): string {
  let maxNum = existingIds.length;
  for (const id of existingIds) {
    const num = Number(id.replace(`${prefix}_`, ''));
    if (Number.isFinite(num) && num > maxNum) maxNum = num;
  }
  return `${prefix}_${maxNum + 1}`;
}

function appendPlayerChatMessage(
  state: DemoState,
  playerId: string,
  msg: Omit<WhatsAppChatMessage, 'id' | 'playerId'>
): Record<string, WhatsAppChatMessage[]> {
  const existing = state.playerChats[playerId] ?? [];
  const nextMsg: WhatsAppChatMessage = {
    ...msg,
    id: `wmsg_${playerId}_${existing.length + 1}`,
    playerId,
  };
  return {
    ...state.playerChats,
    [playerId]: [...existing, nextMsg],
  };
}

function pushAdminNotice(
  state: DemoState,
  submission: PaymentSubmission,
  playerName: string
): AdminWahaNotice[] {
  const notice: AdminWahaNotice = {
    id: `adm_notice_${submission.id}`,
    submissionId: submission.id,
    paymentNumber: submission.paymentNumber,
    playerName,
    amountArs: submission.ocrAmountArs,
    operationNumber: submission.ocrOperationNumber,
    recipientValidated: submission.recipientValidated,
    allocationSummary: buildAllocationSummary(state, submission.proposedAllocations),
    fastApprovalEligible: submission.fastApprovalEligible,
    warnings: [
      ...(submission.hasDuplicateWarning && submission.duplicateWarningReason
        ? [submission.duplicateWarningReason]
        : []),
      ...(submission.hasOverpaymentWarning ? ['Monto supera deuda abierta del jugador'] : []),
      ...(submission.allocationStatus === 'UNRESOLVED_TIMEOUT'
        ? ['Imputación pendiente por timeout (30m)']
        : []),
      ...(submission.ocrStatus === 'FAILED' ? ['OCR no pudo leer el monto'] : []),
    ],
    status: 'ACTIVE',
    decisionSummary: null,
    reactionCount: 0,
    reactedByAdminNames: [],
    timestamp: '16:28',
    editedAt: null,
  };
  return [...state.adminNotices, notice];
}

export function submitWahaReceipt(
  state: DemoState,
  params: {
    playerId: string;
    ocr: ReceiptOcrInput;
    timestamp?: string;
  }
): { state: DemoState; submission: PaymentSubmission } {
  const player = state.players.find((p) => p.id === params.playerId);
  if (!player) {
    throw new Error('Player not found in active team');
  }

  const time = params.timestamp ?? '16:26';
  const nextNumber =
    state.submissions.reduce((max, s) => Math.max(max, s.paymentNumber), 107) + 1;
  const subId = nextId(
    'sub',
    state.submissions.map((s) => s.id)
  );

  let nextChats = appendPlayerChatMessage(state, player.id, {
    direction: 'INBOUND_PLAYER',
    kind: 'RECEIPT_CARD',
    body: 'Comprobante enviado por WhatsApp',
    receiptAmountArs: params.ocr.amountArs ?? undefined,
    receiptMeta: params.ocr.operationNumber ? `Op #${params.ocr.operationNumber}` : 'Imagen adjunta',
    timestamp: time,
    deliveredRead: true,
  });

  const evaluation = evaluateReceiptOcr(state, params.ocr);
  const bankAccount = state.bankAccounts.find((a) => a.isActive);

  if (evaluation.autoRejectReason) {
    const rejectedSub: PaymentSubmission = {
      id: subId,
      paymentNumber: nextNumber,
      playerId: player.id,
      source: 'WHATSAPP',
      mediaSha256: params.ocr.mediaSha256,
      ocrStatus: params.ocr.ocrStatus,
      ocrAmountArs: params.ocr.amountArs,
      ocrTransferDate: params.ocr.transferDate,
      ocrOperationNumber: params.ocr.operationNumber,
      ocrRecipientCbuCvu: params.ocr.recipientCbuCvu,
      ocrRecipientAlias: params.ocr.recipientAlias,
      ocrRecipientCuit: params.ocr.recipientCuit,
      ocrPayerCuit: params.ocr.payerCuit,
      ocrPayerName: params.ocr.payerName,
      recipientValidated: evaluation.recipientValidated,
      matchedBankAccountId: evaluation.matchedBankAccountId,
      hasDuplicateWarning: evaluation.hasDuplicateWarning,
      duplicateWarningReason: evaluation.duplicateWarningReason,
      hasOverpaymentWarning: false,
      allocationStatus: 'UNRESOLVED',
      proposedAllocations: [],
      selectionDeadlineAt: null,
      fastApprovalEligible: false,
      approvedAmountArs: null,
      status: 'AUTO_REJECTED',
      autoRejectReason: evaluation.autoRejectReason,
      reviewedByAdminId: null,
      reviewedByName: null,
      reviewedAt: null,
      approvalChannel: null,
      rejectionReason: null,
      createdAt: state.referenceDate,
    };

    const replyBody =
      evaluation.autoRejectReason === 'WRONG_RECIPIENT'
        ? `Comprobante rechazado automáticamente: la cuenta destino no coincide con la cuenta del plantel (${bankAccount?.alias ?? 'Alias plantel'} · CBU ${bankAccount?.cbuCvu ?? ''}).`
        : `Comprobante rechazado automáticamente: ${evaluation.duplicateWarningReason ?? 'el comprobante ya fue registrado anteriormente'}.`;

    nextChats = appendPlayerChatMessage(
      { ...state, playerChats: nextChats },
      player.id,
      {
        direction: 'OUTBOUND_BOT',
        kind: 'TEXT',
        body: replyBody,
        timestamp: time,
      }
    );

    return {
      state: {
        ...state,
        submissions: [...state.submissions, rejectedSub],
        playerChats: nextChats,
      },
      submission: rejectedSub,
    };
  }

  const openCharges = getOpenChargesForPlayer(state, player.id);
  const totalOpenArs = openCharges.reduce((acc, c) => acc + c.pendingAmountArs, 0);
  const amount = params.ocr.amountArs;

  // Case 1: OCR failed OR amount exceeds total open debt -> go straight to PENDING_APPROVAL for Web review
  if (params.ocr.ocrStatus !== 'SUCCEEDED' || amount === null || totalOpenArs === 0 || amount > totalOpenArs) {
    const hasOverpaymentWarning = amount !== null && amount > totalOpenArs;
    const sub: PaymentSubmission = {
      id: subId,
      paymentNumber: nextNumber,
      playerId: player.id,
      source: 'WHATSAPP',
      mediaSha256: params.ocr.mediaSha256,
      ocrStatus: params.ocr.ocrStatus,
      ocrAmountArs: amount,
      ocrTransferDate: params.ocr.transferDate,
      ocrOperationNumber: params.ocr.operationNumber,
      ocrRecipientCbuCvu: params.ocr.recipientCbuCvu,
      ocrRecipientAlias: params.ocr.recipientAlias,
      ocrRecipientCuit: params.ocr.recipientCuit,
      ocrPayerCuit: params.ocr.payerCuit,
      ocrPayerName: params.ocr.payerName,
      recipientValidated: evaluation.recipientValidated,
      matchedBankAccountId: evaluation.matchedBankAccountId,
      hasDuplicateWarning: evaluation.hasDuplicateWarning,
      duplicateWarningReason: evaluation.duplicateWarningReason,
      hasOverpaymentWarning,
      allocationStatus: 'UNRESOLVED',
      proposedAllocations: [],
      selectionDeadlineAt: null,
      fastApprovalEligible: false,
      approvedAmountArs: null,
      status: 'PENDING_APPROVAL',
      autoRejectReason: null,
      reviewedByAdminId: null,
      reviewedByName: null,
      reviewedAt: null,
      approvalChannel: null,
      rejectionReason: null,
      createdAt: state.referenceDate,
    };

    const botText = hasOverpaymentWarning
      ? `Recibimos tu comprobante de ${formatArs(amount!)}, pero supera tu deuda abierta (${formatArs(totalOpenArs)}). No manejamos saldo a favor; un administrador lo revisará en la Web App.`
      : 'Recibimos tu comprobante pero no pudimos leer el monto automáticamente. Un administrador lo revisará desde la Web App.';

    nextChats = appendPlayerChatMessage({ ...state, playerChats: nextChats }, player.id, {
      direction: 'OUTBOUND_BOT',
      kind: 'TEXT',
      body: botText,
      timestamp: time,
    });

    const nextState: DemoState = {
      ...state,
      submissions: [...state.submissions, sub],
      playerChats: nextChats,
      adminNotices: pushAdminNotice(state, sub, player.fullName),
    };
    return { state: nextState, submission: sub };
  }

  // Case 2: AUTO_MATCHED (1 single open charge OR exact match with sum of all open charges)
  const autoMatched = openCharges.length === 1 || amount === totalOpenArs;
  if (autoMatched) {
    const proposedAllocations: ProposedAllocation[] = openCharges.map((c, idx) => ({
      playerChargeId: c.chargeId,
      amountArs: openCharges.length === 1 ? amount : c.pendingAmountArs,
      sequenceOrder: idx + 1,
    }));
    const fastEligible = computeFastApprovalEligible({
      ocrStatus: params.ocr.ocrStatus,
      ocrAmountArs: amount,
      recipientValidated: evaluation.recipientValidated,
      hasDuplicateWarning: evaluation.hasDuplicateWarning,
      hasOverpaymentWarning: false,
      allocationStatus: 'AUTO_MATCHED',
    });

    const sub: PaymentSubmission = {
      id: subId,
      paymentNumber: nextNumber,
      playerId: player.id,
      source: 'WHATSAPP',
      mediaSha256: params.ocr.mediaSha256,
      ocrStatus: params.ocr.ocrStatus,
      ocrAmountArs: amount,
      ocrTransferDate: params.ocr.transferDate,
      ocrOperationNumber: params.ocr.operationNumber,
      ocrRecipientCbuCvu: params.ocr.recipientCbuCvu,
      ocrRecipientAlias: params.ocr.recipientAlias,
      ocrRecipientCuit: params.ocr.recipientCuit,
      ocrPayerCuit: params.ocr.payerCuit,
      ocrPayerName: params.ocr.payerName,
      recipientValidated: evaluation.recipientValidated,
      matchedBankAccountId: evaluation.matchedBankAccountId,
      hasDuplicateWarning: evaluation.hasDuplicateWarning,
      duplicateWarningReason: evaluation.duplicateWarningReason,
      hasOverpaymentWarning: false,
      allocationStatus: 'AUTO_MATCHED',
      proposedAllocations,
      selectionDeadlineAt: null,
      fastApprovalEligible: fastEligible,
      approvedAmountArs: null,
      status: 'PENDING_APPROVAL',
      autoRejectReason: null,
      reviewedByAdminId: null,
      reviewedByName: null,
      reviewedAt: null,
      approvalChannel: null,
      rejectionReason: null,
      createdAt: state.referenceDate,
    };

    const summary = buildAllocationSummary(state, proposedAllocations);
    nextChats = appendPlayerChatMessage({ ...state, playerChats: nextChats }, player.id, {
      direction: 'OUTBOUND_BOT',
      kind: 'TEXT',
      body: `Comprobante ${formatArs(amount)} · Destino ✓\n\nImputado automáticamente: ${summary}. Enviado a revisión.`,
      timestamp: time,
    });

    return {
      state: {
        ...state,
        submissions: [...state.submissions, sub],
        playerChats: nextChats,
        adminNotices: pushAdminNotice(state, sub, player.fullName),
      },
      submission: sub,
    };
  }

  // Case 3: Multiple open charges without total match -> ask player via WhatsApp
  const sub: PaymentSubmission = {
    id: subId,
    paymentNumber: nextNumber,
    playerId: player.id,
    source: 'WHATSAPP',
    mediaSha256: params.ocr.mediaSha256,
    ocrStatus: params.ocr.ocrStatus,
    ocrAmountArs: amount,
    ocrTransferDate: params.ocr.transferDate,
    ocrOperationNumber: params.ocr.operationNumber,
    ocrRecipientCbuCvu: params.ocr.recipientCbuCvu,
    ocrRecipientAlias: params.ocr.recipientAlias,
    ocrRecipientCuit: params.ocr.recipientCuit,
    ocrPayerCuit: params.ocr.payerCuit,
    ocrPayerName: params.ocr.payerName,
    recipientValidated: evaluation.recipientValidated,
    matchedBankAccountId: evaluation.matchedBankAccountId,
    hasDuplicateWarning: evaluation.hasDuplicateWarning,
    duplicateWarningReason: evaluation.duplicateWarningReason,
    hasOverpaymentWarning: false,
    allocationStatus: 'UNRESOLVED',
    proposedAllocations: [],
    selectionDeadlineAt: '30m',
    fastApprovalEligible: false,
    approvedAmountArs: null,
    status: 'PENDING_PLAYER_SELECTION',
    autoRejectReason: null,
    reviewedByAdminId: null,
    reviewedByName: null,
    reviewedAt: null,
    approvalChannel: null,
    rejectionReason: null,
    createdAt: state.referenceDate,
  };

  const numberedLines = openCharges
    .map((c, idx) => `${idx + 1}. ${c.title} — ${formatArs(c.pendingAmountArs)}`)
    .join('\n');

  nextChats = appendPlayerChatMessage({ ...state, playerChats: nextChats }, player.id, {
    direction: 'OUTBOUND_BOT',
    kind: 'TEXT',
    body: `Comprobante ${formatArs(amount)} · Destino ✓\n\nTienes más de una deuda abierta. Responde con los números a imputar:\n\n${numberedLines}`,
    timestamp: time,
  });

  return {
    state: {
      ...state,
      submissions: [...state.submissions, sub],
      playerChats: nextChats,
      activeDebtSelectionByPlayer: {
        ...state.activeDebtSelectionByPlayer,
        [player.id]: {
          submissionId: sub.id,
          promptedChargeIds: openCharges.map((c) => c.chargeId),
        },
      },
    },
    submission: sub,
  };
}

export function replyPlayerDebtSelection(
  state: DemoState,
  params: { playerId: string; rawText: string; timestamp?: string }
): DemoState {
  const session = state.activeDebtSelectionByPlayer[params.playerId];
  if (!session) return state;

  const submission = state.submissions.find((s) => s.id === session.submissionId);
  const player = state.players.find((p) => p.id === params.playerId);
  if (!submission || !player || submission.ocrAmountArs === null) return state;

  const time = params.timestamp ?? '16:27';
  let nextChats = appendPlayerChatMessage(state, player.id, {
    direction: 'INBOUND_PLAYER',
    kind: 'TEXT',
    body: params.rawText,
    timestamp: time,
    deliveredRead: true,
  });

  const indices = Array.from(params.rawText.matchAll(/\d+/g)).map((m) => Number(m[0]));
  const selectedChargeIds = indices
    .filter((idx) => idx >= 1 && idx <= session.promptedChargeIds.length)
    .map((idx) => session.promptedChargeIds[idx - 1]);

  const openCharges = getOpenChargesForPlayer(state, player.id);
  const validation = validateDebtSelection(submission.ocrAmountArs, selectedChargeIds, openCharges);

  if (!validation.ok) {
    const errorMsg =
      validation.reason === 'AMOUNT_EXCEEDS_SELECTED'
        ? `El comprobante (${formatArs(submission.ocrAmountArs)}) supera las deudas seleccionadas por ${formatArs(validation.remainingUnallocatedArs ?? 0)}. Indica qué deuda adicional deseas cubrir.`
        : validation.reason === 'REDUNDANT_SELECTED_CHARGE'
          ? 'El monto ingresado ya queda cubierto antes de llegar a la última deuda seleccionada. Responde nuevamente con los números exactos.'
          : `No reconocimos una selección válida. Responde con números del 1 al ${session.promptedChargeIds.length} (ej: "1 y 3").`;

    nextChats = appendPlayerChatMessage({ ...state, playerChats: nextChats }, player.id, {
      direction: 'OUTBOUND_BOT',
      kind: 'TEXT',
      body: errorMsg,
      timestamp: time,
    });
    return { ...state, playerChats: nextChats };
  }

  const fastEligible = computeFastApprovalEligible({
    ocrStatus: submission.ocrStatus,
    ocrAmountArs: submission.ocrAmountArs,
    recipientValidated: submission.recipientValidated,
    hasDuplicateWarning: submission.hasDuplicateWarning,
    hasOverpaymentWarning: submission.hasOverpaymentWarning,
    allocationStatus: 'PLAYER_SELECTED',
  });

  const updatedSub: PaymentSubmission = {
    ...submission,
    status: 'PENDING_APPROVAL',
    allocationStatus: 'PLAYER_SELECTED',
    proposedAllocations: validation.allocations,
    fastApprovalEligible: fastEligible,
    selectionDeadlineAt: null,
  };

  const summary = buildAllocationSummary(state, validation.allocations);
  nextChats = appendPlayerChatMessage({ ...state, playerChats: nextChats }, player.id, {
    direction: 'OUTBOUND_BOT',
    kind: 'TEXT',
    body: `Imputado: ${summary}. Enviado a revisión.`,
    timestamp: '16:28',
  });

  const nextSessions = { ...state.activeDebtSelectionByPlayer };
  delete nextSessions[player.id];

  return {
    ...state,
    submissions: state.submissions.map((s) => (s.id === updatedSub.id ? updatedSub : s)),
    playerChats: nextChats,
    activeDebtSelectionByPlayer: nextSessions,
    adminNotices: pushAdminNotice(state, updatedSub, player.fullName),
  };
}

export function expirePlayerSelection(state: DemoState, playerId: string): DemoState {
  const session = state.activeDebtSelectionByPlayer[playerId];
  if (!session) return state;

  const submission = state.submissions.find((s) => s.id === session.submissionId);
  const player = state.players.find((p) => p.id === playerId);
  if (!submission || !player || submission.status !== 'PENDING_PLAYER_SELECTION') return state;

  const updatedSub: PaymentSubmission = {
    ...submission,
    status: 'PENDING_APPROVAL',
    allocationStatus: 'UNRESOLVED_TIMEOUT',
    fastApprovalEligible: false,
    selectionDeadlineAt: null,
  };

  const nextSessions = { ...state.activeDebtSelectionByPlayer };
  delete nextSessions[playerId];

  const nextChats = appendPlayerChatMessage(state, player.id, {
    direction: 'OUTBOUND_BOT',
    kind: 'TEXT',
    body: 'Pasaron 30 minutos sin selección. Enviamos tu comprobante a los administradores como "Imputación pendiente" para revisión en Web.',
    timestamp: '16:58',
  });

  return {
    ...state,
    submissions: state.submissions.map((s) => (s.id === updatedSub.id ? updatedSub : s)),
    playerChats: nextChats,
    activeDebtSelectionByPlayer: nextSessions,
    adminNotices: pushAdminNotice(state, updatedSub, player.fullName),
  };
}

export function approveSubmission(
  state: DemoState,
  params: {
    submissionId: string;
    approvedAmountArs: number;
    allocations: Array<{ playerChargeId: string; amountArs: number }>;
    adminId: string;
    channel: ApprovalChannel;
  }
): { state: DemoState; payment: Payment } {
  const submission = state.submissions.find((s) => s.id === params.submissionId);
  if (!submission || submission.status !== 'PENDING_APPROVAL') {
    throw new Error('Submission is not in PENDING_APPROVAL status');
  }

  const admin = state.admins.find((a) => a.id === params.adminId && a.isActive);
  if (!admin) {
    throw new Error('Active ADMIN not found');
  }

  if (params.channel === 'WHATSAPP_REACTION' && !submission.fastApprovalEligible) {
    throw new Error('WhatsApp 👍 approval is blocked when fastApprovalEligible is false');
  }

  if (params.approvedAmountArs <= 0) {
    throw new Error('Approved amount must be positive');
  }

  const allocatedSum = params.allocations.reduce((acc, a) => acc + a.amountArs, 0);
  if (allocatedSum !== params.approvedAmountArs) {
    throw new Error('100% of approved payment must be allocated across open charges');
  }

  const openMap = new Map(
    getOpenChargesForPlayer(state, submission.playerId).map((c) => [c.chargeId, c.pendingAmountArs])
  );
  for (const alloc of params.allocations) {
    if (alloc.amountArs <= 0) {
      throw new Error('Allocation amount must be positive');
    }
    const pending = openMap.get(alloc.playerChargeId) ?? 0;
    if (alloc.amountArs > pending) {
      throw new Error('Allocation exceeds charge pending balance');
    }
  }

  const paymentId = nextId(
    'pay',
    state.payments.map((p) => p.id)
  );
  const payment: Payment = {
    id: paymentId,
    playerId: submission.playerId,
    submissionId: submission.id,
    method: 'BANK_TRANSFER',
    amountArs: params.approvedAmountArs,
    paidOn: submission.ocrTransferDate ?? state.referenceDate,
    operationNumber: submission.ocrOperationNumber,
    payerCuit: submission.ocrPayerCuit,
    notes: `Aprobado por ${admin.fullName} (${params.channel})`,
    status: 'ACTIVE',
    reversedAt: null,
    reversedByName: null,
    reversalReason: null,
    createdByName: admin.fullName,
    createdAt: state.referenceDate,
  };

  let allocCounter = state.allocations.length;
  const newAllocations: PaymentAllocation[] = params.allocations.map((a) => {
    allocCounter += 1;
    return {
      id: `alloc_${allocCounter}`,
      paymentId,
      playerChargeId: a.playerChargeId,
      amountArs: a.amountArs,
    };
  });

  const updatedSub: PaymentSubmission = {
    ...submission,
    approvedAmountArs: params.approvedAmountArs,
    allocationStatus:
      params.channel === 'WEB' && submission.allocationStatus === 'UNRESOLVED_TIMEOUT'
        ? 'ADMIN_ASSIGNED'
        : submission.allocationStatus,
    status: 'APPROVED',
    reviewedByAdminId: admin.id,
    reviewedByName: admin.fullName,
    reviewedAt: '16:29',
    approvalChannel: params.channel,
  };

  const nextNotices = state.adminNotices.map((n) =>
    n.submissionId === submission.id
      ? {
          ...n,
          status: 'EDITED_APPROVED' as const,
          decisionSummary: `✓ Pago #${n.paymentNumber} (${n.playerName} · ${formatArs(params.approvedAmountArs)}) aprobado por ${admin.fullName}`,
          reactionCount: params.channel === 'WHATSAPP_REACTION' ? 1 : n.reactionCount,
          reactedByAdminNames:
            params.channel === 'WHATSAPP_REACTION'
              ? [...n.reactedByAdminNames, admin.fullName]
              : n.reactedByAdminNames,
          editedAt: '16:29',
        }
      : n
  );

  const player = state.players.find((p) => p.id === submission.playerId);
  const nextChats = player
    ? appendPlayerChatMessage(state, player.id, {
        direction: 'OUTBOUND_BOT',
        kind: 'TEXT',
        body: `Pago #${submission.paymentNumber} por ${formatArs(params.approvedAmountArs)} aprobado por ${admin.fullName}. Tu estado de cuenta fue actualizado.`,
        timestamp: '16:29',
      })
    : state.playerChats;

  return {
    state: {
      ...state,
      submissions: state.submissions.map((s) => (s.id === submission.id ? updatedSub : s)),
      payments: [...state.payments, payment],
      allocations: [...state.allocations, ...newAllocations],
      adminNotices: nextNotices,
      playerChats: nextChats,
    },
    payment,
  };
}

export function rejectSubmission(
  state: DemoState,
  params: { submissionId: string; reason: string; adminId: string }
): DemoState {
  const submission = state.submissions.find((s) => s.id === params.submissionId);
  if (!submission || submission.status !== 'PENDING_APPROVAL') {
    throw new Error('Submission is not in PENDING_APPROVAL status');
  }
  const admin = state.admins.find((a) => a.id === params.adminId && a.isActive);
  if (!admin) throw new Error('Active ADMIN not found');

  const updatedSub: PaymentSubmission = {
    ...submission,
    status: 'REJECTED',
    reviewedByAdminId: admin.id,
    reviewedByName: admin.fullName,
    reviewedAt: '16:30',
    rejectionReason: params.reason.trim() || 'Rechazado por administrador',
  };

  const nextNotices = state.adminNotices.map((n) =>
    n.submissionId === submission.id
      ? {
          ...n,
          status: 'EDITED_REJECTED' as const,
          decisionSummary: `✕ Pago #${n.paymentNumber} (${n.playerName}) rechazado por ${admin.fullName}: ${updatedSub.rejectionReason}`,
          editedAt: '16:30',
        }
      : n
  );

  const nextChats = appendPlayerChatMessage(state, submission.playerId, {
    direction: 'OUTBOUND_BOT',
    kind: 'TEXT',
    body: `Tu comprobante #${submission.paymentNumber} fue rechazado por ${admin.fullName}. Motivo: ${updatedSub.rejectionReason}.`,
    timestamp: '16:30',
  });

  return {
    ...state,
    submissions: state.submissions.map((s) => (s.id === submission.id ? updatedSub : s)),
    adminNotices: nextNotices,
    playerChats: nextChats,
  };
}

export function recordCashPayment(
  state: DemoState,
  params: {
    playerId: string;
    amountArs: number;
    paidOn: string;
    allocations: Array<{ playerChargeId: string; amountArs: number }>;
    adminName: string;
    notes?: string;
  }
): DemoState {
  if (params.amountArs <= 0) throw new Error('Cash amount must be positive');
  const sumAlloc = params.allocations.reduce((acc, a) => acc + a.amountArs, 0);
  if (sumAlloc !== params.amountArs) {
    throw new Error('Cash payment must be 100% allocated');
  }

  const openMap = new Map(
    getOpenChargesForPlayer(state, params.playerId).map((c) => [c.chargeId, c.pendingAmountArs])
  );
  for (const alloc of params.allocations) {
    if (alloc.amountArs <= 0 || alloc.amountArs > (openMap.get(alloc.playerChargeId) ?? 0)) {
      throw new Error('Invalid charge allocation for cash payment');
    }
  }

  const paymentId = nextId(
    'pay',
    state.payments.map((p) => p.id)
  );
  const payment: Payment = {
    id: paymentId,
    playerId: params.playerId,
    submissionId: null,
    method: 'CASH',
    amountArs: params.amountArs,
    paidOn: params.paidOn,
    operationNumber: null,
    payerCuit: null,
    notes: params.notes?.trim() || 'Pago en efectivo registrado manualmente',
    status: 'ACTIVE',
    reversedAt: null,
    reversedByName: null,
    reversalReason: null,
    createdByName: params.adminName,
    createdAt: state.referenceDate,
  };

  let allocCounter = state.allocations.length;
  const newAllocs: PaymentAllocation[] = params.allocations.map((a) => {
    allocCounter += 1;
    return {
      id: `alloc_${allocCounter}`,
      paymentId,
      playerChargeId: a.playerChargeId,
      amountArs: a.amountArs,
    };
  });

  return {
    ...state,
    payments: [...state.payments, payment],
    allocations: [...state.allocations, ...newAllocs],
  };
}

export function reversePayment(
  state: DemoState,
  params: { paymentId: string; reason: string; adminName: string }
): DemoState {
  const payment = state.payments.find((p) => p.id === params.paymentId);
  if (!payment || payment.status !== 'ACTIVE') {
    throw new Error('Only ACTIVE payments can be reversed');
  }

  return {
    ...state,
    payments: state.payments.map((p) =>
      p.id === payment.id
        ? {
            ...p,
            status: 'REVERSED',
            reversedAt: state.referenceDate,
            reversedByName: params.adminName,
            reversalReason: params.reason.trim() || 'Reversión administrativa',
          }
        : p
    ),
  };
}

export function recordTeamExpense(
  state: DemoState,
  params: {
    category: ExpenseCategory;
    method: PaymentMethod;
    amountArs: number;
    description: string;
    occurredOn: string;
    reimbursedToPlayerId: string | null;
    adminName: string;
  }
): DemoState {
  if (params.amountArs <= 0) throw new Error('Expense amount must be positive');
  if (params.category === 'REIMBURSEMENT' && !params.reimbursedToPlayerId) {
    throw new Error('Reimbursement requires selecting a player');
  }

  const expense: TeamExpense = {
    id: nextId(
      'exp',
      state.expenses.map((e) => e.id)
    ),
    category: params.category,
    method: params.method,
    amountArs: params.amountArs,
    description: params.description.trim(),
    occurredOn: params.occurredOn,
    reimbursedToPlayerId: params.category === 'REIMBURSEMENT' ? params.reimbursedToPlayerId : null,
    status: 'ACTIVE',
    voidReason: null,
    createdByName: params.adminName,
    createdAt: state.referenceDate,
  };

  return {
    ...state,
    expenses: [expense, ...state.expenses],
  };
}

export function voidTeamExpense(
  state: DemoState,
  params: { expenseId: string; reason: string }
): DemoState {
  return {
    ...state,
    expenses: state.expenses.map((e) =>
      e.id === params.expenseId
        ? { ...e, status: 'VOIDED', voidReason: params.reason.trim() || 'Anulado' }
        : e
    ),
  };
}

export function emitBillingItem(
  state: DemoState,
  params: {
    kind: BillingKind;
    title: string;
    billingMonth: number | null;
    periodStart: string;
    periodEnd: string;
    dueDate: string;
    amountArs: number;
    targetScope: TargetScope;
    participantPlayerIds?: string[];
  }
): { state: DemoState; billingItem: BillingItem; createdCount: number } {
  if (params.amountArs <= 0) throw new Error('Billing amount must be positive');

  const itemId = nextId(
    'bill',
    state.billingItems.map((b) => b.id)
  );
  const billingItem: BillingItem = {
    id: itemId,
    kind: params.kind,
    title: params.title.trim(),
    billingMonth: params.billingMonth,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    dueDate: params.dueDate,
    amountArs: params.amountArs,
    targetScope: params.targetScope,
    createdAt: state.referenceDate,
  };

  let eligiblePlayers: RosterPlayer[];
  if (params.targetScope === 'ACTIVE_ROSTER') {
    eligiblePlayers = state.players
      .filter(
        (p) =>
          p.membershipStatus === 'ACTIVE' &&
          p.joinedOn <= params.periodStart &&
          (p.leftOn === null || p.leftOn >= params.periodStart)
      )
      .sort((a, b) => a.id.localeCompare(b.id));
  } else {
    const selectedSet = new Set(params.participantPlayerIds ?? []);
    eligiblePlayers = state.players.filter((p) => selectedSet.has(p.id));
  }

  let chargeCounter = state.charges.length;
  const newCharges: PlayerCharge[] = eligiblePlayers.map((p) => {
    chargeCounter += 1;
    return {
      id: `chg_${chargeCounter}`,
      billingItemId: itemId,
      title: billingItem.title,
      kind: billingItem.kind,
      playerId: p.id,
      amountArs: billingItem.amountArs,
      dueDate: billingItem.dueDate,
      status: 'ACTIVE',
      createdAt: state.referenceDate,
    };
  });

  return {
    state: {
      ...state,
      billingItems: [billingItem, ...state.billingItems],
      charges: [...state.charges, ...newCharges],
    },
    billingItem,
    createdCount: newCharges.length,
  };
}

export function togglePlayerMembershipStatus(
  state: DemoState,
  playerId: string,
  nextStatus: MembershipStatus
): DemoState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            membershipStatus: nextStatus,
            leftOn: nextStatus === 'INACTIVE' ? state.referenceDate : null,
          }
        : p
    ),
  };
}

export function buildDelinquentsCsv(rows: PlayerFinancialRow[]): string {
  const header = ['Jugador', 'Telefono', 'Categoria', 'Membresia', 'Facturado_ARS', 'Pagado_ARS', 'Vencido_ARS', 'Estado'];
  const delinquentRows = rows.filter((r) => r.isDelinquent);
  const lines = [header.join(',')];
  for (const row of delinquentRows) {
    lines.push(
      [
        `"${row.fullName.replace(/"/g, '""')}"`,
        row.phoneE164,
        `"${row.categoryName}"`,
        row.membershipStatus === 'ACTIVE' ? 'Activo' : 'Inactivo',
        String(row.totalChargedArs),
        String(row.totalPaidArs),
        String(row.overdueDebtArs),
        'Moroso',
      ].join(',')
    );
  }
  return lines.join('\n');
}
