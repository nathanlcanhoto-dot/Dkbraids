import {
  BlockedEntry,
  Booking,
  ClientRecord,
  Coupon,
  GalleryCategory,
  ReturnDaysConfig,
  ReviewRecord,
  Service,
  ServiceAudience,
} from '../types';
import { applyTemplate, normalizeWhatsAppDigits } from '../data/defaultSettings';

export const STORAGE_KEYS = {
  services: 'dk_braids_services_v1',
  bookings: 'dk_braids_bookings_v1',
  clients: 'dk_braids_clients_v1',
  blocked: 'dk_braids_blocked_v1',
  expenses: 'dk_braids_expenses_v1',
  monthlyGoal: 'dk_braids_goal_v1',
  gallery: 'dk_braids_gallery_v1',
  coupons: 'dk_braids_coupons_v1',
  referrals: 'dk_braids_referrals_v1',
  clientName: 'dk_braids_client_name_v1',
  reviews: 'dk_braids_reviews_v1',
  settings: 'dk_braids_settings_v1',
  catalogGender: 'dk_braids_catalog_gender_v1',
  currentClientId: 'dk_braids_current_client_id_v1',
} as const;

export const STUDIO_INFO = {
  name: 'DK BRAIDS',
  slogan: 'Tranças que empoderam',
  rating: '5.0',
  reviewCount: 127,
  neighborhood: 'Guarulhos - SP',
  address: 'Rua das Tranças, 123 - Guarulhos/SP',
  hours: 'Seg a Sáb 9h às 19h',
  instagram: '@dk.braids',
  whatsappDisplay: '+55 11 9XXXX-XXXX',
  whatsappNumber: '5511999999999',
  pixKey: 'dkbroids@email.com',
  depositAmount: 50,
} as const;

export const TIME_SLOTS = ['09:00', '11:00', '13:30', '16:00', '18:00'] as const;

export const HAIR_TYPES = ['Crespo', 'Cacheado', 'Liso', 'Transição'] as const;

export const CATEGORIES = [
  'Todas',
  'Box Braids',
  'Nagô',
  'Crochet',
  'Twist',
  'Infantil',
] as const;

export const MALE_CATEGORIES = [
  'Todos',
  'Nagô',
  'Twist',
  'Box Braids',
  'Dread',
  'Risquinho',
] as const;

export const PAYMENT_METHODS = ['Pix', 'Dinheiro', 'Cartão', 'Outro'] as const;

export const BLOCK_REASONS = [
  'Folga',
  'Feriado',
  'Compromisso pessoal',
  'Dia lotado',
] as const;

export const EXPENSE_CATEGORIES = [
  'Material',
  'Aluguel',
  'Transporte',
  'Outro',
] as const;

export const SERVICE_CATEGORIES_FORM = [
  'Box Braids',
  'Nagô',
  'Crochet',
  'Twist',
  'Infantil',
  'Dread',
  'Risquinho',
  'Outro',
] as const;

export function getServiceAudience(service?: Pick<Service, 'audience'> | null): ServiceAudience {
  return service?.audience ?? 'feminino';
}

export function getBookingAudience(
  booking: Pick<Booking, 'serviceAudience' | 'serviceId'>,
  services: Service[]
): ServiceAudience {
  if (booking.serviceAudience) return booking.serviceAudience;
  const match = services.find((s) => s.id === booking.serviceId);
  return getServiceAudience(match);
}

export function matchesCatalogGender(
  audience: ServiceAudience | undefined,
  tab: 'feminino' | 'masculino'
): boolean {
  const effective = audience ?? 'feminino';
  return effective === 'unissex' || effective === tab;
}

export function getAudienceBadge(audience?: ServiceAudience): {
  label: 'F' | 'M' | 'U';
  className: string;
  title: string;
} {
  if (audience === 'masculino') {
    return {
      label: 'M',
      className: 'bg-[#212D38] text-[#8FA8BE] border border-[#34495C]',
      title: 'Masculino',
    };
  }
  if (audience === 'unissex') {
    return {
      label: 'U',
      className: 'bg-[#2A241A] text-[#C6A15B] border border-[#C6A15B]/40',
      title: 'Unissex',
    };
  }
  return {
    label: 'F',
    className: 'bg-[#332028] text-[#E8A0B4] border border-[#E8A0B4]/35',
    title: 'Feminino',
  };
}

export const WORK_START_MINUTES = 9 * 60; // 09:00
export const WORK_END_MINUTES = 19 * 60; // 19:00
export const BUFFER_MINUTES = 30; // 30 min interval between bookings

export function parseDurationToMinutes(duration: string): number {
  const normalized = duration.trim().toLowerCase().replace(',', '.');
  const hMatch = normalized.match(/(\d+(?:\.\d+)?)\s*h\s*(\d+)?/);
  if (hMatch) {
    const hours = parseFloat(hMatch[1]);
    const mins = hMatch[2] ? parseInt(hMatch[2], 10) : 0;
    return Math.round(hours * 60 + mins);
  }
  const mMatch = normalized.match(/(\d+)\s*(?:min|m)/);
  if (mMatch) {
    return parseInt(mMatch[1], 10);
  }
  const num = parseFloat(normalized);
  if (!Number.isNaN(num) && num > 0) {
    return Math.round(num * 60);
  }
  return 60;
}

export function parseTimeToMinutes(time: string): number {
  const parts = time.trim().split(':');
  if (parts.length !== 2) return -1;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getBookingEndTime(booking: Pick<Booking, 'time' | 'serviceDuration'>): string {
  const start = parseTimeToMinutes(booking.time);
  if (start < 0) return booking.time;
  return formatMinutesToTime(start + parseDurationToMinutes(booking.serviceDuration));
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const parts = iso.split('-');
  if (parts.length !== 3) return new Date();
  return new Date(
    parseInt(parts[0], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[2], 10),
    12,
    0,
    0
  );
}

export function isSundayIso(dateIso: string): boolean {
  return parseIsoDate(dateIso).getDay() === 0;
}

export function isDateFullyBlocked(
  dateIso: string,
  blockedEntries: BlockedEntry[]
): BlockedEntry | undefined {
  return blockedEntries.find((e) => e.date === dateIso && !e.time);
}

export function isSlotBlocked(
  dateIso: string,
  time: string,
  blockedEntries: BlockedEntry[]
): BlockedEntry | undefined {
  return blockedEntries.find(
    (e) => e.date === dateIso && (!e.time || e.time === time)
  );
}

export interface SlotAvailability {
  available: boolean;
  reason?:
    | 'sunday'
    | 'blocked_date'
    | 'blocked_slot'
    | 'outside_hours'
    | 'past_closing'
    | 'conflict';
  message?: string;
  endTime?: string;
}

export function evaluateSlotAvailability(params: {
  dateIso: string;
  time: string;
  serviceDuration: string;
  existingBookings: Booking[];
  blockedEntries?: BlockedEntry[];
  workStartHour?: number;
  workEndHour?: number;
  bufferMinutes?: number;
}): SlotAvailability {
  const {
    dateIso,
    time,
    serviceDuration,
    existingBookings,
    blockedEntries = [],
    workStartHour,
    workEndHour,
    bufferMinutes,
  } = params;

  const startMinutes =
    typeof workStartHour === 'number' ? workStartHour * 60 : WORK_START_MINUTES;
  const endMinutes =
    typeof workEndHour === 'number' ? workEndHour * 60 : WORK_END_MINUTES;
  const buffer = typeof bufferMinutes === 'number' ? bufferMinutes : BUFFER_MINUTES;
  const endHourLabel = `${Math.floor(endMinutes / 60)}h`;
  const startHourLabel = `${Math.floor(startMinutes / 60)}h`;

  if (!dateIso || isSundayIso(dateIso)) {
    return {
      available: false,
      reason: 'sunday',
      message: 'Horário indisponível · Domingo fechado.',
    };
  }

  const fullBlock = isDateFullyBlocked(dateIso, blockedEntries);
  if (fullBlock) {
    return {
      available: false,
      reason: 'blocked_date',
      message: `Horário indisponível · Data bloqueada (${fullBlock.reason}).`,
    };
  }

  const slotBlock = isSlotBlocked(dateIso, time, blockedEntries);
  if (slotBlock) {
    return {
      available: false,
      reason: 'blocked_slot',
      message: `Horário indisponível · Bloqueado (${slotBlock.reason}).`,
    };
  }

  const newStart = parseTimeToMinutes(time);
  if (newStart < 0 || newStart < startMinutes || newStart >= endMinutes) {
    return {
      available: false,
      reason: 'outside_hours',
      message: `Horário indisponível · Expediente Seg a Sáb, ${startHourLabel} às ${endHourLabel}.`,
    };
  }

  const newDuration = parseDurationToMinutes(serviceDuration);
  const newEnd = newStart + newDuration;
  const endTime = formatMinutesToTime(newEnd);

  if (newEnd > endMinutes) {
    return {
      available: false,
      reason: 'past_closing',
      endTime,
      message: `Horário indisponível · Serviço terminaria às ${endTime} (após ${endHourLabel}).`,
    };
  }

  const newEndWithBuffer = newEnd + buffer;

  for (const booking of existingBookings) {
    if (booking.date !== dateIso || booking.status === 'Cancelado') continue;
    const bStart = parseTimeToMinutes(booking.time);
    if (bStart < 0) continue;
    const bDuration = parseDurationToMinutes(booking.serviceDuration);
    const bEndWithBuffer = bStart + bDuration + buffer;

    if (newStart < bEndWithBuffer && newEndWithBuffer > bStart) {
      return {
        available: false,
        reason: 'conflict',
        endTime,
        message: `Horário indisponível · Conflita com outro agendamento ou intervalo de ${buffer} min.`,
      };
    }
  }

  return {
    available: true,
    endTime,
  };
}

export function getBookingBlowdryFee(booking: Booking): number {
  return booking.blowdryFeeApplied ? booking.blowdryFeeAmount ?? 25 : 0;
}

export function getBookingTotalAmount(booking: Booking): number {
  return Math.max(0, booking.servicePrice + getBookingBlowdryFee(booking));
}

export function getBookingDepositAmount(booking: Booking): number {
  // Always respect stored depositAmount capped at servicePrice
  return Math.min(Math.max(0, booking.depositAmount), booking.servicePrice);
}

export function isDepositPaid(booking: Booking): boolean {
  if (typeof booking.depositPaid === 'boolean') return booking.depositPaid;
  return (
    booking.status === 'Confirmado' ||
    booking.status === 'Concluído' ||
    booking.status === 'Concluído e Pago'
  );
}

export function isRemainingPaid(booking: Booking): boolean {
  if (typeof booking.remainingPaid === 'boolean') return booking.remainingPaid;
  return booking.status === 'Concluído e Pago';
}

export function getBookingRemainingAmount(booking: Booking): number {
  if (booking.status === 'Faltou') return 0;
  return Math.max(0, getBookingTotalAmount(booking) - getBookingDepositAmount(booking));
}

export function getBookingPaidAmount(booking: Booking): number {
  if (booking.status === 'Cancelado') return 0;
  if (booking.status === 'Faltou') {
    return booking.depositRetained || isDepositPaid(booking)
      ? getBookingDepositAmount(booking)
      : 0;
  }
  let total = 0;
  if (isDepositPaid(booking)) total += getBookingDepositAmount(booking);
  if (isRemainingPaid(booking)) total += getBookingRemainingAmount(booking);
  return total;
}

export function getBookingPendingAmount(booking: Booking): number {
  if (booking.status === 'Cancelado' || booking.status === 'Faltou') return 0;
  return Math.max(0, getBookingTotalAmount(booking) - getBookingPaidAmount(booking));
}

export function isBookingFullyPaid(booking: Booking): boolean {
  if (booking.status === 'Cancelado' || booking.status === 'Faltou') return false;
  return getBookingPendingAmount(booking) === 0;
}

export function isBookingLateByMinutes(
  booking: Booking,
  toleranceMinutes = 20
): boolean {
  if (booking.status !== 'Aguardando sinal' && booking.status !== 'Confirmado') {
    return false;
  }
  const todayIso = getTodayIso();
  if (booking.date !== todayIso) return false;
  const [hh, mm] = booking.time.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
  const now = new Date();
  const startMinutes = hh * 60 + mm;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= startMinutes + toleranceMinutes;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function getWeekRangeIso(referenceIso?: string): { start: string; end: string } {
  const ref = referenceIso ? parseIsoDate(referenceIso) : new Date();
  const day = ref.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(ref);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(ref.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: toIsoDate(monday), end: toIsoDate(sunday) };
}

export function getMonthRangeIso(year?: number, monthIndex?: number): {
  start: string;
  end: string;
  label: string;
} {
  const now = new Date();
  const y = year ?? now.getFullYear();
  const m = monthIndex ?? now.getMonth();
  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const first = new Date(y, m, 1, 12, 0, 0);
  const last = new Date(y, m + 1, 0, 12, 0, 0);
  return {
    start: toIsoDate(first),
    end: toIsoDate(last),
    label: monthNames[m],
  };
}

export function getWeekDaysIso(referenceIso?: string): Array<{
  iso: string;
  label: string;
  dayNumber: string;
  isSunday: boolean;
}> {
  const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const { start } = getWeekRangeIso(referenceIso);
  const base = parseIsoDate(start);
  return weekdays.map((label, idx) => {
    const d = new Date(base);
    d.setDate(base.getDate() + idx);
    return {
      iso: toIsoDate(d),
      label,
      dayNumber: String(d.getDate()).padStart(2, '0'),
      isSunday: idx === 6,
    };
  });
}

export function getCalendarMonthGrid(year: number, monthIndex: number): Array<{
  iso: string;
  dayNumber: number;
  inMonth: boolean;
  isSunday: boolean;
}> {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  const firstWeekday = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const offset = firstWeekday === 0 ? 6 : firstWeekday - 1; // Mon-first
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(1 - offset);

  const cells: Array<{
    iso: string;
    dayNumber: number;
    inMonth: boolean;
    isSunday: boolean;
  }> = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    cells.push({
      iso: toIsoDate(d),
      dayNumber: d.getDate(),
      inMonth: d.getMonth() === monthIndex,
      isSunday: d.getDay() === 0,
    });
  }
  return cells;
}

export function getAvailableDates(count = 14): Array<{
  iso: string;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
  isToday: boolean;
}> {
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const results: Array<{
    iso: string;
    weekdayShort: string;
    dayNumber: string;
    monthShort: string;
    isToday: boolean;
  }> = [];

  const todayIso = getTodayIso();
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);

  while (results.length < count) {
    if (cursor.getDay() !== 0) {
      const iso = toIsoDate(cursor);
      results.push({
        iso,
        weekdayShort: weekdays[cursor.getDay()],
        dayNumber: String(cursor.getDate()).padStart(2, '0'),
        monthShort: months[cursor.getMonth()],
        isToday: iso === todayIso,
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return results;
}

export function getAvailableDatesForMonth(
  year: number,
  monthIndex: number
): Array<{
  iso: string;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
  isToday: boolean;
}> {
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const results: Array<{
    iso: string;
    weekdayShort: string;
    dayNumber: string;
    monthShort: string;
    isToday: boolean;
  }> = [];

  const todayIso = getTodayIso();
  const cursor = new Date(year, monthIndex, 1, 12, 0, 0, 0);

  while (cursor.getMonth() === monthIndex) {
    const iso = toIsoDate(cursor);
    if (cursor.getDay() !== 0 && iso >= todayIso) {
      results.push({
        iso,
        weekdayShort: weekdays[cursor.getDay()],
        dayNumber: String(cursor.getDate()).padStart(2, '0'),
        monthShort: months[cursor.getMonth()],
        isToday: iso === todayIso,
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return results;
}

export function formatDateBR(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatCurrency(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPhoneMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function buildBookingWhatsAppUrl(params: {
  serviceName: string;
  dateIso: string;
  time: string;
  clientName: string;
  studioWhatsapp?: string;
  depositPercent?: number;
  depositAmount?: number;
  blowdryFee?: number;
  lateToleranceMinutes?: number;
  serviceAudience?: ServiceAudience;
}): string {
  const dateStr = formatDateBR(params.dateIso);
  const number = params.studioWhatsapp
    ? normalizeWhatsAppDigits(params.studioWhatsapp)
    : STUDIO_INFO.whatsappNumber;
  const pct = params.depositPercent ?? 50;
  const fee = params.blowdryFee ?? 25;
  const tol = params.lateToleranceMinutes ?? 20;
  const sinalTxt =
    typeof params.depositAmount === 'number'
      ? `Sinal (${pct}%): ${formatCurrency(params.depositAmount)}`
      : `Sinal de ${pct}% do valor`;
  const prepRule =
    params.serviceAudience === 'masculino'
      ? '• Cabelo lavado e seco, sem gel ou pomada'
      : `• Cabelo lavado, seco e com escova (senão taxa de ${formatCurrency(fee)})`;

  const message =
    `Oi DK! Agendei ${params.serviceName} dia ${dateStr} às ${params.time}. Meu nome é ${params.clientName}.\n\n` +
    `Modelo escolhido: ${params.serviceName}. Lembrete: não é feita troca de modelo na hora.\n` +
    `Regras confirmadas:\n` +
    `• ${sinalTxt} (sem comparecimento NÃO é devolvido)\n` +
    `• Tolerância de ${tol} min de atraso\n` +
    `• Sem acompanhante\n` +
    `${prepRule}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function buildBookingReminderWhatsAppUrl(params: {
  whatsapp: string;
  clientName: string;
  serviceName: string;
  dateIso: string;
  time: string;
  depositPaid: boolean;
  depositAmount: number;
  blowdryFee?: number;
  lateToleranceMinutes?: number;
  serviceAudience?: ServiceAudience;
  template?: string;
}): string {
  const digits = params.whatsapp.replace(/\D/g, '');
  const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
  const firstName = params.clientName.trim().split(/\s+/)[0] || params.clientName;
  const fee = params.blowdryFee ?? 25;
  const tol = params.lateToleranceMinutes ?? 20;
  const dateStr = formatDateBR(params.dateIso);
  const sinalStatus = params.depositPaid
    ? 'PAGO'
    : `FALTA ${formatCurrency(params.depositAmount)}`;

  let message: string;
  if (params.serviceAudience === 'masculino') {
    message = `Oi ${firstName}! Amanhã é seu dia! Sua ${params.serviceName} está marcada para ${dateStr} às ${params.time}. Lembre: venha com cabelo lavado e seco, sem gel ou pomada. Sem acompanhante, tá? Tolerância de ${tol} min. Modelo escolhido: ${params.serviceName}. Lembrete: não é feita troca de modelo na hora. Sinal: ${sinalStatus}. Te espero!`;
  } else {
    message = params.template
      ? applyTemplate(params.template, {
          Nome: firstName,
          Serviço: params.serviceName,
          Data: dateStr,
          Hora: params.time,
          TaxaEscova: fee,
          Sinal: sinalStatus,
        })
      : `Oi ${firstName}! Amanhã é seu dia 💖 Sua ${params.serviceName} está marcada para ${dateStr} às ${params.time}. Lembre: cabelo lavado, seco e com escova, senão tem taxa de R$ ${fee}. Sem acompanhante, tá? Tolerância de ${tol} min. Modelo escolhido: ${params.serviceName}. Lembrete: não é feita troca de modelo na hora. Sinal: ${sinalStatus}. Te espero!`;
  }
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}

export function buildDirectWhatsAppUrl(message?: string, studioWhatsapp?: string): string {
  const number = studioWhatsapp
    ? normalizeWhatsAppDigits(studioWhatsapp)
    : STUDIO_INFO.whatsappNumber;
  const text =
    message ??
    'Oi DK! Vim pelo app DK BRAIDS e gostaria de tirar uma dúvida sobre horários e tranças.';
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function buildClientWhatsAppUrl(
  whatsapp: string,
  clientName: string,
  serviceName?: string
): string {
  const digits = whatsapp.replace(/\D/g, '');
  const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
  const text = serviceName
    ? `Oi ${clientName}! Aqui é a DK Braids sobre seu agendamento de ${serviceName}.`
    : `Oi ${clientName}! Aqui é a DK Braids.`;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(text)}`;
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertClientRecord(
  clients: ClientRecord[],
  booking: Pick<Booking, 'clientName' | 'whatsapp' | 'serviceName' | 'date' | 'cliente_id'>
): ClientRecord[] {
  const normalizedPhone = booking.whatsapp.replace(/\D/g, '');
  const existingIdx = clients.findIndex((c) => {
    if (booking.cliente_id) {
      return c.id === booking.cliente_id;
    }
    return (
      (normalizedPhone && c.whatsapp.replace(/\D/g, '') === normalizedPhone) ||
      (!normalizedPhone &&
        c.name.trim().toLowerCase() === booking.clientName.trim().toLowerCase())
    );
  });

  if (existingIdx >= 0) {
    const updated = [...clients];
    updated[existingIdx] = {
      ...updated[existingIdx],
      name: booking.clientName.trim() || updated[existingIdx].name,
      lastStyle: booking.serviceName,
      lastDate: booking.date,
      visits: updated[existingIdx].visits + 1,
      whatsapp: booking.whatsapp,
      createdAt: updated[existingIdx].createdAt ?? new Date().toISOString(),
    };
    return updated;
  }

  return [
    {
      id: booking.cliente_id || `cli-${Date.now()}`,
      name: booking.clientName.trim(),
      whatsapp: booking.whatsapp,
      lastStyle: booking.serviceName,
      lastDate: booking.date,
      visits: 1,
      isVip: false,
      notes: '',
      createdAt: new Date().toISOString(),
    },
    ...clients,
  ];
}

export function mergeInitialServices(stored: Service[], defaults: Service[]): Service[] {
  if (!Array.isArray(stored) || stored.length === 0) return defaults;
  const existingIds = new Set(stored.map((s) => s.id));
  const normalized = stored.map((s) => ({
    ...s,
    active: s.active !== false,
    audience: s.audience ?? 'feminino',
  }));
  // Inject suggested male services (inactive by default) for returning users who don't have them yet
  const missingSuggestedMale = defaults.filter(
    (d) => d.audience === 'masculino' && !existingIds.has(d.id)
  );
  return [...normalized, ...missingSuggestedMale];
}

export function buildFinanceReportText(params: {
  periodLabel: string;
  count: number;
  revenue: number;
  toReceive: number;
  avgTicket: number;
  expenses: number;
  profit: number;
}): string {
  return `Relatório DK BRAIDS - ${params.periodLabel}: ${params.count} ${
    params.count === 1 ? 'atendimento' : 'atendimentos'
  }, Faturado ${formatCurrency(params.revenue)}, A receber ${formatCurrency(
    params.toReceive
  )}, Ticket médio ${formatCurrency(params.avgTicket)}, Despesas ${formatCurrency(
    params.expenses
  )}, Lucro ${formatCurrency(params.profit)}`;
}

// ============================================================
// Phase 3: Gallery, Loyalty, Coupons & Referrals
// ============================================================

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  'Box Braids',
  'Nagô',
  'Crochet',
  'Twist',
  'Fulani',
  'Infantil',
  'Dread',
  'Risquinho',
];

export const GALLERY_FILTERS = ['Todas', ...GALLERY_CATEGORIES] as const;

export const LOYALTY_TARGET = 5;
export const LOYALTY_DISCOUNT_PERCENT = 20;
export const REFERRAL_DISCOUNT_AMOUNT = 20;

export function getClientLoyaltyCount(client?: ClientRecord | null): number {
  if (!client) return 0;
  if (typeof client.loyaltyCount === 'number') {
    return Math.max(0, Math.min(LOYALTY_TARGET, client.loyaltyCount));
  }
  return Math.max(0, Math.min(LOYALTY_TARGET, client.loyaltyBookingIds?.length ?? 0));
}

export function isLoyaltyUnlocked(client?: ClientRecord | null): boolean {
  return getClientLoyaltyCount(client) >= LOYALTY_TARGET;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: Coupon;
  discountAmount: number;
  message: string;
}

export function validateAndCalculateCoupon(params: {
  rawCode: string;
  coupons: Coupon[];
  serviceId: string;
  servicePrice: number;
  clientName?: string;
  todayIso?: string;
}): CouponValidationResult {
  const code = params.rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discountAmount: 0, message: 'Cupom inválido' };
  }

  const today = params.todayIso ?? getTodayIso();
  const normalizedClient = (params.clientName ?? '').trim().toLowerCase();

  // Support matching personalized VOLTA10 coupons when multiple exist
  const matching = params.coupons.filter(
    (c) => c.code.trim().toUpperCase() === code
  );
  if (matching.length === 0) {
    return { valid: false, discountAmount: 0, message: 'Cupom inválido' };
  }

  const coupon =
    (normalizedClient
      ? matching.find(
          (c) =>
            c.assignedClientName?.trim().toLowerCase() === normalizedClient &&
            c.active
        )
      : undefined) ??
    matching.find((c) => !c.assignedClientName && c.active) ??
    matching[0];

  if (!coupon || !coupon.active) {
    return { valid: false, discountAmount: 0, message: 'Cupom inválido' };
  }

  if (coupon.expiresAt && coupon.expiresAt < today) {
    return { valid: false, discountAmount: 0, message: 'Cupom inválido (vencido)' };
  }

  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discountAmount: 0, message: 'Cupom inválido (esgotado)' };
  }

  if (
    coupon.assignedClientName &&
    normalizedClient &&
    coupon.assignedClientName.trim().toLowerCase() !== normalizedClient
  ) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Cupom inválido (exclusivo de outra cliente)',
    };
  }

  if (coupon.serviceId !== 'all' && coupon.serviceId !== params.serviceId) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Cupom inválido para este serviço',
    };
  }

  const rawDiscount =
    coupon.type === 'percent'
      ? (params.servicePrice * coupon.value) / 100
      : coupon.value;
  const discountAmount = Math.max(
    0,
    Math.min(params.servicePrice, Math.round(rawDiscount * 100) / 100)
  );

  return {
    valid: true,
    coupon,
    discountAmount,
    message: `Cupom aplicado: -${formatCurrency(discountAmount)}`,
  };
}

export function buildReferralWhatsAppUrl(params: {
  referrerName: string;
  appUrl?: string;
}): string {
  const link =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://dkbraids.app');
  const name = params.referrerName.trim() || 'sua amiga';
  const message = `Oi! Conhece a DK Braids? Faz sua trança lá e fala que foi eu que indiquei ${name}! Link: ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function generateReferralCouponCode(referrerName: string): string {
  const clean = referrerName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const suffix = String(Math.floor(10 + Math.random() * 89));
  return `IND${clean || 'DK'}${suffix}`;
}

export function compressImageToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================
// Phase 4: Automations 4, 5, 7, 8 & 10
// ============================================================

export function addDaysIso(isoDate: string, days: number): string {
  const d = parseIsoDate(isoDate);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  const diffMs = to.getTime() - from.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function firstNameAscii(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] || 'CLIENTE';
  return first
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 12);
}

// --- Automation 4: Return cycle by braid validity ---
export function getServiceReturnDays(
  serviceName: string,
  config?: ReturnDaysConfig
): number {
  const s = serviceName.toLowerCase();
  if (s.includes('box braids')) return config?.boxBraids ?? 45;
  if (s.includes('nagô') || s.includes('nago')) return config?.nago ?? 15;
  if (s.includes('infantil')) return config?.infantil ?? 20;
  if (s.includes('crochet')) return config?.crochet ?? 30;
  if (s.includes('twist')) return config?.twist ?? 30;
  if (s.includes('fulani')) return config?.fulani ?? 30;
  if (s.includes('goddess')) return config?.goddess ?? 30;
  return config?.defaultDays ?? 30;
}

export type ReturnStatus = 'No prazo' | 'Vence em 3 dias' | 'Atrasada';

export interface ReturnEntry {
  clientKey: string;
  clientId?: string;
  clientName: string;
  whatsapp: string;
  serviceName: string;
  serviceDuration: string;
  lastDate: string;
  cycleDays: number;
  expectedReturnDate: string;
  daysElapsed: number;
  daysRemaining: number; // negative = overdue
  status: ReturnStatus;
  shouldMoveToReactivation: boolean; // >= 10 days overdue
}

export function findNextFreeSlot(params: {
  bookings: Booking[];
  blockedEntries: BlockedEntry[];
  serviceDuration?: string;
}): { dateIso: string; dateLabel: string; time: string } {
  const dates = getAvailableDates(14);
  const duration = params.serviceDuration || '2h30';
  for (const d of dates) {
    if (isDateFullyBlocked(d.iso, params.blockedEntries)) continue;
    for (const slot of TIME_SLOTS) {
      const check = evaluateSlotAvailability({
        dateIso: d.iso,
        time: slot,
        serviceDuration: duration,
        existingBookings: params.bookings,
        blockedEntries: params.blockedEntries,
      });
      if (check.available) {
        return {
          dateIso: d.iso,
          dateLabel: `${d.weekdayShort} ${d.dayNumber}/${d.iso.slice(5, 7)}`,
          time: slot,
        };
      }
    }
  }
  return { dateIso: getTodayIso(), dateLabel: 'esta semana', time: '09:00' };
}

export function computeReturnEntries(params: {
  clients: ClientRecord[];
  bookings: Booking[];
  todayIso?: string;
  returnDaysConfig?: ReturnDaysConfig;
}): ReturnEntry[] {
  const today = params.todayIso ?? getTodayIso();
  const entries: ReturnEntry[] = [];
  const seenKeys = new Set<string>();

  const latestCompletedFor = (name: string, phone: string) => {
    const lowerName = name.trim().toLowerCase();
    const digits = phone.replace(/\D/g, '');
    return params.bookings
      .filter((b) => {
        if (b.status === 'Cancelado') return false;
        const match =
          (digits && b.whatsapp.replace(/\D/g, '') === digits) ||
          b.clientName.trim().toLowerCase() === lowerName;
        return match;
      })
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  };

  for (const client of params.clients) {
    const key = client.whatsapp.replace(/\D/g, '') || client.name.trim().toLowerCase();
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const latest = latestCompletedFor(client.name, client.whatsapp);
    const lastDate = latest?.date ?? client.lastDate;
    if (!lastDate) continue;

    // If client already has a future scheduled booking, their return cycle resets/no urgent alert
    const hasUpcoming = params.bookings.some((b) => {
      if (b.status === 'Cancelado') return false;
      const digits = b.whatsapp.replace(/\D/g, '');
      const match =
        (digits && digits === client.whatsapp.replace(/\D/g, '')) ||
        b.clientName.trim().toLowerCase() === client.name.trim().toLowerCase();
      return match && b.date > today;
    });

    const serviceName = latest?.serviceName ?? client.lastStyle;
    const serviceDuration = latest?.serviceDuration ?? '3h';
    const cycleDays = getServiceReturnDays(serviceName, params.returnDaysConfig);
    const effectiveLastDate = hasUpcoming ? today : lastDate;
    const expectedReturnDate = addDaysIso(effectiveLastDate, cycleDays);
    const daysElapsed = Math.max(0, daysBetweenIso(effectiveLastDate, today));
    const daysRemaining = daysBetweenIso(today, expectedReturnDate);

    let status: ReturnStatus = 'No prazo';
    if (daysRemaining < 0) status = 'Atrasada';
    else if (daysRemaining <= 3) status = 'Vence em 3 dias';

    entries.push({
      clientKey: key,
      clientId: client.id,
      clientName: client.name,
      whatsapp: client.whatsapp,
      serviceName,
      serviceDuration,
      lastDate: effectiveLastDate,
      cycleDays,
      expectedReturnDate,
      daysElapsed,
      daysRemaining,
      status,
      shouldMoveToReactivation: daysRemaining <= -10,
    });
  }

  return entries.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function buildReturnWhatsAppUrl(params: {
  clientName: string;
  whatsapp: string;
  serviceName: string;
  daysElapsed: number;
  nextDayLabel: string;
  nextTime: string;
  template?: string;
}): string {
  const digits = params.whatsapp.replace(/\D/g, '');
  const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
  const firstName = params.clientName.trim().split(/\s+/)[0] || params.clientName;
  const message = params.template
    ? applyTemplate(params.template, {
        Nome: firstName,
        Serviço: params.serviceName,
        Dias: params.daysElapsed,
        Data: params.nextDayLabel,
        Hora: params.nextTime,
      })
    : `Oi ${firstName}! Sua ${params.serviceName} já fez ${params.daysElapsed} dias, já está na hora do retoque pra não quebrar seu cabelo e manter linda. Tenho ${params.nextDayLabel} às ${params.nextTime} livre, quer que eu já deixe reservado pra você? 💖`;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}

// --- Automation 5: Birthday auto-coupon & reminders ---
export function getBirthdayCouponCode(clientName: string): string {
  return `NIVER-${firstNameAscii(clientName)}`;
}

export function getMonthBirthdayClients(
  clients: ClientRecord[],
  monthNumber1Based?: number
): ClientRecord[] {
  const targetMonth = monthNumber1Based ?? new Date().getMonth() + 1;
  return clients.filter((c) => {
    if (!c.birthDate) return false;
    const parts = c.birthDate.split('-');
    if (parts.length !== 3) return false;
    return parseInt(parts[1], 10) === targetMonth;
  });
}

export function buildBirthdayMessageText(
  clientName: string,
  discountPercent = 15,
  template?: string
): string {
  const firstName = clientName.trim().split(/\s+/)[0] || clientName;
  const code = getBirthdayCouponCode(clientName);
  if (template) {
    return applyTemplate(template, {
      Nome: firstName,
      Desconto: discountPercent,
      Cupom: code,
    });
  }
  return `Feliz aniversário ${firstName}! 🎂 A DK preparou um presente pra você: ${discountPercent}% OFF em qualquer trança esse mês com o cupom ${code}. Já deixa sua data garantida, que o mês lota! Quer agendar?`;
}

export function buildBirthdayWhatsAppUrl(
  whatsapp: string,
  clientName: string,
  discountPercent = 15,
  template?: string
): string {
  const digits = whatsapp.replace(/\D/g, '');
  const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
  const msg = buildBirthdayMessageText(clientName, discountPercent, template);
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(msg)}`;
}

export function buildAllBirthdaysMessage(
  clients: ClientRecord[],
  discountPercent = 15,
  template?: string
): string {
  return clients
    .map(
      (c) =>
        `${c.name} (${c.whatsapp}):\n${buildBirthdayMessageText(
          c.name,
          discountPercent,
          template
        )}`
    )
    .join('\n\n---\n\n');
}

// --- Automation 7: Inactive 60+ days reactivation ---
export const REACTIVATION_DAYS_THRESHOLD = 60;
export const REACTIVATION_COOLDOWN_DAYS = 60;

export function getClientDaysSinceLastCompleted(
  client: ClientRecord,
  bookings: Booking[],
  todayIso?: string
): number | null {
  const today = todayIso ?? getTodayIso();
  const digits = client.whatsapp.replace(/\D/g, '');
  const lowerName = client.name.trim().toLowerCase();

  const completed = bookings
    .filter((b) => {
      if (b.status !== 'Concluído' && b.status !== 'Concluído e Pago') return false;
      return (
        (digits && b.whatsapp.replace(/\D/g, '') === digits) ||
        b.clientName.trim().toLowerCase() === lowerName
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const referenceDate = completed[0]?.date ?? client.lastDate;
  if (!referenceDate) return null;
  return daysBetweenIso(referenceDate, today);
}

export function isClientInactive60Days(params: {
  client: ClientRecord;
  bookings: Booking[];
  returnEntries?: ReturnEntry[];
  todayIso?: string;
}): boolean {
  const daysSince = getClientDaysSinceLastCompleted(
    params.client,
    params.bookings,
    params.todayIso
  );
  if (daysSince !== null && daysSince >= REACTIVATION_DAYS_THRESHOLD) return true;

  if (params.returnEntries) {
    const ret = params.returnEntries.find(
      (r) => r.clientId === params.client.id || r.clientName === params.client.name
    );
    if (ret?.shouldMoveToReactivation) return true;
  }
  return false;
}

export function canSendReactivation(client: ClientRecord): {
  allowed: boolean;
  daysLeft: number;
} {
  if (!client.lastReactivationSentAt) return { allowed: true, daysLeft: 0 };
  const sentIso = client.lastReactivationSentAt.slice(0, 10);
  const elapsed = daysBetweenIso(sentIso, getTodayIso());
  if (elapsed >= REACTIVATION_COOLDOWN_DAYS) return { allowed: true, daysLeft: 0 };
  return { allowed: false, daysLeft: REACTIVATION_COOLDOWN_DAYS - elapsed };
}

export function buildReactivationWhatsAppUrl(params: {
  clientName: string;
  whatsapp: string;
  nextDayLabel: string;
  nextTime: string;
  template?: string;
}): string {
  const digits = params.whatsapp.replace(/\D/g, '');
  const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
  const firstName = params.clientName.trim().split(/\s+/)[0] || params.clientName;
  const message = params.template
    ? applyTemplate(params.template, {
        Nome: firstName,
        Data: params.nextDayLabel,
        Hora: params.nextTime,
      })
    : `Saudade de você, ${firstName}! Faz 2 meses que não faz trança. Tenho um horário ${params.nextDayLabel} às ${params.nextTime} com 10% OFF só pra você voltar. Quer que eu já deixe reservado? 💖`;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}

// --- Automation 8: Post-service reviews (2h after completed) ---
export const REVIEW_DELAY_MS = 2 * 60 * 60 * 1000;

export function isBookingEligibleForReview(
  booking: Booking,
  reviews: ReviewRecord[],
  nowMs = Date.now()
): boolean {
  if (booking.status !== 'Concluído' && booking.status !== 'Concluído e Pago') {
    return false;
  }
  if (!booking.completedAt) return false;
  if (reviews.some((r) => r.bookingId === booking.id)) return false;
  const completedMs = Date.parse(booking.completedAt);
  if (Number.isNaN(completedMs)) return false;
  return nowMs - completedMs >= REVIEW_DELAY_MS;
}

export function getPublicReviewsAverage(reviews: ReviewRecord[]): {
  average: number;
  count: number;
} {
  // ONLY 3, 4 and 5 star reviews count in public average!
  const publicOnly = reviews.filter((r) => r.isPublic && r.rating >= 3);
  if (publicOnly.length === 0) return { average: 5.0, count: 0 };
  const sum = publicOnly.reduce((acc, r) => acc + r.rating, 0);
  return {
    average: Math.round((sum / publicOnly.length) * 10) / 10,
    count: publicOnly.length,
  };
}

export function buildInstagramReviewCaption(review: ReviewRecord): string {
  const firstName = review.clientName.trim().split(/\s+/)[0] || 'Cliente';
  return `⭐⭐⭐⭐⭐ Avaliação real de cliente!\n"${review.comment || 'Amei demais minhas tranças!'}" — ${firstName} (${review.serviceName})\n\nAgende seu horário na DK BRAIDS 👑✨ #DKBraids #Trancas #Guarulhos`;
}

// --- Automation 10: Weekly Report ---
export function getMondayMorningSummary(bookings: Booking[], todayIso?: string): {
  isMondayMorning: boolean;
  count: number;
  firstTime?: string;
  lastTime?: string;
  text?: string;
} {
  const now = new Date();
  const iso = todayIso ?? getTodayIso();
  const isMonday = now.getDay() === 1;
  const isMorning = now.getHours() < 13;
  const todays = bookings
    .filter((b) => b.date === iso && b.status !== 'Cancelado')
    .sort((a, b) => a.time.localeCompare(b.time));

  if (todays.length === 0) {
    return { isMondayMorning: isMonday && isMorning, count: 0 };
  }
  const firstTime = todays[0].time;
  const lastTime = todays[todays.length - 1].time;
  return {
    isMondayMorning: isMonday && isMorning,
    count: todays.length,
    firstTime,
    lastTime,
    text: `Hoje: ${todays.length} ${
      todays.length === 1 ? 'cliente' : 'clientes'
    }, primeira às ${firstTime}, última às ${lastTime}`,
  };
}

export function buildWeeklyReportText(params: {
  weekStartIso: string;
  bookingsCount: number;
  billed: number;
  toReceive: number;
  pendingDepositsCount: number;
  birthdaysCount: number;
  returnsDueThisWeek: number;
  inactiveCount: number;
  averageRating: number;
  mondayScheduledCount: number;
}): string {
  return [
    `Relatório DK BRAIDS - Semana ${formatDateBR(params.weekStartIso)}:`,
    `📅 Atendimentos: ${params.bookingsCount}`,
    `💰 Faturou: ${formatCurrency(params.billed)}`,
    `⏳ A receber: ${formatCurrency(params.toReceive)} - ${params.pendingDepositsCount} ${
      params.pendingDepositsCount === 1 ? 'sinal pendente' : 'sinais pendentes'
    }`,
    `🎂 Aniversariantes do mês: ${params.birthdaysCount}`,
    `🔁 Precisam retocar essa semana: ${params.returnsDueThisWeek}`,
    `😴 Sumidas há +60 dias: ${params.inactiveCount}`,
    `⭐ Média de avaliações: ${params.averageRating.toFixed(1)}`,
    `📅 Segunda já tem ${params.mondayScheduledCount} ${
      params.mondayScheduledCount === 1 ? 'agendada' : 'agendadas'
    }`,
  ].join('\n');
}
