export type LanguageCode = 'es' | 'en';

export type LocalizedText = Record<LanguageCode, string>;

export type RegionCode = 'es-PA' | 'es-419' | 'en-US' | 'es-ES' | 'en-EU';

export type CountryPresetCode =
  | 'PA'
  | 'MX'
  | 'CO'
  | 'BR'
  | 'AR'
  | 'UY'
  | 'ES'
  | 'US'
  | 'EU'
  | 'CUSTOM';

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'MXN'
  | 'COP'
  | 'BRL'
  | 'ARS'
  | 'UYU'
  | 'CLP'
  | 'PEN'
  | 'GBP';

export type AnnualPaymentsCount = 12 | 13 | 14;

export type WorkspaceTab =
  | 'overview'
  | 'ledger'
  | 'simulator'
  | 'teacher'
  | 'learn'
  | 'hub'
  | 'about'
  | 'profile'
  | 'privacy';

export type ProfileMode =
  | 'salaried'
  | 'household'
  | 'student'
  | 'senior'
  | 'freelancer'
  | 'launchpad';

export type PayCycle = 'quincenal' | 'biweekly' | 'monthly_12' | 'monthly_14';

export type MonthlyPriority =
  | 'emergency_buffer'
  | 'debt_control'
  | 'category_envelopes'
  | 'hybrid_commute';

export type TransactionCategory =
  | 'housing_utilities'
  | 'essentials_grocery'
  | 'commute_essential'
  | 'commute_ondemand'
  | 'health_wellness'
  | 'fun_fund'
  | 'subscriptions'
  | 'micro_leak'
  | 'debt_payment'
  | 'business_expense'
  | 'savings';

export type WalletType = 'personal' | 'business';

export interface GigInputs {
  grossMonthly: number;
  fuelMonthly: number;
  maintenanceMonthly: number;
  platformFeePct: number;
}

export interface PrivacySettings {
  localOnly: boolean;
  aiEnabled: boolean;
}

export interface NotificationSettings{budgetLimitsEnabled:boolean;riskySpendEnabled:boolean;tipsEnabled:boolean;soundEnabled:boolean;vibrationEnabled:boolean;browserNotificationsEnabled:boolean;}

export type PayrollInputMode = 'gross' | 'net';

export interface PayrollExtraDeduction {
  id: string;
  label: string;
  type: 'fixed' | 'percent';
  /** Fixed amount per month in active currency, or percentage of gross monthly salary (0-100). */
  value: number;
}

export interface PayrollSettings {
  countryCode?: CountryPresetCode;
  annualPaymentsCount?: AnnualPaymentsCount;
  inputMode: PayrollInputMode;
  grossPerCycle: number;
  netPerCycle: number;
  includeThirteenthMonth: boolean;
  socialSecurityPct: number;
  thirteenthSocialSecurityPct: number;
  educationalInsurancePct: number;
  useProgressivePanamaIsr: boolean;
  flatIncomeTaxPct: number;
  extraDeductions: PayrollExtraDeduction[];
}

export interface UserProfile {
  id: string;
  name: string;
  localizedName?: LocalizedText;
  /** Local-only profile photo. Only sanitized PNG, JPEG, or WebP data URLs are persisted. */
  avatarDataUrl?: string;
  roleLabel: string;
  localizedRole?: LocalizedText;
  language: LanguageCode;
  mode: ProfileMode;
  region: RegionCode;
  countryCode?: CountryPresetCode;
  currency: CurrencyCode;
  payCycle: PayCycle;
  monthlyPriority?: MonthlyPriority;
  householdSize: number;
  age: number;
  incomePerCycle: number;
  payroll?: PayrollSettings;
  liquidSavings: number;
  businessTaxReserveRate: number;
  gigInputs: GigInputs;
  privacySettings: PrivacySettings;
  notificationSettings?: NotificationSettings;
  showFloatingTutor?: boolean;
  tourCompleted: boolean;
}

export interface Transaction {
  id: string;
  date: string;
  description: string;
  localizedDescription?: LocalizedText;
  amount: number;
  type: 'income' | 'expense';
  incomeKind?: 'salary' | 'extra';
  category: TransactionCategory;
  wallet: WalletType;
  isRecurring?: boolean;
  syncPending?: boolean;
  debtId?: string;
  /** Exact portion applied to the debt balance, for reversing capped payments. */
  debtPaymentApplied?: number;
}

export interface DebtAccount {
  id: string;
  label: string;
  localizedLabel?: LocalizedText;
  category: 'credit_card' | 'auto_loan' | 'mortgage' | 'personal_loan';
  balance: number;
  apr: number;
  minPayment: number;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  localizedName?: LocalizedText;
  monthlyCost: number;
  category: 'streaming' | 'music' | 'gaming' | 'ai_app';
  activeInRotation: boolean;
}

export interface CategoryEnvelope {
  category: TransactionCategory;
  monthlyLimit: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
}

export interface ChallengeStep {
  text: LocalizedText;
}

export interface ChallengeItem {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  durationDays: number;
  estimatedImpactMonthly: number;
  actionTab: WorkspaceTab;
  launchpadOnly?: boolean;
  steps: ChallengeStep[];
  stepsTotal: number;
  stepsDone: number;
}

export interface ConnectorItem {
  id: string;
  name: LocalizedText;
  providerType: 'regulator' | 'ngo_literacy' | 'micro_course' | 'launchpad_jobs' | 'supporter';
  regions: RegionCode[];
  title: LocalizedText;
  summary: LocalizedText;
  durationLabel: LocalizedText;
  freeForever: boolean;
  url: string;
  verifiedNote: LocalizedText;
}

export interface GlossaryEntry {
  id: string;
  term: LocalizedText;
  category: 'formal' | 'informal' | 'debt' | 'investing';
  plainExplanation: LocalizedText;
  realExample: LocalizedText;
  redFlag?: LocalizedText;
}

export type MentorMode = 'concept_teacher' | 'bank_offer' | 'habit_coach';

export interface AnonymizedSummary {
  monthlyIncome: number;
  monthlyEssentials: number;
  monthlyLeaksAndSubs: number;
  totalDebt: number;
  highestApr: number;
  emergencyMonths: number | null;
  currency: CurrencyCode;
}

/**
 * Standardized /api/mentor contract, kept strictly unchanged for Phase 2 swap.
 */
export interface MentorRequest {
  mode: MentorMode;
  region: RegionCode;
  profileMode: ProfileMode;
  question: string;
  anonymizedSummary: AnonymizedSummary;
}

export interface MentorCitation {
  id?: string;
  title: string;
  version?: string;
  effectiveDate?: string;
  sourceTitle?: string;
  score?: number;
}

export interface MentorResponse {
  answer: string;
  keyTakeaways: string[];
  mathHighlight: string;
  warningFlag?: string;
  citations?: MentorCitation[];
  source: 'gemini_api' | 'offline_deterministic';
}

export interface AppState {
  schemaVersion?: number;
  hasEnteredWorkspace: boolean;
  activePersonaId: string;
  profile: UserProfile;
  transactions: Transaction[];
  debts: DebtAccount[];
  subscriptions: SubscriptionItem[];
  envelopes?: CategoryEnvelope[];
  savingsGoals?: SavingsGoal[];
  dismissedRecurringKeys?: string[];
  challengeProgress: Record<string, number>;
  challengeChecklists: Record<string, boolean[]>;
  completedMicroMissions: string[];
  lastUpdatedIso: string;
}
