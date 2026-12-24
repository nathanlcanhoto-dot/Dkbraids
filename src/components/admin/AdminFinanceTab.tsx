import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import {
  AppSettings,
  Booking,
  ClientRecord,
  Expense,
  ExpenseCategory,
  ReviewRecord,
  Service,
} from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  buildAllBirthdaysMessage,
  buildBirthdayMessageText,
  buildBirthdayWhatsAppUrl,
  buildFinanceReportText,
  buildWeeklyReportText,
  computeReturnEntries,
  EXPENSE_CATEGORIES,
  formatCurrency,
  formatDateBR,
  getBookingAudience,
  getBookingBlowdryFee,
  getBookingDepositAmount,
  getBookingPaidAmount,
  getBookingPendingAmount,
  getBookingRemainingAmount,
  getBookingTotalAmount,
  getMonthBirthdayClients,
  getMonthRangeIso,
  getPublicReviewsAverage,
  getTodayIso,
  getWeekRangeIso,
  isClientInactive60Days,
  isDepositPaid,
  isRemainingPaid,
  matchesCatalogGender,
} from '../../utils/storage';

interface AdminFinanceTabProps {
  bookings: Booking[];
  clients: ClientRecord[];
  services: Service[];
  reviews: ReviewRecord[];
  expenses: Expense[];
  settings?: AppSettings;
  monthlyGoal: number;
  onUpdateMonthlyGoal: (goal: number) => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
  onNavigateTab?: (tab: 'retornos' | 'clientes' | 'reputacao') => void;
  initialSubTab?: FinanceSubTab;
}

type PeriodFilter = 'hoje' | 'semana' | 'mes' | 'custom';
type FinanceSubTab = 'resumo' | 'receber' | 'relatorios';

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

function formatShortDayMonth(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  if (!m || !d) return formatDateBR(iso);
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[m - 1]}`;
}

function formatWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('55') ? digits : `55${digits}`;
}

export const AdminFinanceTab: React.FC<AdminFinanceTabProps> = ({
  bookings,
  clients,
  services,
  reviews,
  expenses,
  settings = DEFAULT_APP_SETTINGS,
  monthlyGoal,
  onUpdateMonthlyGoal,
  onAddExpense,
  onDeleteExpense,
  onNavigateTab,
  initialSubTab = 'resumo',
}) => {
  const todayIso = getTodayIso();
  const weekRange = useMemo(() => getWeekRangeIso(todayIso), [todayIso]);
  const monthRange = useMemo(() => getMonthRangeIso(), []);
  const currentMonthKey = todayIso.slice(0, 7);

  const [period, setPeriod] = useState<PeriodFilter>('mes');
  const [customStart, setCustomStart] = useState(monthRange.start);
  const [customEnd, setCustomEnd] = useState(monthRange.end);
  const [subTab, setSubTab] = useState<FinanceSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Meta editing
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(monthlyGoal));

  // Feedback flags
  const [copiedWeekly, setCopiedWeekly] = useState(false);
  const [copiedExport, setCopiedExport] = useState(false);
  const [copiedBirthdays, setCopiedBirthdays] = useState(false);

  // Modals & collapsible detail
  const [showBirthdaysModal, setShowBirthdaysModal] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayIso);
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Material');

  const activeRange = useMemo(() => {
    if (period === 'hoje') {
      return { start: todayIso, end: todayIso, label: `Hoje (${formatDateBR(todayIso)})` };
    }
    if (period === 'semana') {
      return {
        start: weekRange.start,
        end: weekRange.end,
        label: `${formatShortDayMonth(weekRange.start)} a ${formatShortDayMonth(weekRange.end)}`,
      };
    }
    if (period === 'custom') {
      const start = customStart || todayIso;
      const end = customEnd || todayIso;
      return {
        start: start <= end ? start : end,
        end: start <= end ? end : start,
        label: `${formatDateBR(start)} a ${formatDateBR(end)}`,
      };
    }
    return {
      start: monthRange.start,
      end: monthRange.end,
      label: monthRange.label,
    };
  }, [period, todayIso, weekRange, monthRange, customStart, customEnd]);

  // Unified metrics driven by the single active period filter
  const periodMetrics = useMemo(() => {
    const inPeriod = bookings
      .filter((b) => b.date >= activeRange.start && b.date <= activeRange.end)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

    const valid = inPeriod.filter((b) => b.status !== 'Cancelado');
    const cancelled = inPeriod.filter((b) => b.status === 'Cancelado');

    const received = valid.reduce((sum, b) => sum + getBookingPaidAmount(b), 0);
    const toReceive = valid.reduce((sum, b) => sum + getBookingPendingAmount(b), 0);

    const periodExpenses = expenses
      .filter((e) => e.date >= activeRange.start && e.date <= activeRange.end)
      .sort((a, b) => b.date.localeCompare(a.date));
    const totalExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
    const profit = received - totalExpenses;

    const depositsReceived = valid.reduce(
      (sum, b) =>
        sum +
        (isDepositPaid(b) || (b.status === 'Faltou' && b.depositRetained)
          ? getBookingDepositAmount(b)
          : 0),
      0
    );

    const retainedNoShowTotal = inPeriod
      .filter((b) => b.status === 'Faltou')
      .reduce((sum, b) => sum + getBookingPaidAmount(b), 0);

    const blowdryFeesTotal = valid
      .filter((b) => b.status !== 'Faltou')
      .reduce((sum, b) => sum + getBookingBlowdryFee(b), 0);

    const cancelledLoss = cancelled.reduce((sum, b) => sum + b.servicePrice, 0);
    const count = valid.filter((b) => b.status !== 'Faltou').length;
    const avgTicket = count > 0 ? received / count : 0;

    const pendingBookings = valid
      .filter((b) => getBookingPendingAmount(b) > 0)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

    return {
      inPeriod,
      valid,
      received,
      toReceive,
      periodExpenses,
      totalExpenses,
      profit,
      depositsReceived,
      retainedNoShowTotal,
      blowdryFeesTotal,
      cancelledLoss,
      count,
      avgTicket,
      pendingBookings,
    };
  }, [bookings, expenses, activeRange]);

  // Monthly billed value for the Meta progress bar
  const monthReceivedForGoal = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            b.date >= monthRange.start &&
            b.date <= monthRange.end &&
            b.status !== 'Cancelado'
        )
        .reduce((sum, b) => sum + getBookingPaidAmount(b), 0),
    [bookings, monthRange]
  );

  const monthExpensesList = useMemo(
    () =>
      expenses
        .filter((e) => e.date >= monthRange.start && e.date <= monthRange.end)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, monthRange]
  );

  const monthExpensesTotal = useMemo(
    () => monthExpensesList.reduce((sum, e) => sum + e.amount, 0),
    [monthExpensesList]
  );

  const goalPct =
    monthlyGoal > 0
      ? Math.min(100, Math.round((monthReceivedForGoal / monthlyGoal) * 100))
      : 0;

  // Top 5 Feminino / Top 5 Masculino (updates with active period filter)
  const serviceRanking = useMemo(() => {
    const buildList = (gender: 'feminino' | 'masculino') => {
      const counts = new Map<string, { name: string; qty: number; total: number }>();

      periodMetrics.valid
        .filter(
          (b) =>
            b.status !== 'Faltou' &&
            matchesCatalogGender(getBookingAudience(b, services), gender)
        )
        .forEach((b) => {
          const current = counts.get(b.serviceId) ?? {
            name: b.serviceName,
            qty: 0,
            total: 0,
          };
          current.qty += 1;
          current.total += getBookingTotalAmount(b);
          counts.set(b.serviceId, current);
        });

      const list = Array.from(counts.values()).sort(
        (a, b) => b.qty - a.qty || b.total - a.total
      );
      const top5 = list.slice(0, 5);
      const maxQty = Math.max(1, top5[0]?.qty ?? 1);
      return { top5, maxQty };
    };

    return {
      feminino: buildList('feminino'),
      masculino: buildList('masculino'),
    };
  }, [periodMetrics.valid, services]);

  // Reports data (weekly report + returns + birthdays + review alerts)
  const reportsData = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'Cancelado');
    const weekBookings = active.filter(
      (b) => b.date >= weekRange.start && b.date <= weekRange.end
    );
    const weekReceived = weekBookings.reduce(
      (sum, b) => sum + getBookingPaidAmount(b),
      0
    );
    const totalPendingAll = active.reduce(
      (sum, b) => sum + getBookingPendingAmount(b),
      0
    );
    const pendingDepositsCount = active.filter(
      (b) => b.status !== 'Faltou' && !isDepositPaid(b)
    ).length;

    const returnEntries = computeReturnEntries({
      clients,
      bookings,
      todayIso,
      returnDaysConfig: settings.returnDays,
    });
    const dueThisWeek = returnEntries.filter(
      (r) => r.daysRemaining <= 7 && r.daysRemaining >= 0
    ).length;

    const birthdays = getMonthBirthdayClients(clients);
    const inactiveCount = clients.filter((c) =>
      isClientInactive60Days({ client: c, bookings, returnEntries, todayIso })
    ).length;

    const ratingInfo = getPublicReviewsAverage(reviews);
    const unresolvedPrivateReviews = reviews.filter(
      (r) => (!r.isPublic || r.rating < 3) && !r.resolved
    );
    const unresolvedNeutralReviews = reviews.filter(
      (r) => r.isPublic && r.rating === 3 && !r.resolved
    );

    const now = new Date();
    const mondayOffset = now.getDay() === 1 ? 0 : (8 - now.getDay()) % 7;
    const nextMonday = new Date(now);
    nextMonday.setHours(12, 0, 0, 0);
    nextMonday.setDate(now.getDate() + mondayOffset);
    const mondayIso = `${nextMonday.getFullYear()}-${String(
      nextMonday.getMonth() + 1
    ).padStart(2, '0')}-${String(nextMonday.getDate()).padStart(2, '0')}`;
    const mondayScheduledCount = active.filter((b) => b.date === mondayIso).length;

    const weeklyReportText = buildWeeklyReportText({
      weekStartIso: weekRange.start,
      bookingsCount: weekBookings.length,
      billed: weekReceived,
      toReceive: totalPendingAll,
      pendingDepositsCount,
      birthdaysCount: birthdays.length,
      returnsDueThisWeek: dueThisWeek,
      inactiveCount,
      averageRating: ratingInfo.average,
      mondayScheduledCount,
    });

    return {
      weekCount: weekBookings.length,
      weekReceived,
      totalPendingAll,
      pendingDepositsCount,
      dueThisWeek,
      birthdays,
      inactiveCount,
      ratingInfo,
      mondayScheduledCount,
      unresolvedPrivateReviews,
      unresolvedNeutralReviews,
      weeklyReportText,
    };
  }, [bookings, clients, reviews, settings.returnDays, todayIso, weekRange]);

  const exportReportText = useMemo(
    () =>
      buildFinanceReportText({
        periodLabel: activeRange.label,
        count: periodMetrics.count,
        revenue: periodMetrics.received,
        toReceive: periodMetrics.toReceive,
        avgTicket: periodMetrics.avgTicket,
        expenses: periodMetrics.totalExpenses,
        profit: periodMetrics.profit,
      }),
    [activeRange.label, periodMetrics]
  );

  const weekDateRangeLabel = useMemo(() => {
    const [sy, sm, sd] = weekRange.start.split('-').map(Number);
    const [ey, em, ed] = weekRange.end.split('-').map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return `${weekRange.start} a ${weekRange.end}`;
    if (sm === em && sy === ey) {
      return `${sd} a ${ed} ${MONTHS_SHORT[em - 1]}`;
    }
    return `${sd} ${MONTHS_SHORT[sm - 1]} a ${ed} ${MONTHS_SHORT[em - 1]}`;
  }, [weekRange.start, weekRange.end]);

  const selfWhatsAppUrl = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
    reportsData.weeklyReportText
  )}`;

  const handleSaveGoal = () => {
    const val = Number(goalDraft.replace(',', '.'));
    if (!Number.isNaN(val) && val > 0) {
      onUpdateMonthlyGoal(val);
    }
    setEditingGoal(false);
  };

  const handleCopyWeekly = async () => {
    try {
      await navigator.clipboard.writeText(reportsData.weeklyReportText);
    } catch {
      // ignore
    }
    setCopiedWeekly(true);
    window.setTimeout(() => setCopiedWeekly(false), 2000);
  };

  const handleExportReport = async () => {
    try {
      await navigator.clipboard.writeText(exportReportText);
    } catch {
      // ignore
    }
    setCopiedExport(true);
    window.setTimeout(() => setCopiedExport(false), 2200);
  };

  const handleCopyBirthdays = async () => {
    try {
      await navigator.clipboard.writeText(
        buildAllBirthdaysMessage(
          reportsData.birthdays,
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

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(expAmount.replace(',', '.'));
    if (!expDesc.trim() || Number.isNaN(numericVal) || numericVal <= 0) return;
    onAddExpense({
      description: expDesc.trim(),
      amount: numericVal,
      date: expDate || todayIso,
      category: expCategory,
    });
    setExpDesc('');
    setExpAmount('');
    setExpDate(todayIso);
    setShowExpenseModal(false);
  };

  return (
    <section className="space-y-4">
      {/* 1. Single Clean Period Filter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-[12px] bg-[#1A1A1A] border border-[#2A2A2E]">
          {(
            [
              { id: 'hoje', label: 'Hoje' },
              { id: 'semana', label: 'Semana' },
              { id: 'mes', label: 'Mês' },
              { id: 'custom', label: 'Escolher período' },
            ] as Array<{ id: PeriodFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`flex-1 min-w-[68px] h-9 px-2.5 rounded-[8px] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                period === opt.id
                  ? 'bg-[#C9A86A] text-[#121212] font-bold'
                  : 'text-[#A8A8A8] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="flex flex-col gap-1 text-[#A8A8A8]">
              <span>De</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-10 px-2.5 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2E] text-white tabular-nums [color-scheme:dark]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[#A8A8A8]">
              <span>Até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-10 px-2.5 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2E] text-white tabular-nums [color-scheme:dark]"
              />
            </label>
          </div>
        )}
      </div>

      {/* 2. Only 3 Big Clean Numbers on Top */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] px-5 py-4 space-y-1">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
            Recebido
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums truncate">
            {formatCurrency(periodMetrics.received)}
          </p>
        </div>

        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] px-5 py-4 space-y-1">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
            A Receber
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#C9A86A] tabular-nums truncate">
            {formatCurrency(periodMetrics.toReceive)}
          </p>
        </div>

        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] px-5 py-4 space-y-1">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
            Lucro
          </p>
          <p
            className={`font-display text-2xl sm:text-3xl font-bold tabular-nums truncate ${
              periodMetrics.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatCurrency(periodMetrics.profit)}
          </p>
        </div>
      </div>

      {/* 3. Slim Goal Bar Card */}
      <div className="rounded-[14px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#E4E4E7] tabular-nums">
            <span className="font-semibold text-white">Meta:</span>{' '}
            {formatCurrency(monthReceivedForGoal)} de {formatCurrency(monthlyGoal)} —{' '}
            <span className="text-[#C9A86A] font-bold">{goalPct}%</span>
          </p>

          {editingGoal ? (
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                step="50"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                aria-label="Nova meta mensal em reais"
                className="w-24 h-7 px-2 rounded-[6px] bg-[#141414] border border-[#C9A86A] text-white text-xs tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveGoal}
                aria-label="Salvar meta"
                className="h-7 px-2 rounded-[6px] bg-[#C9A86A] text-[#121212] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3 h-3" />
                OK
              </button>
              <button
                type="button"
                onClick={() => setEditingGoal(false)}
                aria-label="Cancelar"
                className="h-7 w-7 rounded-[6px] border border-[#3A3A3E] text-[#A8A8A8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGoalDraft(String(monthlyGoal));
                setEditingGoal(true);
              }}
              className="text-[11px] font-semibold text-[#C9A86A] hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              Editar meta
            </button>
          )}
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#121212] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#C9A86A] transition-all duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>
      </div>

      {/* 4. 3 Internal Sub-Tabs */}
      <div className="flex items-center gap-6 border-b border-[#2A2A2E] pt-1">
        {(
          [
            { id: 'resumo', label: 'Resumo' },
            {
              id: 'receber',
              label:
                periodMetrics.pendingBookings.length > 0
                  ? `A Receber (${periodMetrics.pendingBookings.length})`
                  : 'A Receber',
            },
            { id: 'relatorios', label: 'Relatórios' },
          ] as Array<{ id: FinanceSubTab; label: string }>
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`pb-2.5 text-xs uppercase tracking-[0.1em] border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[#C9A86A] text-[#C9A86A] font-semibold'
                  : 'border-transparent text-[#A8A8A8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: RESUMO (default) */}
      {subTab === 'resumo' && (
        <div className="space-y-4">
          {/* 4 compact stats in 2 columns */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-3">
              <p className="text-[11px] text-[#A8A8A8]">Atendimentos</p>
              <p className="font-display text-lg font-bold text-white tabular-nums mt-0.5">
                {periodMetrics.count}
              </p>
            </div>
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-3">
              <p className="text-[11px] text-[#A8A8A8]">Ticket médio</p>
              <p className="font-display text-lg font-bold text-white tabular-nums mt-0.5">
                {formatCurrency(periodMetrics.avgTicket)}
              </p>
            </div>
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-3">
              <p className="text-[11px] text-[#A8A8A8]">Sinais recebidos</p>
              <p className="font-display text-lg font-bold text-[#C9A86A] tabular-nums mt-0.5">
                {formatCurrency(periodMetrics.depositsReceived)}
              </p>
            </div>
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-3">
              <p className="text-[11px] text-[#A8A8A8]">Cancelado</p>
              <p className="font-display text-lg font-bold text-red-400 tabular-nums mt-0.5">
                {formatCurrency(periodMetrics.cancelledLoss)}
              </p>
            </div>
          </div>

          {/* Inline extras (no separate card) */}
          {(periodMetrics.blowdryFeesTotal > 0 ||
            periodMetrics.retainedNoShowTotal > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#A8A8A8] tabular-nums">
              {periodMetrics.blowdryFeesTotal > 0 && (
                <span>
                  Taxas de escova:{' '}
                  <span className="text-[#C9A86A] font-medium">
                    {formatCurrency(periodMetrics.blowdryFeesTotal)}
                  </span>
                </span>
              )}
              {periodMetrics.retainedNoShowTotal > 0 && (
                <span>
                  Sinais retidos por falta:{' '}
                  <span className="text-[#C88A8A] font-medium">
                    {formatCurrency(periodMetrics.retainedNoShowTotal)}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Compact Top 5 Feminino / Top 5 Masculino */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(
              [
                { key: 'feminino' as const, title: 'Top 5 Feminino' },
                { key: 'masculino' as const, title: 'Top 5 Masculino' },
              ]
            ).map((group) => {
              const data = serviceRanking[group.key];
              return (
                <div
                  key={group.key}
                  className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 space-y-2.5"
                >
                  <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#C9A86A]">
                    {group.title}
                  </h3>
                  {data.top5.length === 0 ? (
                    <p className="text-xs text-[#71717A]">
                      Sem atendimentos nesse período.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {data.top5.map((item, idx) => {
                        const pct = Math.max(
                          6,
                          Math.round((item.qty / data.maxQty) * 100)
                        );
                        return (
                          <div key={item.name} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-white truncate">
                                {idx + 1}. {item.name}
                              </span>
                              <span className="text-[#A8A8A8] tabular-nums shrink-0">
                                {item.qty}x · {formatCurrency(item.total)}
                              </span>
                            </div>
                            <div className="w-full h-1 rounded-full bg-[#121212] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#C9A86A]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Expenses: shown ONLY if > R$ 0 (otherwise just a subtle link to add one) */}
          {monthExpensesTotal > 0 ? (
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-[0.1em] uppercase text-white tabular-nums">
                  Despesas ({formatCurrency(monthExpensesTotal)})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(true)}
                  className="text-xs font-semibold text-[#C9A86A] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
              <div className="divide-y divide-[#2A2A2E]">
                {monthExpensesList.map((exp) => (
                  <div
                    key={exp.id}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="text-white truncate">{exp.description}</p>
                      <p className="text-[11px] text-[#71717A] tabular-nums">
                        {formatDateBR(exp.date)} · {exp.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-red-400 font-semibold tabular-nums">
                        - {formatCurrency(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={`Excluir despesa ${exp.description}`}
                        className="w-7 h-7 rounded-[6px] border border-[#2A2A2E] hover:border-red-400 text-[#A8A8A8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex justify-end px-1">
              <button
                type="button"
                onClick={() => setShowExpenseModal(true)}
                className="text-xs text-[#A8A8A8] hover:text-[#C9A86A] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Lançar despesa
              </button>
            </div>
          )}
        </div>
      )}

      {/* ABA 2: A RECEBER */}
      {subTab === 'receber' && (
        <div className="space-y-3">
          <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-xs uppercase tracking-[0.1em] text-[#A8A8A8]">
              Total a receber
            </span>
            <span className="font-display text-lg font-bold text-[#C9A86A] tabular-nums">
              {formatCurrency(periodMetrics.toReceive)}
            </span>
          </div>

          {periodMetrics.pendingBookings.length === 0 ? (
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-6 text-center text-xs text-[#A8A8A8]">
              Nenhum valor pendente nesse período.
            </div>
          ) : (
            <div className="divide-y divide-[#2A2A2E] rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] overflow-hidden">
              {periodMetrics.pendingBookings.map((b) => {
                const pendingAmt = getBookingPendingAmount(b);
                const msg = `Oi ${b.clientName.split(' ')[0]}, passando para lembrar do valor pendente de ${formatCurrency(
                  pendingAmt
                )} referente a ${b.serviceName} (${formatShortDayMonth(b.date)}).`;
                const waUrl = `https://wa.me/${formatWaPhone(b.whatsapp)}?text=${encodeURIComponent(
                  msg
                )}`;
                return (
                  <div
                    key={b.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {b.clientName}
                      </p>
                      <p className="text-xs text-[#A8A8A8] tabular-nums">
                        {formatShortDayMonth(b.date)} · {b.time} ·{' '}
                        <span className="text-[#C9A86A] font-semibold">
                          {formatCurrency(pendingAmt)}
                        </span>
                      </p>
                    </div>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3 rounded-[8px] bg-[#C9A86A] hover:opacity-90 text-[#121212] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Cobrar no WhatsApp
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: RELATÓRIOS */}
      {subTab === 'relatorios' && (
        <div className="space-y-4">
          {/* Review Alerts (only when unresolved) */}
          {(reportsData.unresolvedPrivateReviews.length > 0 ||
            reportsData.unresolvedNeutralReviews.length > 0) && (
            <div className="space-y-2">
              {reportsData.unresolvedPrivateReviews.map((rev) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => onNavigateTab?.('reputacao')}
                  className="w-full text-left rounded-[12px] bg-red-950/40 border border-red-500/45 px-4 py-2.5 text-xs text-red-200 hover:bg-red-950/55 cursor-pointer transition-colors"
                >
                  Atenção privada: {rev.clientName} ({rev.rating}★) — toque para ver.
                </button>
              ))}
              {reportsData.unresolvedNeutralReviews.map((rev) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => onNavigateTab?.('reputacao')}
                  className="w-full text-left rounded-[12px] bg-amber-950/35 border border-amber-500/40 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2 hover:bg-amber-950/50 cursor-pointer transition-colors"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Cliente neutra: {rev.clientName} — ver comentário</span>
                </button>
              ))}
            </div>
          )}

          {/* Compact Weekly Report */}
          <div className="rounded-[14px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Relatório da Semana
              </h3>
              <span className="text-xs text-[#A8A8A8] tabular-nums">
                {weekDateRangeLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <div className="rounded-[10px] bg-[#141414] px-3 py-2 flex justify-between">
                <span className="text-[#A8A8A8]">Atendimentos</span>
                <span className="text-white font-semibold">{reportsData.weekCount}</span>
              </div>
              <div className="rounded-[10px] bg-[#141414] px-3 py-2 flex justify-between">
                <span className="text-[#A8A8A8]">Recebido</span>
                <span className="text-emerald-400 font-semibold">
                  {formatCurrency(reportsData.weekReceived)}
                </span>
              </div>
              <div className="rounded-[10px] bg-[#141414] px-3 py-2 flex justify-between">
                <span className="text-[#A8A8A8]">A receber</span>
                <span className="text-[#C9A86A] font-semibold">
                  {formatCurrency(reportsData.totalPendingAll)}
                </span>
              </div>
              <div className="rounded-[10px] bg-[#141414] px-3 py-2 flex justify-between">
                <span className="text-[#A8A8A8]">Sumidas +60d</span>
                <span className="text-white font-semibold">
                  {reportsData.inactiveCount}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#A8A8A8] text-center tabular-nums">
              Média {reportsData.ratingInfo.average.toFixed(1)} · Segunda:{' '}
              {reportsData.mondayScheduledCount}{' '}
              {reportsData.mondayScheduledCount === 1 ? 'agendada' : 'agendadas'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopyWeekly}
                className="h-10 rounded-[10px] bg-[#141414] border border-[#2A2A2E] hover:border-[#C9A86A]/60 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedWeekly ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#A8A8A8]" />
                    Copiar relatório
                  </>
                )}
              </button>

              <a
                href={selfWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 rounded-[10px] bg-[#141414] border border-[#2A2A2E] hover:border-[#C9A86A]/60 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#A8A8A8]" />
                Enviar no WhatsApp
              </a>

              <button
                type="button"
                onClick={handleExportReport}
                className="h-10 rounded-[10px] border border-[#C9A86A]/60 hover:bg-[#C9A86A] hover:text-[#121212] text-[#C9A86A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedExport ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Exportado
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    Exportar relatório
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2 Simple Lines: Retoques & Aniversariantes */}
          <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] divide-y divide-[#2A2A2E] overflow-hidden">
            <button
              type="button"
              onClick={() => onNavigateTab?.('retornos')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#242428] cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2.5 text-xs text-white">
                <RotateCcw className="w-4 h-4 text-[#C9A86A] shrink-0" />
                <span>
                  {reportsData.dueThisWeek}{' '}
                  {reportsData.dueThisWeek === 1
                    ? 'cliente precisa'
                    : 'clientes precisam'}{' '}
                  retocar essa semana
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#A8A8A8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setShowBirthdaysModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#242428] cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2.5 text-xs text-white">
                <Cake className="w-4 h-4 text-[#C9A86A] shrink-0" />
                <span>
                  {reportsData.birthdays.length}{' '}
                  {reportsData.birthdays.length === 1
                    ? 'aniversariante'
                    : 'aniversariantes'}{' '}
                  esse mês
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#A8A8A8] shrink-0" />
            </button>
          </div>

          {/* Collapsible Detailed Ledger (preserves every record) */}
          <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLedger((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#A8A8A8] hover:text-white cursor-pointer"
            >
              <span>
                Detalhamento do período ({periodMetrics.inPeriod.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  showLedger ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showLedger && (
              <div className="border-t border-[#2A2A2E]">
                {periodMetrics.inPeriod.length === 0 ? (
                  <p className="p-4 text-xs text-[#A8A8A8] text-center">
                    Nenhum atendimento nesse período.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[680px]">
                      <thead className="bg-[#141414] text-[#A8A8A8] uppercase tracking-[0.06em] text-[10px]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Data</th>
                          <th className="px-4 py-2.5 font-medium">Cliente</th>
                          <th className="px-4 py-2.5 font-medium">Serviço</th>
                          <th className="px-4 py-2.5 font-medium">Total</th>
                          <th className="px-4 py-2.5 font-medium">Sinal</th>
                          <th className="px-4 py-2.5 font-medium">Restante</th>
                          <th className="px-4 py-2.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#242424] tabular-nums">
                        {periodMetrics.inPeriod.map((b) => {
                          const isNoShow = b.status === 'Faltou';
                          const depositAmt = getBookingDepositAmount(b);
                          const totalAmt = getBookingTotalAmount(b);
                          return (
                            <tr key={b.id} className="hover:bg-[#1F1F1F]">
                              <td className="px-4 py-2.5 text-[#A8A8A8]">
                                {formatDateBR(b.date)}
                              </td>
                              <td className="px-4 py-2.5 text-white font-medium">
                                {b.clientName}
                              </td>
                              <td className="px-4 py-2.5 text-[#A8A8A8]">
                                {b.serviceName}
                              </td>
                              <td className="px-4 py-2.5 text-white">
                                {formatCurrency(totalAmt)}
                              </td>
                              <td
                                className={`px-4 py-2.5 ${
                                  isNoShow
                                    ? 'text-[#C88A8A]'
                                    : isDepositPaid(b)
                                      ? 'text-emerald-400'
                                      : 'text-amber-300'
                                }`}
                              >
                                {formatCurrency(depositAmt)}
                              </td>
                              <td
                                className={`px-4 py-2.5 ${
                                  isNoShow
                                    ? 'text-[#6E6E6E]'
                                    : isRemainingPaid(b)
                                      ? 'text-emerald-400'
                                      : 'text-amber-300'
                                }`}
                              >
                                {isNoShow
                                  ? '—'
                                  : formatCurrency(getBookingRemainingAmount(b))}
                              </td>
                              <td className="px-4 py-2.5 text-white">{b.status}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Birthdays Modal */}
      {showBirthdaysModal && (
        <ModalSheet
          title={`Aniversariantes de ${monthRange.label}`}
          titleId="finance-birthdays-modal-title"
          maxWidth="lg"
          onClose={() => setShowBirthdaysModal(false)}
        >
          {reportsData.birthdays.length === 0 ? (
            <p className="text-xs text-[#A8A8A8] leading-relaxed">
              Nenhuma aniversariante cadastrada neste mês. Preencha a data de nascimento na ficha das clientes para acompanhar aqui.
            </p>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleCopyBirthdays}
                className="w-full h-10 rounded-[10px] border border-[#C9A86A] hover:bg-[#C9A86A] hover:text-[#121212] text-[#C9A86A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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

              {reportsData.birthdays.map((c) => {
                const converted = c.birthdayConvertedMonth === currentMonthKey;
                return (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-[10px] bg-[#141414] border border-[#262626] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">{c.name}</p>
                        {converted && (
                          <span className="text-[10px] text-emerald-400 font-medium uppercase">
                            Convertida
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
                        className="h-8 px-3 rounded-[8px] bg-[#C9A86A] text-[#121212] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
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
          )}
        </ModalSheet>
      )}

      {/* Add Expense Modal */}
      {showExpenseModal && (
        <ModalSheet
          title="Adicionar Despesa"
          titleId="expense-modal-title"
          onClose={() => setShowExpenseModal(false)}
        >
          <form onSubmit={handleCreateExpense} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs text-[#A8A8A8]">
                Descrição (ex: Cabelo jumbo, Linha, Gel)
              </label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Ex: Cabelo jumbo"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-[#C9A86A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="120"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm tabular-nums focus:outline-none focus:border-[#C9A86A]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Data</label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs tabular-nums focus:outline-none focus:border-[#C9A86A] [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A8A8A8]">
                Categoria
              </label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-[#C9A86A]"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full h-[52px] mb-10 rounded-[12px] bg-[#C9A86A] hover:opacity-90 text-[#121212] font-display text-xs font-semibold tracking-[0.12em] uppercase cursor-pointer"
            >
              Salvar Despesa
            </button>
          </form>
        </ModalSheet>
      )}
    </section>
  );
};
