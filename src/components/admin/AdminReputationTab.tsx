import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Instagram,
  ShieldAlert,
  Star,
} from 'lucide-react';
import { ReviewRecord } from '../../types';
import {
  buildInstagramReviewCaption,
  formatDateBR,
  getPublicReviewsAverage,
} from '../../utils/storage';

interface AdminReputationTabProps {
  reviews: ReviewRecord[];
  onToggleReviewResolved: (reviewId: string) => void;
}

export const AdminReputationTab: React.FC<AdminReputationTabProps> = ({
  reviews,
  onToggleReviewResolved,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const publicReviews = reviews
    .filter((r) => r.isPublic && r.rating >= 3)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const privateAlerts = reviews
    .filter((r) => !r.isPublic || r.rating < 3)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const neutralAlerts = publicReviews.filter((r) => r.rating === 3);
  const unresolvedPrivate = privateAlerts.filter((r) => !r.resolved).length;
  const resolvedPrivate = privateAlerts.filter((r) => r.resolved).length;

  const { average, count: publicCount } = getPublicReviewsAverage(reviews);

  const handleCopyInstagram = async (review: ReviewRecord) => {
    const caption = buildInstagramReviewCaption(review);
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      // Clipboard fallback silently handled
    }
    setCopiedId(review.id);
    window.setTimeout(() => setCopiedId(null), 2200);
  };

  return (
    <section className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="card-noir p-4">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#A8A8A8]">
            Média pública (3 a 5 ★)
          </p>
          <p className="font-display text-2xl font-bold text-[#C6A15B] mt-1 tabular-nums flex items-center gap-1.5">
            {average.toFixed(1)}
            <span className="text-sm text-[#A8A8A8] font-normal">de 5.0</span>
          </p>
        </div>

        <div className="card-noir p-4">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#A8A8A8]">
            Avaliações públicas
          </p>
          <p className="font-display text-2xl font-bold text-white mt-1 tabular-nums">
            {publicCount}
          </p>
        </div>

        <div className="card-noir p-4 col-span-2 md:col-span-1">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#A8A8A8]">
            Alertas privados
          </p>
          <p className="font-display text-lg font-bold text-white mt-1.5 tabular-nums">
            <span className={unresolvedPrivate > 0 ? 'text-red-400' : 'text-emerald-400'}>
              {unresolvedPrivate} pendentes
            </span>{' '}
            <span className="text-xs font-normal text-[#8A8A8A]">
              · {resolvedPrivate} resolvidos
            </span>
          </p>
        </div>
      </div>

      {/* Private Alerts (1-2 stars — NEVER public, NOT in average) */}
      {privateAlerts.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-red-400 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            Alertas Privados (1 ou 2 estrelas)
          </h3>
          <div className="space-y-2.5">
            {privateAlerts.map((rev) => (
              <div
                key={rev.id}
                className="rounded-[12px] bg-red-950/35 border border-red-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-red-200 font-medium leading-relaxed">
                    🔴 Atenção privada: {rev.clientName} avaliou com {rev.rating}{' '}
                    {rev.rating === 1 ? 'estrela' : 'estrelas'} -{' '}
                    {rev.comment || 'Sem comentário'}. Resolver em particular antes de qualquer coisa.
                  </p>
                  <p className="text-[11px] text-red-300/70 tabular-nums">
                    {rev.serviceName} · {formatDateBR(rev.createdAt.slice(0, 10))} · Não conta na média pública
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleReviewResolved(rev.id)}
                  className={`h-8 px-3 rounded-[8px] border text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                    rev.resolved
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'border-red-400/60 text-red-200 hover:bg-red-500/20'
                  }`}
                >
                  {rev.resolved ? 'Resolvido' : 'Marcar resolvido'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-star neutral notices */}
      {neutralAlerts.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="font-display text-xs font-bold tracking-[0.14em] uppercase text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Clientes Neutras (3 estrelas)
          </h3>
          {neutralAlerts.map((rev) => (
            <div
              key={rev.id}
              className="rounded-[12px] bg-amber-950/30 border border-amber-500/35 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-amber-200">
                ⚠️ Cliente neutra: {rev.clientName} -{' '}
                {rev.comment || 'Ver comentário'}
              </span>
              <button
                type="button"
                onClick={() => onToggleReviewResolved(rev.id)}
                className="text-[11px] text-[#C6A15B] font-semibold cursor-pointer"
              >
                {rev.resolved ? 'Acompanhada ✓' : 'Marcar vista'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Public Reviews (3, 4 and 5 stars) */}
      <div className="space-y-3">
        <h3 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
          Avaliações Públicas ({publicReviews.length})
        </h3>
        {publicReviews.length === 0 ? (
          <div className="card-noir p-8 text-center text-xs text-[#A8A8A8]">
            Nenhuma avaliação pública registrada ainda. O pedido aparece para a cliente 2h após concluir o atendimento.
          </div>
        ) : (
          <div className="card-noir divide-y divide-[#262626] overflow-hidden">
            {publicReviews.map((rev) => (
              <div
                key={rev.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-white">
                      {rev.clientName}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#C6A15B]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-[#C6A15B]" />
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-[#A8A8A8]">
                    {rev.comment || 'Sem comentário adicional.'}
                  </p>
                  <p className="text-[11px] text-[#7A7A7A] tabular-nums">
                    {rev.serviceName} · {formatDateBR(rev.createdAt.slice(0, 10))}
                  </p>
                </div>

                {rev.rating === 5 && (
                  <button
                    type="button"
                    onClick={() => handleCopyInstagram(rev)}
                    className="h-9 px-3.5 rounded-[10px] border border-[#C6A15B]/60 hover:bg-[#C6A15B] hover:text-[#0F0F0F] text-[#C6A15B] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedId === rev.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Texto copiado
                      </>
                    ) : (
                      <>
                        <Instagram className="w-3.5 h-3.5" />
                        <Copy className="w-3 h-3" />
                        Postar no Instagram
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
