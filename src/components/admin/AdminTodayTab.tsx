import React, { useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  Check,
  MessageCircle,
  Play,
  Star,
  User,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import { AppSettings, Booking, ClientRecord } from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  buildClientWhatsAppUrl,
  formatCurrency,
  formatDateBR,
  getBookingTotalAmount,
  getClientLoyaltyCount,
  getTodayIso,
} from '../../utils/storage';

interface AdminTodayTabProps {
  bookings: Booking[];
  clients: ClientRecord[];
  settings?: AppSettings;
  onUpdateAttendanceStep: (
    bookingId: string,
    step: 'chegou' | 'comecou' | 'terminou'
  ) => void;
  onOpenBlockSchedule: () => void;
  onViewNextDays: () => void;
}

const WEEKDAYS_LONG = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];
const MONTHS_SHORT = [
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

function formatTodayHeader(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return `Hoje - ${iso}`;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  return `Hoje - ${WEEKDAYS_LONG[dt.getDay()]}, ${String(d).padStart(2, '0')} ${MONTHS_SHORT[m - 1]}`;
}

function formatWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('55') ? digits : `55${digits}`;
}

function getStatusStyle(status: Booking['status']): {
  label: string;
  className: string;
} {
  if (status === 'Confirmado' || status === 'Concluído' || status === 'Concluído e Pago') {
    return {
      label: status,
      className: 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300',
    };
  }
  if (status === 'Aguardando sinal') {
    return {
      label: 'Aguardando pagamento',
      className: 'bg-amber-950/60 border-amber-500/40 text-amber-300',
    };
  }
  return {
    label: status || 'Aguardando confirmação',
    className: 'bg-[#242428] border-[#3A3A3E] text-[#D4D4D4]',
  };
}

export const AdminTodayTab: React.FC<AdminTodayTabProps> = ({
  bookings,
  clients,
  settings = DEFAULT_APP_SETTINGS,
  onUpdateAttendanceStep,
  onOpenBlockSchedule,
  onViewNextDays,
}) => {
  const todayIso = getTodayIso();
  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
  const [sheetBooking, setSheetBooking] = useState<Booking | null>(null);
  const [nextClientAlert, setNextClientAlert] = useState<Booking | null>(null);

  const todayBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === todayIso && b.status !== 'Cancelado')
        .sort((a, b) => a.time.localeCompare(b.time)),
    [bookings, todayIso]
  );

  const firstBooking = todayBookings[0] ?? null;

  const nextPendingBooking = useMemo(
    () =>
      todayBookings.find(
        (b) =>
          b.attendanceStep !== 'terminou' &&
          b.status !== 'Concluído' &&
          b.status !== 'Concluído e Pago' &&
          b.status !== 'Faltou'
      ) ?? null,
    [todayBookings]
  );

  const findClientForBooking = (booking: Booking): ClientRecord | null => {
    if (booking.cliente_id) {
      const byId = clients.find((c) => c.id === booking.cliente_id);
      if (byId) return byId;
    }
    const phoneDigits = booking.whatsapp.replace(/\D/g, '');
    if (phoneDigits) {
      const byPhone = clients.find(
        (c) => c.whatsapp.replace(/\D/g, '') === phoneDigits
      );
      if (byPhone) return byPhone;
    }
    return null;
  };

  const handleStartFirst = () => {
    const first = nextPendingBooking ?? todayBookings[0];
    if (!first) return;
    setActiveBookingId(first.id);
    setSheetBooking(first);
  };

  const handleMarkStep = (
    booking: Booking,
    step: 'chegou' | 'comecou' | 'terminou'
  ) => {
    onUpdateAttendanceStep(booking.id, step);
    if (step === 'terminou') {
      const currentIdx = todayBookings.findIndex((b) => b.id === booking.id);
      const upcoming = todayBookings
        .slice(currentIdx + 1)
        .find(
          (b) =>
            b.attendanceStep !== 'terminou' &&
            b.status !== 'Concluído' &&
            b.status !== 'Concluído e Pago' &&
            b.status !== 'Faltou'
        );
      setNextClientAlert(upcoming ?? null);
    }
  };

  const nextClientWaUrl = nextClientAlert
    ? `https://wa.me/${formatWaPhone(nextClientAlert.whatsapp)}?text=${encodeURIComponent(
        `Oi ${nextClientAlert.clientName.split(' ')[0]}! A DK já terminou, pode vir 🥰`
      )}`
    : '';

  const sheetClient = sheetBooking ? findClientForBooking(sheetBooking) : null;

  return (
    <section className="space-y-5">
      {/* Top Big Clean Summary */}
      <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-[0.02em]">
              {formatTodayHeader(todayIso)}
            </h2>
            <p className="text-base sm:text-lg font-medium text-[#E4E4E7] tabular-nums">
              Hoje:{' '}
              <span className="text-[#C9A86A] font-bold">
                {todayBookings.length}
              </span>{' '}
              {todayBookings.length === 1 ? 'cliente' : 'clientes'}
              {firstBooking ? `, primeira às ${firstBooking.time}` : ''}
            </p>
            {nextPendingBooking && (
              <p className="text-sm text-[#D4D4D4] tabular-nums">
                Próxima:{' '}
                <span className="text-white font-semibold">
                  {nextPendingBooking.clientName} - {nextPendingBooking.time} -{' '}
                  {nextPendingBooking.serviceName}
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenBlockSchedule}
            className="h-10 px-4 rounded-[10px] bg-[#141414] border border-[#C9A86A]/70 hover:bg-[#C9A86A] hover:text-[#121212] text-[#C9A86A] text-xs font-semibold uppercase tracking-[0.06em] inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <Ban className="w-4 h-4" strokeWidth={1.8} />
            Bloquear Agenda
          </button>
        </div>

        {/* Giant Gold Start Button */}
        {todayBookings.length > 0 && (
          <button
            type="button"
            onClick={handleStartFirst}
            className="w-full h-[56px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] font-display text-sm font-bold tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#121212]" />
            Começar atendimento
          </button>
        )}
      </div>

      {/* Auto Next-Client Notification Banner after Terminou */}
      {nextClientAlert && (
        <div
          role="status"
          className="rounded-[12px] bg-[#1F1C16] border border-[#C9A86A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#C9A86A]">
              Atendimento finalizado · Chamar próxima
            </p>
            <p className="text-sm text-white">
              Avisar{' '}
              <span className="font-semibold">{nextClientAlert.clientName}</span> (
              {nextClientAlert.time}): &ldquo;A DK já terminou, pode vir&rdquo;
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={nextClientWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-[10px] bg-[#C9A86A] hover:opacity-90 text-[#121212] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              Avisar no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setNextClientAlert(null)}
              className="h-10 px-3 rounded-[10px] border border-[#3A3A3E] text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Today's List or Empty State */}
      {todayBookings.length === 0 ? (
        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-10 text-center space-y-4">
          <Calendar className="w-8 h-8 text-[#C9A86A] mx-auto" strokeWidth={1.4} />
          <p className="font-display text-lg font-bold text-white">
            Você está livre hoje
          </p>
          <button
            type="button"
            onClick={onViewNextDays}
            className="h-11 px-6 rounded-[12px] bg-[#C9A86A] hover:opacity-90 text-[#121212] text-xs font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors"
          >
            Ver próximos dias
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {todayBookings.map((booking) => {
            const statusInfo = getStatusStyle(booking.status);
            const isHighlighted = activeBookingId === booking.id;
            const currentAttendance =
              booking.attendanceStep ??
              (booking.status === 'Concluído' || booking.status === 'Concluído e Pago'
                ? 'terminou'
                : undefined);

            return (
              <div
                key={booking.id}
                className={`rounded-[14px] bg-[#1C1C1E] border p-4 sm:p-5 space-y-3.5 transition-colors ${
                  isHighlighted ? 'border-[#C9A86A]' : 'border-[#2A2A2E]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="font-display text-2xl font-bold text-[#C9A86A] tabular-nums leading-none pt-0.5 shrink-0">
                      {booking.time}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-base font-semibold text-white truncate">
                        {booking.clientName}
                      </p>
                      <p className="text-sm text-[#D4D4D4]">
                        {booking.serviceName}
                      </p>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-[6px] border text-[11px] font-medium ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSheetBooking(booking)}
                      className="h-9 px-3 rounded-[8px] border border-[#3A3A3E] hover:border-[#C9A86A] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-[#C9A86A]" />
                      Ver ficha
                    </button>
                    <a
                      href={buildClientWhatsAppUrl(
                        booking.whatsapp,
                        booking.clientName
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3 rounded-[8px] bg-[#141414] border border-[#3A3A3E] hover:border-emerald-500/60 text-emerald-400 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                </div>

                {/* 3 Attendance Step Buttons */}
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#2A2A2E]">
                  {(
                    [
                      { id: 'chegou', label: 'Chegou' },
                      { id: 'comecou', label: 'Começou' },
                      { id: 'terminou', label: 'Terminou' },
                    ] as const
                  ).map((step) => {
                    const isActive = currentAttendance === step.id;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => handleMarkStep(booking, step.id)}
                        className={`h-9 px-2 rounded-[8px] border text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                          isActive
                            ? step.id === 'terminou'
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
                            : 'bg-[#141414] border-[#2A2A2E] text-[#D4D4D4] hover:border-[#C9A86A]/60 hover:text-white'
                        }`}
                      >
                        {isActive && <Check className="w-3 h-3 shrink-0" strokeWidth={2.5} />}
                        <span className="truncate">{step.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Client Sheet Modal */}
      {sheetBooking && (
        <ModalSheet
          title={sheetBooking.clientName}
          titleId="today-client-sheet-title"
          maxWidth="md"
          onClose={() => setSheetBooking(null)}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold text-[#C9A86A] tabular-nums">
                {sheetBooking.time}
              </span>
              <span className="text-sm text-[#D4D4D4]">
                · {formatDateBR(sheetBooking.date)}
              </span>
              {sheetClient?.isVip && (
                <Star className="w-4 h-4 fill-[#C9A86A] text-[#C9A86A]" />
              )}
            </div>

            <div className="rounded-[10px] bg-[#141414] border border-[#2A2A2E] p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[#A1A1AA]">Serviço</span>
                <span className="text-white font-medium text-right">
                  {sheetBooking.serviceName}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#A1A1AA]">WhatsApp</span>
                <span className="text-white tabular-nums">{sheetBooking.whatsapp}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#A1A1AA]">Total</span>
                <span className="text-[#C9A86A] font-semibold tabular-nums">
                  {formatCurrency(getBookingTotalAmount(sheetBooking))}
                </span>
              </div>
              {sheetClient && (
                <div className="flex justify-between gap-3">
                  <span className="text-[#A1A1AA]">Fidelidade</span>
                  <span className="text-white tabular-nums">
                    {getClientLoyaltyCount(sheetClient)}/{settings.loyaltyTarget}
                  </span>
                </div>
              )}
            </div>

            {sheetClient?.notes && (
              <div className="rounded-[10px] bg-[#141414] border border-[#C9A86A]/40 p-3.5 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C9A86A]">
                  Anotações da DK
                </p>
                <p className="text-xs text-[#E4E4E7] leading-relaxed">
                  {sheetClient.notes}
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'chegou', label: 'Chegou' },
                  { id: 'comecou', label: 'Começou' },
                  { id: 'terminou', label: 'Terminou' },
                ] as const
              ).map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    handleMarkStep(sheetBooking, step.id);
                    if (step.id === 'terminou') {
                      setSheetBooking(null);
                    } else {
                      setSheetBooking({ ...sheetBooking, attendanceStep: step.id });
                    }
                  }}
                  className={`h-10 px-2 rounded-[10px] border text-xs font-semibold cursor-pointer ${
                    sheetBooking.attendanceStep === step.id
                      ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
                      : 'bg-[#141414] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60'
                  }`}
                >
                  {step.label}
                </button>
              ))}
            </div>

            <a
              href={buildClientWhatsAppUrl(
                sheetBooking.whatsapp,
                sheetBooking.clientName
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 rounded-[10px] bg-[#C9A86A] text-[#121212] text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              Chamar no WhatsApp
            </a>
          </div>
        </ModalSheet>
      )}
    </section>
  );
};
