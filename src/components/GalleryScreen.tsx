import React, { useMemo, useState } from 'react';
import { ArrowRight, Images } from 'lucide-react';
import {
  GalleryAudienceFilter,
  GalleryFilterCategory,
  GalleryItem,
  Service,
} from '../types';
import {
  formatCurrency,
  GALLERY_FILTERS,
  getAudienceBadge,
  matchesCatalogGender,
} from '../utils/storage';

interface GalleryScreenProps {
  items: GalleryItem[];
  services: Service[];
  onSelectInspiration: (serviceId: string) => void;
}

export const GalleryScreen: React.FC<GalleryScreenProps> = ({
  items,
  services,
  onSelectInspiration,
}) => {
  const [audienceFilter, setAudienceFilter] = useState<GalleryAudienceFilter>('todos');
  const [activeCategory, setActiveCategory] = useState<GalleryFilterCategory>('Todas');

  // Strict consent filter: never expose unconsented photos or client names to clients
  const consentedItems = useMemo(
    () =>
      items
        .filter((item) => item.consentGranted)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [items]
  );

  const serviceMap = useMemo(() => {
    const map = new Map<string, Service>();
    services.forEach((s) => map.set(s.id, s));
    return map;
  }, [services]);

  const visibleItems = useMemo(() => {
    return consentedItems.filter((item) => {
      const effectiveAudience =
        item.audience ?? serviceMap.get(item.serviceId)?.audience ?? 'feminino';
      const matchesAudience =
        audienceFilter === 'todos' ||
        matchesCatalogGender(effectiveAudience, audienceFilter);
      const matchesCategory =
        activeCategory === 'Todas' || item.category === activeCategory;
      return matchesAudience && matchesCategory;
    });
  }, [consentedItems, audienceFilter, activeCategory, serviceMap]);

  return (
    <div className="px-5 md:px-0 py-6 md:py-10 space-y-6 max-w-4xl mx-auto animate-fade-in">
      <div>
        <h1 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-white uppercase">
          Galeria
        </h1>
        <p className="text-xs text-[#A8A8A8] mt-1 font-light">
          Inspirações reais feitas na DK Braids
        </p>
      </div>

      <div className="gold-rule" aria-hidden="true" />

      {/* Audience Filter: Feminino / Masculino / Todos */}
      <div className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#161616] border border-[#262626]">
        {(
          [
            { id: 'todos', label: 'Todos' },
            { id: 'feminino', label: 'Feminino' },
            { id: 'masculino', label: 'Masculino' },
          ] as Array<{ id: GalleryAudienceFilter; label: string }>
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setAudienceFilter(opt.id)}
            className={`h-9 px-4 rounded-[9px] text-xs font-semibold transition-colors cursor-pointer ${
              audienceFilter === opt.id
                ? 'bg-dk-accent text-[#0F0F0F]'
                : 'text-[#A8A8A8] hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Category Filter Row */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 md:mx-0 md:px-0">
        {GALLERY_FILTERS.map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`h-9 px-4 rounded-[10px] text-xs font-medium tracking-[0.04em] whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#C6A15B] border-[#C6A15B] text-[#0F0F0F] font-bold'
                  : 'bg-[#1A1A1A] border-[#2A2A2A] text-[#A8A8A8] hover:text-white hover:border-[#444444]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {visibleItems.length === 0 ? (
        <div className="card-noir p-10 text-center space-y-3">
          <Images className="w-7 h-7 text-[#C6A15B]/70 mx-auto" strokeWidth={1.3} />
          <p className="font-display text-sm font-semibold text-white">
            {activeCategory === 'Todas' && audienceFilter === 'todos'
              ? 'Nenhuma foto publicada ainda'
              : 'Nenhuma inspiração encontrada nesse filtro'}
          </p>
          <p className="text-xs text-[#A8A8A8] font-light max-w-xs mx-auto">
            Em breve novas tranças autorizadas pelas clientes aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.map((item) => {
            const relatedService = serviceMap.get(item.serviceId);
            const effectiveAudience =
              item.audience ?? relatedService?.audience ?? 'feminino';
            const badge = getAudienceBadge(effectiveAudience);
            return (
              <article
                key={item.id}
                className="card-noir overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/5] bg-[#141414] overflow-hidden relative">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-[8px] bg-[#0F0F0F]/80 backdrop-blur-sm border border-[#C6A15B]/35 text-[10px] font-medium tracking-[0.06em] uppercase text-[#C6A15B]">
                    {item.category}
                  </span>
                  <span
                    title={badge.title}
                    className={`absolute top-3 right-3 w-6 h-6 rounded-[6px] text-[10px] font-bold inline-flex items-center justify-center ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-sm font-semibold text-white tracking-[0.02em]">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="text-xs text-[#A8A8A8] font-light leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    )}
                    {relatedService && (
                      <p className="text-[11px] text-[#8A8A8A] pt-1">
                        {relatedService.name} ·{' '}
                        <span className="text-[#C6A15B] font-semibold tabular-nums">
                          {formatCurrency(relatedService.price)}
                        </span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectInspiration(item.serviceId)}
                    className="w-full h-11 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] active:scale-[0.98] text-[#0F0F0F] font-display text-xs font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Quero essa</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
