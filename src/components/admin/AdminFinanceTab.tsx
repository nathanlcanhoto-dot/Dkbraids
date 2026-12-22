import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import { Booking, Expense, ExpenseCategory, Service } from '../../types';
import {
  buildFinanceReportText,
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
  getMonthRangeIso,
  getTodayIso,
  getWeekRangeIso,
  isDepositPaid,
  isRemainingPaid,
  matchesCatalogGender,
} from '../../utils/storage';

interface AdminFinanceTabProps {
  bookings: Booking[];
  services: Service[];
  expenses: Expense[];
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
}

type PeriodFilter = 'hoje' | 'semana' | 'mes' | 'custom';

export const AdminFinanceTab: React.FC<AdminFinanceTabProps> = ({
  bookings,
  services,
  expenses,
  onAddExpense,
  onDeleteExpense,
}) => {
  const todayIso = getTodayIso();
  const weekRange = useMemo(() => getWeekRangeIso(todayIso), [todayIso]);
  const monthRange = useMemo(() => getMonthRangeIso(), []);

  const [period, setPeriod] = useState<PeriodFilter>('mes');
  const [customStart, setCustomStart] = useState(monthRange.start);
  const [customEnd, setCustomEnd] = useState(monthRange.end);

  const [copiedReport, setCopiedReport] = useState(false);

  // Add Expense Modal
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
        label: `Semana (${formatDateBR(weekRange.start)} a ${formatDateBR(weekRange.end)})`,
      };
    }
    if (period === 'custom') {
      return {
        start: customStart || todayIso,
        end: customEnd || todayIso,
        label: `${formatDateBR(customStart || todayIso)} a ${formatDateBR(customEnd || todayIso)}`,
      };
    }
    return {
      start: monthRange.start,
      end: monthRange.end,
      label: monthRange.label,
    };
  }, [period, todayIso, weekRange, monthRange, customStart, customEnd]);

  // Period metrics
  const report = useMemo(() => {
    const inPeriod = bookings
      .filter((b) => b.date >= activeRange.start && b.date <= activeRange.end)
      .sort((a, b) => b.date.localeCompare(a.date));

    const valid = inPeriod.filter((b) => b.status !== 'Cancelado');
    const cancelled = inPeriod.filter((b) => b.status === 'Cancelado');

    const revenue = inPeriod
      .filter(
        (b) =>
          b.status === 'Concluído e Pago' ||
          b.status === 'Concluído' ||
          b.status === 'Faltou'
      )
      .reduce((sum, b) => sum + getBookingPaidAmount(b), 0);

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

    const toReceive = valid.reduce(
      (sum, b) => sum + getBookingPendingAmount(b),
      0
    );

    const cancelledLoss = cancelled.reduce((sum, b) => sum + b.servicePrice, 0);
    const count = valid.filter((b) => b.status !== 'Faltou').length;
    const avgTicket = count > 0 ? revenue / count : 0;

    return {
      inPeriod,
      valid,
      revenue,
      depositsReceived,
      retainedNoShowTotal,
      blowdryFeesTotal,
      toReceive,
      cancelledLoss,
      count,
      avgTicket,
    };
  }, [bookings, activeRange]);

  // Monthly Profit Strip (always based on current month)
  const monthlySummary = useMemo(() => {
    const monthBookings = bookings.filter(
      (b) =>
        b.date >= monthRange.start &&
        b.date <= monthRange.end &&
        b.status !== 'Cancelado'
    );
    const revenue = monthBookings.reduce(
      (sum, b) => sum + getBookingPaidAmount(b),
      0
    );
    const monthExpenses = expenses
      .filter((e) => e.date >= monthRange.start && e.date <= monthRange.end)
      .sort((a, b) => b.date.localeCompare(a.date));
    const totalExpenses = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const profit = revenue - totalExpenses;

    return {
      revenue,
      monthExpenses,
      totalExpenses,
      profit,
    };
  }, [bookings, expenses, monthRange]);

  // Top 5 Feminino & Top 5 Masculino services in current month
  const serviceRanking = useMemo(() => {
    const buildList = (gender: 'feminino' | 'masculino') => {
      const counts = new Map<string, { name: string; qty: number; total: number }>();

      services
        .filter((s) => matchesCatalogGender(s.audience, gender))
        .forEach((s) => {
          counts.set(s.id, { name: s.name, qty: 0, total: 0 });
        });

      bookings
        .filter((b) => {
          if (
            b.date < monthRange.start ||
            b.date > monthRange.end ||
            b.status === 'Cancelado' ||
            b.status === 'Faltou'
          ) {
            return false;
          }
          return matchesCatalogGender(getBookingAudience(b, services), gender);
        })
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
      const leastBooked = [...list].sort(
        (a, b) => a.qty - b.qty || a.total - b.total
      )[0];
      return { top5, maxQty, leastBooked };
    };

    return {
      feminino: buildList('feminino'),
      masculino: buildList('masculino'),
    };
  }, [bookings, services, monthRange]);

  const reportText = useMemo(
    () =>
      buildFinanceReportText({
        periodLabel: activeRange.label,
        count: report.count,
        revenue: report.revenue,
        toReceive: report.toReceive,
        avgTicket: report.avgTicket,
        expenses: monthlySummary.totalExpenses,
        profit: monthlySummary.profit,
      }),
    [activeRange.label, report, monthlySummary]
  );

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
    } catch {
      // Clipboard fallback silently handled
    }
    setCopiedReport(true);
    window.setTimeout(() => setCopiedReport(false), 2200);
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
    <section className="space-y-6">
      {/* Monthly Real Profit Top Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="card-noir p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
            Faturamento do mês
          </p>
          <p className="font-display text-2xl font-bold text-white mt-1.5 tabular-nums">
            {formatCurrency(monthlySummary.revenue)}
          </p>
        </div>

        <div className="card-noir p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
            Despesas do mês
          </p>
          <p className="font-display text-2xl font-bold text-white mt-1.5 tabular-nums">
            {formatCurrency(monthlySummary.totalExpenses)}
          </p>
        </div>

        <div className="card-noir p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
            Lucro do mês
          </p>
          <p
            className={`font-display text-2xl font-bold mt-1.5 tabular-nums ${
              monthlySummary.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatCurrency(monthlySummary.profit)}
          </p>
        </div>
      </div>

      <div className="gold-rule" aria-hidden="true" />

      {/* Period Filters + Export Report */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2A]">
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
                className={`h-8 px-3 rounded-[8px] text-xs font-medium cursor-pointer transition-colors ${
                  period === opt.id
                    ? 'bg-[#C6A15B] text-[#0F0F0F] font-bold'
                    : 'text-[#A8A8A8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyReport}
            className="h-9 px-3.5 rounded-[10px] border border-[#C6A15B]/60 hover:bg-[#C6A15B] hover:text-[#0F0F0F] text-[#C6A15B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            {copiedReport ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Relatório copiado
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Exportar relatório
              </>
            )}
          </button>
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-[#A8A8A8]">
              De
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-2.5 rounded-[8px] bg-[#1A1A1A] border border-[#2A2A2A] text-white tabular-nums"
              />
            </label>
            <label className="flex items-center gap-2 text-[#A8A8A8]">
              Até
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-2.5 rounded-[8px] bg-[#1A1A1A] border border-[#2A2A2A] text-white tabular-nums"
              />
            </label>
          </div>
        )}
      </div>

      {/* Period KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="card-noir p-4">
          <p className="text-[11px] text-[#A8A8A8]">Total faturado (pago)</p>
          <p className="font-display text-xl font-bold text-emerald-400 mt-1 tabular-nums">
            {formatCurrency(report.revenue)}
          </p>
        </div>
        <div className="card-noir p-4">
          <p className="text-[11px] text-[#A8A8A8]">Sinais recebidos</p>
          <p className="font-display text-xl font-bold text-[#C6A15B] mt-1 tabular-nums">
            {formatCurrency(report.depositsReceived)}
          </p>
        </div>
        <div className="card-noir p-4">
          <p className="text-[11px] text-[#A8A8A8]">Total a receber</p>
          <p className="font-display text-xl font-bold text-amber-300 mt-1 tabular-nums">
            {formatCurrency(report.toReceive)}
          </p>
        </div>
        <div className="card-noir p-4">
          <p className="text-[11px] text-[#A8A8A8]">Total cancelado</p>
          <p className="font-display text-xl font-bold text-red-400 mt-1 tabular-nums">
            {formatCurrency(report.cancelledLoss)}
          </p>
        </div>
        <div className="card-noir p-4">
          <p className="text-[11px] text-[#A8A8A8]">Ticket médio</p>
          <p className="font-display text-xl font-bold text-white mt-1 tabular-nums">
            {formatCurrency(report.avgTicket)}
          </p>
        </div>
        <div className="card-noir p-4">
          <p className="text-[11px] text-[#A8A8A8]">Atendimentos</p>
          <p className="font-display text-xl font-bold text-white mt-1 tabular-nums">
            {report.count}
          </p>
        </div>
      </div>

      {(report.retainedNoShowTotal > 0 || report.blowdryFeesTotal > 0) && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#A8A8A8] px-1">
          {report.retainedNoShowTotal > 0 && (
            <span className="tabular-nums">
              Sinais retidos por falta:{' '}
              <span className="text-[#C88A8A] font-semibold">
                {formatCurrency(report.retainedNoShowTotal)}
              </span>
            </span>
          )}
          {report.blowdryFeesTotal > 0 && (
            <span className="tabular-nums">
              Taxas de escova:{' '}
              <span className="text-[#C6A15B] font-semibold">
                {formatCurrency(report.blowdryFeesTotal)}
              </span>
            </span>
          )}
        </div>
      )}

      {/* O que mais vende (Top 5 Feminino + Top 5 Masculino) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(
          [
            {
              key: 'feminino' as const,
              title: 'Top 5 Feminino',
              badge: 'F',
              badgeClass: 'bg-[#332028] text-[#E8A0B4] border border-[#E8A0B4]/35',
              barPrimary: 'bg-[#E8A0B4]',
              barSecondary: 'bg-[#C6A15B]',
            },
            {
              key: 'masculino' as const,
              title: 'Top 5 Masculino',
              badge: 'M',
              badgeClass: 'bg-[#212D38] text-[#8FA8BE] border border-[#34495C]',
              barPrimary: 'bg-[#8FA8BE]',
              barSecondary: 'bg-[#C6A15B]',
            },
          ]
        ).map((group) => {
          const data = serviceRanking[group.key];
          return (
            <div key={group.key} className="card-noir p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-white flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] ${group.badgeClass}`}
                  >
                    {group.badge}
                  </span>
                  {group.title} ({monthRange.label})
                </h3>
              </div>

              {data.top5.length === 0 ? (
                <p className="text-xs text-[#8A8A8A]">
                  Nenhum serviço nessa categoria ainda.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.top5.map((item, idx) => {
                    const pct = Math.max(4, Math.round((item.qty / data.maxQty) * 100));
                    return (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-white font-medium truncate">
                            {idx + 1}. {item.name}
                          </span>
                          <span className="text-[#A8A8A8] tabular-nums shrink-0">
                            {item.qty}x ·{' '}
                            <span className="text-[#C6A15B] font-medium">
                              {formatCurrency(item.total)}
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#121212] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              idx % 2 === 0 ? group.barPrimary : group.barSecondary
                            }`}
                            style={{ width: item.qty > 0 ? `${pct}%` : '0%' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {data.leastBooked && (
                <p className="pt-3 border-t border-[#262626] text-xs text-[#A8A8A8]">
                  Menos procurado:{' '}
                  <span className="text-white font-medium">
                    {data.leastBooked.name}
                  </span>{' '}
                  ({data.leastBooked.qty}x)
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Despesas do Mês */}
      <div className="card-noir p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-white">
            Despesas do mês ({formatCurrency(monthlySummary.totalExpenses)})
          </h3>
          <button
            type="button"
            onClick={() => setShowExpenseModal(true)}
            className="h-9 px-3.5 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            Adicionar Despesa
          </button>
        </div>

        {monthlySummary.monthExpenses.length === 0 ? (
          <p className="text-xs text-[#8A8A8A]">
            Nenhuma despesa lançada este mês.
          </p>
        ) : (
          <div className="divide-y divide-[#262626]">
            {monthlySummary.monthExpenses.map((exp) => (
              <div
                key={exp.id}
                className="py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-white font-medium truncate">
                    {exp.description}
                  </p>
                  <p className="text-[#8A8A8A] tabular-nums">
                    {formatDateBR(exp.date)} · {exp.category}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-red-400 font-semibold tabular-nums">
                    - {formatCurrency(exp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp.id)}
                    aria-label={`Excluir despesa ${exp.description}`}
                    className="w-8 h-8 rounded-[8px] border border-[#2A2A2A] hover:border-red-400 text-[#A8A8A8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detailed Ledger */}
      <div className="card-noir overflow-hidden">
        <div className="px-5 py-4 border-b border-[#262626]">
          <h3 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-white">
            Detalhamento ({report.inPeriod.length})
          </h3>
        </div>
        {report.inPeriod.length === 0 ? (
          <p className="p-6 text-xs text-[#A8A8A8] text-center">
            Nenhum atendimento nesse período.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="bg-[#141414] text-[#A8A8A8] uppercase tracking-[0.06em] text-[10px]">
                <tr>
                  <th className="px-4 py-3 font-medium">Data</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Serviço</th>
                  <th className="px-4 py-3 font-medium">Desconto</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Sinal</th>
                  <th className="px-4 py-3 font-medium">Restante</th>
                  <th className="px-4 py-3 font-medium">Pagamento</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242424] tabular-nums">
                {report.inPeriod.map((b) => {
                  const isNoShow = b.status === 'Faltou';
                  const depositAmt = getBookingDepositAmount(b);
                  const blowdryAmt = getBookingBlowdryFee(b);
                  const totalAmt = getBookingTotalAmount(b);
                  return (
                    <tr key={b.id} className="hover:bg-[#1F1F1F]">
                      <td className="px-4 py-3 text-[#A8A8A8]">
                        {formatDateBR(b.date)}
                      </td>
                      <td className="px-4 py-3 text-white font-medium">
                        {b.clientName}
                      </td>
                      <td className="px-4 py-3 text-[#A8A8A8]">
                        <div>{b.serviceName}</div>
                        {blowdryAmt > 0 && (
                          <div className="text-[10px] text-[#C6A15B]">
                            Taxa de escova {formatCurrency(blowdryAmt)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {b.discountAmount && b.discountAmount > 0 ? (
                          <span className="text-emerald-400">
                            {b.couponCode ? `${b.couponCode} ` : b.loyaltyDiscountApplied ? 'Fidelidade ' : ''}
                            (-{formatCurrency(b.discountAmount)})
                          </span>
                        ) : (
                          <span className="text-[#5A5A5A]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-white font-medium">
                        {formatCurrency(totalAmt)}
                      </td>
                      <td
                        className={`px-4 py-3 ${
                          isNoShow
                            ? 'text-[#C88A8A]'
                            : isDepositPaid(b)
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {formatCurrency(depositAmt)}{' '}
                        {isNoShow
                          ? '(Retido)'
                          : isDepositPaid(b)
                            ? '(P)'
                            : '(Pend)'}
                      </td>
                      <td
                        className={`px-4 py-3 ${
                          isNoShow
                            ? 'text-[#6E6E6E]'
                            : isRemainingPaid(b)
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {isNoShow
                          ? '—'
                          : `${formatCurrency(getBookingRemainingAmount(b))} ${
                              isRemainingPaid(b) ? '(P)' : '(Pend)'
                            }`}
                      </td>
                      <td className="px-4 py-3 text-[#A8A8A8]">
                        {b.paymentMethod ?? 'Pix'}
                      </td>
                      <td className="px-4 py-3 text-white">
                        {isNoShow
                          ? `Falta - sinal retido ${formatCurrency(depositAmt)}`
                          : b.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview box for easy manual copy */}
      <div className="card-noir p-4 space-y-1.5">
        <p className="text-[10px] uppercase tracking-[0.08em] text-[#A8A8A8]">
          Texto do relatório pronto para WhatsApp
        </p>
        <p className="text-xs text-white leading-relaxed">{reportText}</p>
      </div>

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
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-[#C6A15B]"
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
                    className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm tabular-nums focus:outline-none focus:border-[#C6A15B]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">Data</label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs tabular-nums focus:outline-none focus:border-[#C6A15B]"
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
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-[#C6A15B]"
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
