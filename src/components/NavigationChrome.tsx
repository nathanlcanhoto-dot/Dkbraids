import React from 'react';
import { CalendarDays, CalendarPlus, Home, Images, User } from 'lucide-react';
import { TabId } from '../types';
import { DkLogo } from './DkLogo';

interface NavigationProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  bookingCount: number;
  salonName?: string;
}

const NAV_ITEMS: Array<{
  id: Exclude<TabId, 'admin'>;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'inicio', label: 'Início', shortLabel: 'Início', icon: Home },
  { id: 'galeria', label: 'Galeria', shortLabel: 'Galeria', icon: Images },
  { id: 'agendar', label: 'Agendar', shortLabel: 'Agendar', icon: CalendarPlus },
  { id: 'agendas', label: 'Minhas Agendas', shortLabel: 'Agendas', icon: CalendarDays },
  { id: 'perfil', label: 'Perfil', shortLabel: 'Perfil', icon: User },
];

export const DesktopTopBar: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  bookingCount,
  salonName,
}) => {
  return (
    <header className="hidden md:flex sticky top-0 z-40 h-16 bg-[#0F0F0F]/95 backdrop-blur-md border-b border-[#2A2A2E]">
      <div className="w-full max-w-5xl mx-auto px-6 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('inicio')}
          className="cursor-pointer focus-visible:outline-none rounded"
        >
          <DkLogo size="sm" name={salonName} />
        </button>

        <nav className="flex items-center gap-7" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`text-xs tracking-[0.12em] uppercase whitespace-nowrap shrink-0 py-1.5 transition-colors border-b cursor-pointer focus-visible:outline-none ${
                  isActive
                    ? 'text-dk-accent font-medium border-dk-accent'
                    : 'text-[#A8A8A8] font-normal border-transparent hover:text-white'
                }`}
              >
                {item.id === 'agendas' && bookingCount > 0
                  ? `${item.label} (${bookingCount})`
                  : item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => onSelectTab('agendar')}
          className="h-10 px-5 rounded-[12px] bg-dk-accent hover:opacity-90 active:scale-[0.98] text-[#0F0F0F] text-xs tracking-[0.08em] font-semibold uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          Agendar
        </button>
      </div>
    </header>
  );
};

export const BottomTabBar: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  bookingCount,
}) => {
  return (
    <nav
      aria-label="Navegação inferior"
      className="dk-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#121212]/96 backdrop-blur-md border-t border-[#2A2A2E] pb-safe"
    >
      <div className="grid grid-cols-5 h-16 items-center px-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-[0.97] cursor-pointer focus-visible:outline-none ${
                isActive ? 'text-[#C9A86A]' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={isActive ? 1.6 : 1.3} />
                {item.id === 'agendas' && bookingCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C9A86A] text-white text-[10px] font-medium flex items-center justify-center tabular-nums leading-none">
                    {bookingCount}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'font-medium text-[#C9A86A]' : 'font-normal text-[#A1A1AA]'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
