import React from 'react';
import { Award, Check } from 'lucide-react';
import { ClientRecord } from '../types';
import {
  getClientLoyaltyCount,
  LOYALTY_DISCOUNT_PERCENT,
  LOYALTY_TARGET,
} from '../utils/storage';

interface LoyaltyCardProps {
  client?: ClientRecord | null;
  clients: ClientRecord[];
  target?: number;
  discountPercent?: number;
  onSelectClientName?: (name: string) => void;
  onUseLoyaltyDiscount: (clientId: string) => void;
}

export const LoyaltyCard: React.FC<LoyaltyCardProps> = ({
  client,
  clients,
  target = LOYALTY_TARGET,
  discountPercent = LOYALTY_DISCOUNT_PERCENT,
  onSelectClientName,
  onUseLoyaltyDiscount,
}) => {
  const safeTarget = Math.max(1, target);
  const count = Math.min(safeTarget, getClientLoyaltyCount(client));
  const remaining = Math.max(0, safeTarget - count);
  const unlocked = getClientLoyaltyCount(client) >= safeTarget && Boolean(client);

  return (
    <section className="card-noir p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-[0.2em] uppercase text-dk-accent font-semibold flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" strokeWidth={1.8} />
            Cartão Fidelidade
          </p>
          <p className="text-sm text-white font-medium mt-1.5 leading-snug">
            {unlocked
              ? `Você completou ${safeTarget} de ${safeTarget} tranças!`
              : `Você já fez ${count} de ${safeTarget} tranças - faltam ${remaining} para ganhar ${discountPercent}% OFF`}
          </p>
        </div>
        <span className="font-display text-sm font-bold text-dk-accent tabular-nums shrink-0">
          {count}/{safeTarget}
        </span>
      </div>

      {/* Seals */}
      <div className="grid grid-cols-5 gap-2.5 pt-1" aria-label={`Fidelidade ${count} de ${safeTarget}`}>
        {Array.from({ length: safeTarget }).map((_, idx) => {
          const filled = idx < count;
          return (
            <div
              key={idx}
              className={`aspect-square max-h-14 w-full rounded-full flex items-center justify-center transition-all ${
                filled
                  ? 'bg-dk-accent text-[#0F0F0F]'
                  : 'bg-[#141414] border border-dashed border-[#3A3A3A] text-[#5A5A5A]'
              }`}
            >
              {filled ? (
                <Check className="w-4 h-4" strokeWidth={2.6} />
              ) : (
                <span className="text-xs font-medium tabular-nums">{idx + 1}</span>
              )}
            </div>
          );
        })}
      </div>

      {unlocked && client ? (
        <div className="pt-3 border-t border-[#2A2A2A] space-y-3">
          <div className="rounded-[10px] bg-[#141414] border border-dk-accent px-3.5 py-2.5 text-center">
            <p className="text-xs font-semibold text-white">
              Você ganhou {discountPercent}% OFF na próxima!
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUseLoyaltyDiscount(client.id)}
            className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 active:scale-[0.98] text-[#0F0F0F] font-display text-xs font-bold tracking-[0.1em] uppercase transition-colors cursor-pointer"
          >
            Usar meu desconto
          </button>
        </div>
      ) : (
        onSelectClientName && clients.length > 0 && (
          <div className="pt-2 border-t border-[#262626] flex items-center justify-between gap-3">
            <label htmlFor="loyalty-client-select" className="text-[11px] text-[#8A8A8A] shrink-0">
              Ver meu cartão:
            </label>
            <select
              id="loyalty-client-select"
              value={client?.name ?? ''}
              onChange={(e) => onSelectClientName(e.target.value)}
              className="h-9 px-2.5 rounded-[8px] bg-[#141414] border border-[#2A2A2A] text-white text-xs max-w-[65%] focus:outline-none focus:border-dk-accent"
            >
              <option value="">Selecionar cliente</option>
              {clients.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({Math.min(safeTarget, getClientLoyaltyCount(c))}/{safeTarget})
                </option>
              ))}
            </select>
          </div>
        )
      )}

      <p className="text-[11px] text-[#7A7A7A] font-light">
        A cada {safeTarget} tranças concluídas, a {safeTarget + 1}ª ganha {discountPercent}% de desconto.
      </p>
    </section>
  );
};

