export type MembershipStatus = 'ACTIVE' | 'INACTIVE';

export type BillingKind = 'MONTHLY_3T' | 'EXTRA_INSTALLMENT' | 'EXTRA_ONE_OFF';

export type TargetScope = 'ACTIVE_ROSTER' | 'SELECTED_PLAYERS';

export type ChargeStatus = 'ACTIVE' | 'VOIDED';

export type OcrStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED';

export type AllocationStatus =
  | 'UNRESOLVED'
  | 'AUTO_MATCHED'
  | 'PLAYER_SELECTED'
  | 'UNRESOLVED_TIMEOUT'
  | 'ADMIN_ASSIGNED';

export type SubmissionStatus =
  | 'PROCESSING_OCR'
  | 'PENDING_PLAYER_SELECTION'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'AUTO_REJECTED';

export type AutoRejectReason = 'WRONG_RECIPIENT' | 'DUPLICATE_RECEIPT';

export type ApprovalChannel = 'WEB' | 'WHATSAPP_REACTION';

export type PaymentMethod = 'BANK_TRANSFER' | 'CASH';

export type PaymentStatus = 'ACTIVE' | 'REVERSED';

export type ExpenseCategory =
  | 'TERCER_TIEMPO'
  | 'MATERIALS'
  | 'EVENT'
  | 'REIMBURSEMENT'
  | 'OTHER';

export type ExpenseStatus = 'ACTIVE' | 'VOIDED';

export type WahaSessionStatus = 'CONNECTED' | 'SCAN_QR_REQUIRED' | 'DISCONNECTED';

export interface TeamBankAccount {
  id: string;
  label: string;
  cbuCvu: string;
  alias: string;
  holderCuit: string;
  holderName: string;
  isActive: boolean;
}

export interface TeamCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface TeamAdmin {
  id: string;
  fullName: string;
  phoneE164: string;
  isActive: boolean;
}

export interface RosterPlayer {
  id: string;
  fullName: string;
  phoneE164: string;
  categoryId: string;
  membershipStatus: MembershipStatus;
  joinedOn: string;
  leftOn: string | null;
}

export interface BillingItem {
  id: string;
  kind: BillingKind;
  title: string;
  billingMonth: number | null;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountArs: number;
  targetScope: TargetScope;
  createdAt: string;
}

export interface PlayerCharge {
  id: string;
  billingItemId: string;
  title: string;
  kind: BillingKind;
  playerId: string;
  amountArs: number;
  dueDate: string;
  status: ChargeStatus;
  createdAt: string;
}

export interface ProposedAllocation {
  playerChargeId: string;
  amountArs: number;
  sequenceOrder: number;
}

export interface PaymentSubmission {
  id: string;
  paymentNumber: number;
  playerId: string;
  source: 'WHATSAPP' | 'WEB';
  mediaSha256: string;
  ocrStatus: OcrStatus;
  ocrAmountArs: number | null;
  ocrTransferDate: string | null;
  ocrOperationNumber: string | null;
  ocrRecipientCbuCvu: string | null;
  ocrRecipientAlias: string | null;
  ocrRecipientCuit: string | null;
  ocrPayerCuit: string | null;
  ocrPayerName: string | null;
  recipientValidated: boolean;
  matchedBankAccountId: string | null;
  hasDuplicateWarning: boolean;
  duplicateWarningReason: string | null;
  hasOverpaymentWarning: boolean;
  allocationStatus: AllocationStatus;
  proposedAllocations: ProposedAllocation[];
  selectionDeadlineAt: string | null;
  fastApprovalEligible: boolean;
  approvedAmountArs: number | null;
  status: SubmissionStatus;
  autoRejectReason: AutoRejectReason | null;
  reviewedByAdminId: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  approvalChannel: ApprovalChannel | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  playerId: string;
  submissionId: string | null;
  method: PaymentMethod;
  amountArs: number;
  paidOn: string;
  operationNumber: string | null;
  payerCuit: string | null;
  notes: string | null;
  status: PaymentStatus;
  reversedAt: string | null;
  reversedByName: string | null;
  reversalReason: string | null;
  createdByName: string;
  createdAt: string;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  playerChargeId: string;
  amountArs: number;
}

export interface TeamExpense {
  id: string;
  category: ExpenseCategory;
  method: PaymentMethod;
  amountArs: number;
  description: string;
  occurredOn: string;
  reimbursedToPlayerId: string | null;
  status: ExpenseStatus;
  voidReason: string | null;
  createdByName: string;
  createdAt: string;
}

export interface WhatsAppChatMessage {
  id: string;
  playerId: string;
  direction: 'INBOUND_PLAYER' | 'OUTBOUND_BOT';
  kind: 'TEXT' | 'RECEIPT_CARD';
  body: string;
  receiptAmountArs?: number;
  receiptMeta?: string;
  timestamp: string;
  deliveredRead?: boolean;
}

export interface AdminWahaNotice {
  id: string;
  submissionId: string;
  paymentNumber: number;
  playerName: string;
  amountArs: number | null;
  operationNumber: string | null;
  recipientValidated: boolean;
  allocationSummary: string;
  fastApprovalEligible: boolean;
  warnings: string[];
  status: 'ACTIVE' | 'EDITED_APPROVED' | 'EDITED_REJECTED';
  decisionSummary: string | null;
  reactionCount: number;
  reactedByAdminNames: string[];
  timestamp: string;
  editedAt: string | null;
}

export interface OpenChargeSummary {
  chargeId: string;
  title: string;
  kind: BillingKind;
  dueDate: string;
  originalAmountArs: number;
  allocatedAmountArs: number;
  pendingAmountArs: number;
  isOverdue: boolean;
}

export interface PlayerFinancialRow {
  playerId: string;
  fullName: string;
  phoneE164: string;
  categoryId: string;
  categoryName: string;
  membershipStatus: MembershipStatus;
  joinedOn: string;
  leftOn: string | null;
  totalChargedArs: number;
  totalPaidArs: number;
  totalDebtArs: number;
  overdueDebtArs: number;
  isDelinquent: boolean;
}

export interface TeamCashboxSummary {
  totalCollectedBankArs: number;
  totalCollectedCashArs: number;
  totalExpensesBankArs: number;
  totalExpensesCashArs: number;
  bankBalanceArs: number;
  cashBalanceArs: number;
  totalBalanceArs: number;
  totalOverdueArs: number;
  totalOutstandingDebtArs: number;
  delinquentCount: number;
}

export interface ActiveDebtSelectionSession {
  submissionId: string;
  promptedChargeIds: string[];
}

export interface DemoState {
  referenceDate: string;
  seasonYear: number;
  seasonName: string;
  teamName: string;
  wahaSessionStatus: WahaSessionStatus;
  bankAccounts: TeamBankAccount[];
  categories: TeamCategory[];
  admins: TeamAdmin[];
  players: RosterPlayer[];
  billingItems: BillingItem[];
  charges: PlayerCharge[];
  submissions: PaymentSubmission[];
  payments: Payment[];
  allocations: PaymentAllocation[];
  expenses: TeamExpense[];
  playerChats: Record<string, WhatsAppChatMessage[]>;
  adminNotices: AdminWahaNotice[];
  activeDebtSelectionByPlayer: Record<string, ActiveDebtSelectionSession | undefined>;
}
