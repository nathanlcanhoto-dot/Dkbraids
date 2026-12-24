import { Booking, ClientRecord, Coupon, ReferralRecord } from '../types';
import { getTodayIso } from './storage';

/**
 * Firebase-ready client account helpers.
 * Every client has a unique `id` and every new booking stores `cliente_id`.
 * Legacy bookings without `cliente_id` are matched strictly by normalized WhatsApp digits.
 */

export function normalizeWhatsAppOnlyDigits(raw: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  // Strip optional leading Brazil country code (55) when longer than 11 digits
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits.slice(2, 13);
  }
  return digits.slice(0, 11);
}

export function formatWhatsAppPretty(raw: string): string {
  const d = normalizeWhatsAppOnlyDigits(raw);
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return raw;
}

export function generateClientId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `cli-${Date.now()}-${rand}`;
}

export function findExistingClientByWhatsApp(
  clients: ClientRecord[],
  whatsappRaw: string
): ClientRecord | undefined {
  const target = normalizeWhatsAppOnlyDigits(whatsappRaw);
  if (target.length < 10) return undefined;
  return clients.find((c) => normalizeWhatsAppOnlyDigits(c.whatsapp) === target);
}

export function bookingBelongsToClient(
  booking: Booking,
  client: ClientRecord | null | undefined
): boolean {
  if (!client) return false;
  // If booking is explicitly linked to an account, ONLY that account may see it
  if (booking.cliente_id) {
    return booking.cliente_id === client.id;
  }
  // Legacy bookings without cliente_id: match by WhatsApp only if created at/after this account
  const bookingPhone = normalizeWhatsAppOnlyDigits(booking.whatsapp);
  const clientPhone = normalizeWhatsAppOnlyDigits(client.whatsapp);
  if (!bookingPhone || !clientPhone || bookingPhone !== clientPhone) {
    return false;
  }
  if (client.createdAt && booking.createdAt && booking.createdAt < client.createdAt) {
    return false;
  }
  return true;
}

export function getBookingsForClient(
  bookings: Booking[],
  client: ClientRecord | null | undefined
): Booking[] {
  if (!client) return [];
  return bookings.filter((b) => bookingBelongsToClient(b, client));
}

export function getActiveCouponsForClient(
  coupons: Coupon[],
  client: ClientRecord | null | undefined,
  todayIso?: string
): Coupon[] {
  if (!client) return [];
  const today = todayIso ?? getTodayIso();
  const lowerName = client.name.trim().toLowerCase();

  return coupons.filter((c) => {
    if (!c.active) return false;
    if (c.expiresAt && c.expiresAt < today) return false;
    if (c.maxUses > 0 && c.usedCount >= c.maxUses) return false;

    const hasAssignment = Boolean(c.assignedClientId || c.assignedClientName);
    if (!hasAssignment) {
      // General public coupon active for all clients
      return true;
    }
    if (c.assignedClientId && c.assignedClientId === client.id) return true;
    if (
      c.assignedClientName &&
      c.assignedClientName.trim().toLowerCase() === lowerName
    ) {
      return true;
    }
    return false;
  });
}

export function getReferralsForClient(
  referrals: ReferralRecord[],
  client: ClientRecord | null | undefined
): ReferralRecord[] {
  if (!client) return [];
  const lowerName = client.name.trim().toLowerCase();
  return referrals.filter(
    (r) =>
      (r.referrerClientId && r.referrerClientId === client.id) ||
      r.referrerName.trim().toLowerCase() === lowerName
  );
}

export function isFutureBookingDate(dateIso: string): boolean {
  return dateIso >= getTodayIso();
}
