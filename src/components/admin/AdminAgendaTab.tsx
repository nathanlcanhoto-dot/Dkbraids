import React, { useMemo, useState } from 'react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Unlock,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import {
  AppSettings,
  BlockedEntry,
  BlockReason,
  Booking,
  BookingStatus,
  PaymentMethod,
  Service,
} from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  BLOCK_REASONS,
  buildBookingReminderWhatsAppUrl,
  buildClientWhatsAppUrl,
  formatCurrency,
  formatDateBR,
  getAudienceBadge,
  getBookingAudience,
  getBookingBlowdryFee,
  getBookingDepositAmount,
  getBookingEndTime,
  getBookingPendingAmount,
  getBookingRemainingAmount,
  getBookingTotalAmount,
  getCalendarMonthGrid,
  getMonthRangeIso,
  getTodayIso,
  getWeekDaysIso,
  isBookingFullyPaid,
  isBookingLateByMinutes,
  isDateFullyBlocked,
  isDepositPaid,
  isRemainingPaid,
  PAYMENT_METHODS,
  TIME_SLOTS,
} from '../../utils/storage';

interface AdminAgendaTabProps {
  bookings: Booking[];
  blockedEntries: BlockedEntry[];
  services?: Service[];
  settings?: AppSettings;
  onUpdateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  onToggleDepositPaid: (bookingId: string, method?: PaymentMethod) => void;
  onToggleRemainingPaid: (bookingId: string, method?: PaymentMethod) => void;
  onToggleBlowdryFee: (bookingId: string) => void;
  onMarkNoShow: (bookingId: string) => void;
  onSetPaymentMethod: (bookingId: string, method: PaymentMethod) => void;
  onAddBlock: (entry: Omit<BlockedEntry, 'id'>) => void;
  onRemoveBlock: (id: string) => void;
}

type AgendaView = 'dia' | 'semana' | 'mes';

export const AdminAgendaTab: React.FC<AdminAgendaTabProps> = ({
  bookings,
  blockedEntries,
  services = [],
  settings = DEFAULT_APP_SETTINGS,
  onUpdateBookingStatus,
  onToggleDepositPaid,
  onToggleRemainingPaid,
  onToggleBlowdryFee,
  onMarkNoShow,
  onSetPaymentMethod,
  onAddBlock,
  onRemoveBlock,
}) => {
  const todayIso = getTodayIso();
  const [view, setView] = useState<AgendaView>('dia');
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // Block Modal state
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [blockDate, setBlockDate] = useState(todayIso);
  const [blockTime, setBlockTime] = useState<string>(''); // empty = full day
  const [blockReason, setBlockReason] = useState<BlockReason>('Folga');

  // Local selected payment method per booking before clicking PAGO
  const [methodDraft, setMethodDraft] = useState<Record<string, PaymentMethod>>({});

  const weekDays = useMemo(() => getWeekDaysIso(selectedDate), [selectedDate]);
  const monthGrid = useMemo(
    () => getCalendarMonthGrid(calYear, calMonth),
    [calYear, calMonth]
  );
  const monthLabel = useMemo(
    () => getMonthRangeIso(calYear, calMonth).label,
    [calYear, calMonth]
  );

  const dayBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [bookings, selectedDate]
  );

  const dayBlocks = useMemo(
    () => blockedEntries.filter((e) => e.date === selectedDate),
    [blockedEntries, selectedDate]
  );

  const handleConfirmBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate) return;
    onAddBlock({
      date: blockDate,
      time: blockTime || undefined,
      reason: blockReason,
    });
    setShowBlockModal(false);
    setBlockTime('');
  };

  const changeMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1, 12, 0, 0);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const getChosenMethod = (booking: Booking): PaymentMethod =>
    methodDraft[booking.id] ?? booking.paymentMethod ?? 'Pix';

  return (
    <section className="space-y-5">
      {/* Sub-tabs Dia / Semana / Mês + Bloquear data */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2A]">
          {(
            [
              { id: 'dia', label: 'Dia' },
              { id: 'semana', label: 'Semana' },
              { id: 'mes', label: 'Mês' },
            ] as Array<{ id: AgendaView; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`h-8 px-4 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
                view === item.id
                  ? 'bg-[#C6A15B] text-[#0F0F0F]'
                  : 'text-[#A8A8A8] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setBlockDate(selectedDate);
            setShowBlockModal(true);
          }}
          className="h-9 px-3.5 rounded-[10px] border border-[#3A3A3A] hover:border-[#C6A15B] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Ban className="w-3.5 h-3.5 text-[#C6A15B]" strokeWidth={1.6} />
          Bloquear data
        </button>
      </div>

      {/* View: SEMANA (7 colunas Seg a Dom) */}
      {view === 'semana' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {weekDays.map((day) => {
              const items = bookings
                .filter(
                  (b) =>
                    b.date === day.iso &&
                    b.status !== 'Cancelado' &&
                    b.status !== 'Faltou'
                )
                .sort((a, b) => a.time.localeCompare(b.time));
              const fullBlock = isDateFullyBlocked(day.iso, blockedEntries);
              const slotBlocks = blockedEntries.filter(
                (e) => e.date === day.iso && Boolean(e.time)
              );
              const isSelected = day.iso === selectedDate;

              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(day.iso);
                    setView('dia');
                  }}
                  className={`p-3 rounded-[12px] border text-left flex flex-col gap-2 min-h-[120px] transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1F1A12] border-[#C6A15B]'
                      : fullBlock || day.isSunday
                        ? 'bg-[#151515] border-[#262626] opacity-75'
                        : 'bg-[#1A1A1A] border-[#262626] hover:border-[#444444]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] uppercase tracking-[0.08em] text-[#A8A8A8]">
                      {day.label}
                    </span>
                    <span className="font-display text-sm font-bold text-white tabular-nums">
                      {day.dayNumber}
                    </span>
                  </div>

                  {day.isSunday ? (
                    <span className="text-[10px] text-[#7A7A7A]">Fechado</span>
                  ) : fullBlock ? (
                    <span className="text-[10px] text-[#A8A8A8] font-medium">
                      X {fullBlock.reason}
                    </span>
                  ) : (
                    <div className="space-y-1 flex-1">
                      {items.length === 0 && slotBlocks.length === 0 ? (
                        <span className="text-[10px] text-[#666666]">Livre</span>
                      ) : (
                        <>
                          {items.map((b) => (
                            <div
                              key={b.id}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-[#C9A86A]/20 text-white tabular-nums truncate"
                            >
                              {b.time} · {b.clientName.split(' ')[0]}
                            </div>
                          ))}
                          {slotBlocks.map((sb) => (
                            <div
                              key={sb.id}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#A8A8A8] tabular-nums truncate"
                            >
                              X {sb.time}
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* View: MÊS (Calendário mensal: rosa = agendamento, cinza com X = bloqueado, branco = livre) */}
      {view === 'mes' && (
        <div className="card-noir p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Mês anterior"
              className="w-9 h-9 rounded-[10px] border border-[#2A2A2A] flex items-center justify-center text-white hover:border-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="font-display text-sm font-bold tracking-[0.1em] uppercase text-white tabular-nums">
              {monthLabel} {calYear}
            </h3>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Próximo mês"
              className="w-9 h-9 rounded-[10px] border border-[#2A2A2A] flex items-center justify-center text-white hover:border-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] text-[#A8A8A8] uppercase tracking-[0.06em]">
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthGrid.map((cell) => {
              const hasBooking = bookings.some(
                (b) =>
                  b.date === cell.iso &&
                  b.status !== 'Cancelado' &&
                  b.status !== 'Faltou'
              );
              const fullBlock = isDateFullyBlocked(cell.iso, blockedEntries);
              const isSelected = cell.iso === selectedDate;

              let styleClass =
                'bg-white text-[#111111] border-white hover:opacity-90';
              if (!cell.inMonth) {
                styleClass = 'bg-[#141414] text-[#4A4A4A] border-[#1F1F1F]';
              } else if (fullBlock || cell.isSunday) {
                styleClass = 'bg-[#3A3A3A] text-[#C8C8C8] border-[#4A4A4A]';
              } else if (hasBooking) {
                styleClass = 'bg-[#E8A0B4] text-[#121212] border-[#E8A0B4] font-semibold';
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.iso);
                    setView('dia');
                  }}
                  className={`aspect-square rounded-[10px] border flex flex-col items-center justify-center text-xs tabular-nums transition-all cursor-pointer ${styleClass} ${
                    isSelected ? 'ring-2 ring-[#C6A15B] ring-offset-1 ring-offset-[#1A1A1A]' : ''
                  }`}
                >
                  <span>{cell.dayNumber}</span>
                  {cell.inMonth && (fullBlock || cell.isSunday) && (
                    <span className="text-[9px] font-bold leading-none mt-0.5">
                      X
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#262626] text-[11px] text-[#A8A8A8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#E8A0B4] inline-block" />
              Com agendamento
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#3A3A3A] text-white text-[8px] font-bold inline-flex items-center justify-center">
                X
              </span>
              Bloqueado / Domingo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-white inline-block" />
              Livre
            </span>
          </div>
        </div>
      )}

      {/* View: DIA (Lista detalhada + Controle Completo de Pagamento) */}
      {view === 'dia' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Selecionar data"
                className="h-9 px-3 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2A] text-white text-xs tabular-nums focus:outline-none focus:border-[#C6A15B]"
              />
              {selectedDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayIso)}
                  className="text-xs text-[#C6A15B] hover:underline cursor-pointer"
                >
                  Ir para hoje
                </button>
              )}
            </div>
            <span className="text-xs text-[#A8A8A8] tabular-nums">
              {dayBookings.length}{' '}
              {dayBookings.length === 1 ? 'agendamento' : 'agendamentos'}
            </span>
          </div>

          {/* Active Blocks on selected day */}
          {dayBlocks.length > 0 && (
            <div className="card-noir p-4 space-y-2 border-[#3A3A3A]">
              <p className="text-xs font-semibold text-[#C6A15B]">
                Bloqueios em {formatDateBR(selectedDate)}
              </p>
              <div className="flex flex-wrap gap-2">
                {dayBlocks.map((block) => (
                  <div
                    key={block.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#141414] border border-[#2A2A2A] text-xs text-white"
                  >
                    <span>
                      {block.time ? `${block.time} · ` : 'Dia inteiro · '}
                      {block.reason}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveBlock(block.id)}
                      className="text-[#C6A15B] hover:text-white inline-flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <Unlock className="w-3 h-3" />
                      Desbloquear
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {dayBookings.length === 0 ? (
            <div className="card-noir p-8 text-center text-xs text-[#A8A8A8]">
              Nenhum agendamento em {formatDateBR(selectedDate)}.
            </div>
          ) : (
            <div className="space-y-3">
              {dayBookings.map((booking) => {
                const endTime = getBookingEndTime(booking);
                const depositPaid = isDepositPaid(booking);
                const remainingPaid = isRemainingPaid(booking);
                const depositAmt = getBookingDepositAmount(booking);
                const totalAmt = getBookingTotalAmount(booking);
                const blowdryApplied = Boolean(booking.blowdryFeeApplied);
                const blowdryFeeVal = getBookingBlowdryFee(booking);
                const remainingAmt = getBookingRemainingAmount(booking);
                const pendingAmt = getBookingPendingAmount(booking);
                const fullyPaid = isBookingFullyPaid(booking);
                const isNoShow = booking.status === 'Faltou';
                const isCancelled = booking.status === 'Cancelado';
                const isLate = isBookingLateByMinutes(
                  booking,
                  settings.lateToleranceMinutes
                );
                const chosenMethod = getChosenMethod(booking);
                const bookingAudience = getBookingAudience(booking, services);
                const isMaleBooking = bookingAudience === 'masculino';
                const audienceBadge = getAudienceBadge(bookingAudience);
                const reminderUrl = buildBookingReminderWhatsAppUrl({
                  whatsapp: booking.whatsapp,
                  clientName: booking.clientName,
                  serviceName: booking.serviceName,
                  dateIso: booking.date,
                  time: booking.time,
                  depositPaid,
                  depositAmount: depositAmt,
                  blowdryFee: settings.blowdryFee,
                  lateToleranceMinutes: settings.lateToleranceMinutes,
                  serviceAudience: bookingAudience,
                  template: settings.templates.reminder,
                });

                return (
                  <article
                    key={booking.id}
                    className="card-noir p-4 sm:p-5 space-y-4"
                  >
                    {/* Header row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                          <span
                            title={audienceBadge.title}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] shrink-0 ${audienceBadge.className}`}
                          >
                            {audienceBadge.label}
                          </span>
                          <span className="font-display font-bold text-white">
                            {booking.time} – {endTime}
                          </span>
                          <span className="text-[#5A5A5A]">·</span>
                          <span className={isNoShow ? 'text-[#C88A8A] font-medium' : 'text-[#A8A8A8]'}>
                            {booking.status}
                          </span>
                          {isNoShow ? (
                            <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-bold uppercase tracking-[0.04em] bg-[#3A2222] text-[#E5A3A3]">
                              Retido - Não devolvido
                            </span>
                          ) : !isCancelled && (
                            <span
                              className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold uppercase tracking-[0.04em] ${
                                fullyPaid
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-amber-400/20 text-amber-300'
                              }`}
                            >
                              {fullyPaid
                                ? 'Pago'
                                : `${formatCurrency(pendingAmt)} pendente`}
                            </span>
                          )}
                          {isLate && (
                            <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-bold uppercase tracking-[0.04em] bg-[#3A2222] text-[#E5A3A3]">
                              +{settings.lateToleranceMinutes} min atraso
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-sm sm:text-base font-semibold text-white">
                          {booking.clientName}{' '}
                          <span className="font-light text-[#A8A8A8]">
                            — {booking.serviceName} ({booking.serviceDuration})
                          </span>
                        </h3>

                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href={buildClientWhatsAppUrl(
                              booking.whatsapp,
                              booking.clientName,
                              booking.serviceName
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-white/85 hover:text-[#C6A15B] tabular-nums"
                          >
                            <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                            {booking.whatsapp}
                          </a>
                          {!isCancelled && !isNoShow && (
                            <a
                              href={reminderUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C6A15B] hover:text-white transition-colors"
                            >
                              Enviar lembrete
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="text-right tabular-nums shrink-0">
                        <p className="text-[10px] uppercase tracking-[0.08em] text-[#A8A8A8]">
                          Total
                        </p>
                        <p className="font-display text-lg font-bold text-[#C6A15B]">
                          {formatCurrency(totalAmt)}
                        </p>
                        {blowdryApplied && (
                          <p className="text-[10px] text-[#C6A15B]">
                            Inclui escova +{formatCurrency(blowdryFeeVal)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* No-show retained deposit summary */}
                    {isNoShow && (
                      <div className="pt-3 border-t border-[#262626] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#C88A8A] tabular-nums">
                          Falta — sinal de {formatCurrency(depositAmt)} retido (não devolvido). Nada pendente a receber.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(booking.id, 'Confirmado')
                          }
                          className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] text-[#A8A8A8] hover:text-white text-[11px] cursor-pointer"
                        >
                          Desfazer falta
                        </button>
                      </div>
                    )}

                    {/* Complete Payment Control */}
                    {!isCancelled && !isNoShow && (
                      <div className="space-y-2.5 pt-3 border-t border-[#262626] text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {/* Sinal */}
                          <div className="p-3 rounded-[10px] bg-[#141414] border border-[#242424] flex flex-col justify-between gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#A8A8A8] tabular-nums">
                                Sinal {formatCurrency(depositAmt)} ({booking.depositPercent ?? settings.depositPercent}%)
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase ${
                                  depositPaid ? 'text-emerald-400' : 'text-amber-300'
                                }`}
                              >
                                {depositPaid ? 'PAGO' : 'PENDENTE'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleDepositPaid(booking.id, chosenMethod)}
                              className={`h-8 rounded-[8px] text-[11px] font-semibold cursor-pointer transition-colors ${
                                depositPaid
                                  ? 'border border-[#3A3A3A] text-[#A8A8A8] hover:text-white'
                                  : 'bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F]'
                              }`}
                            >
                              {depositPaid ? 'Marcar Pendente' : 'Marcar sinal como PAGO'}
                            </button>
                          </div>

                          {/* Restante */}
                          <div className="p-3 rounded-[10px] bg-[#141414] border border-[#242424] flex flex-col justify-between gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#A8A8A8] tabular-nums">
                                Restante {formatCurrency(remainingAmt)}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase ${
                                  remainingPaid ? 'text-emerald-400' : 'text-amber-300'
                                }`}
                              >
                                {remainingPaid ? 'PAGO' : 'PENDENTE'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleRemainingPaid(booking.id, chosenMethod)
                              }
                              className={`h-8 rounded-[8px] text-[11px] font-semibold cursor-pointer transition-colors ${
                                remainingPaid
                                  ? 'border border-[#3A3A3A] text-[#A8A8A8] hover:text-white'
                                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40'
                              }`}
                            >
                              {remainingPaid
                                ? 'Marcar Pendente'
                                : 'Marcar restante como PAGO'}
                            </button>
                          </div>

                          {/* Forma de pagamento */}
                          <div className="p-3 rounded-[10px] bg-[#141414] border border-[#242424] flex flex-col justify-between gap-2">
                            <label
                              htmlFor={`pay-${booking.id}`}
                              className="text-[#A8A8A8]"
                            >
                              Forma de pagamento
                            </label>
                            <select
                              id={`pay-${booking.id}`}
                              value={chosenMethod}
                              onChange={(e) => {
                                const next = e.target.value as PaymentMethod;
                                setMethodDraft((prev) => ({
                                  ...prev,
                                  [booking.id]: next,
                                }));
                                onSetPaymentMethod(booking.id, next);
                              }}
                              className="h-8 px-2.5 rounded-[8px] bg-[#1A1A1A] border border-[#2E2E2E] text-white text-[11px] focus:outline-none focus:border-[#C6A15B]"
                            >
                              {PAYMENT_METHODS.map((pm) => (
                                <option key={pm} value={pm}>
                                  {pm}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Taxa de escova (somente para serviços Femininos / Unissex) */}
                        {!isMaleBooking && (
                          <div className="px-3 py-2.5 rounded-[10px] bg-[#141414] border border-[#242424] flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[#A8A8A8] tabular-nums">
                              Taxa de escova:{' '}
                              <span className={blowdryApplied ? 'text-[#C6A15B] font-semibold' : 'text-white'}>
                                {blowdryApplied
                                  ? `Sim (+${formatCurrency(blowdryFeeVal)})`
                                  : 'Não'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleBlowdryFee(booking.id)}
                              className={`h-8 px-3 rounded-[8px] text-[11px] font-semibold cursor-pointer transition-colors ${
                                blowdryApplied
                                  ? 'border border-[#3A3A3A] text-[#A8A8A8] hover:text-white'
                                  : 'border border-[#C6A15B]/70 text-[#C6A15B] hover:bg-[#C6A15B] hover:text-[#0F0F0F]'
                              }`}
                            >
                              {blowdryApplied
                                ? 'Remover taxa'
                                : `Adicionar taxa de ${formatCurrency(settings.blowdryFee)}`}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Status actions */}
                    {!isCancelled && !isNoShow && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(booking.id, 'Confirmado')
                          }
                          className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-white text-white text-xs font-medium cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(booking.id, 'Concluído e Pago')
                          }
                          className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-emerald-400 text-emerald-400 text-xs font-medium cursor-pointer"
                        >
                          Concluir e Pagar
                        </button>
                        <button
                          type="button"
                          onClick={() => onMarkNoShow(booking.id)}
                          className={`h-8 px-3 rounded-[8px] text-xs font-medium cursor-pointer transition-colors ${
                            isLate
                              ? 'bg-[#5A2626] border border-[#C88A8A] text-white hover:bg-[#6E3030]'
                              : 'border border-[#3A3A3A] hover:border-[#C88A8A] text-[#C88A8A]'
                          }`}
                        >
                          Marcar como falta
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(booking.id, 'Cancelado')
                          }
                          className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-white text-[#A8A8A8] hover:text-white text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* List of All Active Blocks */}
      {blockedEntries.length > 0 && (
        <div className="card-noir p-4 space-y-3">
          <p className="text-[11px] tracking-[0.14em] uppercase text-[#A8A8A8]">
            Datas e horários bloqueados ({blockedEntries.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {[...blockedEntries]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((entry) => (
                <div
                  key={entry.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#141414] border border-[#262626] text-xs text-white tabular-nums"
                >
                  <span>
                    {formatDateBR(entry.date)}
                    {entry.time ? ` às ${entry.time}` : ' (dia inteiro)'} ·{' '}
                    <span className="text-[#A8A8A8]">{entry.reason}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveBlock(entry.id)}
                    className="text-[#C6A15B] hover:text-white font-medium cursor-pointer"
                  >
                    Desbloquear
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Modal Bloquear Data / Horário */}
      {showBlockModal && (
        <ModalSheet
          title="Bloquear Data ou Horário"
          titleId="block-modal-title"
          onClose={() => setShowBlockModal(false)}
        >
            <form onSubmit={handleConfirmBlock} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Data</label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm tabular-nums focus:outline-none focus:border-[#C6A15B]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">
                  Horário (deixe em branco para dia inteiro)
                </label>
                <select
                  value={blockTime}
                  onChange={(e) => setBlockTime(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-[#C6A15B]"
                >
                  <option value="">Dia inteiro</option>
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      Apenas {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Motivo</label>
                <select
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value as BlockReason)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-[#C6A15B]"
                >
                  {BLOCK_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full h-[52px] mb-10 rounded-[12px] bg-[#C9A86A] hover:opacity-90 text-[#121212] font-display text-xs font-semibold tracking-[0.12em] uppercase cursor-pointer"
              >
                Confirmar Bloqueio
              </button>
            </form>
        </ModalSheet>
      )}
    </section>
  );
};
