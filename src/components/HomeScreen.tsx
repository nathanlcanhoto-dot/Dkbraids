import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { DEFAULT_APP_SETTINGS, DEFAULT_PROFILE_PHOTO } from '../data/defaultSettings';
import { AppSettings, Service, ServiceCategory } from '../types';
import {
  CATEGORIES,
  formatCurrency,
  getAudienceBadge,
  loadFromStorage,
  MALE_CATEGORIES,
  matchesCatalogGender,
  saveToStorage,
  STORAGE_KEYS,
} from '../utils/storage';
import { DkLogo } from './DkLogo';
import { ServiceArtwork } from './ServiceArtwork';

type CatalogGenderTab = 'feminino' | 'masculino';

interface HomeScreenProps {
  services: Service[];
  settings?: AppSettings;
  featuredImage?: string;
  onBookService: (service: Service) => void;
  onQuickBook: () => void;
  onOpenAboutModal?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  services,
  settings = DEFAULT_APP_SETTINGS,
  featuredImage,
  onBookService,
  onQuickBook,
  onOpenAboutModal,
}) => {
  const [catalogGender, setCatalogGender] = useState<CatalogGenderTab>(() => {
    const saved = loadFromStorage<string>(STORAGE_KEYS.catalogGender, 'feminino');
    return saved === 'masculino' ? 'masculino' : 'feminino';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory>(
    catalogGender === 'masculino' ? 'Todos' : 'Todas'
  );
  const [heroError, setHeroError] = useState(false);
  const [profileImgError, setProfileImgError] = useState(false);
  const catalogRef = useRef<HTMLElement>(null);

  const profilePhotoSrc = !profileImgError
    ? settings.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO
    : DEFAULT_PROFILE_PHOTO;

  useEffect(() => {
    setProfileImgError(false);
  }, [settings.profilePhoto]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.catalogGender, catalogGender);
  }, [catalogGender]);

  const activeCategoryFilters =
    catalogGender === 'masculino' ? MALE_CATEGORIES : CATEGORIES;
  const allLabel: ServiceCategory =
    catalogGender === 'masculino' ? 'Todos' : 'Todas';

  const getCategoryLabel = (cat: ServiceCategory) =>
    cat === 'Todas' || cat === 'Todos'
      ? cat
      : settings.categoryLabels[cat]?.trim() || cat;

  const coverSrc = !heroError && featuredImage ? featuredImage : '';

  const handleSwitchGender = (next: CatalogGenderTab, scroll = false) => {
    setCatalogGender(next);
    setSelectedCategory(next === 'masculino' ? 'Todos' : 'Todas');
    if (scroll) {
      window.setTimeout(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((service) => {
      if (service.active === false) return false;
      if (!matchesCatalogGender(service.audience, catalogGender)) return false;
      const matchesCat =
        selectedCategory === 'Todas' ||
        selectedCategory === 'Todos' ||
        service.category === selectedCategory;
      const catLabel = getCategoryLabel(service.category).toLowerCase();
      const matchesQuery =
        !q ||
        service.name.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q) ||
        catLabel.includes(q);
      return matchesCat && matchesQuery;
    });
  }, [services, catalogGender, selectedCategory, searchQuery, settings.categoryLabels]);

  const maleCount = useMemo(
    () =>
      services.filter(
        (s) => s.active !== false && matchesCatalogGender(s.audience, 'masculino')
      ).length,
    [services]
  );

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Dark Matte Hero Card with DK's Official Circular Portrait */}
      <section className="relative overflow-hidden md:rounded-[16px] bg-[#121212] min-h-[400px] sm:min-h-[420px] flex items-center justify-center border-b border-[#2A2A2E] md:border">
        {coverSrc && (
          <img
            src={coverSrc}
            alt={settings.salonName}
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-20"
          />
        )}

        {/* Solid matte dark veil */}
        <div className="absolute inset-0 bg-[#121212]/78" />

        <div className="relative z-10 w-full max-w-md mx-auto px-6 py-12 text-center flex flex-col items-center">
          <button
            type="button"
            onClick={onOpenAboutModal}
            aria-label="Toque para conhecer a Drika"
            className="group flex flex-col items-center gap-2 mb-5 cursor-pointer focus-visible:outline-none"
          >
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border border-[#C9A86A] bg-[#1C1C1E] p-0.5 shrink-0 transition-transform group-hover:scale-[1.03] group-active:scale-[0.98]">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#121212]">
                <img
                  src={profilePhotoSrc}
                  alt={settings.salonName || 'DK Braids - by Drika'}
                  onError={() => {
                    if (!profileImgError) setProfileImgError(true);
                  }}
                  className="w-full h-full object-cover object-center scale-[1.02]"
                />
              </div>
            </div>
            <span className="text-[11px] text-[#A1A1AA] group-hover:text-white transition-colors">
              {settings.aboutHintText?.trim() || 'Toque para me conhecer 💖'}
            </span>
          </button>

          <DkLogo size="lg" stacked name={settings.homeTitle || settings.salonName} />

          {settings.slogan?.trim() && (
            <p className="mt-3 text-xs sm:text-[13px] text-[#E4E4E7] font-normal tracking-[0.04em]">
              {settings.slogan}
            </p>
          )}

          <p className="mt-2 text-[10px] sm:text-[11px] tracking-[0.34em] text-[#A8A8A8] font-light uppercase pl-[0.34em]">
            {settings.homeSubtitle}
          </p>

          <div className="w-12 gold-rule my-6" aria-hidden="true" />

          <div className="w-full space-y-3">
            <button
              type="button"
              onClick={onQuickBook}
              className="w-full h-[52px] rounded-[12px] bg-dk-accent hover:opacity-90 active:scale-[0.98] text-[#0F0F0F] font-display text-xs sm:text-sm font-bold tracking-[0.14em] uppercase transition-colors cursor-pointer"
            >
              {settings.homeCtaText || 'AGENDAR HORÁRIO'}
            </button>

            <button
              type="button"
              onClick={scrollToCatalog}
              className="w-full h-[52px] rounded-[12px] bg-transparent hover:bg-white/5 active:scale-[0.98] border border-white/80 text-white font-display text-xs sm:text-sm font-medium tracking-[0.14em] uppercase transition-colors cursor-pointer"
            >
              VER CATÁLOGO
            </button>
          </div>
        </div>
      </section>

      {/* Unified Como funciona + Sinal (50%) Card */}
      <section className="px-5 md:px-0">
        <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 space-y-1.5">
          <p className="text-[11px] text-[#C9A86A] font-medium">
            Como funciona
          </p>
          <p className="text-[13px] text-white leading-relaxed font-normal">
            {settings.homeHowItWorksText?.trim() ||
              `Escolha sua trança, dia e hora e confirme com sinal de ${settings.depositPercent}% via Pix. O restante é pago no dia.`}
          </p>
        </div>
      </section>

      {/* Serviços Section */}
      <section
        id="catalogo-servicos"
        ref={catalogRef}
        className="px-5 md:px-0 space-y-5 scroll-mt-24"
      >
        {/* Single clean pill selector (40px, #1C1C1E, #2A2A2E active, normal case 13px) */}
        <div
          role="tablist"
          aria-label="Público do catálogo"
          className="h-[40px] rounded-[20px] bg-[#1C1C1E] p-1 grid grid-cols-2 items-center"
        >
          <button
            type="button"
            role="tab"
            aria-selected={catalogGender === 'feminino'}
            onClick={() => handleSwitchGender('feminino')}
            className={`h-full rounded-[16px] text-[13px] font-normal transition-colors cursor-pointer ${
              catalogGender === 'feminino'
                ? 'bg-[#2A2A2E] text-white'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Feminino
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={catalogGender === 'masculino'}
            onClick={() => handleSwitchGender('masculino')}
            className={`h-full rounded-[16px] text-[13px] font-normal transition-colors cursor-pointer ${
              catalogGender === 'masculino'
                ? 'bg-[#2A2A2E] text-white'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Masculino
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-[14px] font-normal text-white">
              {catalogGender === 'masculino'
                ? 'Serviços masculinos'
                : 'Serviços femininos'}
            </h2>
            <span className="text-[11px] text-[#A1A1AA] tabular-nums sm:hidden">
              {filteredServices.length}{' '}
              {filteredServices.length === 1 ? 'modelo' : 'modelos'}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.4}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                catalogGender === 'masculino'
                  ? 'Buscar serviço masculino'
                  : 'Buscar serviço feminino'
              }
              aria-label="Buscar serviço"
              className="w-full h-11 pl-10 pr-9 rounded-[12px] bg-[#1A1A1A] border border-[#2A2A2A] text-white placeholder:text-[#A8A8A8] text-xs tracking-[0.04em] focus:outline-none focus:border-dk-accent transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#A8A8A8] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        {/* Underline Category Filter */}
        <div
          role="tablist"
          aria-label="Categorias de tranças"
          className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-[#242424] -mx-5 px-5 md:mx-0 md:px-0"
        >
          {activeCategoryFilters.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedCategory(category)}
                className={`pb-3 text-xs tracking-[0.1em] whitespace-nowrap shrink-0 border-b transition-colors cursor-pointer ${
                  isActive
                    ? 'text-dk-accent font-medium border-dk-accent'
                    : 'text-[#A8A8A8] font-light border-transparent hover:text-white'
                }`}
              >
                {getCategoryLabel(category)}
              </button>
            );
          })}
        </div>

        {/* Services List (#1A1A1A cards) */}
        {filteredServices.length === 0 ? (
          <div className="card-noir p-10 text-center space-y-3">
            <p className="font-display text-sm font-medium text-white">
              {catalogGender === 'masculino' && maleCount === 0
                ? 'Em breve serviços masculinos disponíveis'
                : 'Nenhum serviço encontrado'}
            </p>
            {catalogGender === 'masculino' && maleCount === 0 ? (
              <p className="text-xs text-[#A8A8A8] font-light">
                A DK ativa os modelos masculinos diretamente no painel.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory(allLabel);
                }}
                className="text-xs text-dk-accent underline underline-offset-4 hover:text-white cursor-pointer"
              >
                Ver todos os serviços
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredServices.map((service) => {
              const badge = getAudienceBadge(service.audience);
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => onBookService(service)}
                  className="w-full text-left bg-[#1C1C1E] hover:bg-[#232326] border border-[#2A2A2E] hover:border-[#C9A86A]/60 rounded-[16px] p-3.5 flex items-center gap-4 transition-colors cursor-pointer group"
                >
                  <div className="w-16 h-16 rounded-[10px] overflow-hidden shrink-0 bg-[#121212]">
                    <ServiceArtwork
                      name={service.name}
                      image={service.image}
                      artwork={service.artwork}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="font-display text-[14px] font-normal text-white truncate">
                        {service.name}
                      </h3>
                      {service.audience === 'unissex' && (
                        <span
                          title={badge.title}
                          className={`text-[9px] font-medium px-1.5 py-0.5 rounded-[5px] shrink-0 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A1A1AA] font-normal mt-1 tabular-nums">
                      {service.duration}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                    <span className="font-display text-[14px] font-medium text-[#C9A86A]">
                      {formatCurrency(service.price)}
                    </span>
                    <ChevronRight
                      className="w-4 h-4 text-white transition-transform group-hover:translate-x-0.5"
                      strokeWidth={1.5}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
