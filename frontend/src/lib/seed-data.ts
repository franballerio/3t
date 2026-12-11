import type {
  BillingItem,
  DemoState,
  Payment,
  PaymentAllocation,
  PlayerCharge,
  RosterPlayer,
} from './types.ts';

function buildMonthlyChargesAndPayments(
  players: RosterPlayer[],
  billingItems: BillingItem[]
): {
  charges: PlayerCharge[];
  payments: Payment[];
  allocations: PaymentAllocation[];
} {
  const charges: PlayerCharge[] = [];
  const payments: Payment[] = [];
  const allocations: PaymentAllocation[] = [];

  let chgSeq = 1;
  let paySeq = 1;
  let allocSeq = 1;

  const monthlyItems = billingItems.filter((b) => b.kind === 'MONTHLY_3T');

  const addCharge = (
    playerId: string,
    billingItemId: string,
    title: string,
    kind: BillingItem['kind'],
    amountArs: number,
    dueDate: string
  ): PlayerCharge => {
    const charge: PlayerCharge = {
      id: `chg_${chgSeq++}`,
      billingItemId,
      title,
      kind,
      playerId,
      amountArs,
      dueDate,
      status: 'ACTIVE',
      createdAt: dueDate,
    };
    charges.push(charge);
    return charge;
  };

  const addPayment = (
    playerId: string,
    method: 'BANK_TRANSFER' | 'CASH',
    paidOn: string,
    allocList: Array<{ charge: PlayerCharge; amountArs: number }>,
    opNum: string | null,
    payerCuit: string | null
  ) => {
    const amountArs = allocList.reduce((acc, item) => acc + item.amountArs, 0);
    const paymentId = `pay_${paySeq++}`;
    payments.push({
      id: paymentId,
      playerId,
      submissionId: method === 'BANK_TRANSFER' ? `hist_sub_${paymentId}` : null,
      method,
      amountArs,
      paidOn,
      operationNumber: opNum,
      payerCuit,
      notes: method === 'CASH' ? 'Pago en efectivo vestuario' : 'Transferencia validada por OCR',
      status: 'ACTIVE',
      reversedAt: null,
      reversedByName: null,
      reversalReason: null,
      createdByName: 'Martín G.',
      createdAt: paidOn,
    });
    for (const item of allocList) {
      allocations.push({
        id: `alloc_${allocSeq++}`,
        paymentId,
        playerChargeId: item.charge.id,
        amountArs: item.amountArs,
      });
    }
  };

  for (const player of players) {
    // Mid-month joiner in May: joinedOn 2026-05-12 -> starts accruing next month (June)
    if (player.joinedOn > '2026-05-01') {
      continue;
    }

    // Fermín Gallardo left in April -> accrued Feb, Mar, Apr (3 x 25k = 75k)
    const eligibleMonthly =
      player.id === 'p4'
        ? monthlyItems.slice(0, 3)
        : monthlyItems;

    const playerMonthlyCharges = eligibleMonthly.map((b) =>
      addCharge(player.id, b.id, b.title, b.kind, b.amountArs, b.dueDate)
    );

    // Extra non-overdue charges matching screens 02 & 03
    if (player.id === 'p1') {
      addCharge('p1', 'bill_bochas', 'Cuota Bochas (1/2)', 'EXTRA_INSTALLMENT', 25_000, '2026-06-10');
    }
    if (player.id === 'p2') {
      addCharge('p2', 'bill_asado_18', 'Asado Fecha 7', 'EXTRA_ONE_OFF', 18_000, '2026-05-25');
    }
    if (player.id === 'p6') {
      addCharge('p6', 'bill_asado_15', 'Asado Fecha 7', 'EXTRA_ONE_OFF', 15_000, '2026-05-25');
      addCharge('p6', 'bill_bochas_10', 'Cuota Bochas (1/2)', 'EXTRA_INSTALLMENT', 10_000, '2026-06-10');
    }

    // Payment distribution guaranteeing exact seed cashbox KPIs:
    // Bank collected = 1,680,000 | Cash collected = 85,000 | Overdue = 310,000
    if (['p1', 'p3', 'p5', 'p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p16'].includes(player.id)) {
      addPayment(
        player.id,
        'BANK_TRANSFER',
        '2026-05-08',
        playerMonthlyCharges.map((c) => ({ charge: c, amountArs: 25_000 })),
        `HIST-${player.id.toUpperCase()}-1`,
        '20341112224'
      );
    } else if (['p7', 'p8', 'p9'].includes(player.id)) {
      addPayment(
        player.id,
        'BANK_TRANSFER',
        '2026-04-09',
        playerMonthlyCharges.slice(0, 3).map((c) => ({ charge: c, amountArs: 25_000 })),
        `HIST-${player.id.toUpperCase()}-1`,
        '20351112229'
      );
      addPayment(
        player.id,
        'CASH',
        '2026-05-09',
        [{ charge: playerMonthlyCharges[3], amountArs: 25_000 }],
        null,
        null
      );
    } else if (player.id === 'p2' || player.id === 'p4' || player.id === 'p19' || player.id === 'p20') {
      // Paid Feb & Mar (50k)
      addPayment(
        player.id,
        'BANK_TRANSFER',
        '2026-03-10',
        playerMonthlyCharges.slice(0, 2).map((c) => ({ charge: c, amountArs: 25_000 })),
        `HIST-${player.id.toUpperCase()}-1`,
        player.id === 'p2' ? '20384910224' : player.id === 'p4' ? '20319874562' : '20369991112'
      );
    } else if (player.id === 'p6' || player.id === 'p18') {
      // Paid Feb, Mar, Apr (75k) -> May 25k overdue
      addPayment(
        player.id,
        'BANK_TRANSFER',
        '2026-04-10',
        playerMonthlyCharges.slice(0, 3).map((c) => ({ charge: c, amountArs: 25_000 })),
        `HIST-${player.id.toUpperCase()}-1`,
        '20378884441'
      );
    } else if (player.id === 'p17') {
      // Paid 75k bank + 10k partial cash on May -> 15k overdue
      addPayment(
        player.id,
        'BANK_TRANSFER',
        '2026-04-10',
        playerMonthlyCharges.slice(0, 3).map((c) => ({ charge: c, amountArs: 25_000 })),
        'HIST-P17-1',
        '20381234560'
      );
      addPayment(
        player.id,
        'CASH',
        '2026-05-11',
        [{ charge: playerMonthlyCharges[3], amountArs: 10_000 }],
        null,
        null
      );
    } else if (player.id === 'p21') {
      // Paid 25k Feb + 5k partial Mar -> 70k overdue
      addPayment(
        player.id,
        'BANK_TRANSFER',
        '2026-03-12',
        [
          { charge: playerMonthlyCharges[0], amountArs: 25_000 },
          { charge: playerMonthlyCharges[1], amountArs: 5_000 },
        ],
        'HIST-P21-1',
        '20390001235'
      );
    }
  }

  return { charges, payments, allocations };
}

export function createInitialDemoState(): DemoState {
  const players: RosterPlayer[] = [
    { id: 'p1', fullName: 'Bautista Crespo', phoneE164: '+5491150010001', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p2', fullName: 'Juan Ibarra', phoneE164: '+5491150010002', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p3', fullName: 'Francisco Avalos', phoneE164: '+5491150010003', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p4', fullName: 'Fermín Gallardo', phoneE164: '+5491150010004', categoryId: 'cat_primera', membershipStatus: 'INACTIVE', joinedOn: '2026-02-01', leftOn: '2026-04-20' },
    { id: 'p5', fullName: 'Mateo Pereyra', phoneE164: '+5491150010005', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p6', fullName: 'Lucas Domínguez', phoneE164: '+5491150010006', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p7', fullName: 'Santiago Benítez', phoneE164: '+5491150010007', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p8', fullName: 'Ignacio Morales', phoneE164: '+5491150010008', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p9', fullName: 'Tomás Sosa', phoneE164: '+5491150010009', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p10', fullName: 'Nicolás Herrera', phoneE164: '+5491150010010', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p11', fullName: 'Valentín Castro', phoneE164: '+5491150010011', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p12', fullName: 'Matías Rojas', phoneE164: '+5491150010012', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p13', fullName: 'Julián Álvarez', phoneE164: '+5491150010013', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p14', fullName: 'Facundo Díaz', phoneE164: '+5491150010014', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p15', fullName: 'Franco Romero', phoneE164: '+5491150010015', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p16', fullName: 'Agustín Ruiz', phoneE164: '+5491150010016', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p17', fullName: 'Federico Silva', phoneE164: '+5491150010017', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p18', fullName: 'Gonzalo Torres', phoneE164: '+5491150010018', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p19', fullName: 'Lautaro Giménez', phoneE164: '+5491150010019', categoryId: 'cat_primera', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p20', fullName: 'Ramiro Acosta', phoneE164: '+5491150010020', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p21', fullName: 'Enzo Navarro', phoneE164: '+5491150010021', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-02-01', leftOn: null },
    { id: 'p22', fullName: 'Joaquín Méndez', phoneE164: '+5491150010022', categoryId: 'cat_intermedia', membershipStatus: 'ACTIVE', joinedOn: '2026-05-12', leftOn: null },
  ];

  const billingItems: BillingItem[] = [
    { id: 'bill_feb', kind: 'MONTHLY_3T', title: 'Cuota 3T Febrero', billingMonth: 2, periodStart: '2026-02-01', periodEnd: '2026-02-28', dueDate: '2026-02-10', amountArs: 25_000, targetScope: 'ACTIVE_ROSTER', createdAt: '2026-02-01' },
    { id: 'bill_mar', kind: 'MONTHLY_3T', title: 'Cuota 3T Marzo', billingMonth: 3, periodStart: '2026-03-01', periodEnd: '2026-03-31', dueDate: '2026-03-10', amountArs: 25_000, targetScope: 'ACTIVE_ROSTER', createdAt: '2026-03-01' },
    { id: 'bill_abr', kind: 'MONTHLY_3T', title: 'Cuota 3T Abril', billingMonth: 4, periodStart: '2026-04-01', periodEnd: '2026-04-30', dueDate: '2026-04-10', amountArs: 25_000, targetScope: 'ACTIVE_ROSTER', createdAt: '2026-04-01' },
    { id: 'bill_may', kind: 'MONTHLY_3T', title: 'Cuota 3T Mayo', billingMonth: 5, periodStart: '2026-05-01', periodEnd: '2026-05-31', dueDate: '2026-05-10', amountArs: 25_000, targetScope: 'ACTIVE_ROSTER', createdAt: '2026-05-01' },
    { id: 'bill_asado_18', kind: 'EXTRA_ONE_OFF', title: 'Asado Fecha 7', billingMonth: null, periodStart: '2026-05-15', periodEnd: '2026-05-25', dueDate: '2026-05-25', amountArs: 18_000, targetScope: 'SELECTED_PLAYERS', createdAt: '2026-05-15' },
    { id: 'bill_asado_15', kind: 'EXTRA_ONE_OFF', title: 'Asado Fecha 7', billingMonth: null, periodStart: '2026-05-15', periodEnd: '2026-05-25', dueDate: '2026-05-25', amountArs: 15_000, targetScope: 'SELECTED_PLAYERS', createdAt: '2026-05-15' },
    { id: 'bill_bochas', kind: 'EXTRA_INSTALLMENT', title: 'Cuota Bochas (1/2)', billingMonth: 6, periodStart: '2026-06-01', periodEnd: '2026-06-30', dueDate: '2026-06-10', amountArs: 25_000, targetScope: 'SELECTED_PLAYERS', createdAt: '2026-05-16' },
    { id: 'bill_bochas_10', kind: 'EXTRA_INSTALLMENT', title: 'Cuota Bochas (1/2)', billingMonth: 6, periodStart: '2026-06-01', periodEnd: '2026-06-30', dueDate: '2026-06-10', amountArs: 10_000, targetScope: 'SELECTED_PLAYERS', createdAt: '2026-05-16' },
  ];

  const { charges, payments, allocations } = buildMonthlyChargesAndPayments(players, billingItems);

  const juanAbril = charges.find((c) => c.playerId === 'p2' && c.title === 'Cuota 3T Abril')!;
  const juanMayo = charges.find((c) => c.playerId === 'p2' && c.title === 'Cuota 3T Mayo')!;
  const bautistaBochas = charges.find((c) => c.playerId === 'p1' && c.title === 'Cuota Bochas (1/2)')!;
  const ferminAbril = charges.find((c) => c.playerId === 'p4' && c.title === 'Cuota 3T Abril')!;

  return {
    referenceDate: '2026-05-20',
    seasonYear: 2026,
    seasonName: 'Temporada 2026',
    teamName: 'Cabgebab Hockey',
    wahaSessionStatus: 'CONNECTED',
    bankAccounts: [
      {
        id: 'bank_1',
        label: 'Cuenta Caja Plantel (Mercado Pago)',
        cbuCvu: '0000003100084920118842',
        alias: 'plantel.3t.hockey',
        holderCuit: '30716492018',
        holderName: 'Tesorería Plantel 3T',
        isActive: true,
      },
    ],
    categories: [
      { id: 'cat_primera', name: 'Primera', sortOrder: 1, isActive: true },
      { id: 'cat_intermedia', name: 'Intermedia', sortOrder: 2, isActive: true },
    ],
    admins: [
      { id: 'adm_1', fullName: 'Martín G.', phoneE164: '+5491160000001', isActive: true },
      { id: 'adm_2', fullName: 'Sofía R.', phoneE164: '+5491160000002', isActive: true },
      { id: 'adm_3', fullName: 'Tomás L.', phoneE164: '+5491160000003', isActive: true },
    ],
    players,
    billingItems,
    charges,
    submissions: [
      {
        id: 'sub_1',
        paymentNumber: 108,
        playerId: 'p2',
        source: 'WHATSAPP',
        mediaSha256: 'sha_sub_1_juan_40k',
        ocrStatus: 'SUCCEEDED',
        ocrAmountArs: 40_000,
        ocrTransferDate: '2026-05-10',
        ocrOperationNumber: '904827163',
        ocrRecipientCbuCvu: '0000003100084920118842',
        ocrRecipientAlias: 'plantel.3t.hockey',
        ocrRecipientCuit: '30716492018',
        ocrPayerCuit: '20384910224',
        ocrPayerName: 'Juan Ibarra',
        recipientValidated: true,
        matchedBankAccountId: 'bank_1',
        hasDuplicateWarning: false,
        duplicateWarningReason: null,
        hasOverpaymentWarning: false,
        allocationStatus: 'UNRESOLVED_TIMEOUT',
        proposedAllocations: [
          { playerChargeId: juanAbril.id, amountArs: 25_000, sequenceOrder: 1 },
          { playerChargeId: juanMayo.id, amountArs: 15_000, sequenceOrder: 2 },
        ],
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
        createdAt: '2026-05-10',
      },
      {
        id: 'sub_2',
        paymentNumber: 109,
        playerId: 'p1',
        source: 'WHATSAPP',
        mediaSha256: 'sha_sub_2_bautista_25k',
        ocrStatus: 'SUCCEEDED',
        ocrAmountArs: 25_000,
        ocrTransferDate: '2026-05-18',
        ocrOperationNumber: '88392011',
        ocrRecipientCbuCvu: '0000003100084920118842',
        ocrRecipientAlias: 'plantel.3t.hockey',
        ocrRecipientCuit: '30716492018',
        ocrPayerCuit: '20364118902',
        ocrPayerName: 'Bautista Crespo',
        recipientValidated: true,
        matchedBankAccountId: 'bank_1',
        hasDuplicateWarning: false,
        duplicateWarningReason: null,
        hasOverpaymentWarning: false,
        allocationStatus: 'AUTO_MATCHED',
        proposedAllocations: [
          { playerChargeId: bautistaBochas.id, amountArs: 25_000, sequenceOrder: 1 },
        ],
        selectionDeadlineAt: null,
        fastApprovalEligible: true,
        approvedAmountArs: null,
        status: 'PENDING_APPROVAL',
        autoRejectReason: null,
        reviewedByAdminId: null,
        reviewedByName: null,
        reviewedAt: null,
        approvalChannel: null,
        rejectionReason: null,
        createdAt: '2026-05-18',
      },
      {
        id: 'sub_3',
        paymentNumber: 110,
        playerId: 'p4',
        source: 'WHATSAPP',
        mediaSha256: 'sha_sub_3_fermin_25k',
        ocrStatus: 'SUCCEEDED',
        ocrAmountArs: 25_000,
        ocrTransferDate: '2026-05-11',
        ocrOperationNumber: null,
        ocrRecipientCbuCvu: '0000003100084920118842',
        ocrRecipientAlias: 'plantel.3t.hockey',
        ocrRecipientCuit: '30716492018',
        ocrPayerCuit: '20319874562',
        ocrPayerName: 'Fermín Gallardo',
        recipientValidated: true,
        matchedBankAccountId: 'bank_1',
        hasDuplicateWarning: true,
        duplicateWarningReason: 'Coincidencia sin nro. de operación (mismo CUIT, fecha y monto)',
        hasOverpaymentWarning: false,
        allocationStatus: 'AUTO_MATCHED',
        proposedAllocations: [
          { playerChargeId: ferminAbril.id, amountArs: 25_000, sequenceOrder: 1 },
        ],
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
        createdAt: '2026-05-11',
      },
    ],
    payments,
    allocations,
    expenses: [
      {
        id: 'exp_1',
        category: 'TERCER_TIEMPO',
        method: 'BANK_TRANSFER',
        amountArs: 115_000,
        description: 'Compra bebidas y parrilla 3T Marzo',
        occurredOn: '2026-03-14',
        reimbursedToPlayerId: null,
        status: 'ACTIVE',
        voidReason: null,
        createdByName: 'Martín G.',
        createdAt: '2026-03-14',
      },
      {
        id: 'exp_2',
        category: 'MATERIALS',
        method: 'BANK_TRANSFER',
        amountArs: 95_000,
        description: 'Compra de 24 bochas oficiales de entrenamiento',
        occurredOn: '2026-04-08',
        reimbursedToPlayerId: null,
        status: 'ACTIVE',
        voidReason: null,
        createdByName: 'Sofía R.',
        createdAt: '2026-04-08',
      },
      {
        id: 'exp_3',
        category: 'REIMBURSEMENT',
        method: 'BANK_TRANSFER',
        amountArs: 50_000,
        description: 'Devolución compra hielo, carbón y pan Fecha 6',
        occurredOn: '2026-05-06',
        reimbursedToPlayerId: 'p5',
        status: 'ACTIVE',
        voidReason: null,
        createdByName: 'Martín G.',
        createdAt: '2026-05-06',
      },
      {
        id: 'exp_4',
        category: 'TERCER_TIEMPO',
        method: 'CASH',
        amountArs: 20_000,
        description: 'Hielo y descartables vestuario local',
        occurredOn: '2026-04-19',
        reimbursedToPlayerId: null,
        status: 'ACTIVE',
        voidReason: null,
        createdByName: 'Tomás L.',
        createdAt: '2026-04-19',
      },
    ],
    playerChats: {
      p6: [
        {
          id: 'wmsg_seed_1',
          playerId: 'p6',
          direction: 'OUTBOUND_BOT',
          kind: 'TEXT',
          body: 'Hola Lucas. Tienes 3 cargos abiertos en Temporada 2026. Cuando envíes un comprobante te pediremos indicar qué deuda estás pagando.',
          timestamp: '16:20',
        },
      ],
    },
    adminNotices: [
      {
        id: 'adm_notice_hist_107',
        submissionId: 'hist_sub_107',
        paymentNumber: 107,
        playerName: 'Juan Ibarra',
        amountArs: 25_000,
        operationNumber: '88120411',
        recipientValidated: true,
        allocationSummary: 'Cuota 3T Marzo (ARS 25.000)',
        fastApprovalEligible: true,
        warnings: [],
        status: 'EDITED_APPROVED',
        decisionSummary: '✓ Pago #107 (Juan Ibarra · ARS 25.000) aprobado por Martín G.',
        reactionCount: 1,
        reactedByAdminNames: ['Martín G.'],
        timestamp: '15:08',
        editedAt: '15:10',
      },
      {
        id: 'adm_notice_sub_2',
        submissionId: 'sub_2',
        paymentNumber: 109,
        playerName: 'Bautista Crespo',
        amountArs: 25_000,
        operationNumber: '88392011',
        recipientValidated: true,
        allocationSummary: 'Cuota Bochas (1/2) (ARS 25.000)',
        fastApprovalEligible: true,
        warnings: [],
        status: 'ACTIVE',
        decisionSummary: null,
        reactionCount: 0,
        reactedByAdminNames: [],
        timestamp: '16:28',
        editedAt: null,
      },
      {
        id: 'adm_notice_sub_1',
        submissionId: 'sub_1',
        paymentNumber: 108,
        playerName: 'Juan Ibarra',
        amountArs: 40_000,
        operationNumber: '904827163',
        recipientValidated: true,
        allocationSummary: 'Imputación pendiente (30m)',
        fastApprovalEligible: false,
        warnings: ['Imputación pendiente por timeout (30m)'],
        status: 'ACTIVE',
        decisionSummary: null,
        reactionCount: 0,
        reactedByAdminNames: [],
        timestamp: '16:32',
        editedAt: null,
      },
      {
        id: 'adm_notice_sub_3',
        submissionId: 'sub_3',
        paymentNumber: 110,
        playerName: 'Fermín Gallardo',
        amountArs: 25_000,
        operationNumber: null,
        recipientValidated: true,
        allocationSummary: 'Cuota 3T Abril (ARS 25.000)',
        fastApprovalEligible: false,
        warnings: ['Coincidencia sin nro. de operación (mismo CUIT, fecha y monto)'],
        status: 'ACTIVE',
        decisionSummary: null,
        reactionCount: 0,
        reactedByAdminNames: [],
        timestamp: '16:35',
        editedAt: null,
      },
    ],
    activeDebtSelectionByPlayer: {},
  };
}
