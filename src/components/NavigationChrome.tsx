import React from 'react';
import {
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  DollarSign,
  Home,
  Images,
  Palette,
  User,
  Users,
} from 'lucide-react';
import { TabId } from '../types';
import { DkLogo } from './DkLogo';

export type AdminNavSection =
  | 'inicio'
  | 'hoje'
  | 'clientes'
  | 'financeiro'
  | 'personalizar';

interface NavigationProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  bookingCount: number;
  salonName?: string;
  isAdminAuthenticated?: boolean;
  activeAdminSection?: string;
  onOpenAdminSection?: (section: AdminNavSection) => void;
}

interface BarItem {
  key: string;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
  isCenter?: boolean;
  isActive: boolean;
  badgeCount?: number;
  onClick: () => void;
}

function buildNavItems(props: NavigationProps): BarItem[] {
  const {
    activeTab,
    onSelectTab,
    bookingCount,
    isAdminAuthenticated = false,
    activeAdminSection,
    onOpenAdminSection,
  } = props;

  // Strictly 5 tabs for DK (Admin): [ Hoje ] [ Clientes ] [ Início (center) ] [ Financeiro ] [ Personalizar ]
  if (isAdminAuthenticated && onOpenAdminSection) {
    return [
      {
        key: 'dk-hoje',
        label: 'Hoje',
        icon: CalendarCheck,
        isActive: activeTab === 'admin' && activeAdminSection === 'hoje',
        onClick: () => onOpenAdminSection('hoje'),
      },
      {
        key: 'dk-clientes',
        label: 'Clientes',
        icon: Users,
        isActive: activeTab === 'admin' && activeAdminSection === 'clientes',
        onClick: () => onOpenAdminSection('clientes'),
      },
      {
        key: 'dk-inicio',
        label: 'Início',
        icon: Home,
        isCenter: true,
        isActive: activeTab === 'admin' && activeAdminSection === 'inicio',
        onClick: () => onOpenAdminSection('inicio'),
      },
      {
        key: 'dk-financeiro',
        label: 'Financeiro',
        icon: DollarSign,
        isActive: activeTab === 'admin' && activeAdminSection === 'financeiro',
        onClick: () => onOpenAdminSection('financeiro'),
      },
      {
        key: 'dk-personalizar',
        label: 'Personalizar',
        icon: Palette,
        isActive: activeTab === 'admin' && activeAdminSection === 'personalizar',
        onClick: () => onOpenAdminSection('personalizar'),
      },
    ];
  }

  // Strictly 5 tabs for Client (untouched)
  return [
    {
      key: 'inicio',
      label: 'Início',
      icon: Home,
      isActive: activeTab === 'inicio',
      onClick: () => onSelectTab('inicio'),
    },
    {
      key: 'galeria',
      label: 'Galeria',
      icon: Images,
      isActive: activeTab === 'galeria',
      onClick: () => onSelectTab('galeria'),
    },
    {
      key: 'agendar',
      label: 'Agendar',
      icon: CalendarPlus,
      isCenter: true,
      isActive: activeTab === 'agendar',
      onClick: () => onSelectTab('agendar'),
    },
    {
      key: 'agendas',
      label: 'Agendas',
      icon: CalendarDays,
      isActive: activeTab === 'agendas',
      badgeCount: bookingCount,
      onClick: () => onSelectTab('agendas'),
    },
    {
      key: 'perfil',
      label: 'Perfil',
      icon: User,
      isActive: activeTab === 'perfil',
      onClick: () => onSelectTab('perfil'),
    },
  ];
}

export const DesktopTopBar: React.FC<NavigationProps> = (props) => {
  const { onSelectTab, salonName, isAdminAuthenticated, onOpenAdminSection } = props;
  const items = buildNavItems(props);
  const centerItem = items.find((i) => i.isCenter);

  return (
    <header className="hidden md:flex sticky top-0 z-40 h-16 bg-[#0F0F0F]/95 backdrop-blur-md border-b border-[#2A2A2E]">
      <div className="w-full max-w-5xl mx-auto px-6 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() =>
            isAdminAuthenticated && onOpenAdminSection
              ? onOpenAdminSection('inicio')
              : onSelectTab('inicio')
          }
          className="cursor-pointer focus-visible:outline-none rounded"
        >
          <DkLogo size="sm" name={salonName} />
        </button>

        <nav className="flex items-center gap-7" aria-label="Navegação principal">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`text-xs tracking-[0.12em] uppercase whitespace-nowrap shrink-0 py-1.5 transition-colors border-b cursor-pointer focus-visible:outline-none ${
                item.isActive
                  ? 'text-[#C9A86A] font-semibold border-[#C9A86A]'
                  : item.isCenter
                    ? 'text-[#C9A86A] font-medium border-transparent hover:opacity-85'
                    : 'text-[#A8A8A8] font-normal border-transparent hover:text-white'
              }`}
            >
              {item.badgeCount && item.badgeCount > 0
                ? `${item.label} (${item.badgeCount})`
                : item.label}
            </button>
          ))}
        </nav>

        {centerItem && (
          <button
            type="button"
            onClick={centerItem.onClick}
            className="h-10 px-5 rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] text-xs tracking-[0.08em] font-bold uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {centerItem.label}
          </button>
        )}
      </div>
    </header>
  );
};

export const BottomTabBar: React.FC<NavigationProps> = (props) => {
  const { isAdminAuthenticated = false } = props;
  const items = buildNavItems(props);

  return (
    <nav
      aria-label="Navegação inferior"
      className="dk-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#121212]/98 backdrop-blur-md border-t border-[#2A2A2E] pb-safe"
    >
      <div className="grid grid-cols-5 h-[68px] items-center px-1">
        {items.map((item) => {
          const Icon = item.icon;

          if (item.isCenter) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-current={item.isActive ? 'page' : undefined}
                className="min-h-[56px] flex flex-col items-center justify-center gap-1 active:scale-[0.95] transition-transform cursor-pointer focus-visible:outline-none"
              >
                <span className="w-12 h-12 -mt-5 rounded-full bg-[#C9A86A] text-[#121212] border-2 border-[#121212] shadow-[0_6px_18px_rgba(201,168,106,0.28)] flex items-center justify-center">
                  <Icon className="w-6 h-6" strokeWidth={2} />
                </span>
                <span className="text-[11px] font-bold leading-none whitespace-nowrap text-[#C9A86A]">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-current={item.isActive ? 'page' : undefined}
              className={`min-h-[52px] flex flex-col items-center justify-center gap-1.5 transition-colors active:scale-[0.97] cursor-pointer focus-visible:outline-none ${
                item.isActive ? 'text-[#C9A86A]' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className="w-[22px] h-[22px]"
                  strokeWidth={item.isActive ? 1.8 : 1.4}
                />
                {item.badgeCount && item.badgeCount > 0 ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C9A86A] text-[#121212] text-[10px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {item.badgeCount}
                  </span>
                ) : null}
              </div>
              <span
                className={`${
                  isAdminAuthenticated ? 'text-[10px] tracking-tight' : 'text-[11px]'
                } leading-none whitespace-nowrap ${
                  item.isActive
                    ? 'font-semibold text-[#C9A86A]'
                    : 'font-normal text-[#A1A1AA]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
