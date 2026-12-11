import test from 'node:test';
import assert from 'node:assert/strict';
import {
  approveSubmission,
  computeCashboxSummary,
  computeFastApprovalEligible,
  computePlayerFinancialRows,
  emitBillingItem,
  evaluateReceiptOcr,
  recordCashPayment,
  recordTeamExpense,
  reversePayment,
  validateDebtSelection,
} from '../cashbox-engine.ts';
import { createInitialDemoState } from '../seed-data.ts';

test('validateDebtSelection handles exact, partial, and multi-charge allocations while rejecting overpayment', () => {
  const openCharges = [
    { chargeId: 'c1', pendingAmountArs: 25_000 },
    { chargeId: 'c2', pendingAmountArs: 15_000 },
    { chargeId: 'c3', pendingAmountArs: 10_000 },
  ];

  // Exact single charge
  const singleExact = validateDebtSelection(25_000, ['c1'], openCharges);
  assert.equal(singleExact.ok, true);
  if (singleExact.ok) {
    assert.deepEqual(singleExact.allocations, [
      { playerChargeId: 'c1', amountArs: 25_000, sequenceOrder: 1 },
    ]);
  }

  // Partial single charge
  const singlePartial = validateDebtSelection(12_000, ['c1'], openCharges);
  assert.equal(singlePartial.ok, true);
  if (singlePartial.ok) {
    assert.deepEqual(singlePartial.allocations, [
      { playerChargeId: 'c1', amountArs: 12_000, sequenceOrder: 1 },
    ]);
  }

  // Multi-charge exact (1 & 3 => 25k + 10k = 35k)
  const multiExact = validateDebtSelection(35_000, ['c1', 'c3'], openCharges);
  assert.equal(multiExact.ok, true);
  if (multiExact.ok) {
    assert.deepEqual(multiExact.allocations, [
      { playerChargeId: 'c1', amountArs: 25_000, sequenceOrder: 1 },
      { playerChargeId: 'c3', amountArs: 10_000, sequenceOrder: 2 },
    ]);
  }

  // Multi-charge with trailing partial (c1=25k, c2=15k -> 30k gives 25k + 5k)
  const multiPartial = validateDebtSelection(30_000, ['c1', 'c2'], openCharges);
  assert.equal(multiPartial.ok, true);
  if (multiPartial.ok) {
    assert.deepEqual(multiPartial.allocations, [
      { playerChargeId: 'c1', amountArs: 25_000, sequenceOrder: 1 },
      { playerChargeId: 'c2', amountArs: 5_000, sequenceOrder: 2 },
    ]);
  }

  // Overpayment rejected (zero credit balance invariant)
  const overpaid = validateDebtSelection(30_000, ['c1'], openCharges);
  assert.equal(overpaid.ok, false);
  if (!overpaid.ok) {
    assert.equal(overpaid.reason, 'AMOUNT_EXCEEDS_SELECTED');
  }

  // Redundant trailing charge rejected (25k does not reach c3 when c1 already absorbs 25k)
  const redundant = validateDebtSelection(25_000, ['c1', 'c3'], openCharges);
  assert.equal(redundant.ok, false);
  if (!redundant.ok) {
    assert.equal(redundant.reason, 'REDUNDANT_SELECTED_CHARGE');
  }
});

test('evaluateReceiptOcr detects wrong recipient, hard duplicates, and heuristic warnings', () => {
  const state = createInitialDemoState();

  const wrongRecipient = evaluateReceiptOcr(state, {
    ocrStatus: 'SUCCEEDED',
    amountArs: 25_000,
    transferDate: '2026-05-20',
    operationNumber: 'OP-NEW-001',
    recipientCbuCvu: '9999999999999999999999',
    recipientAlias: null,
    recipientCuit: null,
    payerCuit: '20351112224',
    payerName: 'Lucas Dominguez',
    mediaSha256: 'hash-unique-001',
  });
  assert.equal(wrongRecipient.autoRejectReason, 'WRONG_RECIPIENT');

  // Hard duplicate by operationNumber matching existing pending submission (#904827163)
  const dupOp = evaluateReceiptOcr(state, {
    ocrStatus: 'SUCCEEDED',
    amountArs: 40_000,
    transferDate: '2026-05-10',
    operationNumber: '904827163',
    recipientCbuCvu: state.bankAccounts[0].cbuCvu,
    recipientAlias: null,
    recipientCuit: state.bankAccounts[0].holderCuit,
    payerCuit: '20384910224',
    payerName: 'Juan Ibarra',
    mediaSha256: 'hash-unique-002',
  });
  assert.equal(dupOp.autoRejectReason, 'DUPLICATE_RECEIPT');

  // Heuristic warning when operationNumber is null and (payerCuit, transferDate, amountArs) matches existing record
  const heuristicDup = evaluateReceiptOcr(state, {
    ocrStatus: 'SUCCEEDED',
    amountArs: 25_000,
    transferDate: '2026-05-11',
    operationNumber: null,
    recipientCbuCvu: state.bankAccounts[0].cbuCvu,
    recipientAlias: null,
    recipientCuit: state.bankAccounts[0].holderCuit,
    payerCuit: '20319874562',
    payerName: 'Fermin Gallardo',
    mediaSha256: 'hash-unique-003',
  });
  assert.equal(heuristicDup.autoRejectReason, null);
  assert.equal(heuristicDup.hasDuplicateWarning, true);
});

test('computeFastApprovalEligible strictly enforces all safety conditions', () => {
  assert.equal(
    computeFastApprovalEligible({
      ocrStatus: 'SUCCEEDED',
      ocrAmountArs: 25_000,
      recipientValidated: true,
      hasDuplicateWarning: false,
      hasOverpaymentWarning: false,
      allocationStatus: 'AUTO_MATCHED',
    }),
    true
  );

  assert.equal(
    computeFastApprovalEligible({
      ocrStatus: 'SUCCEEDED',
      ocrAmountArs: 25_000,
      recipientValidated: true,
      hasDuplicateWarning: false,
      hasOverpaymentWarning: false,
      allocationStatus: 'UNRESOLVED_TIMEOUT',
    }),
    false
  );

  assert.equal(
    computeFastApprovalEligible({
      ocrStatus: 'SUCCEEDED',
      ocrAmountArs: 25_000,
      recipientValidated: true,
      hasDuplicateWarning: true,
      hasOverpaymentWarning: false,
      allocationStatus: 'PLAYER_SELECTED',
    }),
    false
  );
});

test('emitBillingItem enforces Day-1 monthly cutoff and skips INACTIVE players while preserving prior debt', () => {
  const state = createInitialDemoState();
  // Create June billing item (periodStart = 2026-06-01):
  // - Mid-month May joiner (joinedOn 2026-05-12) now has joinedOn <= 2026-06-01 -> gets charged!
  // - New June mid-month joiner would NOT be charged for June if joinedOn > 2026-06-01.
  // - INACTIVE player (Fermin Gallardo) is NOT charged for June, yet keeps his prior 25k overdue debt.
  const mayResult = emitBillingItem(state, {
    kind: 'MONTHLY_3T',
    title: 'Cuota 3T Mayo Extra',
    billingMonth: 5,
    periodStart: '2026-05-01',
    periodEnd: '2026-05-31',
    dueDate: '2026-05-10',
    amountArs: 30_000,
    targetScope: 'ACTIVE_ROSTER',
  });

  const joaquin = mayResult.state.players.find((p) => p.fullName.includes('Méndez'));
  assert.ok(joaquin, 'Expected mid-month May joiner in seed');
  const joaquinMayExtra = mayResult.state.charges.find(
    (c) => c.playerId === joaquin.id && c.billingItemId === mayResult.billingItem.id
  );
  assert.equal(joaquinMayExtra, undefined, 'Mid-month joiner must skip current month and start next month');

  const fermin = mayResult.state.players.find((p) => p.fullName === 'Fermín Gallardo');
  assert.ok(fermin);
  const ferminMayExtra = mayResult.state.charges.find(
    (c) => c.playerId === fermin.id && c.billingItemId === mayResult.billingItem.id
  );
  assert.equal(ferminMayExtra, undefined, 'INACTIVE player must not accrue new automatic charges');

  const ferminRow = computePlayerFinancialRows(mayResult.state).find((r) => r.playerId === fermin.id);
  assert.ok(ferminRow);
  assert.equal(ferminRow.overdueDebtArs, 25_000, 'INACTIVE player preserves prior overdue debt');
});

test('approveSubmission, recordCashPayment, recordTeamExpense, and reversePayment preserve cashbox invariants', () => {
  const initial = createInitialDemoState();
  const initialSummary = computeCashboxSummary(initial);
  assert.equal(initialSummary.totalBalanceArs, 1_485_000);
  assert.equal(initialSummary.bankBalanceArs, 1_420_000);
  assert.equal(initialSummary.cashBalanceArs, 65_000);
  assert.equal(initialSummary.totalOverdueArs, 310_000);

  // Approve Juan Ibarra's 40,000 submission (25k Abril + 15k Mayo)
  const juanSub = initial.submissions.find((s) => s.ocrOperationNumber === '904827163');
  assert.ok(juanSub);
  const approved = approveSubmission(initial, {
    submissionId: juanSub.id,
    approvedAmountArs: 40_000,
    allocations: juanSub.proposedAllocations.map((a) => ({
      playerChargeId: a.playerChargeId,
      amountArs: a.amountArs,
    })),
    adminId: initial.admins[0].id,
    channel: 'WEB',
  });

  // Double approval on same submission must fail atomically
  assert.throws(() => {
    approveSubmission(approved.state, {
      submissionId: juanSub.id,
      approvedAmountArs: 40_000,
      allocations: juanSub.proposedAllocations.map((a) => ({
        playerChargeId: a.playerChargeId,
        amountArs: a.amountArs,
      })),
      adminId: initial.admins[1].id,
      channel: 'WEB',
    });
  }, /PENDING_APPROVAL/);

  const afterApproveSummary = computeCashboxSummary(approved.state);
  assert.equal(afterApproveSummary.bankBalanceArs, 1_460_000);
  assert.equal(afterApproveSummary.totalOverdueArs, 270_000);

  // Reverse the payment -> bank balance & overdue debt return to exact initial state
  const reversedState = reversePayment(approved.state, {
    paymentId: approved.payment.id,
    reason: 'Duplicate entry test',
    adminName: initial.admins[0].fullName,
  });
  const afterReverseSummary = computeCashboxSummary(reversedState);
  assert.equal(afterReverseSummary.bankBalanceArs, 1_420_000);
  assert.equal(afterReverseSummary.totalOverdueArs, 310_000);

  // Cash payment + reimbursement expense
  const lucas = initial.players.find((p) => p.fullName === 'Lucas Domínguez');
  assert.ok(lucas);
  const lucasOverdue = initial.charges.find(
    (c) => c.playerId === lucas.id && c.title === 'Cuota 3T Mayo'
  );
  assert.ok(lucasOverdue);

  const afterCash = recordCashPayment(initial, {
    playerId: lucas.id,
    amountArs: 25_000,
    paidOn: '2026-05-20',
    allocations: [{ playerChargeId: lucasOverdue.id, amountArs: 25_000 }],
    adminName: initial.admins[0].fullName,
    notes: 'Pago en vestuario',
  });
  assert.equal(computeCashboxSummary(afterCash).cashBalanceArs, 90_000);

  const afterReimbursement = recordTeamExpense(afterCash, {
    category: 'REIMBURSEMENT',
    method: 'BANK_TRANSFER',
    amountArs: 15_000,
    description: 'Reintegro hielo y bebidas 3T',
    occurredOn: '2026-05-20',
    reimbursedToPlayerId: lucas.id,
    adminName: initial.admins[0].fullName,
  });
  assert.equal(computeCashboxSummary(afterReimbursement).bankBalanceArs, 1_405_000);
});
