import React, { useMemo } from 'react';
import {
  Ban,
  CalendarDays,
  FlaskConical,
  Images,
  RotateCcw,
  Scissors,
  Star,
  Ticket,
} from 'lucide-react';
import { Booking } from '../../types';
import { getTodayIso } from '../../utils/storage';

export type AdminHomeTarget =
  | 'bloquear'
  | 'agenda'
  | 'retornos'
  | 'servicos'
  | 'galeria'
  | 'cupons'
  | 'reputacao'
  | 'testes';

interface AdminHomeTabProps {
  bookings: Booking[];
  onNavigateAdmin: (tab: AdminHomeTarget) => void;
}

export const AdminHomeTab: React.FC<AdminHomeTabProps> = ({
  bookings,
  onNavigateAdmin,
}) => {
  const todayIso = getTodayIso();

  const todayBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === todayIso && b.status !== 'Cancelado')
        .sort((a, b) => a.time.localeCompare(b.time)),
    [bookings, todayIso]
  );

  const firstBooking = todayBookings[0] ?? null;

  // Strictly 8 cards, 2 per row (4 rows), zero overlap with bottom bar [Hoje, Clientes, Início, Financeiro, Personalizar]
  const categoryCards: Array<{
    key: AdminHomeTarget;
    label: string;
    icon: React.FC<{ className?: string; strokeWidth?: number }>;
  }> = [
    { key: 'bloquear', label: 'Bloquear', icon: Ban },
    { key: 'agenda', label: 'Agenda', icon: CalendarDays },
    { key: 'retornos', label: 'Retorno', icon: RotateCcw },
    { key: 'servicos', label: 'Serviços', icon: Scissors },
    { key: 'galeria', label: 'Galeria', icon: Images },
    { key: 'cupons', label: 'Cupons', icon: Ticket },
    { key: 'reputacao', label: 'Reputação', icon: Star },
    { key: 'testes', label: 'Testes', icon: FlaskConical },
  ];

  return (
    <section className="space-y-5 animate-fade-in">
      {/* Clean greeting & today summary */}
      <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-5 space-y-1.5">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-[0.02em]">
          Olá, DK
        </h2>
        <p className="text-sm sm:text-base text-[#D4D4D8] tabular-nums">
          {todayBookings.length === 0 ? (
            'Hoje você não tem clientes agendadas.'
          ) : (
            <>
              Hoje você tem{' '}
              <span className="text-[#C9A86A] font-bold">
                {todayBookings.length}
              </span>{' '}
              {todayBookings.length === 1 ? 'cliente' : 'clientes'}
              {firstBooking ? ` · primeira às ${firstBooking.time}` : ''}
            </>
          )}
        </p>
      </div>

      {/* 8 Cards — strictly 2 per row, exact original Atalhos Rápidos format */}
      <div className="grid grid-cols-2 gap-3">
        {categoryCards.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigateAdmin(item.key)}
              className="min-h-[82px] rounded-[14px] bg-[#1C1C1E] border border-[#C9A86A]/45 hover:border-[#C9A86A] active:scale-[0.98] p-3.5 flex flex-col items-start justify-between gap-2 text-left transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-[9px] bg-[#141414] border border-[#2A2A2E] flex items-center justify-center">
                <Icon className="w-4 h-4 text-[#C9A86A]" strokeWidth={1.7} />
              </span>
              <span className="text-xs font-semibold text-white leading-snug">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
