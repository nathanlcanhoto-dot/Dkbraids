import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Gift,
  Instagram,
  LogOut,
  MapPin,
  MessageCircle,
  Pencil,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import {
  AppSettings,
  Booking,
  ClientRecord,
  Coupon,
  ReferralRecord,
} from '../types';
import {
  DEFAULT_APP_SETTINGS,
  formatWhatsAppDisplay,
} from '../data/defaultSettings';
import {
  buildDirectWhatsAppUrl,
  buildReferralWhatsAppUrl,
  formatCurrency,
  formatDateBR,
} from '../utils/storage';
import {
  formatWhatsAppPretty,
  normalizeWhatsAppOnlyDigits,
} from '../utils/clientAccount';
import { LoyaltyCard } from './LoyaltyCard';

interface ProfileScreenProps {
  currentClient: ClientRecord;
  clients: ClientRecord[];
  clientBookings: Booking[];
  clientCoupons: Coupon[];
  clientReferrals: ReferralRecord[];
  settings?: AppSettings;
  onUpdateProfile: (updates: {
    name?: string;
    whatsappDigits?: string;
    birthDate?: string;
  }) => { ok: boolean; error?: string };
  onLogout: () => void;
  onDeleteAccount: () => void;
  onUseLoyaltyDiscount: (clientId: string) => void;
  onCreateReferral: (params: {
    referrerName: string;
    referrerClientId?: string;
    friendName: string;
  }) => void;
  onQuickBook: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  currentClient,
  clients,
  clientBookings,
  clientCoupons,
  clientReferrals,
  settings = DEFAULT_APP_SETTINGS,
  onUpdateProfile,
  onLogout,
  onDeleteAccount,
  onUseLoyaltyDiscount,
  onCreateReferral,
  onQuickBook,
}) => {
  const [copiedPix, setCopiedPix] = useState(false);
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);

  // Edit states for Nome, WhatsApp & BirthDate
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(currentClient.name);
  const [nameError, setNameError] = useState('');

  const [editingWhatsapp, setEditingWhatsapp] = useState(false);
  const [whatsappDraft, setWhatsappDraft] = useState(
    normalizeWhatsAppOnlyDigits(currentClient.whatsapp)
  );
  const [whatsappError, setWhatsappError] = useState('');

  const [editingBirth, setEditingBirth] = useState(false);
  const [birthDraft, setBirthDraft] = useState(currentClient.birthDate ?? '');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  // Referral state
  const [friendName, setFriendName] = useState('');
  const [referralError, setReferralError] = useState('');
  const [referralSavedMsg, setReferralSavedMsg] = useState('');

  // Delete account confirmation
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setNameDraft(currentClient.name);
    setWhatsappDraft(normalizeWhatsAppOnlyDigits(currentClient.whatsapp));
    setBirthDraft(currentClient.birthDate ?? '');
  }, [currentClient.name, currentClient.whatsapp, currentClient.birthDate]);

  const showSavedFeedback = (msg: string) => {
    setProfileSavedMsg(msg);
    window.setTimeout(() => {
      setProfileSavedMsg((prev) => (prev === msg ? '' : prev));
    }, 2200);
  };

  const handleSaveName = () => {
    setNameError('');
    const trimmed = nameDraft.trim();
    if (trimmed.length < 2) {
      setNameError('Informe um nome válido.');
      return;
    }
    const res = onUpdateProfile({ name: trimmed });
    if (!res.ok) {
      setNameError(res.error ?? 'Não foi possível atualizar o nome.');
      return;
    }
    setEditingName(false);
    showSavedFeedback('Nome atualizado!');
  };

  const handleSaveWhatsapp = () => {
    setWhatsappError('');
    const digits = normalizeWhatsAppOnlyDigits(whatsappDraft);
    if (digits.length < 10) {
      setWhatsappError('Informe um WhatsApp válido com DDD (só números).');
      return;
    }
    const res = onUpdateProfile({ whatsappDigits: digits });
    if (!res.ok) {
      setWhatsappError(res.error ?? 'Não foi possível atualizar o WhatsApp.');
      return;
    }
    setEditingWhatsapp(false);
    showSavedFeedback('WhatsApp atualizado!');
  };

  const handleSaveBirthDate = () => {
    const res = onUpdateProfile({ birthDate: birthDraft || '' });
    if (res.ok) {
      setEditingBirth(false);
      showSavedFeedback('Data de nascimento atualizada!');
    }
  };

  const handleCopyPix = async () => {
    try {
      await navigator.clipboard.writeText(settings.pixKey);
    } catch {
      // Clipboard fallback silently handled
    }
    setCopiedPix(true);
    window.setTimeout(() => setCopiedPix(false), 2200);
  };

  const handleCopyCoupon = async (coupon: Coupon) => {
    try {
      await navigator.clipboard.writeText(coupon.code);
    } catch {
      // Clipboard fallback silently handled
    }
    setCopiedCouponId(coupon.id);
    window.setTimeout(() => {
      setCopiedCouponId((prev) => (prev === coupon.id ? null : prev));
    }, 2000);
  };

  const referralUrl = buildReferralWhatsAppUrl({
    referrerName: currentClient.name,
  });

  const handleReferralClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setReferralError('');
    setReferralSavedMsg('');

    if (friendName.trim().length < 2) {
      e.preventDefault();
      setReferralError('Digite o nome da amiga indicada antes de enviar.');
      return;
    }

    onCreateReferral({
      referrerName: currentClient.name,
      referrerClientId: currentClient.id,
      friendName: friendName.trim(),
    });
    setReferralSavedMsg(
      `Indicação de ${friendName.trim()} registrada! Assim que ela concluir a 1ª trança, seu cupom de ${formatCurrency(settings.referralDiscountAmount)} é liberado.`
    );
    setFriendName('');
  };

  const sortedHistory = [...clientBookings].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const completedReferralsCount = clientReferrals.filter((r) => r.completed).length;
  const igHandle = settings.instagram.replace(/^@/, '') || 'dk.braids';
  const prettyWhatsapp = formatWhatsAppPretty(currentClient.whatsapp);

  return (
    <div className="px-5 md:px-0 py-6 md:py-10 pb-[120px] space-y-5 max-w-2xl mx-auto animate-fade-in">
      {/* Top Logged-In Session Bar */}
      <section className="card-noir p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#121212] border border-[#C9A86A]/70 flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-[#C9A86A]" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#A1A1AA]">Meu perfil</p>
              <p className="text-[13px] font-medium text-white truncate">
                Logada como {currentClient.name} - {prettyWhatsapp}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#2A2A2E]">
          <button
            type="button"
            onClick={onQuickBook}
            className="flex-1 min-w-[120px] h-10 px-4 rounded-[10px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] font-display text-xs font-semibold transition-colors cursor-pointer"
          >
            Agendar
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="h-10 px-3.5 rounded-[10px] bg-[#121212] border border-[#2A2A2E] hover:border-[#C9A86A]/60 text-[#E4E4E7] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
            Sair / Trocar de conta
          </button>
        </div>
      </section>

      {/* Meus Dados */}
      <section className="card-noir p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-[#C9A86A]">
            Meus dados
          </h2>
          {profileSavedMsg && (
            <span role="status" className="text-[11px] text-emerald-400">
              {profileSavedMsg}
            </span>
          )}
        </div>

        <div className="divide-y divide-[#2A2A2E]">
          {/* Nome */}
          <div className="py-3 first:pt-0 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#A1A1AA]">Nome</p>
                {!editingName && (
                  <p className="text-sm text-white font-medium mt-0.5 truncate">
                    {currentClient.name}
                  </p>
                )}
              </div>
              {!editingName && (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(currentClient.name);
                    setNameError('');
                    setEditingName(true);
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[#2A2A2E] bg-[#121212] hover:border-[#C9A86A]/60 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3 h-3 text-[#C9A86A]" strokeWidth={1.6} />
                  Editar
                </button>
              )}
            </div>

            {editingName && (
              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    setNameError('');
                  }}
                  placeholder="Seu nome completo"
                  className="w-full h-10 px-3 rounded-[10px] bg-[#121212] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-[#C9A86A]"
                />
                {nameError && (
                  <p role="alert" className="text-[11px] text-red-400">
                    {nameError}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="h-9 px-4 rounded-[8px] bg-[#C9A86A] text-[#121212] text-xs font-semibold cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingName(false);
                      setNameError('');
                    }}
                    className="h-9 px-3 rounded-[8px] border border-[#2A2A2E] text-[#A1A1AA] hover:text-white text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* WhatsApp */}
          <div className="py-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#A1A1AA]">WhatsApp</p>
                {!editingWhatsapp && (
                  <p className="text-sm text-white font-medium tabular-nums mt-0.5">
                    {prettyWhatsapp}
                  </p>
                )}
              </div>
              {!editingWhatsapp && (
                <button
                  type="button"
                  onClick={() => {
                    setWhatsappDraft(
                      normalizeWhatsAppOnlyDigits(currentClient.whatsapp)
                    );
                    setWhatsappError('');
                    setEditingWhatsapp(true);
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[#2A2A2E] bg-[#121212] hover:border-[#C9A86A]/60 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3 h-3 text-[#C9A86A]" strokeWidth={1.6} />
                  Editar
                </button>
              )}
            </div>

            {editingWhatsapp && (
              <div className="space-y-2 pt-1">
                <input
                  type="tel"
                  inputMode="numeric"
                  value={whatsappDraft}
                  onChange={(e) => {
                    setWhatsappDraft(e.target.value.replace(/\D/g, '').slice(0, 11));
                    setWhatsappError('');
                  }}
                  placeholder="11999999999"
                  className="w-full h-10 px-3 rounded-[10px] bg-[#121212] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-[#C9A86A]"
                />
                {whatsappError && (
                  <p role="alert" className="text-[11px] text-red-400">
                    {whatsappError}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveWhatsapp}
                    className="h-9 px-4 rounded-[8px] bg-[#C9A86A] text-[#121212] text-xs font-semibold cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWhatsapp(false);
                      setWhatsappError('');
                    }}
                    className="h-9 px-3 rounded-[8px] border border-[#2A2A2E] text-[#A1A1AA] hover:text-white text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Data de nascimento */}
          <div className="py-3 last:pb-0 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#A1A1AA]">Data de nascimento</p>
                {!editingBirth && (
                  <p className="text-sm text-white font-medium tabular-nums mt-0.5">
                    {currentClient.birthDate
                      ? formatDateBR(currentClient.birthDate)
                      : 'Não informada'}
                  </p>
                )}
              </div>
              {!editingBirth && (
                <button
                  type="button"
                  onClick={() => {
                    setBirthDraft(currentClient.birthDate ?? '');
                    setEditingBirth(true);
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[#2A2A2E] bg-[#121212] hover:border-[#C9A86A]/60 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3 h-3 text-[#C9A86A]" strokeWidth={1.6} />
                  Editar
                </button>
              )}
            </div>

            {editingBirth && (
              <div className="space-y-2 pt-1">
                <input
                  type="date"
                  value={birthDraft}
                  onChange={(e) => setBirthDraft(e.target.value)}
                  className="w-full h-10 px-3 rounded-[10px] bg-[#121212] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-[#C9A86A]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveBirthDate}
                    className="h-9 px-4 rounded-[8px] bg-[#C9A86A] text-[#121212] text-xs font-semibold cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBirth(false)}
                    className="h-9 px-3 rounded-[8px] border border-[#2A2A2E] text-[#A1A1AA] hover:text-white text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Meu Cartão Fidelidade (NO client switcher) */}
      <LoyaltyCard
        client={currentClient}
        clients={clients}
        target={settings.loyaltyTarget}
        discountPercent={settings.loyaltyDiscountPercent}
        onUseLoyaltyDiscount={onUseLoyaltyDiscount}
      />

      {/* Meus Cupons */}
      <section className="card-noir p-5 sm:p-6 space-y-3.5">
        <p className="text-[10px] tracking-[0.2em] uppercase text-[#C9A86A] font-semibold flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5" strokeWidth={1.8} />
          Meus cupons
        </p>

        {clientCoupons.length === 0 ? (
          <p className="text-xs text-[#A1A1AA]">
            Nenhum cupom ativo disponível no momento.
          </p>
        ) : (
          <div className="space-y-2.5">
            {clientCoupons.map((cpn) => (
              <div
                key={cpn.id}
                className="rounded-[12px] bg-[#121212] border border-[#2A2A2E] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-display text-sm font-semibold text-white tracking-[0.04em] truncate">
                    {cpn.code}
                  </p>
                  <p className="text-xs text-[#C9A86A] tabular-nums">
                    {cpn.type === 'percent'
                      ? `${cpn.value}% OFF`
                      : `${formatCurrency(cpn.value)} OFF`}
                    {cpn.expiresAt ? ` · válido até ${formatDateBR(cpn.expiresAt)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCoupon(cpn)}
                  className="h-8 px-3 rounded-[8px] border border-[#2A2A2E] hover:border-[#C9A86A] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedCouponId === cpn.id ? (
                    <>
                      <Check className="w-3 h-3 text-[#C9A86A]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#A1A1AA]" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Minhas Indicações */}
      <section className="card-noir p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#C9A86A] font-semibold flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5" strokeWidth={1.8} />
              Minhas indicações
            </p>
            <p className="text-sm text-white font-medium leading-relaxed">
              Indique uma amiga, quando ela fizer a 1ª trança você ganha{' '}
              {formatCurrency(settings.referralDiscountAmount)} OFF na próxima
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-display text-lg font-semibold text-white tabular-nums leading-none">
              {clientReferrals.length}
            </p>
            <p className="text-[10px] text-[#A1A1AA] mt-0.5 whitespace-nowrap">
              {clientReferrals.length === 1 ? 'amiga indicada' : 'amigas indicadas'}
            </p>
          </div>
        </div>

        {clientReferrals.length > 0 && (
          <div className="rounded-[10px] bg-[#121212] border border-[#2A2A2E] px-3.5 py-2.5 text-xs text-[#A1A1AA]">
            {completedReferralsCount}{' '}
            {completedReferralsCount === 1
              ? 'indicação concluída'
              : 'indicações concluídas'}
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="referral-friend-name"
              className="block text-xs text-[#A1A1AA]"
            >
              Nome da amiga indicada
            </label>
            <input
              id="referral-friend-name"
              type="text"
              value={friendName}
              onChange={(e) => {
                setFriendName(e.target.value);
                setReferralError('');
              }}
              placeholder="Ex: Ana Paula"
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#121212] border border-[#2A2A2E] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#C9A86A]"
            />
          </div>

          {referralError && (
            <p role="alert" className="text-xs text-red-400">
              {referralError}
            </p>
          )}

          {referralSavedMsg && (
            <p role="status" className="text-xs text-emerald-400 leading-relaxed">
              {referralSavedMsg}
            </p>
          )}

          <a
            href={referralUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleReferralClick}
            className="w-full h-[48px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] font-display text-xs font-semibold tracking-[0.08em] uppercase flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4" strokeWidth={1.8} />
            Indicar no WhatsApp
          </a>
        </div>
      </section>

      {/* Meu Histórico */}
      <section className="card-noir p-5 sm:p-6 space-y-3.5">
        <p className="text-[10px] tracking-[0.2em] uppercase text-[#C9A86A] font-semibold flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" strokeWidth={1.8} />
          Meu histórico ({sortedHistory.length})
        </p>

        {sortedHistory.length === 0 ? (
          <p className="text-xs text-[#A1A1AA]">
            Você ainda não tem agendamentos registrados.
          </p>
        ) : (
          <div className="divide-y divide-[#2A2A2E]">
            {sortedHistory.slice(0, 12).map((b) => (
              <div
                key={b.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-white font-medium truncate">
                    {b.serviceName}
                  </p>
                  <p className="text-[#A1A1AA] tabular-nums mt-0.5">
                    {formatDateBR(b.date)} · {b.time} · {b.status}
                  </p>
                </div>
                <span className="text-[#C9A86A] font-semibold tabular-nums shrink-0">
                  {formatCurrency(b.servicePrice)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="gold-rule" aria-hidden="true" />

      {/* Contact Rows */}
      <section className="card-noir divide-y divide-[#2A2A2E] overflow-hidden">
        <a
          href={`https://instagram.com/${igHandle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-4.5 flex items-center gap-4 hover:bg-[#232326] transition-colors"
        >
          <Instagram className="w-4 h-4 text-white shrink-0" strokeWidth={1.4} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A1A1AA] tracking-[0.06em] font-light">
              Instagram
            </p>
            <p className="text-sm font-medium text-white truncate mt-0.5">
              {settings.instagram}
            </p>
          </div>
        </a>

        <a
          href={buildDirectWhatsAppUrl(undefined, settings.whatsappNumber)}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-4.5 flex items-center gap-4 hover:bg-[#232326] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-white shrink-0" strokeWidth={1.4} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A1A1AA] tracking-[0.06em] font-light">
              WhatsApp
            </p>
            <p className="text-sm font-medium text-white tabular-nums truncate mt-0.5">
              {formatWhatsAppDisplay(settings.whatsappNumber)}
            </p>
          </div>
        </a>

        <div className="px-5 py-4.5 flex items-center gap-4">
          <MapPin className="w-4 h-4 text-white shrink-0" strokeWidth={1.4} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A1A1AA] tracking-[0.06em] font-light">
              Endereço
            </p>
            <p className="text-sm font-medium text-white mt-0.5">
              {settings.address}
            </p>
          </div>
        </div>

        <div className="px-5 py-4.5 flex items-center gap-4">
          <Clock className="w-4 h-4 text-white shrink-0" strokeWidth={1.4} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A1A1AA] tracking-[0.06em] font-light">
              Horário
            </p>
            <p className="text-sm font-medium text-white mt-0.5">
              {settings.hoursLabel}
            </p>
          </div>
        </div>

        <div className="px-5 py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] text-[#A1A1AA] tracking-[0.06em] font-light">
              Chave Pix (Sinal {settings.depositPercent}%)
            </p>
            <p className="text-sm font-medium text-white truncate mt-0.5">
              {settings.pixKey}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyPix}
            className="h-9 px-3.5 rounded-[10px] border border-[#C9A86A] hover:bg-[#C9A86A] hover:text-[#121212] text-[#C9A86A] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            {copiedPix ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </>
            )}
          </button>
        </div>
      </section>

      {/* Excluir minha conta */}
      <section className="card-noir p-5 space-y-3">
        {!confirmDeleteOpen ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="w-full h-[44px] rounded-[12px] border border-[#2A2A2E] bg-[#121212] hover:border-red-500/40 text-[#A1A1AA] hover:text-red-300 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            Excluir minha conta
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-white leading-relaxed">
              Tem certeza? Seus agendamentos futuros serão cancelados.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onDeleteAccount}
                className="flex-1 h-10 rounded-[10px] bg-red-600/85 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-10 px-4 rounded-[10px] border border-[#2A2A2E] text-[#A1A1AA] hover:text-white text-xs cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
