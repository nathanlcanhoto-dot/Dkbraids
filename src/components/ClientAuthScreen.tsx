import React, { useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { AppSettings } from '../types';
import { DEFAULT_PROFILE_PHOTO } from '../data/defaultSettings';
import { normalizeWhatsAppOnlyDigits } from '../utils/clientAccount';

interface ClientAuthScreenProps {
  settings: AppSettings;
  noticeMessage?: string | null;
  onEnter: (payload: {
    name: string;
    whatsappDigits: string;
    birthDate?: string;
    isRecovery: boolean;
  }) => { ok: boolean; error?: string };
  onOpenAdmin: () => void;
}

export const ClientAuthScreen: React.FC<ClientAuthScreenProps> = ({
  settings,
  noticeMessage,
  onEnter,
  onOpenAdmin,
}) => {
  const [mode, setMode] = useState<'register' | 'recover'>('register');
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');

  const handlePhoneChange = (raw: string) => {
    const onlyNumbers = raw.replace(/\D/g, '').slice(0, 11);
    setWhatsapp(onlyNumbers);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const digits = normalizeWhatsAppOnlyDigits(whatsapp);

    if (trimmedName.length < 2) {
      setError('Informe seu nome completo.');
      return;
    }
    if (digits.length < 10) {
      setError('Informe seu WhatsApp com DDD (só números, ex: 11999999999).');
      return;
    }
    if (mode === 'register' && !accepted) {
      setError('Marque a opção de concordância para continuar.');
      return;
    }

    const res = onEnter({
      name: trimmedName,
      whatsappDigits: digits,
      birthDate: mode === 'register' && birthDate ? birthDate : undefined,
      isRecovery: mode === 'recover',
    });

    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  const photoSrc = settings.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO;

  return (
    <div className="min-h-screen bg-[#121212] text-white flex flex-col justify-between px-5 pt-10 pb-[120px] overflow-y-auto">
      <div className="w-full max-w-md mx-auto space-y-6 animate-fade-in">
        {/* Studio Avatar & Greeting */}
        <div className="text-center space-y-3">
          <div className="w-20 h-20 rounded-full overflow-hidden border border-[#C9A86A] p-0.5 bg-[#1C1C1E] mx-auto">
            <div className="w-full h-full rounded-full overflow-hidden bg-[#121212]">
              <img
                src={photoSrc}
                alt={settings.salonName}
                className="w-full h-full object-cover object-center scale-[1.02]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-medium text-white leading-snug">
              {mode === 'register'
                ? 'Oi, bem-vinda na DK Braids 💖'
                : 'Recuperar meus agendamentos'}
            </h1>
            <p className="text-[13px] text-[#A1A1AA] leading-relaxed">
              {mode === 'register'
                ? 'Pra agendar, só preciso do seu nome e WhatsApp'
                : 'Informe seu nome e WhatsApp para voltar pra sua conta'}
            </p>
          </div>
        </div>

        {/* Optional banner (e.g. account deleted message) */}
        {noticeMessage && (
          <div
            role="status"
            className="rounded-[12px] bg-[#1C1C1E] border border-[#C9A86A]/45 px-4 py-3 text-center text-[13px] text-white"
          >
            {noticeMessage}
          </div>
        )}

        {/* Entry Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-5 sm:p-6 space-y-4"
        >
          {mode === 'recover' && (
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              Voltar
            </button>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="client-auth-name"
              className="block text-xs text-[#A1A1AA]"
            >
              Nome completo
            </label>
            <input
              id="client-auth-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="Ex: Maria Eduarda Silva"
              autoComplete="name"
              className="w-full h-12 px-4 rounded-[12px] bg-[#121212] border border-[#2A2A2E] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#C9A86A]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="client-auth-whatsapp"
              className="block text-xs text-[#A1A1AA]"
            >
              WhatsApp (com DDD, só números)
            </label>
            <input
              id="client-auth-whatsapp"
              type="tel"
              inputMode="numeric"
              value={whatsapp}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="11999999999"
              autoComplete="tel"
              className="w-full h-12 px-4 rounded-[12px] bg-[#121212] border border-[#2A2A2E] text-white placeholder:text-[#666666] text-sm tabular-nums focus:outline-none focus:border-[#C9A86A]"
            />
          </div>

          {mode === 'register' && (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="client-auth-birth"
                  className="block text-xs text-[#A1A1AA]"
                >
                  Data de nascimento{' '}
                  <span className="text-[#71717A]">(opcional, pode pular)</span>
                </label>
                <input
                  id="client-auth-birth"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full h-12 px-4 rounded-[12px] bg-[#121212] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-[#C9A86A]"
                />
              </div>

              <label
                htmlFor="client-auth-consent"
                className="flex items-start gap-3 pt-1 cursor-pointer select-none"
              >
                <span
                  className={`mt-0.5 w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                    accepted
                      ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
                      : 'bg-[#121212] border-[#3A3A3E]'
                  }`}
                >
                  {accepted && <Check className="w-3.5 h-3.5" strokeWidth={2.6} />}
                </span>
                <input
                  id="client-auth-consent"
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => {
                    setAccepted(e.target.checked);
                    setError('');
                  }}
                  className="sr-only"
                />
                <span className="text-xs text-[#D4D4D8] leading-relaxed">
                  Concordo que meus dados sejam usados só para meu agendamento
                </span>
              </label>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs text-red-400 bg-[#121212] border border-red-500/30 rounded-[10px] px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={mode === 'register' && !accepted}
            className="w-full h-[48px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] text-[#121212] font-display text-[13px] font-semibold transition-colors cursor-pointer"
          >
            {mode === 'register' ? 'Entrar' : 'Recuperar e entrar'}
          </button>
        </form>

        {/* Recovery toggle */}
        {mode === 'register' && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode('recover');
                setError('');
              }}
              className="text-[13px] text-[#C9A86A] hover:underline cursor-pointer"
            >
              Já tenho conta? Recuperar meus agendamentos
            </button>
          </div>
        )}

        {/* Discreet Admin access */}
        <div className="pt-4 border-t border-[#2A2A2E] text-center">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="text-[11px] tracking-[0.08em] text-[#A1A1AA] hover:text-[#C9A86A] transition-colors py-1.5 cursor-pointer"
          >
            Sou a DK
          </button>
        </div>
      </div>
    </div>
  );
};
