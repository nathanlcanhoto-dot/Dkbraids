import React, { useMemo, useState } from 'react';
import { MessageCircle, RotateCcw } from 'lucide-react';
import { AppSettings, BlockedEntry, Booking, ClientRecord } from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  buildReturnWhatsAppUrl,
  computeReturnEntries,
  findNextFreeSlot,
  formatDateBR,
} from '../../utils/storage';

interface AdminReturnsTabProps {
  clients: ClientRecord[];
  bookings: Booking[];
  blockedEntries: BlockedEntry[];
  settings?: AppSettings;
  onGoToClientsInactive?: () => void;
}

type ReturnFilter = 'semana' | 'atrasadas' | 'todas';

export const AdminReturnsTab: React.FC<AdminReturnsTabProps> = ({
  clients,
  bookings,
  blockedEntries,
  settings = DEFAULT_APP_SETTINGS,
  onGoToClientsInactive,
}) => {
  const [filter, setFilter] = useState<ReturnFilter>('semana');

  const entries = useMemo(
    () =>
      computeReturnEntries({
        clients,
        bookings,
        returnDaysConfig: settings.returnDays,
      }),
    [clients, bookings, settings.returnDays]
  );

  const dueThisWeekCount = entries.filter(
    (e) => e.daysRemaining <= 7 && e.daysRemaining >= 0
  ).length;
  const overdueCount = entries.filter((e) => e.status === 'Atrasada').length;
  const movedToReactivationCount = entries.filter(
    (e) => e.shouldMoveToReactivation
  ).length;

  const filtered = useMemo(() => {
    if (filter === 'semana') {
      return entries.filter((e) => e.daysRemaining <= 7 && e.daysRemaining >= -9);
    }
    if (filter === 'atrasadas') {
      return entries.filter((e) => e.status === 'Atrasada');
    }
    return entries;
  }, [entries, filter]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
            Retornos por Validade
          </h2>
          <p className="text-[11px] text-[#8A8A8A] mt-0.5">
            Box Braids {settings.returnDays.boxBraids}d · Nagô {settings.returnDays.nago}d · Crochet {settings.returnDays.crochet}d · Twist {settings.returnDays.twist}d · Fulani {settings.returnDays.fulani}d · Infantil {settings.returnDays.infantil}d
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2A]">
          {(
            [
              { id: 'semana', label: `Vencendo essa semana (${dueThisWeekCount})` },
              { id: 'atrasadas', label: `Atrasadas (${overdueCount})` },
              { id: 'todas', label: `Todas (${entries.length})` },
            ] as Array<{ id: ReturnFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`h-8 px-3 rounded-[8px] text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                filter === opt.id
                  ? 'bg-dk-accent text-[#0F0F0F] font-bold'
                  : 'text-[#A8A8A8] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {movedToReactivationCount > 0 && onGoToClientsInactive && (
        <div className="card-noir px-4 py-3 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-amber-300">
            {movedToReactivationCount}{' '}
            {movedToReactivationCount === 1
              ? 'cliente passou de 10 dias atrasada e foi enviada para Reativação (Automação 7).'
              : 'clientes passaram de 10 dias atrasadas e foram enviadas para Reativação (Automação 7).'}
          </span>
          <button
            type="button"
            onClick={onGoToClientsInactive}
            className="text-dk-accent font-semibold underline cursor-pointer"
          >
            Ver em Clientes
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="card-noir p-8 text-center space-y-2">
          <RotateCcw className="w-6 h-6 text-dk-accent opacity-70 mx-auto" strokeWidth={1.3} />
          <p className="text-xs text-[#A8A8A8]">
            Nenhuma cliente neste filtro de retorno no momento.
          </p>
        </div>
      ) : (
        <div className="card-noir divide-y divide-[#262626] overflow-hidden">
          {filtered.map((entry) => {
            const nextSlot = findNextFreeSlot({
              bookings,
              blockedEntries,
              serviceDuration: entry.serviceDuration,
            });
            const waUrl = buildReturnWhatsAppUrl({
              clientName: entry.clientName,
              whatsapp: entry.whatsapp,
              serviceName: entry.serviceName,
              daysElapsed: entry.daysElapsed,
              nextDayLabel: nextSlot.dateLabel,
              nextTime: nextSlot.time,
              template: settings.templates.returnMsg,
            });

            const statusClasses =
              entry.status === 'Atrasada'
                ? 'bg-red-950/70 border-red-500/40 text-red-300'
                : entry.status === 'Vence em 3 dias'
                  ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300';

            return (
              <div
                key={entry.clientKey}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-sm font-semibold text-white">
                      {entry.clientName}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-medium uppercase ${statusClasses}`}
                    >
                      {entry.status}
                    </span>
                    {entry.shouldMoveToReactivation && (
                      <span className="px-2 py-0.5 rounded bg-[#262626] text-[10px] text-[#C6A15B] uppercase">
                        Reativação
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A8A8A8]">
                    Última: <span className="text-white">{entry.serviceName}</span> ({entry.cycleDays} dias) · Fez em{' '}
                    <span className="tabular-nums">{formatDateBR(entry.lastDate)}</span>
                  </p>
                  <p className="text-[11px] text-[#8A8A8A] tabular-nums">
                    Retorno previsto: {formatDateBR(entry.expectedReturnDate)} ·{' '}
                    {entry.daysRemaining >= 0
                      ? `Faltam ${entry.daysRemaining} ${entry.daysRemaining === 1 ? 'dia' : 'dias'}`
                      : `Atrasada há ${Math.abs(entry.daysRemaining)} ${Math.abs(entry.daysRemaining) === 1 ? 'dia' : 'dias'}`}
                  </p>
                </div>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" strokeWidth={2} />
                  Chamar para retocar
                </a>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
