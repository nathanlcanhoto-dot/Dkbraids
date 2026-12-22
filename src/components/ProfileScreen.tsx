import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Gift,
  Instagram,
  MapPin,
  MessageCircle,
  User,
} from 'lucide-react';
import { AppSettings, ClientRecord } from '../types';
import {
  DEFAULT_APP_SETTINGS,
  formatWhatsAppDisplay,
} from '../data/defaultSettings';
import {
  buildDirectWhatsAppUrl,
  buildReferralWhatsAppUrl,
  formatCurrency,
} from '../utils/storage';
import { LoyaltyCard } from './LoyaltyCard';

interface ProfileScreenProps {
  activeClient?: ClientRecord | null;
  clients: ClientRecord[];
  settings?: AppSettings;
  savedClientName: string;
  onUpdateClientName: (name: string) => void;
  onUseLoyaltyDiscount: (clientId: string) => void;
  onCreateReferral: (params: {
    referrerName: string;
    referrerClientId?: string;
    friendName: string;
  }) => void;
  onQuickBook: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  activeClient,
  clients,
  settings = DEFAULT_APP_SETTINGS,
  savedClientName,
  onUpdateClientName,
  onUseLoyaltyDiscount,
  onCreateReferral,
  onQuickBook,
}) => {
  const [copiedPix, setCopiedPix] = useState(false);
  const [referrerName, setReferrerName] = useState(savedClientName || activeClient?.name || '');
  const [friendName, setFriendName] = useState('');
  const [referralError, setReferralError] = useState('');
  const [referralSavedMsg, setReferralSavedMsg] = useState('');

  const handleCopyPix = async () => {
    try {
      await navigator.clipboard.writeText(settings.pixKey);
    } catch {
      // Clipboard fallback silently handled
    }
    setCopiedPix(true);
    window.setTimeout(() => setCopiedPix(false), 2200);
  };

  const handleSelectClient = (name: string) => {
    onUpdateClientName(name);
    if (name) {
      setReferrerName(name);
    }
  };

  const effectiveReferrer = (referrerName || savedClientName || activeClient?.name || '').trim();
  const referralUrl = buildReferralWhatsAppUrl({
    referrerName: effectiveReferrer || 'sua amiga',
  });

  const handleReferralClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setReferralError('');
    setReferralSavedMsg('');

    if (effectiveReferrer.length < 2) {
      e.preventDefault();
      setReferralError('Informe seu nome para a DK saber que a indicação foi sua.');
      return;
    }
    if (friendName.trim().length < 2) {
      e.preventDefault();
      setReferralError('Digite o nome da amiga indicada antes de enviar.');
      return;
    }

    onUpdateClientName(effectiveReferrer);
    onCreateReferral({
      referrerName: effectiveReferrer,
      referrerClientId: activeClient?.id,
      friendName: friendName.trim(),
    });
    setReferralSavedMsg(
      `Indicação de ${friendName.trim()} registrada! Assim que ela concluir a 1ª trança, seu cupom de ${formatCurrency(settings.referralDiscountAmount)} é liberado.`
    );
    setFriendName('');
  };

  const igHandle = settings.instagram.replace(/^@/, '') || 'dk.braids';
  const displayClientName = savedClientName || activeClient?.name || '';

  return (
    <div className="px-5 md:px-0 py-6 md:py-10 space-y-5 max-w-2xl mx-auto animate-fade-in">
      {/* Client-only Profile Header */}
      <section className="card-noir p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#121212] border border-[#2A2A2E] flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-[#C9A86A]" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#A1A1AA]">Meu perfil</p>
            <h1 className="font-display text-base font-medium text-white truncate">
              {displayClientName || 'Bem-vinda!'}
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={onQuickBook}
          className="h-10 px-4 rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] font-display text-xs font-semibold shrink-0 transition-colors cursor-pointer"
        >
          Agendar
        </button>
      </section>

      {/* Loyalty Card */}
      <LoyaltyCard
        client={activeClient}
        clients={clients}
        target={settings.loyaltyTarget}
        discountPercent={settings.loyaltyDiscountPercent}
        onSelectClientName={handleSelectClient}
        onUseLoyaltyDiscount={onUseLoyaltyDiscount}
      />

      {/* Indique uma amiga e ganhe */}
      <section className="card-noir p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <p className="text-[10px] tracking-[0.2em] uppercase text-dk-accent font-semibold flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5" strokeWidth={1.8} />
            Indique uma amiga e ganhe
          </p>
          <p className="text-sm text-white font-medium leading-relaxed">
            Indique uma amiga, quando ela fizer a 1ª trança você ganha{' '}
            {formatCurrency(settings.referralDiscountAmount)} OFF na próxima
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="referral-your-name"
              className="block text-xs text-[#A8A8A8]"
            >
              Seu nome
            </label>
            <input
              id="referral-your-name"
              type="text"
              value={referrerName}
              onChange={(e) => {
                setReferrerName(e.target.value);
                setReferralError('');
              }}
              placeholder="Como a DK te conhece"
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#C6A15B]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="referral-friend-name"
              className="block text-xs text-[#A8A8A8]"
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
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#C6A15B]"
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
            className="w-full h-12 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] active:scale-[0.98] text-[#0F0F0F] font-display text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4" strokeWidth={1.9} />
            Indicar no WhatsApp
          </a>

          <p className="text-[11px] text-[#7A7A7A] font-light">
            O cupom de {formatCurrency(settings.referralDiscountAmount)} é liberado após confirmar que sua amiga realizou a primeira trança.
          </p>
        </div>
      </section>

      <div className="gold-rule" aria-hidden="true" />

      {/* Contact Rows */}
      <section className="card-noir divide-y divide-[#262626] overflow-hidden">
        <a
          href={`https://instagram.com/${igHandle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-4.5 flex items-center gap-4 hover:bg-[#202020] transition-colors"
        >
          <Instagram className="w-4 h-4 text-white shrink-0" strokeWidth={1.4} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A8A8A8] tracking-[0.06em] font-light">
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
          className="px-5 py-4.5 flex items-center gap-4 hover:bg-[#202020] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-white shrink-0" strokeWidth={1.4} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A8A8A8] tracking-[0.06em] font-light">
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
            <p className="text-[11px] text-[#A8A8A8] tracking-[0.06em] font-light">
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
            <p className="text-[11px] text-[#A8A8A8] tracking-[0.06em] font-light">
              Horário
            </p>
            <p className="text-sm font-medium text-white mt-0.5">
              {settings.hoursLabel}
            </p>
          </div>
        </div>

        <div className="px-5 py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] text-[#A8A8A8] tracking-[0.06em] font-light">
              Chave Pix (Sinal {settings.depositPercent}%)
            </p>
            <p className="text-sm font-medium text-white truncate mt-0.5">
              {settings.pixKey}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyPix}
            className="h-9 px-3.5 rounded-[10px] border border-dk-accent hover:bg-dk-accent hover:text-[#0F0F0F] text-dk-accent text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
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
    </div>
  );
};
