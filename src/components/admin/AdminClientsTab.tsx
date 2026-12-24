import React, { useMemo, useState } from 'react';
import {
  Award,
  Cake,
  Check,
  ChevronRight,
  Gift,
  MessageCircle,
  RotateCcw,
  Star,
  UserX,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import {
  AppSettings,
  BlockedEntry,
  Booking,
  ClientRecord,
  ReferralRecord,
} from '../../types';
import { DEFAULT_APP_SETTINGS } from '../../data/defaultSettings';
import {
  buildClientWhatsAppUrl,
  buildReactivationWhatsAppUrl,
  canSendReactivation,
  computeReturnEntries,
  findNextFreeSlot,
  formatCurrency,
  formatDateBR,
  getBookingPaidAmount,
  getClientDaysSinceLastCompleted,
  getClientLoyaltyCount,
  getTodayIso,
  isClientInactive60Days,
} from '../../utils/storage';

interface AdminClientsTabProps {
  clients: ClientRecord[];
  bookings: Booking[];
  blockedEntries: BlockedEntry[];
  referrals: ReferralRecord[];
  settings?: AppSettings;
  initialFilter?: 'todas' | 'sumidas';
  onToggleClientVip: (clientId: string) => void;
  onUpdateClientNotes: (clientId: string, notes: string) => void;
  onUpdateClientBirthDate: (clientId: string, birthDate: string) => void;
  onResetClientLoyalty: (clientId: string) => void;
  onToggleReferralCompleted: (referralId: string) => void;
  onGrantReferralCoupon: (client: ClientRecord) => string;
  onSendReactivation: (client: ClientRecord) => { allowed: boolean; couponCode?: string };
}

export const AdminClientsTab: React.FC<AdminClientsTabProps> = ({
  clients,
  bookings,
  blockedEntries,
  referrals,
  settings = DEFAULT_APP_SETTINGS,
  initialFilter = 'todas',
  onToggleClientVip,
  onUpdateClientNotes,
  onUpdateClientBirthDate,
  onResetClientLoyalty,
  onToggleReferralCompleted,
  onGrantReferralCoupon,
  onSendReactivation,
}) => {
  const [filter, setFilter] = useState<'todas' | 'sumidas'>(initialFilter);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [birthDateDraft, setBirthDateDraft] = useState('');
  const [savedNotesToast, setSavedNotesToast] = useState(false);
  const [referralCouponFeedback, setReferralCouponFeedback] = useState('');
  const [reactivationFeedback, setReactivationFeedback] = useState('');

  const currentMonthKey = getTodayIso().slice(0, 7);

  const returnEntries = useMemo(
    () =>
      computeReturnEntries({
        clients,
        bookings,
        returnDaysConfig: settings.returnDays,
      }),
    [clients, bookings, settings.returnDays]
  );

  const inactiveClients = useMemo(
    () =>
      clients.filter((c) =>
        isClientInactive60Days({ client: c, bookings, returnEntries })
      ),
    [clients, bookings, returnEntries]
  );

  const visibleClients = filter === 'sumidas' ? inactiveClients : clients;

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  const getClientHistory = (client: ClientRecord): Booking[] => {
    const phoneDigits = client.whatsapp.replace(/\D/g, '');
    const lowerName = client.name.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (b.cliente_id) {
          return b.cliente_id === client.id;
        }
        return (
          (phoneDigits && b.whatsapp.replace(/\D/g, '') === phoneDigits) ||
          (!phoneDigits && b.clientName.trim().toLowerCase() === lowerName)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  const getClientReferrals = (client: ClientRecord): ReferralRecord[] => {
    const lowerName = client.name.trim().toLowerCase();
    return referrals.filter(
      (r) =>
        r.referrerClientId === client.id ||
        r.referrerName.trim().toLowerCase() === lowerName
    );
  };

  const openClientSheet = (client: ClientRecord) => {
    setSelectedClientId(client.id);
    setNotesDraft(client.notes ?? '');
    setBirthDateDraft(client.birthDate ?? '');
    setSavedNotesToast(false);
    setReferralCouponFeedback('');
    setReactivationFeedback('');
  };

  const handleSaveNotes = () => {
    if (!selectedClient) return;
    onUpdateClientNotes(selectedClient.id, notesDraft);
    setSavedNotesToast(true);
    window.setTimeout(() => setSavedNotesToast(false), 1800);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
          Clientes ({clients.length})
        </h2>

        <div className="flex items-center gap-1.5 p-1 rounded-[10px] bg-[#1A1A1A] border border-[#2A2A2A]">
          <button
            type="button"
            onClick={() => setFilter('todas')}
            className={`h-8 px-3 rounded-[8px] text-[11px] font-medium cursor-pointer transition-colors ${
              filter === 'todas'
                ? 'bg-[#C6A15B] text-[#0F0F0F] font-bold'
                : 'text-[#A8A8A8] hover:text-white'
            }`}
          >
            Todas ({clients.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('sumidas')}
            className={`h-8 px-3 rounded-[8px] text-[11px] font-medium cursor-pointer transition-colors ${
              filter === 'sumidas'
                ? 'bg-[#C6A15B] text-[#0F0F0F] font-bold'
                : 'text-[#A8A8A8] hover:text-white'
            }`}
          >
            Sumidas há +60 dias ({inactiveClients.length})
          </button>
        </div>
      </div>

      {visibleClients.length === 0 ? (
        <div className="card-noir p-8 text-center space-y-2">
          <UserX className="w-6 h-6 text-[#C6A15B]/70 mx-auto" strokeWidth={1.3} />
          <p className="text-xs text-[#A8A8A8]">
            Nenhuma cliente sumida há mais de 60 dias.
          </p>
        </div>
      ) : (
        <div className="card-noir divide-y divide-[#262626] overflow-hidden">
          {visibleClients.map((client) => {
            const history = getClientHistory(client);
            const lastDate = history[0]?.date ?? client.lastDate;
            const loyalty = getClientLoyaltyCount(client);
            const daysSince = getClientDaysSinceLastCompleted(client, bookings);
            const isInactive = inactiveClients.some((i) => i.id === client.id);
            const reactivationGuard = canSendReactivation(client);
            const nextSlot = findNextFreeSlot({ bookings, blockedEntries });
            const reactivationUrl = buildReactivationWhatsAppUrl({
              clientName: client.name,
              whatsapp: client.whatsapp,
              nextDayLabel: nextSlot.dateLabel,
              nextTime: nextSlot.time,
              template: settings.templates.reactivation,
            });

            return (
              <div
                key={client.id}
                className="px-4 py-4 sm:px-5 hover:bg-[#202020] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openClientSheet(client)}
                  className="flex-1 text-left flex items-center justify-between gap-4 min-w-0 cursor-pointer"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {client.name}
                      </p>
                      {client.isVip && (
                        <Star
                          className="w-3.5 h-3.5 fill-[#C6A15B] text-[#C6A15B] shrink-0"
                          aria-label="Cliente VIP"
                        />
                      )}
                      <span className="text-[10px] font-medium text-dk-pink tabular-nums shrink-0">
                        {loyalty}/{settings.loyaltyTarget}
                      </span>
                      {client.wasInactiveRecovered && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/35 text-[9px] text-emerald-300 uppercase">
                          Cliente recuperada
                        </span>
                      )}
                      {client.birthdayConvertedMonth === currentMonthKey && (
                        <span className="px-1.5 py-0.5 rounded bg-[#332028] border border-[#E8A0B4]/35 text-[9px] text-[#E8A0B4] uppercase">
                          Aniversariante convertida
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A8A8A8] font-light tabular-nums truncate">
                      {client.whatsapp} · {client.visits}{' '}
                      {client.visits === 1 ? 'visita' : 'visitas'}
                      {isInactive && daysSince !== null ? ` · há ${daysSince} dias` : ''}
                    </p>
                    <p className="text-xs text-[#8A8A8A] truncate">
                      Última: {client.lastStyle}
                      {lastDate ? ` · ${formatDateBR(lastDate)}` : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#A8A8A8] shrink-0" />
                </button>

                {isInactive && (
                  <div className="shrink-0">
                    {reactivationGuard.allowed ? (
                      <a
                        href={reactivationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onSendReactivation(client)}
                        className="h-9 px-3.5 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Reativar
                      </a>
                    ) : (
                      <span className="text-[10px] text-[#8A8A8A] tabular-nums">
                        Enviada · aguarde {reactivationGuard.daysLeft}d
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Client Profile Modal (Ficha da Cliente) */}
      {selectedClient && (() => {
        const history = getClientHistory(selectedClient);
        const totalSpent = history.reduce(
          (sum, b) => sum + getBookingPaidAmount(b),
          0
        );
        const nonCancelledHistory = history.filter((b) => b.status !== 'Cancelado');
        const salonBlowdryCount = nonCancelledHistory.filter((b) => b.blowdryFeeApplied).length;
        const readyHairCount = nonCancelledHistory.filter(
          (b) => b.hairPrepConfirmed && !b.blowdryFeeApplied
        ).length;
        const blowdryPreferenceText =
          salonBlowdryCount === 0 && readyHairCount === 0
            ? 'Sem dados ainda'
            : salonBlowdryCount > readyHairCount
              ? `Prefere: Fazer escova na hora (${salonBlowdryCount}x)`
              : readyHairCount > salonBlowdryCount
                ? `Prefere: Já vem pronta (${readyHairCount}x)`
                : `Prefere: Alterna (${readyHairCount}x pronta / ${salonBlowdryCount}x salão)`;

        const recordedDelays = history.filter(
          (b): b is Booking & { lateMinutes: number } =>
            typeof b.lateMinutes === 'number' && Number.isFinite(b.lateMinutes) && b.lateMinutes >= 0
        );
        const avgDelayText =
          recordedDelays.length > 0
            ? `Atraso médio: ${Math.round(
                recordedDelays.reduce((sum, b) => sum + b.lateMinutes, 0) /
                  recordedDelays.length
              )} min`
            : 'Atraso médio: Sem registro';

        const noShowCount = history.filter((b) => b.status === 'Faltou').length;
        const cancelledCount = history.filter((b) => b.status === 'Cancelado').length;

        const favoriteSource = nonCancelledHistory.length > 0 ? nonCancelledHistory : history;
        const serviceCounts = new Map<string, number>();
        favoriteSource.forEach((b) => {
          const name = b.serviceName?.trim();
          if (!name) return;
          serviceCounts.set(name, (serviceCounts.get(name) ?? 0) + 1);
        });
        let favoriteService: { name: string; count: number } | null = null;
        serviceCounts.forEach((count, name) => {
          if (!favoriteService || count > favoriteService.count) {
            favoriteService = { name, count };
          }
        });
        const loyaltyCount = getClientLoyaltyCount(selectedClient);
        const clientReferrals = getClientReferrals(selectedClient);
        const completedReferrals = clientReferrals.filter((r) => r.completed);
        const pendingReward = clientReferrals.some(
          (r) => r.completed && !r.rewardGranted
        );
        const isInactive = inactiveClients.some((i) => i.id === selectedClient.id);
        const reactivationGuard = canSendReactivation(selectedClient);
        const nextSlot = findNextFreeSlot({ bookings, blockedEntries });
        const reactivationUrl = buildReactivationWhatsAppUrl({
          clientName: selectedClient.name,
          whatsapp: selectedClient.whatsapp,
          nextDayLabel: nextSlot.dateLabel,
          nextTime: nextSlot.time,
          template: settings.templates.reactivation,
        });

        return (
          <ModalSheet
            title={selectedClient.name}
            titleId="client-sheet-title"
            maxWidth="lg"
            onClose={() => setSelectedClientId(null)}
            headerExtra={
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="client-sheet-title"
                    className="font-display text-lg font-medium text-white truncate"
                  >
                    {selectedClient.name}
                  </h2>
                  {selectedClient.isVip && (
                    <Star className="w-4 h-4 fill-[#C9A86A] text-[#C9A86A] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-[#A1A1AA] tabular-nums mt-0.5">
                  {selectedClient.whatsapp} · {selectedClient.visits}{' '}
                  {selectedClient.visits === 1 ? 'visita' : 'visitas'}
                </p>
                {selectedClient.createdAt && (
                  <p className="text-[11px] text-[#C9A86A] tabular-nums mt-0.5">
                    Conta criada em {formatDateBR(selectedClient.createdAt.slice(0, 10))}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {selectedClient.wasInactiveRecovered && (
                    <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/35 text-[10px] text-emerald-300 uppercase">
                      Cliente recuperada
                    </span>
                  )}
                  {selectedClient.birthdayConvertedMonth === currentMonthKey && (
                    <span className="px-2 py-0.5 rounded bg-[#332028] border border-[#E8A0B4]/35 text-[10px] text-[#E8A0B4] uppercase">
                      Aniversariante convertida
                    </span>
                  )}
                </div>
              </div>
            }
          >

              {/* Quick Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-[10px] bg-[#141414] border border-[#242424]">
                  <p className="text-[10px] uppercase tracking-[0.08em] text-[#A8A8A8]">
                    Total já gasto
                  </p>
                  <p className="font-display text-lg font-bold text-[#C6A15B] tabular-nums mt-0.5">
                    {formatCurrency(totalSpent)}
                  </p>
                </div>
                <div className="p-3.5 rounded-[10px] bg-[#141414] border border-[#242424]">
                  <p className="text-[10px] uppercase tracking-[0.08em] text-[#A8A8A8]">
                    Atendimentos
                  </p>
                  <p className="font-display text-lg font-bold text-white tabular-nums mt-0.5">
                    {history.length}
                  </p>
                </div>
              </div>

              {/* Optional Birth Date (Automation 5) */}
              <div className="p-4 rounded-[10px] bg-[#141414] border border-[#262626] space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Cake className="w-3.5 h-3.5 text-[#E8A0B4]" />
                  Data de nascimento (opcional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={birthDateDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBirthDateDraft(val);
                      onUpdateClientBirthDate(selectedClient.id, val);
                    }}
                    className="flex-1 h-10 px-3 rounded-[8px] bg-[#1A1A1A] border border-[#2A2A2A] text-white text-xs tabular-nums focus:outline-none focus:border-[#C6A15B]"
                  />
                  {birthDateDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setBirthDateDraft('');
                        onUpdateClientBirthDate(selectedClient.id, '');
                      }}
                      className="h-10 px-3 rounded-[8px] border border-[#3A3A3A] text-xs text-[#A8A8A8] hover:text-white cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>

              {/* Reactivation Card if inactive */}
              {isInactive && (
                <div className="p-4 rounded-[10px] bg-amber-950/25 border border-amber-500/35 space-y-2">
                  <p className="text-xs font-semibold text-amber-200">
                    Cliente sumida há +60 dias
                  </p>
                  {reactivationGuard.allowed ? (
                    <a
                      href={reactivationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        const res = onSendReactivation(selectedClient);
                        if (res.allowed && res.couponCode) {
                          setReactivationFeedback(
                            `Cupom ${res.couponCode} (10% OFF, 15 dias) criado para ${selectedClient.name}.`
                          );
                        }
                      }}
                      className="w-full h-9 rounded-[8px] bg-[#C6A15B] text-[#0F0F0F] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Reativar (cria cupom VOLTA10)
                    </a>
                  ) : (
                    <p className="text-[11px] text-[#A8A8A8]">
                      Mensagem de reativação já enviada. Nova tentativa liberada em {reactivationGuard.daysLeft} dias.
                    </p>
                  )}
                  {reactivationFeedback && (
                    <p className="text-[11px] text-emerald-400">{reactivationFeedback}</p>
                  )}
                </div>
              )}

              {/* Fidelidade */}
              <div className="p-4 rounded-[10px] bg-[#141414] border border-[#262626] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#C6A15B]" />
                    Fidelidade: {loyaltyCount}/{settings.loyaltyTarget}
                  </p>
                  <button
                    type="button"
                    onClick={() => onResetClientLoyalty(selectedClient.id)}
                    className="h-7 px-2.5 rounded-[8px] border border-[#3A3A3A] hover:border-dk-accent text-[11px] text-[#A8A8A8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Zerar fidelidade
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {Array.from({ length: settings.loyaltyTarget }).map((_, idx) => {
                    const filled = idx < loyaltyCount;
                    return (
                      <div
                        key={idx}
                        className={`w-7 h-7 rounded-full flex items-center justify-center ${
                          filled
                            ? 'bg-dk-accent text-[#0F0F0F]'
                            : 'bg-[#1A1A1A] border border-dashed border-[#3A3A3A] text-[#555]'
                        }`}
                      >
                        {filled ? (
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        ) : (
                          <span className="text-[10px]">{idx + 1}</span>
                        )}
                      </div>
                    );
                  })}
                  {loyaltyCount >= settings.loyaltyTarget && (
                    <span className="text-[11px] font-medium text-emerald-400 ml-1">
                      {settings.loyaltyDiscountPercent}% OFF liberado
                    </span>
                  )}
                </div>
              </div>

              {/* Indicações */}
              <div className="p-4 rounded-[10px] bg-[#141414] border border-[#262626] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-[#C6A15B]" />
                    Indicações
                  </p>
                  <span className="text-[11px] text-[#A8A8A8] tabular-nums">
                    {clientReferrals.length} indicadas · {completedReferrals.length} concluídas
                  </span>
                </div>

                {clientReferrals.length === 0 ? (
                  <p className="text-[11px] text-[#7A7A7A]">
                    Nenhuma amiga indicada por esta cliente ainda.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {clientReferrals.map((ref) => (
                      <div
                        key={ref.id}
                        className="flex items-center justify-between gap-2 text-xs bg-[#1A1A1A] border border-[#242424] rounded-[8px] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-white font-medium truncate">
                            {ref.friendName}
                          </p>
                          <p className="text-[10px] text-[#8A8A8A] tabular-nums">
                            {formatDateBR(ref.createdAt.slice(0, 10))}
                            {ref.rewardGranted && ref.couponCode
                              ? ` · Cupom ${ref.couponCode}`
                              : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleReferralCompleted(ref.id)}
                          className={`h-7 px-2.5 rounded-[6px] text-[10px] font-medium border cursor-pointer shrink-0 ${
                            ref.completed
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'border-[#3A3A3A] text-[#A8A8A8] hover:text-white'
                          }`}
                        >
                          {ref.completed ? 'Fez trança' : 'Confirmar 1ª trança'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <button
                    type="button"
                    disabled={!pendingReward}
                    onClick={() => {
                      const code = onGrantReferralCoupon(selectedClient);
                      setReferralCouponFeedback(
                        `Cupom de ${formatCurrency(settings.referralDiscountAmount)} criado: ${code} (já disponível na aba Cupons).`
                      );
                    }}
                    className="w-full h-9 rounded-[8px] bg-dk-accent hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-[#0F0F0F] text-xs font-bold cursor-pointer transition-colors"
                  >
                    Dar desconto de indicação ({formatCurrency(settings.referralDiscountAmount)})
                  </button>
                  {!pendingReward && (
                    <p className="text-[10px] text-[#7A7A7A] text-center">
                      {completedReferrals.length > 0
                        ? 'Todas as indicações concluídas já receberam cupom.'
                        : 'Confirme primeiro que a amiga indicada fez a 1ª trança para liberar.'}
                    </p>
                  )}
                  {referralCouponFeedback && (
                    <p className="text-[11px] text-emerald-400 text-center">
                      {referralCouponFeedback}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleClientVip(selectedClient.id)}
                  className={`h-10 rounded-[10px] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selectedClient.isVip
                      ? 'bg-[#C6A15B] text-[#0F0F0F]'
                      : 'border border-[#3A3A3A] text-white hover:border-[#C6A15B]'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      selectedClient.isVip ? 'fill-[#0F0F0F]' : 'text-[#C6A15B]'
                    }`}
                  />
                  {selectedClient.isVip ? 'Cliente VIP' : 'Marcar Cliente VIP'}
                </button>

                <a
                  href={buildClientWhatsAppUrl(
                    selectedClient.whatsapp,
                    selectedClient.name
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 rounded-[10px] border border-[#3A3A3A] hover:border-white text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Ver no WhatsApp
                </a>
              </div>

              {/* Notes (DK-only) */}
              <div className="space-y-2">
                <label className="block text-xs text-[#A8A8A8]">
                  Anotações da DK{' '}
                  <span className="text-[11px] text-[#71717A]">(só você vê)</span>
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Ex: Cliente gosta de trança mais grossa, tem couro cabeludo sensível, prefere horário da manhã"
                  className="w-full p-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-xs focus:outline-none focus:border-[#C9A86A]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-emerald-400">
                    {savedNotesToast ? 'Anotação salva!' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="h-8 px-4 rounded-[8px] bg-[#C9A86A] hover:opacity-90 text-[#121212] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Salvar anotação
                  </button>
                </div>
              </div>

              {/* History */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#A8A8A8]">
                  Histórico de agendamentos
                </p>
                {history.length === 0 ? (
                  <p className="text-xs text-[#7A7A7A] p-3 rounded-[10px] bg-[#141414]">
                    Nenhum agendamento registrado ainda.
                  </p>
                ) : (
                  <div className="rounded-[10px] bg-[#141414] border border-[#242424] divide-y divide-[#222222] max-h-48 overflow-y-auto">
                    {history.map((b) => (
                      <div
                        key={b.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-white font-medium truncate">
                            {b.serviceName}
                          </p>
                          <p className="text-[#8A8A8A] tabular-nums">
                            {formatDateBR(b.date)} às {b.time} · {b.status}
                          </p>
                        </div>
                        <span className="text-[#C6A15B] font-semibold tabular-nums shrink-0">
                          {formatCurrency(b.servicePrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Automatic Preferences (DK-only) */}
              <div className="p-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2E] space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C9A86A]">
                  Preferências
                </p>
                <div className="space-y-1.5 text-xs text-[#E4E4E7] tabular-nums">
                  <p>{blowdryPreferenceText}</p>
                  <p>{avgDelayText}</p>
                  <p>
                    Faltas: {noShowCount} • Cancelamentos: {cancelledCount}
                  </p>
                  <p>
                    Total gasto:{' '}
                    <span className="text-[#C9A86A] font-semibold">
                      {formatCurrency(totalSpent)}
                    </span>
                  </p>
                  <p>
                    Serviço favorito:{' '}
                    {favoriteService
                      ? `${(favoriteService as { name: string; count: number }).name} (${(favoriteService as { name: string; count: number }).count}x)`
                      : 'Nenhum ainda'}
                  </p>
                </div>
              </div>
          </ModalSheet>
        );
      })()}
    </section>
  );
};
