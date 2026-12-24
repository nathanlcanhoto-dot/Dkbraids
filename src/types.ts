export type ServiceAudience = 'feminino' | 'masculino' | 'unissex';

export type ServiceCategory =
  | 'Todas'
  | 'Todos'
  | 'Box Braids'
  | 'Nagô'
  | 'Crochet'
  | 'Twist'
  | 'Infantil'
  | 'Dread'
  | 'Risquinho'
  | 'Outro';

export type BraidCategory = Exclude<ServiceCategory, 'Todas' | 'Todos'>;

export type GalleryCategory =
  | 'Box Braids'
  | 'Nagô'
  | 'Crochet'
  | 'Twist'
  | 'Fulani'
  | 'Infantil'
  | 'Dread'
  | 'Risquinho';

export type GalleryFilterCategory = 'Todas' | GalleryCategory;
export type GalleryAudienceFilter = 'todos' | 'feminino' | 'masculino';

export type HairType = 'Crespo' | 'Cacheado' | 'Liso' | 'Transição';

export type MaterialOption = 'Com meu material' | 'Com material da DK';

export type PaymentMethod = 'Pix' | 'Dinheiro' | 'Cartão' | 'Outro';

export type BookingStatus =
  | 'Aguardando sinal'
  | 'Confirmado'
  | 'Concluído'
  | 'Concluído e Pago'
  | 'Faltou'
  | 'Cancelado';

export type BlockReason =
  | 'Folga'
  | 'Feriado'
  | 'Compromisso pessoal'
  | 'Dia lotado';

export type ExpenseCategory = 'Material' | 'Aluguel' | 'Transporte' | 'Outro';

export type TabId = 'inicio' | 'galeria' | 'agendar' | 'agendas' | 'perfil' | 'admin';

export type ArtworkVariant = 'nago-simples' | 'fulani' | 'infantil' | 'custom';

export interface Service {
  id: string;
  name: string;
  category: BraidCategory;
  price: number;
  duration: string;
  rating: number;
  highlight?: string;
  image?: string;
  artwork?: ArtworkVariant;
  description: string;
  active?: boolean;
  audience?: ServiceAudience; // 'feminino' (default) | 'masculino' | 'unissex'
}

export interface Booking {
  id: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number; // Final price after any discount
  originalPrice?: number;
  discountAmount?: number;
  discountLabel?: string;
  couponCode?: string;
  loyaltyDiscountApplied?: boolean;
  loyaltyClientId?: string;
  isBirthdayConverted?: boolean;
  serviceDuration: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  clientName: string;
  whatsapp: string;
  hairType: HairType;
  material: MaterialOption;
  status: BookingStatus;
  depositAmount: number;
  depositPercent?: number; // e.g., 50 for 50%
  depositPaid?: boolean;
  depositRetained?: boolean; // True when client marked Faltou (non-refundable)
  depositPaymentMethod?: PaymentMethod;
  remainingPaid?: boolean;
  remainingPaymentMethod?: PaymentMethod;
  blowdryFeeApplied?: boolean;
  blowdryFeeAmount?: number;
  hairPrepConfirmed?: boolean;
  serviceAudience?: ServiceAudience;
  paymentMethod?: PaymentMethod;
  createdAt: string;
  completedAt?: string; // ISO timestamp when marked Concluído / Concluído e Pago
  lateMinutes?: number; // Optional recorded arrival delay in minutes
  attendanceStep?: 'chegou' | 'comecou' | 'terminou'; // DK daily workflow step
  isClientCreated?: boolean;
  cliente_id?: string; // Unique client account ID (ready for Firebase)
}

export interface ClientRecord {
  id: string;
  name: string;
  whatsapp: string;
  lastStyle: string;
  lastDate?: string;
  visits: number;
  isVip: boolean;
  notes?: string;
  loyaltyCount?: number; // 0..5 completed braids in current cycle
  loyaltyBookingIds?: string[]; // IDs already counted in current cycle (prevents double-count)
  loyaltyRewardUsedCount?: number;
  birthDate?: string; // YYYY-MM-DD (optional)
  lastReactivationSentAt?: string; // ISO timestamp (max 1 per 60 days)
  wasInactiveRecovered?: boolean;
  recoveredAt?: string;
  birthdayConvertedMonth?: string; // YYYY-MM
  createdAt?: string; // ISO timestamp when client account was created
  consentAcceptedAt?: string; // ISO timestamp when privacy checkbox was accepted
}

export interface BlockedEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm (optional: if omitted, full day blocked)
  reason: BlockReason | string;
  groupId?: string; // Shared ID for multi-day period blocks
  rangeStart?: string; // YYYY-MM-DD (original period start)
  rangeEnd?: string; // YYYY-MM-DD (original period end)
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
}

export interface GalleryItem {
  id: string;
  image: string; // Data URL or image URL
  category: GalleryCategory;
  title: string;
  description: string;
  serviceId: string;
  clientNameInternal: string; // Admin-only internal control; NEVER rendered to clients
  consentGranted: boolean;
  featured?: boolean; // If true, used as Home cover hero image
  audience?: ServiceAudience;
  createdAt: string;
}

export type CouponType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  code: string; // Uppercase normalized code
  type: CouponType;
  value: number; // % (1..100) or R$ value
  expiresAt: string; // YYYY-MM-DD
  maxUses: number;
  usedCount: number;
  serviceId: string; // 'all' or specific Service.id
  active: boolean;
  createdAt: string;
  note?: string;
  isBirthday?: boolean;
  isReactivation?: boolean;
  assignedClientId?: string;
  assignedClientName?: string;
}

export interface ReferralRecord {
  id: string;
  referrerName: string;
  referrerClientId?: string;
  friendName: string;
  createdAt: string;
  completed: boolean; // DK manually confirms friend completed first braid
  rewardGranted: boolean; // True after DK clicks "Dar desconto de indicação"
  couponCode?: string;
}

export interface ReviewRecord {
  id: string;
  bookingId: string;
  clientName: string;
  whatsapp: string;
  serviceName: string;
  rating: number; // 1..5
  comment: string;
  createdAt: string;
  isPublic: boolean; // STRICTLY false for rating < 3
  resolved?: boolean; // For 3-star neutral & 1-2 star private alerts
}

export type ThemePreset = 'rose' | 'lilac' | 'mint';

export interface ReturnDaysConfig {
  boxBraids: number;
  nago: number;
  crochet: number;
  twist: number;
  fulani: number;
  goddess: number;
  infantil: number;
  defaultDays: number;
}

export interface MessageTemplates {
  reminder: string;
  returnMsg: string;
  birthday: string;
  reactivation: string;
}

export interface AppSettings {
  // Section 1: Salon data
  salonName: string;
  slogan: string;
  profilePhoto?: string; // Official DK photo (local path or data URL)
  whatsappNumber: string; // digits only with country code or DDD
  pixKey: string;
  address: string;
  neighborhood: string;
  instagram: string;
  hoursLabel: string;
  workStartHour: number;
  workEndHour: number;
  depositPercent: number; // Default 50%
  blowdryFee: number; // Default R$ 25
  lateToleranceMinutes: number; // Default 20 min
  bufferMinutes: number;
  bookingRulesText: string;

  // Section 2: Home texts
  homeTitle: string;
  homeSubtitle: string;
  homeHowItWorksText: string;
  homeDepositText: string;
  homeCtaText: string;

  // Sobre a Drika (Quem sou eu?)
  aboutTitle: string;
  aboutLocation?: string;
  aboutBio: string;
  aboutHintText: string;
  aboutHighlights: string[];
  aboutPhoto?: string;

  // Section 3: Editable category display names
  categoryLabels: Record<string, string>;

  // Section 5: Rules & WhatsApp templates
  loyaltyTarget: number;
  loyaltyDiscountPercent: number;
  referralDiscountAmount: number;
  birthdayDiscountPercent: number;
  returnDays: ReturnDaysConfig;
  templates: MessageTemplates;

  // Theme accent (never changes black background)
  themePreset: ThemePreset;
}
