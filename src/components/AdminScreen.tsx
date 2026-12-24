import React, { useState } from 'react';
import { ArrowLeft, CalendarPlus, Eye, Lock, LogOut } from 'lucide-react';
import {
  AppSettings,
  BlockedEntry,
  Booking,
  BookingStatus,
  ClientRecord,
  Coupon,
  Expense,
  GalleryCategory,
  GalleryItem,
  PaymentMethod,
  ReferralRecord,
  ReviewRecord,
  Service,
} from '../types';
import { DEFAULT_PROFILE_PHOTO } from '../data/defaultSettings';
import { DkLogo } from './DkLogo';
import { AdminAgendaTab } from './admin/AdminAgendaTab';
import { AdminBlockScheduleTab } from './admin/AdminBlockScheduleTab';
import { AdminClientsTab } from './admin/AdminClientsTab';
import { AdminCouponsTab } from './admin/AdminCouponsTab';
import { AdminHomeTab } from './admin/AdminHomeTab';
import { AdminTodayTab } from './admin/AdminTodayTab';
import { AdminFinanceTab } from './admin/AdminFinanceTab';
import { AdminGalleryTab } from './admin/AdminGalleryTab';
import { AdminReputationTab } from './admin/AdminReputationTab';
import { AdminReturnsTab } from './admin/AdminReturnsTab';
import { AdminServicesTab } from './admin/AdminServicesTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';

interface AdminScreenProps {
  services: Service[];
  bookings: Booking[];
  clients: ClientRecord[];
  blockedEntries: BlockedEntry[];
  expenses: Expense[];
  galleryItems: GalleryItem[];
  coupons: Coupon[];
  referrals: ReferralRecord[];
  reviews: ReviewRecord[];
  settings: AppSettings;
  monthlyGoal: number;
  isAuthenticated: boolean;
  activeTab?: AdminTab;
  onChangeTab?: (tab: AdminTab) => void;
  onLogin: () => void;
  onLogout: () => void;
  onUpdateMonthlyGoal: (goal: number) => void;
  onSaveSettings: (settings: AppSettings) => void;
  onResetSettings: () => void;
  onPreviewAsClient: () => void;
  onOpenNewBooking?: () => void;
  onUpdateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  onUpdateAttendanceStep: (
    bookingId: string,
    step: 'chegou' | 'comecou' | 'terminou'
  ) => void;
  onToggleDepositPaid: (bookingId: string, method?: PaymentMethod) => void;
  onToggleRemainingPaid: (bookingId: string, method?: PaymentMethod) => void;
  onToggleBlowdryFee: (bookingId: string) => void;
  onMarkNoShow: (bookingId: string) => void;
  onSetPaymentMethod: (bookingId: string, method: PaymentMethod) => void;
  onAddBlock: (entry: Omit<BlockedEntry, 'id'>) => void;
  onRemoveBlock: (id: string) => void;
  onAddService: (service: Omit<Service, 'id' | 'rating'>) => void;
  onUpdateService: (serviceId: string, updates: Partial<Omit<Service, 'id'>>) => void;
  onToggleServiceActive: (serviceId: string) => void;
  onMoveService: (serviceId: string, direction: 'up' | 'down') => void;
  onDuplicateService: (service: Service) => void;
  onToggleClientVip: (clientId: string) => void;
  onUpdateClientNotes: (clientId: string, notes: string) => void;
  onUpdateClientBirthDate: (clientId: string, birthDate: string) => void;
  onResetClientLoyalty: (clientId: string) => void;
  onToggleReferralCompleted: (referralId: string) => void;
  onGrantReferralCoupon: (client: ClientRecord) => string;
  onSendReactivation: (client: ClientRecord) => { allowed: boolean; couponCode?: string };
  onToggleReviewResolved: (reviewId: string) => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
  onAddGalleryItem: (item: Omit<GalleryItem, 'id' | 'createdAt'>) => void;
  onUpdateGalleryCategory: (id: string, category: GalleryCategory) => void;
  onUpdateGalleryItem: (
    id: string,
    updates: Partial<Omit<GalleryItem, 'id' | 'createdAt'>>
  ) => void;
  onMoveGalleryItem: (id: string, direction: 'up' | 'down') => void;
  onToggleGalleryFeatured: (id: string) => void;
  onDeleteGalleryItem: (id: string) => void;
  onAddCoupon: (coupon: Omit<Coupon, 'id' | 'usedCount' | 'createdAt' | 'active'>) => void;
  onToggleCouponActive: (id: string) => void;
  onDeleteCoupon: (id: string) => void;
  onExit: () => void;
}

export type AdminTab =
  | 'inicio'
  | 'hoje'
  | 'bloquear'
  | 'agenda'
  | 'retornos'
  | 'servicos'
  | 'galeria'
  | 'cupons'
  | 'clientes'
  | 'reputacao'
  | 'financeiro'
  | 'personalizar'
  | 'testes';

export const AdminScreen: React.FC<AdminScreenProps> = ({
  services,
  bookings,
  clients,
  blockedEntries,
  expenses,
  galleryItems,
  coupons,
  referrals,
  reviews,
  settings,
  monthlyGoal,
  isAuthenticated,
  activeTab: controlledActiveTab,
  onChangeTab,
  onLogin,
  onLogout,
  onUpdateMonthlyGoal,
  onSaveSettings,
  onResetSettings,
  onPreviewAsClient,
  onOpenNewBooking,
  onUpdateBookingStatus,
  onUpdateAttendanceStep,
  onToggleDepositPaid,
  onToggleRemainingPaid,
  onToggleBlowdryFee,
  onMarkNoShow,
  onSetPaymentMethod,
  onAddBlock,
  onRemoveBlock,
  onAddService,
  onUpdateService,
  onToggleServiceActive,
  onMoveService,
  onDuplicateService,
  onToggleClientVip,
  onUpdateClientNotes,
  onUpdateClientBirthDate,
  onResetClientLoyalty,
  onToggleReferralCompleted,
  onGrantReferralCoupon,
  onSendReactivation,
  onToggleReviewResolved,
  onAddExpense,
  onDeleteExpense,
  onAddGalleryItem,
  onUpdateGalleryCategory,
  onUpdateGalleryItem,
  onMoveGalleryItem,
  onToggleGalleryFeatured,
  onDeleteGalleryItem,
  onAddCoupon,
  onToggleCouponActive,
  onDeleteCoupon,
  onExit,
}) => {
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [internalActiveTab, setInternalActiveTab] = useState<AdminTab>('inicio');
  const [clientsFilter, setClientsFilter] = useState<'todas' | 'sumidas'>('todas');

  const activeTab = controlledActiveTab ?? internalActiveTab;
  const setActiveTab = (tab: AdminTab) => {
    if (onChangeTab) {
      onChangeTab(tab);
    } else {
      setInternalActiveTab(tab);
    }
  };

  // Password gate kept untouched
  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim() === '1234') {
      setAuthError('');
      setPassword('');
      onLogin();
    } else {
      setAuthError('Senha incorreta. Tente 1234.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="px-5 md:px-0 py-12 md:py-16 max-w-sm mx-auto animate-fade-in">
        <div className="card-noir p-7 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExit}
              className="w-9 h-9 rounded-[10px] border border-[#2A2A2A] flex items-center justify-center text-white hover:border-[#C6A15B]/60 cursor-pointer"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <DkLogo size="sm" />
          </div>

          <div className="gold-rule" aria-hidden="true" />

          <div className="text-center space-y-2.5">
            <div className="w-16 h-16 rounded-full overflow-hidden border border-[#C9A86A] p-0.5 bg-[#141414] mx-auto">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#0F0F0F]">
                <img
                  src={settings.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO}
                  alt={settings.salonName || 'DK Braids'}
                  className="w-full h-full object-cover object-center scale-[1.02]"
                />
              </div>
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-white" strokeWidth={1.4} />
              <h1 className="font-display text-lg font-bold tracking-[0.16em] text-white uppercase">
                Admin DK
              </h1>
            </div>
            <p className="text-xs text-[#A8A8A8] font-light">
              Acesso restrito para gestão da agenda
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <input
              id="admin-password"
              type="password"
              inputMode="numeric"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Senha"
              aria-label="Senha administrativa"
              autoFocus
              className="w-full h-[52px] px-4 rounded-[12px] bg-[#141414] border border-[#2A2A2A] text-white text-center text-lg tracking-[0.3em] placeholder:tracking-normal placeholder:text-sm placeholder:text-[#666666] focus:outline-none focus:border-[#555555]"
            />

            {authError && (
              <p
                role="alert"
                className="text-xs text-[#C6A15B] text-center font-medium"
              >
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-[52px] rounded-[12px] bg-[#C6A15B] hover:bg-[#D4B06A] active:scale-[0.98] text-[#0F0F0F] font-display text-xs font-bold tracking-[0.14em] uppercase transition-colors cursor-pointer"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 md:px-0 py-6 md:py-10 space-y-8 max-w-5xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-[#C9A86A] p-0.5 bg-[#141414] shrink-0">
            <div className="w-full h-full rounded-full overflow-hidden bg-[#0F0F0F]">
              <img
                src={settings.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO}
                alt={settings.salonName || 'DK Braids'}
                className="w-full h-full object-cover object-center scale-[1.02]"
              />
            </div>
          </div>
          <DkLogo size="sm" name={settings.salonName} />
          <span className="text-[#3A3A3A]">|</span>
          <h1 className="font-display text-xs font-semibold tracking-[0.2em] text-[#A8A8A8] uppercase">
            Admin
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            onLogout();
            onExit();
          }}
          aria-label="Sair"
          className="h-9 px-3 rounded-[10px] border border-[#2A2A2A] hover:border-white/50 text-[#A8A8A8] hover:text-white inline-flex items-center gap-1.5 text-xs cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Sair</span>
        </button>
      </div>

      <div className="gold-rule" aria-hidden="true" />

      {activeTab !== 'inicio' && (
        <button
          type="button"
          onClick={() => setActiveTab('inicio')}
          className="inline-flex items-center gap-1.5 text-xs text-[#C9A86A] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
          Voltar ao Início
        </button>
      )}

      {activeTab === 'inicio' && (
        <AdminHomeTab
          bookings={bookings}
          onNavigateAdmin={(tab) => {
            setActiveTab(tab);
          }}
        />
      )}

      {activeTab === 'testes' && (
        <section className="space-y-4 animate-fade-in">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-white tracking-[0.04em]">
              Testes
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Teste rapidamente a visão e o fluxo de agendamento das clientes.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onPreviewAsClient}
              className="rounded-[14px] bg-[#1C1C1E] border border-[#C9A86A]/55 hover:border-[#C9A86A] p-4 flex items-center gap-3 text-left cursor-pointer transition-colors"
            >
              <span className="w-10 h-10 rounded-[10px] bg-[#141414] border border-[#2A2A2E] flex items-center justify-center shrink-0">
                <Eye className="w-5 h-5 text-[#C9A86A]" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  Ver como cliente
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  Abre o app exatamente como a cliente vê.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenNewBooking) {
                  onOpenNewBooking();
                } else {
                  onPreviewAsClient();
                }
              }}
              className="rounded-[14px] bg-[#1C1C1E] border border-[#C9A86A]/55 hover:border-[#C9A86A] p-4 flex items-center gap-3 text-left cursor-pointer transition-colors"
            >
              <span className="w-10 h-10 rounded-[10px] bg-[#141414] border border-[#2A2A2E] flex items-center justify-center shrink-0">
                <CalendarPlus className="w-5 h-5 text-[#C9A86A]" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  Testar agendamento
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  Percorre o passo a passo de reserva.
                </p>
              </div>
            </button>
          </div>
        </section>
      )}

      {activeTab === 'hoje' && (
        <AdminTodayTab
          bookings={bookings}
          clients={clients}
          settings={settings}
          onUpdateAttendanceStep={onUpdateAttendanceStep}
          onOpenBlockSchedule={() => setActiveTab('bloquear')}
          onViewNextDays={() => setActiveTab('agenda')}
        />
      )}

      {activeTab === 'bloquear' && (
        <AdminBlockScheduleTab
          bookings={bookings}
          blockedEntries={blockedEntries}
          settings={settings}
          onAddBlock={onAddBlock}
          onRemoveBlock={onRemoveBlock}
          onUpdateBookingStatus={onUpdateBookingStatus}
        />
      )}

      {activeTab === 'agenda' && (
        <AdminAgendaTab
          bookings={bookings}
          blockedEntries={blockedEntries}
          services={services}
          settings={settings}
          onUpdateBookingStatus={onUpdateBookingStatus}
          onToggleDepositPaid={onToggleDepositPaid}
          onToggleRemainingPaid={onToggleRemainingPaid}
          onToggleBlowdryFee={onToggleBlowdryFee}
          onMarkNoShow={onMarkNoShow}
          onSetPaymentMethod={onSetPaymentMethod}
          onAddBlock={onAddBlock}
          onRemoveBlock={onRemoveBlock}
        />
      )}

      {activeTab === 'retornos' && (
        <AdminReturnsTab
          clients={clients}
          bookings={bookings}
          blockedEntries={blockedEntries}
          settings={settings}
          onGoToClientsInactive={() => {
            setClientsFilter('sumidas');
            setActiveTab('clientes');
          }}
        />
      )}

      {activeTab === 'servicos' && (
        <AdminServicesTab
          services={services}
          categoryLabels={settings.categoryLabels}
          onAddService={onAddService}
          onUpdateService={onUpdateService}
          onToggleServiceActive={onToggleServiceActive}
          onMoveService={onMoveService}
          onDuplicateService={onDuplicateService}
        />
      )}

      {activeTab === 'galeria' && (
        <AdminGalleryTab
          items={galleryItems}
          services={services}
          onAddItem={onAddGalleryItem}
          onUpdateCategory={onUpdateGalleryCategory}
          onUpdateItem={onUpdateGalleryItem}
          onMoveItem={onMoveGalleryItem}
          onToggleFeatured={onToggleGalleryFeatured}
          onDeleteItem={onDeleteGalleryItem}
        />
      )}

      {activeTab === 'cupons' && (
        <AdminCouponsTab
          coupons={coupons}
          services={services}
          onAddCoupon={onAddCoupon}
          onToggleCouponActive={onToggleCouponActive}
          onDeleteCoupon={onDeleteCoupon}
        />
      )}

      {activeTab === 'clientes' && (
        <AdminClientsTab
          key={clientsFilter}
          clients={clients}
          bookings={bookings}
          blockedEntries={blockedEntries}
          referrals={referrals}
          settings={settings}
          initialFilter={clientsFilter}
          onToggleClientVip={onToggleClientVip}
          onUpdateClientNotes={onUpdateClientNotes}
          onUpdateClientBirthDate={onUpdateClientBirthDate}
          onResetClientLoyalty={onResetClientLoyalty}
          onToggleReferralCompleted={onToggleReferralCompleted}
          onGrantReferralCoupon={onGrantReferralCoupon}
          onSendReactivation={onSendReactivation}
        />
      )}

      {activeTab === 'reputacao' && (
        <AdminReputationTab
          reviews={reviews}
          onToggleReviewResolved={onToggleReviewResolved}
        />
      )}

      {activeTab === 'financeiro' && (
        <AdminFinanceTab
          bookings={bookings}
          clients={clients}
          services={services}
          reviews={reviews}
          expenses={expenses}
          settings={settings}
          monthlyGoal={monthlyGoal}
          onUpdateMonthlyGoal={onUpdateMonthlyGoal}
          onAddExpense={onAddExpense}
          onDeleteExpense={onDeleteExpense}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />
      )}

      {activeTab === 'personalizar' && (
        <AdminSettingsTab
          settings={settings}
          galleryItems={galleryItems}
          onSaveSettings={onSaveSettings}
          onResetSettings={onResetSettings}
          onPreviewAsClient={onPreviewAsClient}
          onGoToTab={(tab) => setActiveTab(tab)}
        />
      )}
    </div>
  );
};
