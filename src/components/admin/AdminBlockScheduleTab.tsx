import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Unlock,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import { AppSettings, BlockedEntry, Booking, BookingStatus } from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  formatDateBR,
  getCalendarMonthGrid,
  getTodayIso,
  isDateFullyBlocked,
  TIME_SLOTS,
} from '../../utils/storage';

interface AdminBlockScheduleTabProps {
  bookings: Booking[];
  blockedEntries: BlockedEntry[];
  settings?: AppSettings;
  onAddBlock: (entry: Omit<BlockedEntry, 'id'>) => void;
  onRemoveBlock: (id: string) => void;
  onUpdateBookingStatus: (bookingId: string, status: BookingStatus) => void;
}

const MONTH_NAMES_UPPER = [
  'JANEIRO',
  'FEVEREIRO',
  'MARÇO',
  'ABRIL',
  'MAIO',
  'JUNHO',
  'JULHO',
  'AGOSTO',
  'SETEMBRO',
  'OUTUBRO',
  'NOVEMBRO',
  'DEZEMBRO',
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

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function expandDateRangeIso(startIso: string, endIso: string, maxDays = 180): string[] {
  if (!startIso || !endIso || endIso < startIso) return [];
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return [];

  const cur = new Date(sy, sm - 1, sd, 12, 0, 0, 0);
  const end = new Date(ey, em - 1, ed, 12, 0, 0, 0);
  const out: string[] = [];

  while (cur.getTime() <= end.getTime() && out.length < maxDays) {
    out.push(
      `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(
        cur.getDate()
      ).padStart(2, '0')}`
    );
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

function countDaysInclusive(startIso: string, endIso: string): number {
  if (!startIso || !endIso || endIso < startIso) return 0;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
  const startMs = new Date(sy, sm - 1, sd, 12, 0, 0, 0).getTime();
  const endMs = new Date(ey, em - 1, ed, 12, 0, 0, 0).getTime();
  return Math.round((endMs - startMs) / 86400000) + 1;
}

type PendingAction =
  | {
      kind: 'single';
      mode: 'full' | 'slots';
      date: string;
      slots: string[];
      reason: string;
      conflicts: Booking[];
    }
  | {
      kind: 'range';
      startDate: string;
      endDate: string;
      reason: string;
      conflicts: Booking[];
    };

export const AdminBlockScheduleTab: React.FC<AdminBlockScheduleTabProps> = ({
  bookings,
  blockedEntries,
  settings = DEFAULT_APP_SETTINGS,
  onAddBlock,
  onRemoveBlock,
  onUpdateBookingStatus,
}) => {
  const todayIso = getTodayIso();
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // Top mode selector: 1 day vs multiple consecutive days
  const [scopeMode, setScopeMode] = useState<'single' | 'range'>('single');

  // Single-day state
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [blockMode, setBlockMode] = useState<'full' | 'slots'>('full');
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);

  // Multi-day range state
  const [rangeStart, setRangeStart] = useState<string>(todayIso);
  const [rangeEnd, setRangeEnd] = useState<string>(addDaysIso(todayIso, 2));
  const [pickingRangeEdge, setPickingRangeEdge] = useState<'start' | 'end'>('start');

  // Shared reason & feedback
  const [reasonDraft, setReasonDraft] = useState('');
  const [feedback, setFeedback] = useState('');

  // Conflict modal & WhatsApp notification queue
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [notifyQueue, setNotifyQueue] = useState<{
    isRange: boolean;
    dateLabel: string;
    dateIso?: string;
    rangeStart?: string;
    rangeEnd?: string;
    clients: Booking[];
  } | null>(null);

  const dynamicTimeSlots = useMemo(() => {
    const slots: string[] = [];
    const start = Math.min(21, Math.max(5, settings.workStartHour));
    const end = Math.min(23, Math.max(start + 1, settings.workEndHour));
    for (let h = start; h < end; h += 1) {
      slots.push(`${String(h).padStart(2, '0')}:00`);
    }
    return slots.length > 0 ? slots : TIME_SLOTS;
  }, [settings.workStartHour, settings.workEndHour]);

  const monthGrid = useMemo(
    () => getCalendarMonthGrid(calYear, calMonth),
    [calYear, calMonth]
  );

  const rangeDayCount = useMemo(
    () => countDaysInclusive(rangeStart, rangeEnd),
    [rangeStart, rangeEnd]
  );

  const rangeIsInvalid = !rangeStart || !rangeEnd || rangeEnd < rangeStart;
  const rangeTooLong = rangeDayCount > 180;

  const changeMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1, 12, 0, 0, 0);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const toggleSlot = (slot: string) => {
    setSelectedSlots((prev) =>
      prev.includes(slot)
        ? prev.filter((s) => s !== slot)
        : [...prev, slot].sort()
    );
  };

  const isActiveConflictBooking = (b: Booking) =>
    b.status !== 'Cancelado' &&
    b.status !== 'Concluído' &&
    b.status !== 'Concluído e Pago' &&
    b.status !== 'Faltou';

  const applySingleBlockEntries = (
    mode: 'full' | 'slots',
    date: string,
    slots: string[],
    reason: string
  ) => {
    const cleanReason = reason.trim() || 'Bloqueado';
    if (mode === 'full') {
      if (!isDateFullyBlocked(date, blockedEntries)) {
        onAddBlock({ date, reason: cleanReason });
      }
      setFeedback(`Dia ${formatShortDayMonth(date)} bloqueado.`);
    } else {
      slots.forEach((slot) => {
        const already = blockedEntries.some(
          (e) => e.date === date && e.time === slot
        );
        if (!already) {
          onAddBlock({ date, time: slot, reason: cleanReason });
        }
      });
      setFeedback(
        `${slots.length} ${slots.length === 1 ? 'horário bloqueado' : 'horários bloqueados'} em ${formatShortDayMonth(date)}.`
      );
      setSelectedSlots([]);
    }
    setReasonDraft('');
  };

  const applyRangeBlockEntries = (
    startDate: string,
    endDate: string,
    reason: string,
    skipDates: Set<string> = new Set()
  ) => {
    const cleanReason = reason.trim() || 'Bloqueado';
    const dates = expandDateRangeIso(startDate, endDate, 180);
    const targetDates = dates.filter(
      (iso) => !skipDates.has(iso) && !isDateFullyBlocked(iso, blockedEntries)
    );

    if (targetDates.length === 0) {
      setFeedback(
        skipDates.size > 0
          ? 'Nenhum dia livre restou nesse período para bloquear.'
          : 'Todos os dias desse período já estavam bloqueados.'
      );
      return;
    }

    const groupId =
      targetDates.length > 1 || startDate !== endDate
        ? `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : undefined;

    targetDates.forEach((iso) => {
      onAddBlock({
        date: iso,
        reason: cleanReason,
        ...(groupId
          ? {
              groupId,
              rangeStart: startDate,
              rangeEnd: endDate,
            }
          : {}),
      });
    });

    if (skipDates.size > 0) {
      setFeedback(
        `${targetDates.length} ${targetDates.length === 1 ? 'dia livre bloqueado' : 'dias livres bloqueados'} (${formatShortDayMonth(startDate)} até ${formatShortDayMonth(endDate)}).`
      );
    } else if (targetDates.length === 1) {
      setFeedback(`Dia ${formatShortDayMonth(targetDates[0])} bloqueado.`);
    } else {
      setFeedback(
        `Período bloqueado: ${formatShortDayMonth(startDate)} até ${formatShortDayMonth(endDate)} (${targetDates.length} dias).`
      );
    }
    setReasonDraft('');
  };

  const handleRequestSingleBlock = (mode: 'full' | 'slots') => {
    setFeedback('');
    if (!selectedDate) return;
    if (mode === 'slots' && selectedSlots.length === 0) {
      setFeedback('Selecione pelo menos 1 horário para bloquear.');
      return;
    }

    const activeOnDate = bookings.filter(
      (b) => b.date === selectedDate && isActiveConflictBooking(b)
    );
    const conflicts =
      mode === 'full'
        ? activeOnDate
        : activeOnDate.filter((b) => selectedSlots.includes(b.time));

    if (conflicts.length > 0) {
      setPendingAction({
        kind: 'single',
        mode,
        date: selectedDate,
        slots: [...selectedSlots],
        reason: reasonDraft.trim() || 'Bloqueado',
        conflicts,
      });
      return;
    }

    applySingleBlockEntries(mode, selectedDate, selectedSlots, reasonDraft);
  };

  const handleRequestRangeBlock = () => {
    setFeedback('');
    if (rangeIsInvalid) {
      setFeedback('Escolha uma data final igual ou posterior à data inicial.');
      return;
    }
    if (rangeTooLong) {
      setFeedback('Escolha um período de até 180 dias por vez.');
      return;
    }

    const conflicts = bookings
      .filter(
        (b) =>
          b.date >= rangeStart &&
          b.date <= rangeEnd &&
          isActiveConflictBooking(b)
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

    if (conflicts.length > 0) {
      setPendingAction({
        kind: 'range',
        startDate: rangeStart,
        endDate: rangeEnd,
        reason: reasonDraft.trim() || 'Bloqueado',
        conflicts,
      });
      return;
    }

    applyRangeBlockEntries(rangeStart, rangeEnd, reasonDraft);
  };

  const handleConfirmWithCancel = () => {
    if (!pendingAction) return;
    pendingAction.conflicts.forEach((b) => {
      onUpdateBookingStatus(b.id, 'Cancelado');
    });

    if (pendingAction.kind === 'single') {
      applySingleBlockEntries(
        pendingAction.mode,
        pendingAction.date,
        pendingAction.slots,
        pendingAction.reason
      );
      setNotifyQueue({
        isRange: false,
        dateLabel: formatShortDayMonth(pendingAction.date),
        dateIso: pendingAction.date,
        clients: pendingAction.conflicts,
      });
    } else {
      applyRangeBlockEntries(
        pendingAction.startDate,
        pendingAction.endDate,
        pendingAction.reason
      );
      setNotifyQueue({
        isRange: true,
        dateLabel: `${formatShortDayMonth(pendingAction.startDate)} até ${formatShortDayMonth(pendingAction.endDate)}`,
        rangeStart: pendingAction.startDate,
        rangeEnd: pendingAction.endDate,
        clients: pendingAction.conflicts,
      });
    }
    setPendingAction(null);
  };

  const handleBlockOnlyFree = () => {
    if (!pendingAction) return;
    if (pendingAction.kind === 'single') {
      applySingleBlockEntries(
        pendingAction.mode,
        pendingAction.date,
        pendingAction.slots,
        pendingAction.reason
      );
    } else {
      const conflictDates = new Set(pendingAction.conflicts.map((b) => b.date));
      applyRangeBlockEntries(
        pendingAction.startDate,
        pendingAction.endDate,
        pendingAction.reason,
        conflictDates
      );
    }
    setPendingAction(null);
  };

  const handleCalendarDayClick = (iso: string) => {
    setFeedback('');
    if (scopeMode === 'single') {
      setSelectedDate(iso);
      setSelectedSlots([]);
      return;
    }

    if (pickingRangeEdge === 'start') {
      setRangeStart(iso);
      if (iso > rangeEnd) {
        setRangeEnd(iso);
      }
      setPickingRangeEdge('end');
    } else {
      if (iso < rangeStart) {
        setRangeStart(iso);
        setRangeEnd(rangeStart);
      } else {
        setRangeEnd(iso);
      }
      setPickingRangeEdge('start');
    }
  };

  // Group blocked entries cleanly for the "Dias Bloqueados" list
  const groupedBlocks = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        isRange: boolean;
        startDate: string;
        endDate: string;
        date: string;
        isFullDay: boolean;
        times: string[];
        reason: string;
        ids: string[];
        daysCount: number;
        totalRangeDays: number;
      }
    >();

    [...blockedEntries]
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '')
      )
      .forEach((entry) => {
        if (!entry.time && entry.groupId) {
          const key = `group-${entry.groupId}`;
          const existing = groups.get(key);
          if (existing) {
            if (entry.date < existing.startDate) existing.startDate = entry.date;
            if (entry.date > existing.endDate) existing.endDate = entry.date;
            existing.ids.push(entry.id);
            existing.daysCount += 1;
          } else {
            const origStart = entry.rangeStart || entry.date;
            const origEnd = entry.rangeEnd || entry.date;
            groups.set(key, {
              key,
              isRange: true,
              startDate: origStart,
              endDate: origEnd,
              date: origStart,
              isFullDay: true,
              times: [],
              reason: entry.reason,
              ids: [entry.id],
              daysCount: 1,
              totalRangeDays: countDaysInclusive(origStart, origEnd),
            });
          }
        } else if (!entry.time) {
          const key = `full-${entry.id}`;
          groups.set(key, {
            key,
            isRange: false,
            startDate: entry.date,
            endDate: entry.date,
            date: entry.date,
            isFullDay: true,
            times: [],
            reason: entry.reason,
            ids: [entry.id],
            daysCount: 1,
            totalRangeDays: 1,
          });
        } else {
          const key = `slots-${entry.date}-${entry.reason}`;
          const existing = groups.get(key);
          if (existing) {
            existing.times.push(entry.time);
            existing.ids.push(entry.id);
          } else {
            groups.set(key, {
              key,
              isRange: false,
              startDate: entry.date,
              endDate: entry.date,
              date: entry.date,
              isFullDay: false,
              times: [entry.time],
              reason: entry.reason,
              ids: [entry.id],
              daysCount: 1,
              totalRangeDays: 1,
            });
          }
        }
      });

    return Array.from(groups.values()).sort((a, b) =>
      a.startDate.localeCompare(b.startDate)
    );
  }, [blockedEntries]);

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="font-display text-lg font-bold text-white tracking-[0.04em]">
          Minha Agenda · Bloquear
        </h2>
        <p className="text-xs text-[#A1A1AA]">
          Bloqueie 1 dia ou vários dias seguidos de uma vez só.
        </p>
      </div>

      {/* Top Scope Selector */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setScopeMode('single');
            setFeedback('');
          }}
          className={`h-11 rounded-[12px] border text-xs font-bold tracking-[0.04em] transition-colors cursor-pointer ${
            scopeMode === 'single'
              ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
              : 'bg-[#1C1C1E] border-[#2A2A2E] text-[#C9A86A] hover:border-[#C9A86A]/60'
          }`}
        >
          Bloquear 1 dia
        </button>
        <button
          type="button"
          onClick={() => {
            setScopeMode('range');
            setPickingRangeEdge('start');
            setFeedback('');
          }}
          className={`h-11 rounded-[12px] border text-xs font-bold tracking-[0.04em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            scopeMode === 'range'
              ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
              : 'bg-[#1C1C1E] border-[#2A2A2E] text-[#C9A86A] hover:border-[#C9A86A]/60'
          }`}
        >
          <CalendarRange className="w-4 h-4 shrink-0" />
          Bloquear vários dias
        </button>
      </div>

      {/* Range Controls (shown when Bloquear vários dias is selected) */}
      {scopeMode === 'range' && (
        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="block-range-start"
                className="block text-xs font-medium text-[#E4E4E7]"
              >
                Do dia:
              </label>
              <input
                id="block-range-start"
                type="date"
                value={rangeStart}
                onChange={(e) => {
                  const val = e.target.value;
                  setRangeStart(val);
                  if (val && (!rangeEnd || rangeEnd < val)) {
                    setRangeEnd(val);
                  }
                  setFeedback('');
                  if (val) {
                    const [y, m] = val.split('-').map(Number);
                    if (y && m) {
                      setCalYear(y);
                      setCalMonth(m - 1);
                    }
                  }
                }}
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-[#C9A86A] [color-scheme:dark]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="block-range-end"
                className="block text-xs font-medium text-[#E4E4E7]"
              >
                Até o dia:
              </label>
              <input
                id="block-range-end"
                type="date"
                min={rangeStart || undefined}
                value={rangeEnd}
                onChange={(e) => {
                  setRangeEnd(e.target.value);
                  setFeedback('');
                }}
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-[#C9A86A] [color-scheme:dark]"
              />
            </div>
          </div>

          <div
            role="status"
            className={`rounded-[10px] px-3.5 py-2.5 border text-xs font-medium tabular-nums ${
              rangeIsInvalid || rangeTooLong
                ? 'bg-red-950/35 border-red-500/40 text-red-300'
                : 'bg-[#141414] border-[#C9A86A]/45 text-[#E4E4E7]'
            }`}
          >
            {rangeIsInvalid ? (
              'A data final precisa ser igual ou depois da data inicial.'
            ) : rangeTooLong ? (
              'Escolha um período de no máximo 180 dias por vez.'
            ) : rangeDayCount === 1 ? (
              <>
                Você vai bloquear{' '}
                <span className="text-[#C9A86A] font-bold">1 dia</span>:{' '}
                {formatShortDayMonth(rangeStart)}
              </>
            ) : (
              <>
                Você vai bloquear{' '}
                <span className="text-[#C9A86A] font-bold">
                  {rangeDayCount} dias
                </span>
                : {formatShortDayMonth(rangeStart)} até{' '}
                {formatShortDayMonth(rangeEnd)}
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="block-range-reason-input"
              className="block text-xs text-[#A1A1AA]"
            >
              Motivo (opcional)
            </label>
            <input
              id="block-range-reason-input"
              type="text"
              value={reasonDraft}
              onChange={(e) => setReasonDraft(e.target.value)}
              placeholder="Ex: Vou viajar, Férias, Folga..."
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2E] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#C9A86A]"
            />
          </div>

          <button
            type="button"
            disabled={rangeIsInvalid || rangeTooLong}
            onClick={handleRequestRangeBlock}
            className="w-full h-[52px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed text-[#121212] font-display text-xs font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Ban className="w-4 h-4" />
            {rangeIsInvalid
              ? 'Confirmar bloqueio'
              : `Confirmar bloqueio de ${rangeDayCount} ${
                  rangeDayCount === 1 ? 'dia' : 'dias'
                }`}
          </button>

          {feedback && (
            <p role="status" className="text-xs text-emerald-400 text-center font-medium">
              {feedback}
            </p>
          )}
        </div>
      )}

      {/* Calendar */}
      <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Mês anterior"
            className="w-9 h-9 rounded-[10px] border border-[#2A2A2E] bg-[#141414] flex items-center justify-center text-[#C9A86A] hover:border-[#C9A86A]/60 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-sm font-bold tracking-[0.08em] text-[#C9A86A] uppercase">
            {MONTH_NAMES_UPPER[calMonth]} {calYear}
          </span>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Próximo mês"
            className="w-9 h-9 rounded-[10px] border border-[#2A2A2E] bg-[#141414] flex items-center justify-center text-[#C9A86A] hover:border-[#C9A86A]/60 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {scopeMode === 'range' && (
          <p className="text-[11px] text-[#A1A1AA] text-center">
            {pickingRangeEdge === 'start'
              ? 'Toque no primeiro dia do período ou use os campos acima.'
              : 'Agora toque no último dia do período.'}
          </p>
        )}

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {monthGrid.map((cell, idx) => {
            if (!cell.iso || !cell.inMonth) return <div key={`empty-${idx}`} />;
            const isSingleSelected =
              scopeMode === 'single' && cell.iso === selectedDate;
            const isRangeEdge =
              scopeMode === 'range' &&
              !rangeIsInvalid &&
              (cell.iso === rangeStart || cell.iso === rangeEnd);
            const isInRange =
              scopeMode === 'range' &&
              !rangeIsInvalid &&
              cell.iso > rangeStart &&
              cell.iso < rangeEnd;
            const fullBlock = isDateFullyBlocked(cell.iso, blockedEntries);
            const hasSlotBlock = blockedEntries.some(
              (e) => e.date === cell.iso && Boolean(e.time)
            );
            const hasBookings = bookings.some(
              (b) => b.date === cell.iso && b.status !== 'Cancelado'
            );

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => handleCalendarDayClick(cell.iso)}
                className={`h-11 rounded-[10px] border text-sm font-medium tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  isSingleSelected || isRangeEdge
                    ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212] font-bold'
                    : isInRange
                      ? 'bg-[#C9A86A]/25 border-[#C9A86A]/60 text-white font-semibold'
                      : fullBlock
                        ? 'bg-[#141414] border-red-500/40 text-red-300'
                        : 'bg-[#141414] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60'
                }`}
              >
                <span>{cell.dayNumber}</span>
                <span className="flex items-center gap-0.5 h-1.5">
                  {hasBookings && !isSingleSelected && !isRangeEdge && (
                    <span className="w-1 h-1 rounded-full bg-emerald-400" />
                  )}
                  {(fullBlock || hasSlotBlock) &&
                    !isSingleSelected &&
                    !isRangeEdge && (
                      <span className="w-1 h-1 rounded-full bg-red-400" />
                    )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-Day Controls (existing flow kept intact) */}
      {scopeMode === 'single' && (
        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white tabular-nums">
              Data selecionada:{' '}
              <span className="text-[#C9A86A]">
                {formatShortDayMonth(selectedDate)}
              </span>
            </p>
            <span className="text-[11px] text-[#A1A1AA]">
              {formatDateBR(selectedDate)}
            </span>
          </div>

          {/* Mode Switch */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setBlockMode('full')}
              className={`h-11 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer ${
                blockMode === 'full'
                  ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
                  : 'bg-[#141414] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60'
              }`}
            >
              Fechar o dia todo
            </button>
            <button
              type="button"
              onClick={() => setBlockMode('slots')}
              className={`h-11 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer ${
                blockMode === 'slots'
                  ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
                  : 'bg-[#141414] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60'
              }`}
            >
              Só alguns horários
            </button>
          </div>

          {blockMode === 'slots' && (
            <div className="space-y-2">
              <p className="text-xs text-[#A1A1AA]">
                Toque nos horários que deseja bloquear:
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {dynamicTimeSlots.map((slot) => {
                  const picked = selectedSlots.includes(slot);
                  const alreadyBlocked = blockedEntries.some(
                    (e) => e.date === selectedDate && e.time === slot
                  );
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={alreadyBlocked}
                      onClick={() => toggleSlot(slot)}
                      className={`h-10 rounded-[10px] border text-xs font-semibold tabular-nums transition-colors ${
                        alreadyBlocked
                          ? 'bg-[#141414] border-[#222222] text-[#71717A] line-through cursor-not-allowed'
                          : picked
                            ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212] cursor-pointer'
                            : 'bg-[#141414] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60 cursor-pointer'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="block-reason-input"
              className="block text-xs text-[#A1A1AA]"
            >
              Motivo (opcional)
            </label>
            <input
              id="block-reason-input"
              type="text"
              value={reasonDraft}
              onChange={(e) => setReasonDraft(e.target.value)}
              placeholder="Ex: Vou viajar, Folga, Médico..."
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2E] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#C9A86A]"
            />
          </div>

          <button
            type="button"
            onClick={() => handleRequestSingleBlock(blockMode)}
            className="w-full h-[50px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] font-display text-xs font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Ban className="w-4 h-4" />
            {blockMode === 'full'
              ? 'Confirmar bloqueio'
              : `Bloquear esses horários${
                  selectedSlots.length > 0 ? ` (${selectedSlots.length})` : ''
                }`}
          </button>

          {feedback && (
            <p role="status" className="text-xs text-emerald-400 text-center font-medium">
              {feedback}
            </p>
          )}
        </div>
      )}

      {/* Affected Clients WhatsApp Queue */}
      {notifyQueue && (
        <div className="rounded-[12px] bg-[#1F1C16] border border-[#C9A86A] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#C9A86A]">
              Avisar clientes canceladas ({notifyQueue.clients.length})
            </p>
            <button
              type="button"
              onClick={() => setNotifyQueue(null)}
              className="text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Fechar
            </button>
          </div>
          <div className="space-y-2">
            {notifyQueue.clients.map((b) => {
              const msg = notifyQueue.isRange && notifyQueue.rangeStart && notifyQueue.rangeEnd
                ? `Oi, a DK precisou fechar a agenda de ${formatShortDayMonth(
                    notifyQueue.rangeStart
                  )} até ${formatShortDayMonth(
                    notifyQueue.rangeEnd
                  )}. Quer reagendar?`
                : `Oi ${b.clientName.split(' ')[0]}, a DK precisou fechar a agenda no dia ${
                    (notifyQueue.dateIso ?? '').split('-')[2] ?? notifyQueue.dateLabel
                  }. Quer reagendar?`;
              const url = `https://wa.me/${formatWaPhone(b.whatsapp)}?text=${encodeURIComponent(msg)}`;
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-[10px] bg-[#141414] border border-[#2A2A2E] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {b.clientName} · {formatShortDayMonth(b.date)} às {b.time}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA] truncate">
                      {b.serviceName}
                    </p>
                  </div>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-3 rounded-[8px] bg-[#C9A86A] text-[#121212] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Enviar
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List: Dias Bloqueados */}
      <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 sm:p-5 space-y-3">
        <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-white">
          Dias Bloqueados ({groupedBlocks.length})
        </h3>
        {groupedBlocks.length === 0 ? (
          <p className="text-xs text-[#A1A1AA]">
            Nenhum dia ou horário bloqueado no momento.
          </p>
        ) : (
          <div className="divide-y divide-[#2A2A2E]">
            {groupedBlocks.map((group) => (
              <div
                key={group.key}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-sm text-white tabular-nums min-w-0">
                  {group.isRange ? (
                    <>
                      <span className="font-semibold text-[#C9A86A]">
                        {formatShortDayMonth(group.startDate)} até{' '}
                        {formatShortDayMonth(group.endDate)}
                      </span>{' '}
                      -{' '}
                      <span>
                        {group.daysCount}{' '}
                        {group.daysCount === 1 ? 'dia' : 'dias'}
                        {group.daysCount < group.totalRangeDays ? ' livres' : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-[#C9A86A]">
                        {formatShortDayMonth(group.date)}
                      </span>{' '}
                      -{' '}
                      <span>
                        {group.isFullDay
                          ? 'Dia todo'
                          : group.times.length > 1
                            ? `${group.times.slice(0, -1).join(', ')} e ${
                                group.times[group.times.length - 1]
                              }`
                            : group.times[0]}
                      </span>
                    </>
                  )}
                  {group.reason && (
                    <span className="text-[#A1A1AA]"> - {group.reason}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    group.ids.forEach((id) => onRemoveBlock(id));
                    setFeedback(
                      group.isRange
                        ? `Período desbloqueado: ${formatShortDayMonth(
                            group.startDate
                          )} até ${formatShortDayMonth(group.endDate)}.`
                        : `Desbloqueado: ${formatShortDayMonth(group.date)}.`
                    );
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[#C9A86A]/60 hover:bg-[#C9A86A] hover:text-[#121212] text-[#C9A86A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {group.isRange ? 'Desbloquear tudo' : 'Desbloquear'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Conflict Confirmation Modal */}
      {pendingAction && (
        <ModalSheet
          title="Agendamentos existentes"
          titleId="block-conflict-title"
          maxWidth="md"
          onClose={() => setPendingAction(null)}
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[10px] bg-amber-950/35 border border-amber-500/40 p-3.5">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <p className="text-sm text-white leading-relaxed">
                Você já tem{' '}
                <span className="font-bold text-[#C9A86A]">
                  {pendingAction.conflicts.length}
                </span>{' '}
                {pendingAction.conflicts.length === 1
                  ? 'agendamento'
                  : 'agendamentos'}{' '}
                {pendingAction.kind === 'range'
                  ? `entre ${formatShortDayMonth(
                      pendingAction.startDate
                    )} e ${formatShortDayMonth(pendingAction.endDate)}`
                  : 'nesse dia'}
                . Quer cancelar e avisar as clientes?
              </p>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {pendingAction.conflicts.map((b) => (
                <div
                  key={b.id}
                  className="px-3 py-2 rounded-[8px] bg-[#141414] border border-[#2A2A2E] text-xs text-[#E4E4E7] flex justify-between gap-2"
                >
                  <span className="font-medium truncate">{b.clientName}</span>
                  <span className="text-[#C9A86A] tabular-nums shrink-0">
                    {formatShortDayMonth(b.date)} · {b.time}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleConfirmWithCancel}
                className="h-11 rounded-[10px] bg-[#C9A86A] text-[#121212] text-xs font-bold uppercase tracking-[0.06em] cursor-pointer"
              >
                {pendingAction.kind === 'range'
                  ? 'Sim, avisar todas'
                  : 'Sim, avisar'}
              </button>
              <button
                type="button"
                onClick={handleBlockOnlyFree}
                className="h-11 rounded-[10px] border border-[#3A3A3E] hover:border-white text-white text-xs font-semibold cursor-pointer"
              >
                {pendingAction.kind === 'range'
                  ? 'Não, só bloquear os dias livres'
                  : 'Não, só bloquear os livres'}
              </button>
            </div>
          </div>
        </ModalSheet>
      )}
    </section>
  );
};
