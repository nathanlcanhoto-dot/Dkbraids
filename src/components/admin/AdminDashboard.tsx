import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  Check,
  Copy,
  MessageCircle,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import {
  AppSettings,
  Booking,
  ClientRecord,
  ReviewRecord,
  Service,
} from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  buildAllBirthdaysMessage,
  buildBirthdayMessageText,
  buildBirthdayWhatsAppUrl,
  buildWeeklyReportText,
  computeReturnEntries,
  formatCurrency,
  getBookingPaidAmount,
  getBookingPendingAmount,
  getBookingTotalAmount,
  getMondayMorningSummary,
  getMonthBirthdayClients,
  getMonthRangeIso,
  getPublicReviewsAverage,
  getTodayIso,
  getWeekRangeIso,
  isClientInactive60Days,
  isDepositPaid,
} from '../../utils/storage';

interface AdminDashboardProps {
  bookings: Booking[];
  clients: ClientRecord[];
  services: Service[];
  reviews: ReviewRecord[];
  settings?: AppSettings;
  monthlyGoal: number;
  onUpdateMonthlyGoal: (goal: number) => void;
  onNavigateTab?: (tab: 'retornos' | 'clientes' | 'reputacao') => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  bookings,
  clients,
  services,
  reviews,
  settings = DEFAULT_APP_SETTINGS,
  monthlyGoal,
  onUpdateMonthlyGoal,
  onNavigateTab,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(monthlyGoal));
  const [showBirthdaysModal, setShowBirthdaysModal] = useState(false);
  const [copiedBirthdays, setCopiedBirthdays] = useState(false);
  const [copiedWeekly, setCopiedWeekly] = useState(false);

  const todayIso = getTodayIso();
  const weekRange = useMemo(() => getWeekRangeIso(todayIso), [todayIso]);
  const monthRange = useMemo(() => getMonthRangeIso(), []);
  const currentMonthKey = todayIso.slice(0, 7);
  const currentDayOfMonth = parseInt(todayIso.slice(8, 10), 10);

  const avgTicketBase = useMemo(() => {
    const validPrices = services.filter((s) => s.active !== false).map((s) => s.price);
    if (validPrices.length === 0) return 180;
    return Math.round(validPrices.reduce((a, b) => a + b, 0) / validPrices.length);
  }, [services]);

  const stats = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'Cancelado');

    // Hoje
    const todayBookings = active.filter((b) => b.date === todayIso);
    const todayToReceive = todayBookings.reduce(
      (sum, b) => sum + getBookingPendingAmount(b),
      0
    );

    // Essa semana
    const weekBookings = active.filter(
      (b) => b.date >= weekRange.start && b.date <= weekRange.end
    );
    const weekTotalScheduled = weekBookings.reduce(
      (sum, b) =>
        sum + (b.status === 'Faltou' ? getBookingPaidAmount(b) : getBookingTotalAmount(b)),
      0
    );
    const weekReceived = weekBookings.reduce(
      (sum, b) => sum + getBookingPaidAmount(b),
      0
    );

    // Esse mês
    const monthBookings = active.filter(
      (b) => b.date >= monthRange.start && b.date <= monthRange.end
    );
    const monthBilled = monthBookings.reduce(
      (sum, b) => sum + getBookingPaidAmount(b),
      0
    );
    const monthToReceive = monthBookings.reduce(
      (sum, b) => sum + getBookingPendingAmount(b),
      0
    );

    // Novas vs Recorrentes no mês
    const monthClientNames = new Set(
      monthBookings.map((b) => b.clientName.trim().toLowerCase())
    );
    let newClientsCount = 0;
    let returningClientsCount = 0;
    monthClientNames.forEach((lowerName) => {
      const record = clients.find(
        (c) => c.name.trim().toLowerCase() === lowerName
      );
      if (record && record.visits > 1) {
        returningClientsCount += 1;
      } else {
        newClientsCount += 1;
      }
    });

    // Total geral a receber (todos os sinais + restos pendentes)
    const totalPendingAll = active.reduce(
      (sum, b) => sum + getBookingPendingAmount(b),
      0
    );
    const pendingDepositsCount = active.filter(
      (b) => b.status !== 'Faltou' && !isDepositPaid(b)
    ).length;

    // Retornos
    const returnEntries = computeReturnEntries({
      clients,
      bookings,
      todayIso,
      returnDaysConfig: settings.returnDays,
    });
    const dueThisWeek = returnEntries.filter(
      (r) => r.daysRemaining <= 7 && r.daysRemaining >= 0
    ).length;

    // Aniversariantes do mês
    const birthdays = getMonthBirthdayClients(clients);
    const birthdayPotential = birthdays.length * avgTicketBase * 0.85;
    const birthdaysWithoutBooking = birthdays.filter((c) => {
      const digits = c.whatsapp.replace(/\D/g, '');
      const lower = c.name.trim().toLowerCase();
      return !active.some(
        (b) =>
          b.date >= monthRange.start &&
          b.date <= monthRange.end &&
          ((digits && b.whatsapp.replace(/\D/g, '') === digits) ||
            b.clientName.trim().toLowerCase() === lower)
      );
    });

    // Sumidas há +60 dias
    const inactiveCount = clients.filter((c) =>
      isClientInactive60Days({ client: c, bookings, returnEntries, todayIso })
    ).length;

    // Avaliações públicas
    const ratingInfo = getPublicReviewsAverage(reviews);
    const unresolvedPrivateReviews = reviews.filter(
      (r) => (!r.isPublic || r.rating < 3) && !r.resolved
    );
    const unresolvedNeutralReviews = reviews.filter(
      (r) => r.isPublic && r.rating === 3 && !r.resolved
    );

    // Próxima segunda ou segunda atual
    const now = new Date();
    const mondayOffset = now.getDay() === 1 ? 0 : (8 - now.getDay()) % 7;
    const nextMonday = new Date(now);
    nextMonday.setHours(12, 0, 0, 0);
    nextMonday.setDate(now.getDate() + mondayOffset);
    const mondayIso = `${nextMonday.getFullYear()}-${String(
      nextMonday.getMonth() + 1
    ).padStart(2, '0')}-${String(nextMonday.getDate()).padStart(2, '0')}`;
    const mondayScheduledCount = active.filter((b) => b.date === mondayIso).length;

    return {
      totalBookingsCount: bookings.length,
      todayCount: todayBookings.length,
      todayToReceive,
      weekCount: weekBookings.length,
      weekTotalScheduled,
      weekReceived,
      monthBilled,
      monthToReceive,
      newClientsCount,
      returningClientsCount,
      totalPendingAll,
      pendingDepositsCount,
      dueThisWeek,
      birthdays,
      birthdayPotential,
      birthdaysWithoutBooking,
      inactiveCount,
      ratingInfo,
      unresolvedPrivateReviews,
      unresolvedNeutralReviews,
      mondayScheduledCount,
    };
  }, [
    bookings,
    clients,
    reviews,
    todayIso,
    weekRange,
    monthRange,
    avgTicketBase,
    settings.returnDays,
  ]);

  const mondayMorning = useMemo(
    () => getMondayMorningSummary(bookings, todayIso),
    [bookings, todayIso]
  );

  const weeklyReportText = useMemo(
    () =>
      buildWeeklyReportText({
        weekStartIso: weekRange.start,
        bookingsCount: stats.weekCount,
        billed: stats.weekReceived,
        toReceive: stats.totalPendingAll,
        pendingDepositsCount: stats.pendingDepositsCount,
        birthdaysCount: stats.birthdays.length,
        returnsDueThisWeek: stats.dueThisWeek,
        inactiveCount: stats.inactiveCount,
        averageRating: stats.ratingInfo.average,
        mondayScheduledCount: stats.mondayScheduledCount,
      }),
    [weekRange.start, stats]
  );

  const goalPct =
    monthlyGoal > 0 ? Math.min(100, Math.round((stats.monthBilled / monthlyGoal) * 100)) : 0;

  const handleSaveGoal = () => {
    const val = Number(goalDraft.replace(',', '.'));
    if (!Number.isNaN(val) && val > 0) {
      onUpdateMonthlyGoal(val);
    }
    setEditingGoal(false);
  };

  const handleCopyBirthdays = async () => {
    try {
      await navigator.clipboard.writeText(
        buildAllBirthdaysMessage(
          stats.birthdays,
          settings.birthdayDiscountPercent,
          settings.templates.birthday
        )
      );
    } catch {
      // ignore
    }
    setCopiedBirthdays(true);
    window.setTimeout(() => setCopiedBirthdays(false), 2200);
  };

  const handleCopyWeekly = async () => {
    try {
      await navigator.clipboard.writeText(weeklyReportText);
    } catch {
      // ignore
    }
    setCopiedWeekly(true);
    window.setTimeout(() => setCopiedWeekly(false), 2000);
  };

  const weekDateRangeLabel = useMemo(() => {
    const months = [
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
    const [sy, sm, sd] = weekRange.start.split('-').map(Number);
    const [ey, em, ed] = weekRange.end.split('-').map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return `${weekRange.start} a ${weekRange.end}`;
    if (sm === em && sy === ey) {
      return `${sd} a ${ed} de ${months[em - 1]} de ${ey}`;
    }
    return `${sd} de ${months[sm - 1]} a ${ed} de ${months[em - 1]} de ${ey}`;
  }, [weekRange.start, weekRange.end]);

  const selfWhatsAppUrl = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
    weeklyReportText
  )}`;

  return (
    <section className="space-y-4">
      {stats.totalBookingsCount === 0 && (
        <div className="card-noir px-5 py-4 text-center text-xs text-[#A8A8A8]">
          Nenhum agendamento ainda. Compartilhe seu link!
        </div>
      )}

      {/* Automation 8 Urgent Alerts (Private 1-2 stars / Neutral 3 stars) */}
      {(stats.unresolvedPrivateReviews.length > 0 ||
        stats.unresolvedNeutralReviews.length > 0) && (
        <div className="space-y-2">
          {stats.unresolvedPrivateReviews.map((rev) => (
            <button
              key={rev.id}
              type="button"
              onClick={() => onNavigateTab?.('reputacao')}
              className="w-full text-left rounded-[12px] bg-red-950/40 border border-red-500/45 px-4 py-3 text-xs text-red-200 hover:bg-red-950/55 cursor-pointer transition-colors"
            >
              🔴 Atenção privada: {rev.clientName} avaliou com {rev.rating}{' '}
              {rev.rating === 1 ? 'estrela' : 'estrelas'} -{' '}
              {rev.comment || 'Sem comentário'}. Resolver em particular antes de qualquer coisa.
            </button>
          ))}
          {stats.unresolvedNeutralReviews.map((rev) => (
            <button
              key={rev.id}
              type="button"
              onClick={() => onNavigateTab?.('reputacao')}
              className="w-full text-left rounded-[12px] bg-amber-950/35 border border-amber-500/40 px-4 py-3 text-xs text-amber-200 flex items-center gap-2 hover:bg-amber-950/50 cursor-pointer transition-colors"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                ⚠️ Cliente neutra: {rev.clientName} - ver comentário
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Monday morning summary */}
      {mondayMorning.text && mondayMorning.count > 0 && (
        <div className="card-noir px-4 py-3 border border-[#C6A15B]/45 text-xs text-[#C6A15B] font-medium">
          {mondayMorning.text}
        </div>
      )}

      {/* SEÇÃO 1 - HOJE E ESSA SEMANA */}
      <div className="space-y-3">
        <h2 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-[#C9A86A]">
          Hoje e essa semana
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="card-noir p-4 sm:p-5 space-y-1.5">
            <p className="text-[11px] tracking-[0.12em] uppercase text-[#A8A8A8]">
              Hoje
            </p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {stats.todayCount}
            </p>
            <p className="text-[11px] text-[#A8A8A8] font-light tabular-nums">
              A receber hoje:{' '}
              <span className="text-[#C6A15B] font-medium">
                {formatCurrency(stats.todayToReceive)}
              </span>
            </p>
          </div>

          <div className="card-noir p-4 sm:p-5 space-y-1.5">
            <p className="text-[11px] tracking-[0.12em] uppercase text-[#A8A8A8]">
              Essa Semana
            </p>
            <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums truncate">
              {formatCurrency(stats.weekTotalScheduled)}
            </p>
            <p className="text-[11px] text-[#A8A8A8] font-light tabular-nums">
              Já recebido:{' '}
              <span className="text-emerald-400 font-medium">
                {formatCurrency(stats.weekReceived)}
              </span>
            </p>
          </div>

          <div className="card-noir p-4 sm:p-5 space-y-1.5">
            <p className="text-[11px] tracking-[0.12em] uppercase text-[#A8A8A8]">
              A Receber
            </p>
            <p className="font-display text-xl sm:text-2xl font-bold text-amber-400 tabular-nums truncate">
              {formatCurrency(stats.totalPendingAll)}
            </p>
            <p className="text-[11px] text-[#A8A8A8] font-light">
              Sinais + restos pendentes
            </p>
          </div>
        </div>
      </div>

      {/* SEÇÃO 2 - MÊS E META */}
      <div className="space-y-3">
        <h2 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-[#C9A86A]">
          Mês e meta
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
          <div className="card-noir p-4 sm:p-5 space-y-1.5">
            <p className="text-[11px] tracking-[0.12em] uppercase text-[#A8A8A8]">
              Esse Mês ({monthRange.label})
            </p>
            <p className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums truncate">
              {formatCurrency(stats.monthBilled)}
            </p>
            <p className="text-[11px] text-[#A8A8A8] font-light tabular-nums leading-snug">
              A receber: {formatCurrency(stats.monthToReceive)} ·{' '}
              {stats.newClientsCount} novas / {stats.returningClientsCount} retornos
            </p>
          </div>

          {/* Meta do Mês */}
          <div className="card-noir p-4 sm:p-5 space-y-3 lg:col-span-2 flex flex-col justify-center">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">
                  Você já fez <span className="text-[#C6A15B] tabular-nums">{goalPct}%</span> da sua meta
                </p>
                <p className="text-[11px] text-[#A8A8A8] tabular-nums mt-0.5">
                  {formatCurrency(stats.monthBilled)} de {formatCurrency(monthlyGoal)}
                </p>
              </div>

              {editingGoal ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    step="50"
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    aria-label="Nova meta mensal em reais"
                    className="w-28 h-8 px-2.5 rounded-[8px] bg-[#141414] border border-[#C6A15B] text-white text-xs tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveGoal}
                    aria-label="Salvar meta"
                    className="h-8 px-2.5 rounded-[8px] bg-[#C6A15B] text-[#0F0F0F] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGoal(false)}
                    aria-label="Cancelar"
                    className="h-8 w-8 rounded-[8px] border border-[#3A3A3A] text-[#A8A8A8] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(monthlyGoal));
                    setEditingGoal(true);
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-white text-[#A8A8A8] hover:text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" strokeWidth={1.5} />
                  Editar meta
                </button>
              )}
            </div>

            <div className="w-full h-2.5 rounded-full bg-[#121212] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C6A15B] transition-all duration-300"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SEÇÃO 3 - RELATÓRIOS, RETOQUES E ANIVERSARIANTES */}
      <div className="space-y-3">
        <h2 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-[#C9A86A]">
          Relatórios, retoques e aniversariantes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Retornos Alert */}
          <button
            type="button"
            onClick={() => onNavigateTab?.('retornos')}
            className="card-noir p-4 text-left flex items-center justify-between gap-3 hover:border-[#C6A15B]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <RotateCcw className="w-5 h-5 text-[#C6A15B] shrink-0" strokeWidth={1.6} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  {stats.dueThisWeek}{' '}
                  {stats.dueThisWeek === 1 ? 'cliente precisa' : 'clientes precisam'} retocar essa semana
                </p>
                <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                  Toque para abrir a aba Retornos
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#C6A15B] shrink-0">Ver</span>
          </button>

          {/* Birthday Card (matching matte palette) */}
          <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Cake className="w-4 h-4 text-[#E8A0B4] shrink-0 mt-0.5" strokeWidth={1.6} />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white leading-snug">
                    Esse mês tem{' '}
                    <span className="text-[#E8A0B4] tabular-nums">
                      {stats.birthdays.length}
                    </span>{' '}
                    {stats.birthdays.length === 1 ? 'aniversariante' : 'aniversariantes'}. Potencial de{' '}
                    <span className="text-[#C9A86A] tabular-nums">
                      {formatCurrency(Math.round(stats.birthdayPotential))}
                    </span>{' '}
                    em vendas
                  </p>
                  {currentDayOfMonth >= 20 && stats.birthdaysWithoutBooking.length > 0 && (
                    <p className="text-[11px] text-[#C9A86A] mt-1">
                      Aniversariante ainda sem agendamento:{' '}
                      {stats.birthdaysWithoutBooking.map((b) => b.name).join(', ')}
                    </p>
                  )}
                </div>
              </div>
              {stats.birthdays.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowBirthdaysModal(true)}
                  className="h-8 px-3 rounded-[8px] bg-[#121212] border border-[#2A2A2E] hover:border-[#C9A86A] text-white text-[11px] font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors"
                >
                  Parabenizar todas
                </button>
              )}
            </div>
            {stats.birthdays.length === 0 && (
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                Preencha a data de nascimento na ficha das clientes para gerar cupons NIVER automaticamente.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Automation 10: Weekly Report Card (Discreet, matching app theme) */}
      <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
        {/* Header */}
        <div className="space-y-0.5">
          <h3 className="text-[15px] font-medium text-white">
            Relatório da Semana
          </h3>
          <p className="text-[12px] text-[#A1A1AA]">
            {weekDateRangeLabel}
          </p>
        </div>

        {/* 6 Mini-Cards Grid (2 columns) */}
        <div className="grid grid-cols-2 gap-3">
          {/* Card 1 - Atendimentos */}
          <div className="bg-[#1C1C1E] rounded-[12px] p-3.5 space-y-0.5">
            <p className="text-[20px] font-medium text-white leading-tight tabular-nums">
              {stats.weekCount}
            </p>
            <p className="text-[12px] text-[#A1A1AA]">atendimentos</p>
          </div>

          {/* Card 2 - Faturou */}
          <div className="bg-[#1C1C1E] rounded-[12px] p-3.5 space-y-0.5">
            <p className="text-[20px] font-medium text-white leading-tight tabular-nums truncate">
              {formatCurrency(stats.weekReceived)}
            </p>
            <p className="text-[12px] text-[#A1A1AA]">faturado</p>
          </div>

          {/* Card 3 - A Receber */}
          <div className="bg-[#1C1C1E] rounded-[12px] p-3.5 space-y-0.5">
            <p className="text-[20px] font-medium text-[#C9A86A] leading-tight tabular-nums truncate">
              {formatCurrency(stats.totalPendingAll)}
            </p>
            <p className="text-[12px] text-[#A1A1AA] tabular-nums">
              {stats.pendingDepositsCount}{' '}
              {stats.pendingDepositsCount === 1 ? 'sinal pendente' : 'sinais pendentes'}
            </p>
          </div>

          {/* Card 4 - Precisam Retocar */}
          <div className="bg-[#1C1C1E] rounded-[12px] p-3.5 space-y-0.5">
            <p className="text-[20px] font-medium text-white leading-tight tabular-nums">
              {stats.dueThisWeek}
            </p>
            <p className="text-[12px] text-[#A1A1AA]">essa semana</p>
          </div>

          {/* Card 5 - Aniversariantes */}
          <div className="bg-[#1C1C1E] rounded-[12px] p-3.5 space-y-0.5">
            <p className="text-[20px] font-medium text-[#C9A86A] leading-tight tabular-nums">
              {stats.birthdays.length}
            </p>
            <p className="text-[12px] text-[#A1A1AA]">esse mês</p>
          </div>

          {/* Card 6 - Sumidas */}
          <div className="bg-[#1C1C1E] rounded-[12px] p-3.5 space-y-0.5">
            <p className="text-[20px] font-medium text-white leading-tight tabular-nums">
              {stats.inactiveCount}
            </p>
            <p className="text-[12px] text-[#A1A1AA]">+60 dias</p>
          </div>
        </div>

        {/* Discreet Summary Bar */}
        <div className="rounded-[12px] bg-[#1C1C1E] px-4 py-2.5 text-center">
          <p className="text-[13px] font-normal text-white tabular-nums">
            Média {stats.ratingInfo.average.toFixed(1)} | Segunda: {stats.mondayScheduledCount}{' '}
            {stats.mondayScheduledCount === 1 ? 'agendada' : 'agendadas'}
          </p>
        </div>

        {/* Toast Feedback */}
        {copiedWeekly && (
          <div
            role="status"
            className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-2 text-center text-[12px] text-[#8BC8A0]"
          >
            Relatório copiado! ✅
          </div>
        )}

        {/* Bottom Action Buttons (2 equal columns, h 44px, radius 12px, secondary style) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleCopyWeekly}
            className="h-[44px] w-full rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] hover:border-[#3A3A3E] text-white text-[14px] font-normal inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
            Copiar relatório
          </button>

          <a
            href={selfWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-[44px] w-full rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] hover:border-[#3A3A3E] text-white text-[14px] font-normal inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
            Enviar no WhatsApp
          </a>
        </div>
      </div>

      {/* Birthdays Modal */}
      {showBirthdaysModal && (
        <ModalSheet
          title={`Aniversariantes de ${monthRange.label}`}
          titleId="birthdays-modal-title"
          maxWidth="lg"
          onClose={() => setShowBirthdaysModal(false)}
        >

            <button
              type="button"
              onClick={handleCopyBirthdays}
              className="w-full h-10 rounded-[10px] border border-[#C6A15B] hover:bg-[#C6A15B] hover:text-[#0F0F0F] text-[#C6A15B] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedBirthdays ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Todas as mensagens copiadas!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar todas as mensagens
                </>
              )}
            </button>

            <div className="space-y-3">
              {stats.birthdays.map((c) => {
                const converted = c.birthdayConvertedMonth === currentMonthKey;
                return (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-[10px] bg-[#141414] border border-[#262626] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">{c.name}</p>
                        {converted && (
                          <span className="text-[10px] text-emerald-400 font-medium uppercase">
                            Aniversariante convertida ✓
                          </span>
                        )}
                      </div>
                      <a
                        href={buildBirthdayWhatsAppUrl(
                          c.whatsapp,
                          c.name,
                          settings.birthdayDiscountPercent,
                          settings.templates.birthday
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-[8px] bg-dk-accent text-[#0F0F0F] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <MessageCircle className="w-3 h-3" />
                        Enviar
                      </a>
                    </div>
                    <p className="text-[11px] text-[#A8A8A8] leading-relaxed">
                      {buildBirthdayMessageText(
                        c.name,
                        settings.birthdayDiscountPercent,
                        settings.templates.birthday
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
        </ModalSheet>
      )}
    </section>
  );
};
