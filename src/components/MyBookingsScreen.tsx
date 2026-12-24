import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  XCircle,
} from 'lucide-react';
import {
  AppSettings,
  Booking,
  BookingStatus,
  ClientRecord,
  ReviewRecord,
} from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';
import {
  buildBookingWhatsAppUrl,
  formatCurrency,
  formatDateBR,
  getBookingBlowdryFee,
  getBookingDepositAmount,
  getBookingTotalAmount,
  isBookingEligibleForReview,
} from '../utils/storage';
import { LoyaltyCard } from './LoyaltyCard';
import { PostServiceReviewCard } from './PostServiceReviewCard';

interface MyBookingsScreenProps {
  bookings: Booking[];
  reviews: ReviewRecord[];
  activeClient?: ClientRecord | null;
  clients: ClientRecord[];
  settings?: AppSettings;
  unauthorizedBookingNotice?: boolean;
  onDismissUnauthorizedNotice?: () => void;
  onUseLoyaltyDiscount: (clientId: string) => void;
  onSubmitReview: (review: Omit<ReviewRecord, 'id' | 'createdAt' | 'isPublic'>) => void;
  onCancelBooking: (bookingId: string) => void;
  onStartBooking: () => void;
}

const STATUS_META: Record<
  BookingStatus,
  { color: string; icon: React.FC<{ className?: string; strokeWidth?: number }> }
> = {
  Confirmado: {
    color: 'text-white',
    icon: CheckCircle2,
  },
  'Aguardando sinal': {
    color: 'text-[#C6A15B]',
    icon: Clock,
  },
  Concluído: {
    color: 'text-[#A8A8A8]',
    icon: CheckCircle2,
  },
  'Concluído e Pago': {
    color: 'text-emerald-400',
    icon: CheckCircle2,
  },
  Cancelado: {
    color: 'text-[#6E6E6E]',
    icon: XCircle,
  },
  Faltou: {
    color: 'text-[#C88A8A]',
    icon: XCircle,
  },
};

export const MyBookingsScreen: React.FC<MyBookingsScreenProps> = ({
  bookings,
  reviews,
  activeClient,
  clients,
  settings = DEFAULT_APP_SETTINGS,
  unauthorizedBookingNotice,
  onDismissUnauthorizedNotice,
  onUseLoyaltyDiscount,
  onSubmitReview,
  onCancelBooking,
  onStartBooking,
}) => {
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const sortedBookings = [...bookings].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  const pendingReviews = useMemo(
    () => bookings.filter((b) => isBookingEligibleForReview(b, reviews)),
    [bookings, reviews]
  );

  return (
    <div className="px-5 md:px-0 py-6 md:py-10 space-y-8 max-w-2xl mx-auto animate-fade-in">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-white uppercase">
            Minhas Agendas
          </h1>
          <p className="text-xs text-[#A8A8A8] mt-1 font-light">
            Seus horários marcados na {settings.salonName}
          </p>
        </div>
        <button
          type="button"
          onClick={onStartBooking}
          className="hidden sm:inline-flex h-10 px-5 rounded-[12px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] text-xs font-bold tracking-[0.08em] uppercase items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          Agendar
        </button>
      </div>

      {unauthorizedBookingNotice && (
        <div
          role="alert"
          className="card-noir border-[#C9A86A]/45 p-4 flex items-center justify-between gap-3"
        >
          <p className="text-sm text-white font-medium">
            Esse agendamento não é seu.
          </p>
          {onDismissUnauthorizedNotice && (
            <button
              type="button"
              onClick={onDismissUnauthorizedNotice}
              className="text-xs text-[#A1A1AA] hover:text-white cursor-pointer shrink-0"
            >
              Fechar
            </button>
          )}
        </div>
      )}

      {/* Post-service review cards (2h after completion) */}
      {pendingReviews.map((bk) => (
        <PostServiceReviewCard
          key={bk.id}
          booking={bk}
          onSubmitReview={onSubmitReview}
        />
      ))}

      {/* Loyalty Card */}
      <LoyaltyCard
        client={activeClient}
        clients={clients}
        target={settings.loyaltyTarget}
        discountPercent={settings.loyaltyDiscountPercent}
        onUseLoyaltyDiscount={onUseLoyaltyDiscount}
      />

      <div className="gold-rule" aria-hidden="true" />

      {sortedBookings.length === 0 ? (
        <div className="card-noir p-10 text-center space-y-5">
          <p className="font-display text-sm tracking-[0.06em] text-white">
            Nenhum agendamento ainda
          </p>
          <button
            type="button"
            onClick={onStartBooking}
            className="h-[52px] px-8 rounded-[12px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] font-display text-xs font-bold tracking-[0.12em] uppercase cursor-pointer"
          >
            Agendar agora
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {sortedBookings.map((booking) => {
            const meta = STATUS_META[booking.status];
            const StatusIcon = meta.icon;
            const totalAmount = getBookingTotalAmount(booking);
            const blowdryFeeApplied = getBookingBlowdryFee(booking);
            const depositAmt = getBookingDepositAmount(booking);
            const waUrl = buildBookingWhatsAppUrl({
              serviceName: booking.serviceName,
              dateIso: booking.date,
              time: booking.time,
              clientName: booking.clientName,
              studioWhatsapp: settings.whatsappNumber,
              depositPercent: booking.depositPercent ?? settings.depositPercent,
              depositAmount: depositAmt,
              blowdryFee: settings.blowdryFee,
              lateToleranceMinutes: settings.lateToleranceMinutes,
              serviceAudience: booking.serviceAudience,
            });
            const isConfirming = confirmCancelId === booking.id;

            return (
              <article
                key={booking.id}
                className="card-noir p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div
                      className={`inline-flex items-center gap-1.5 text-[11px] tracking-[0.08em] uppercase font-medium ${meta.color}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{booking.status}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold tracking-[0.03em] text-white mt-1.5">
                      {booking.serviceName}
                    </h2>
                    <p className="text-xs text-[#A8A8A8] mt-1 tabular-nums font-light">
                      {formatDateBR(booking.date)} · {booking.time} · {activeClient?.name || booking.clientName}
                    </p>
                    {booking.discountAmount && booking.discountAmount > 0 && (
                      <p className="text-[11px] text-emerald-400 mt-1 tabular-nums">
                        {booking.couponCode
                          ? `Cupom ${booking.couponCode}`
                          : booking.discountLabel || 'Desconto'}{' '}
                        (-{formatCurrency(booking.discountAmount)})
                      </p>
                    )}
                    {blowdryFeeApplied > 0 && (
                      <p className="text-[11px] text-[#C6A15B] mt-1 tabular-nums">
                        Taxa de escova (+{formatCurrency(blowdryFeeApplied)})
                      </p>
                    )}
                    {booking.status === 'Faltou' && (
                      <p className="text-[11px] text-[#C88A8A] mt-1 tabular-nums">
                        Sinal de {formatCurrency(depositAmt)} retido — não devolvido
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {booking.originalPrice && booking.originalPrice > booking.servicePrice && (
                      <p className="text-[11px] text-[#7A7A7A] line-through tabular-nums">
                        {formatCurrency(booking.originalPrice)}
                      </p>
                    )}
                    <span className="font-display text-sm font-semibold text-[#C6A15B] tabular-nums">
                      {formatCurrency(totalAmount)}
                    </span>
                  </div>
                </div>

                {booking.status !== 'Cancelado' &&
                  booking.status !== 'Faltou' &&
                  booking.status !== 'Concluído' &&
                  booking.status !== 'Concluído e Pago' && (
                  <div>
                    {isConfirming ? (
                      <div className="pt-3.5 border-t border-[#2A2A2A] flex items-center justify-between gap-3">
                        <p className="text-xs text-[#A8A8A8]">
                          Cancelar este horário?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onCancelBooking(booking.id);
                              setConfirmCancelId(null);
                            }}
                            className="h-9 px-3.5 rounded-[10px] bg-[#C6A15B] text-[#0F0F0F] text-xs font-bold cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="h-9 px-3 rounded-[10px] border border-[#3A3A3A] text-[#A8A8A8] text-xs font-normal cursor-pointer"
                          >
                            Manter
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-3.5 border-t border-[#2A2A2A] flex items-center justify-between gap-3">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-white hover:text-[#C6A15B] transition-colors"
                        >
                          <MessageCircle
                            className="w-3.5 h-3.5 text-white"
                            strokeWidth={1.5}
                          />
                          WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking.id)}
                          className="text-xs text-[#A8A8A8] hover:text-white transition-colors cursor-pointer"
                        >
                          Cancelar agendamento
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
