import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Palette,
  RotateCcw,
  Store,
  Type,
  User,
} from 'lucide-react';
import { AppSettings, GalleryItem, ThemePreset } from '../../types';
import {
  DEFAULT_ABOUT_PHOTO,
  DEFAULT_APP_SETTINGS,
  DEFAULT_PROFILE_PHOTO,
  parseFlexiblePrice,
  THEME_PRESETS,
} from '../../data/defaultSettings';
import {
  compressImageToDataUrl,
  SERVICE_CATEGORIES_FORM,
} from '../../utils/storage';
import { DkLogo } from '../DkLogo';

type SettingsSection =
  | 'salao'
  | 'home'
  | 'sobre'
  | 'categorias'
  | 'galeria'
  | 'regras'
  | 'cores';

interface AdminSettingsTabProps {
  settings: AppSettings;
  galleryItems: GalleryItem[];
  onSaveSettings: (next: AppSettings) => void;
  onResetSettings: () => void;
  onPreviewAsClient: () => void;
  onGoToTab: (tab: 'servicos' | 'galeria') => void;
}

const SECTION_TABS: {
  id: SettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'salao', label: 'Salão', icon: Store },
  { id: 'home', label: 'Tela Inicial', icon: Type },
  { id: 'sobre', label: 'Sobre a Drika', icon: User },
  { id: 'categorias', label: 'Categorias', icon: Layers },
  { id: 'galeria', label: 'Galeria', icon: ImageIcon },
  { id: 'regras', label: 'Regras e Mensagens', icon: MessageSquare },
  { id: 'cores', label: 'Cores', icon: Palette },
];

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  settings,
  galleryItems,
  onSaveSettings,
  onResetSettings,
  onPreviewAsClient,
  onGoToTab,
}) => {
  const [section, setSection] = useState<SettingsSection>('salao');
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [depositPercentInput, setDepositPercentInput] = useState(
    String(settings.depositPercent)
  );
  const [blowdryFeeInput, setBlowdryFeeInput] = useState(
    String(settings.blowdryFee).replace('.', ',')
  );
  const [referralInput, setReferralInput] = useState(
    String(settings.referralDiscountAmount).replace('.', ',')
  );
  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAboutPhoto, setUploadingAboutPhoto] = useState(false);
  const [aboutPhotoError, setAboutPhotoError] = useState('');
  const aboutPhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(settings);
    setDepositPercentInput(String(settings.depositPercent));
    setBlowdryFeeInput(String(settings.blowdryFee).replace('.', ','));
    setReferralInput(String(settings.referralDiscountAmount).replace('.', ','));
  }, [settings]);

  const showSavedToast = (msg = 'Salvo! ✅') => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  // WhatsApp DDD check
  const rawWaDigits = draft.whatsappNumber.replace(/\D/g, '');
  const waWithoutCountry =
    rawWaDigits.startsWith('55') && rawWaDigits.length >= 12
      ? rawWaDigits.slice(2)
      : rawWaDigits;
  const whatsappMissingDdd =
    rawWaDigits.length > 0 && waWithoutCountry.length < 10;

  const commitSave = (customDraft?: AppSettings) => {
    const base = customDraft ?? draft;
    const parsedDepositPct = Number(depositPercentInput.replace(',', '.'));
    const parsedBlowdryFee = parseFlexiblePrice(blowdryFeeInput);
    const parsedReferral = parseFlexiblePrice(referralInput);

    const safeStart = Math.min(21, Math.max(5, Number(base.workStartHour) || 9));
    const safeEnd = Math.min(
      23,
      Math.max(safeStart + 1, Number(base.workEndHour) || 19)
    );

    const normalized: AppSettings = {
      ...base,
      salonName: base.salonName.trim() || DEFAULT_APP_SETTINGS.salonName,
      homeTitle: base.homeTitle.trim() || base.salonName.trim() || DEFAULT_APP_SETTINGS.homeTitle,
      homeCtaText: base.homeCtaText.trim() || DEFAULT_APP_SETTINGS.homeCtaText,
      aboutTitle: base.aboutTitle.trim() || DEFAULT_APP_SETTINGS.aboutTitle,
      aboutLocation:
        base.aboutLocation?.trim() || DEFAULT_APP_SETTINGS.aboutLocation,
      aboutBio: base.aboutBio.trim() || DEFAULT_APP_SETTINGS.aboutBio,
      aboutHintText:
        base.aboutHintText?.trim() || DEFAULT_APP_SETTINGS.aboutHintText,
      aboutHighlights:
        base.aboutHighlights && base.aboutHighlights.length > 0
          ? base.aboutHighlights.map((h) => h.trim())
          : DEFAULT_APP_SETTINGS.aboutHighlights,
      whatsappNumber: rawWaDigits || DEFAULT_APP_SETTINGS.whatsappNumber,
      workStartHour: safeStart,
      workEndHour: safeEnd,
      depositPercent:
        Number.isFinite(parsedDepositPct) && parsedDepositPct >= 0 && parsedDepositPct <= 100
          ? Math.round(parsedDepositPct)
          : settings.depositPercent,
      blowdryFee:
        Number.isFinite(parsedBlowdryFee) && parsedBlowdryFee >= 0
          ? parsedBlowdryFee
          : settings.blowdryFee,
      lateToleranceMinutes: Math.max(
        0,
        Math.min(120, Math.round(Number(base.lateToleranceMinutes) || 20))
      ),
      bufferMinutes: Math.max(0, Math.min(180, Number(base.bufferMinutes) || 0)),
      loyaltyTarget: Math.max(1, Math.min(20, Math.round(Number(base.loyaltyTarget) || 5))),
      loyaltyDiscountPercent: Math.max(
        1,
        Math.min(100, Math.round(Number(base.loyaltyDiscountPercent) || 20))
      ),
      referralDiscountAmount:
        Number.isFinite(parsedReferral) && parsedReferral >= 1
          ? parsedReferral
          : settings.referralDiscountAmount,
      birthdayDiscountPercent: Math.max(
        1,
        Math.min(100, Math.round(Number(base.birthdayDiscountPercent) || 15))
      ),
      returnDays: {
        boxBraids: Math.max(1, Number(base.returnDays.boxBraids) || 45),
        nago: Math.max(1, Number(base.returnDays.nago) || 15),
        crochet: Math.max(1, Number(base.returnDays.crochet) || 30),
        twist: Math.max(1, Number(base.returnDays.twist) || 30),
        fulani: Math.max(1, Number(base.returnDays.fulani) || 30),
        goddess: Math.max(1, Number(base.returnDays.goddess) || 30),
        infantil: Math.max(1, Number(base.returnDays.infantil) || 20),
        defaultDays: Math.max(1, Number(base.returnDays.defaultDays) || 30),
      },
    };

    setDraft(normalized);
    onSaveSettings(normalized);
    showSavedToast('Salvo! ✅');
  };

  const handleProfilePhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 720, 0.85);
      const updated: AppSettings = {
        ...draft,
        profilePhoto: dataUrl,
      };
      setDraft(updated);
      commitSave(updated);
      showSavedToast('Foto de perfil atualizada!');
    } catch {
      setPhotoError('Não foi possível carregar a foto. Tente outra imagem.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleResetProfilePhoto = () => {
    setPhotoError('');
    const updated: AppSettings = {
      ...draft,
      profilePhoto: DEFAULT_PROFILE_PHOTO,
    };
    setDraft(updated);
    commitSave(updated);
    showSavedToast('Foto oficial restaurada!');
  };

  const handleAboutPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAboutPhotoError('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }
    setAboutPhotoError('');
    setUploadingAboutPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1080, 0.88);
      const updated: AppSettings = {
        ...draft,
        aboutPhoto: dataUrl,
      };
      setDraft(updated);
      commitSave(updated);
      showSavedToast('Foto de apresentação atualizada!');
    } catch {
      setAboutPhotoError('Não foi possível carregar a foto. Tente outra imagem.');
    } finally {
      setUploadingAboutPhoto(false);
    }
  };

  const handleResetAboutPhoto = () => {
    setAboutPhotoError('');
    const updated: AppSettings = {
      ...draft,
      aboutPhoto: DEFAULT_ABOUT_PHOTO,
    };
    setDraft(updated);
    commitSave(updated);
    showSavedToast('Foto padrão restaurada!');
  };

  const activeProfilePhoto = draft.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO;
  const activeAboutPhoto = draft.aboutPhoto?.trim() || DEFAULT_ABOUT_PHOTO;
  const safeHighlights =
    draft.aboutHighlights && draft.aboutHighlights.length >= 4
      ? draft.aboutHighlights.slice(0, 4)
      : [
          draft.aboutHighlights?.[0] ?? DEFAULT_APP_SETTINGS.aboutHighlights[0],
          draft.aboutHighlights?.[1] ?? DEFAULT_APP_SETTINGS.aboutHighlights[1],
          draft.aboutHighlights?.[2] ?? DEFAULT_APP_SETTINGS.aboutHighlights[2],
          draft.aboutHighlights?.[3] ?? DEFAULT_APP_SETTINGS.aboutHighlights[3],
        ];
  const featuredPhoto = galleryItems.find((g) => g.featured && g.consentGranted);

  return (
    <section className="space-y-5">
      {/* Header & Global Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
            Personalizar App
          </h2>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">
            Altere textos, valores, regras e cores sem perder seus agendamentos.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={onPreviewAsClient}
            className="h-9 px-3 rounded-[10px] border border-[#2A2A2E] bg-[#1C1C1E] hover:border-dk-accent text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-dk-accent" strokeWidth={1.6} />
            Ver como a cliente vê
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-9 px-3 rounded-[10px] border border-[#2A2A2E] bg-[#1C1C1E] hover:border-[#4A4A50] text-[#A1A1AA] hover:text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
              Restaurar padrão
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-[#1C1C1E] border border-[#3A3A3E] rounded-[10px] p-1">
              <span className="text-[11px] text-[#D4D4D8] px-1.5">
                Restaurar textos e regras?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetSettings();
                  setConfirmReset(false);
                  showSavedToast('Padrão restaurado');
                }}
                className="h-7 px-2.5 rounded-[7px] bg-dk-accent text-[#0F0F0F] text-[11px] font-semibold cursor-pointer"
              >
                Sim
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-7 px-2 rounded-[7px] text-[#A1A1AA] hover:text-white text-[11px] cursor-pointer"
              >
                Não
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-section navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {SECTION_TABS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`h-9 px-3 rounded-[10px] border text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'border-dk-accent bg-[#1C1C1E] text-dk-accent font-medium'
                  : 'border-[#2A2A2E] bg-[#121212] text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
              {label}
            </button>
          );
        })}
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* SECTION 1: DADOS DO SALÃO */}
      {section === 'salao' && (
        <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-white">Dados do Salão</h3>
            <p className="text-[11px] text-[#A1A1AA]">
              Atualiza automaticamente a foto, WhatsApp, Pix, trava de horário e sinal em todo o app.
            </p>
          </div>

          {/* Foto de Perfil da DK */}
          <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-20 h-20 rounded-full overflow-hidden border border-[#C9A86A] p-0.5 bg-[#141414] shrink-0 mx-auto sm:mx-0">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#0F0F0F]">
                <img
                  src={activeProfilePhoto}
                  alt={draft.salonName || 'Foto de Perfil da DK'}
                  className="w-full h-full object-cover object-center scale-[1.02]"
                />
              </div>
            </div>

            <div className="space-y-1 min-w-0 flex-1 text-center sm:text-left">
              <p className="text-xs font-medium text-white">
                Foto de Perfil da DK
              </p>
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                Aparece no topo da Home, no Admin e no rodapé do agendamento. Imagens altas são centralizadas sem distorcer.
              </p>
              {photoError && (
                <p role="alert" className="text-[11px] text-red-400">
                  {photoError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 shrink-0">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handleProfilePhotoChange}
                className="hidden"
                aria-label="Selecionar foto de perfil da DK"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="h-9 px-3.5 rounded-[10px] bg-dk-accent hover:opacity-90 disabled:opacity-60 text-[#0F0F0F] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" strokeWidth={1.9} />
                {uploadingPhoto ? 'Carregando...' : 'Trocar foto'}
              </button>
              {activeProfilePhoto !== DEFAULT_PROFILE_PHOTO && (
                <button
                  type="button"
                  onClick={handleResetProfilePhoto}
                  className="h-8 px-3 rounded-[9px] border border-[#3A3A3E] text-[#A1A1AA] hover:text-white text-[11px] cursor-pointer whitespace-nowrap"
                >
                  Restaurar oficial
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Nome do salão</label>
              <input
                type="text"
                value={draft.salonName}
                onChange={(e) => setDraft({ ...draft, salonName: e.target.value })}
                placeholder="DK BRAIDS"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
              {!draft.salonName.trim() && (
                <p className="text-[11px] text-dk-accent">
                  Se ficar vazio, o app usa &ldquo;DK BRAIDS&rdquo;.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Slogan / frase curta</label>
              <input
                type="text"
                value={draft.slogan}
                onChange={(e) => setDraft({ ...draft, slogan: e.target.value })}
                placeholder="Tranças que empoderam"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">WhatsApp (com DDD)</label>
              <input
                type="tel"
                value={draft.whatsappNumber}
                onChange={(e) =>
                  setDraft({ ...draft, whatsappNumber: e.target.value })
                }
                placeholder="Ex: 5511999999999"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
              {whatsappMissingDdd && (
                <p className="text-[11px] text-[#E8A0B4]">
                  Coloque DDD, ex: 77999999999
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Chave Pix para sinal</label>
              <input
                type="text"
                value={draft.pixKey}
                onChange={(e) => setDraft({ ...draft, pixKey: e.target.value })}
                placeholder="CPF, telefone ou e-mail"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Instagram (@)</label>
              <input
                type="text"
                value={draft.instagram}
                onChange={(e) => setDraft({ ...draft, instagram: e.target.value })}
                placeholder="@dk.braids"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Texto de horário</label>
              <input
                type="text"
                value={draft.hoursLabel}
                onChange={(e) => setDraft({ ...draft, hoursLabel: e.target.value })}
                placeholder="Seg a Sáb 9h às 19h"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Início do expediente (hora)
              </label>
              <input
                type="number"
                min={5}
                max={21}
                value={draft.workStartHour}
                onChange={(e) =>
                  setDraft({ ...draft, workStartHour: Number(e.target.value) })
                }
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Fim do expediente (hora)
              </label>
              <input
                type="number"
                min={8}
                max={23}
                value={draft.workEndHour}
                onChange={(e) =>
                  setDraft({ ...draft, workEndHour: Number(e.target.value) })
                }
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Porcentagem do sinal (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={depositPercentInput}
                onChange={(e) => setDepositPercentInput(e.target.value)}
                placeholder="Ex: 50"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Valor da taxa de escova (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={blowdryFeeInput}
                onChange={(e) => setBlowdryFeeInput(e.target.value)}
                placeholder="Ex: 25,00"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Tolerância de atraso (min)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={draft.lateToleranceMinutes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    lateToleranceMinutes: Number(e.target.value),
                  })
                }
                placeholder="Ex: 20"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Intervalo entre clientes (minutos)
              </label>
              <input
                type="number"
                min={0}
                max={180}
                value={draft.bufferMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, bufferMinutes: Number(e.target.value) })
                }
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[#A1A1AA]">
              Endereço / Como chegar
            </label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              placeholder="Rua, número, bairro e referência"
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[#A1A1AA]">
              Regras de agendamento, cancelamento e atraso
            </label>
            <textarea
              rows={2}
              value={draft.bookingRulesText}
              onChange={(e) =>
                setDraft({ ...draft, bookingRulesText: e.target.value })
              }
              className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs leading-relaxed focus:outline-none focus:border-dk-accent"
            />
          </div>

          <button
            type="button"
            onClick={() => commitSave()}
            className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold tracking-[0.08em] uppercase cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      )}

      {/* SECTION 2: TEXTOS DA HOME + LIVE PREVIEW */}
      {section === 'home' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-white">
                Textos da Tela Inicial
              </h3>
              <p className="text-[11px] text-[#A1A1AA]">
                Edite os textos e veja a prévia ao vivo ao lado.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Título principal</label>
              <input
                type="text"
                value={draft.homeTitle}
                onChange={(e) => setDraft({ ...draft, homeTitle: e.target.value })}
                placeholder="DK BRAIDS"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Subtítulo</label>
              <input
                type="text"
                value={draft.homeSubtitle}
                onChange={(e) => setDraft({ ...draft, homeSubtitle: e.target.value })}
                placeholder="TRANÇAS & PENTEADOS"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Texto do botão de agendar
              </label>
              <input
                type="text"
                value={draft.homeCtaText}
                onChange={(e) => setDraft({ ...draft, homeCtaText: e.target.value })}
                placeholder="AGENDAR HORÁRIO"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Texto do card &ldquo;Como funciona&rdquo;
              </label>
              <textarea
                rows={2}
                value={draft.homeHowItWorksText}
                onChange={(e) =>
                  setDraft({ ...draft, homeHowItWorksText: e.target.value })
                }
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Texto do card &ldquo;Sinal&rdquo;
              </label>
              <textarea
                rows={2}
                value={draft.homeDepositText}
                onChange={(e) =>
                  setDraft({ ...draft, homeDepositText: e.target.value })
                }
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
              />
            </div>

            <button
              type="button"
              onClick={() => commitSave()}
              className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold tracking-[0.08em] uppercase cursor-pointer"
            >
              Salvar alterações
            </button>
          </div>

          {/* Live Preview */}
          <div className="rounded-[16px] bg-[#0F0F0F] border border-[#2A2A2E] p-5 space-y-4 flex flex-col justify-between">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              Prévia ao vivo
            </p>
            <div className="rounded-[12px] bg-[#121212] border border-[#2A2A2E] p-6 text-center space-y-3.5">
              <div className="w-20 h-20 rounded-full overflow-hidden border border-[#C9A86A] p-0.5 bg-[#141414] mx-auto">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#0F0F0F]">
                  <img
                    src={activeProfilePhoto}
                    alt={draft.salonName || 'DK Braids'}
                    className="w-full h-full object-cover object-center scale-[1.02]"
                  />
                </div>
              </div>
              <DkLogo size="md" stacked name={draft.homeTitle || draft.salonName} />
              {draft.slogan?.trim() && (
                <p className="text-[11px] text-[#E4E4E7]">{draft.slogan}</p>
              )}
              <p className="text-[10px] tracking-[0.3em] uppercase text-[#A1A1AA]">
                {draft.homeSubtitle || 'TRANÇAS & PENTEADOS'}
              </p>
              <div className="w-10 gold-rule mx-auto" />
              <div className="h-11 rounded-[10px] bg-dk-accent text-[#0F0F0F] text-xs font-bold tracking-[0.12em] uppercase flex items-center justify-center">
                {draft.homeCtaText || 'AGENDAR HORÁRIO'}
              </div>
              <div className="text-left pt-2">
                <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 space-y-1">
                  <p className="text-[11px] text-[#C9A86A] font-medium">
                    Como funciona
                  </p>
                  <p className="text-[12px] text-white leading-relaxed">
                    {draft.homeHowItWorksText}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2B: SOBRE A DRIKA */}
      {section === 'sobre' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-white">
                Tela cheia &ldquo;Quem sou eu&rdquo; (ao tocar na foto)
              </h3>
              <p className="text-[11px] text-[#A1A1AA]">
                Atualiza a foto cheia de apresentação e os textos exibidos abaixo dela, sem alterar a foto circular da Home.
              </p>
            </div>

            {/* Foto de apresentação da Drika */}
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-20 max-h-28 rounded-[10px] overflow-hidden border border-[#C9A86A] bg-[#121212] shrink-0 mx-auto sm:mx-0">
                <img
                  src={activeAboutPhoto}
                  alt="Foto de apresentação da Drika"
                  className="w-full h-auto block object-contain"
                />
              </div>
              <div className="space-y-0.5 min-w-0 flex-1 text-center sm:text-left">
                <p className="text-xs font-medium text-white">
                  Foto de apresentação da Drika
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  Aparece inteira em tela cheia, sem recortar nem distorcer (mantém os textos da imagem).
                </p>
                {aboutPhotoError && (
                  <p role="alert" className="text-[11px] text-red-400">
                    {aboutPhotoError}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                <input
                  ref={aboutPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAboutPhotoChange}
                  className="hidden"
                  aria-label="Selecionar foto de apresentação da Drika"
                />
                <button
                  type="button"
                  disabled={uploadingAboutPhoto}
                  onClick={() => aboutPhotoInputRef.current?.click()}
                  className="h-9 px-3 rounded-[10px] bg-dk-accent hover:opacity-90 disabled:opacity-60 text-[#121212] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" strokeWidth={1.9} />
                  {uploadingAboutPhoto ? 'Carregando...' : 'Trocar foto'}
                </button>
                {activeAboutPhoto !== DEFAULT_ABOUT_PHOTO && (
                  <button
                    type="button"
                    onClick={handleResetAboutPhoto}
                    className="h-7 px-2.5 rounded-[8px] border border-[#3A3A3E] text-[#A1A1AA] hover:text-white text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    Restaurar padrão
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Texto embaixo da foto na Home
              </label>
              <input
                type="text"
                value={draft.aboutHintText}
                onChange={(e) =>
                  setDraft({ ...draft, aboutHintText: e.target.value })
                }
                placeholder="Toque para me conhecer 💖"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Nome / Título</label>
              <input
                type="text"
                value={draft.aboutTitle}
                onChange={(e) => setDraft({ ...draft, aboutTitle: e.target.value })}
                placeholder="Andrielly, mas pode me chamar de Drika 🥰"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">Localização</label>
              <input
                type="text"
                value={draft.aboutLocation ?? ''}
                onChange={(e) =>
                  setDraft({ ...draft, aboutLocation: e.target.value })
                }
                placeholder="São Domingos - Guarulhos"
                className="w-full h-11 px-3.5 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#A1A1AA]">
                Texto de apresentação
              </label>
              <textarea
                rows={6}
                value={draft.aboutBio}
                onChange={(e) => setDraft({ ...draft, aboutBio: e.target.value })}
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs leading-relaxed focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#2A2A2E]">
              <p className="text-xs font-medium text-white">
                4 balõezinhos / chips
              </p>
              {safeHighlights.map((text, idx) => (
                <div key={idx} className="space-y-1">
                  <label className="block text-[11px] text-[#A1A1AA]">
                    Balão {idx + 1}
                  </label>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => {
                      const next = [...safeHighlights];
                      next[idx] = e.target.value;
                      setDraft({ ...draft, aboutHighlights: next });
                    }}
                    className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => commitSave()}
              className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#121212] text-xs font-semibold tracking-[0.08em] uppercase cursor-pointer"
            >
              Salvar alterações
            </button>
          </div>

          {/* Live Preview */}
          <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              Prévia da tela cheia
            </p>
            <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] overflow-hidden">
              <div className="w-full bg-[#121212]">
                <img
                  src={activeAboutPhoto}
                  alt="Drika"
                  className="w-full h-auto block object-contain"
                />
              </div>
              <div className="p-4 space-y-3 text-left">
                <div className="space-y-0.5">
                  <p className="font-display text-[15px] font-medium text-white leading-snug">
                    {draft.aboutTitle || DEFAULT_APP_SETTINGS.aboutTitle}
                  </p>
                  <p className="text-[12px] text-[#A1A1AA]">
                    {draft.aboutLocation?.trim() ||
                      DEFAULT_APP_SETTINGS.aboutLocation}
                  </p>
                </div>
                <p className="text-[11px] text-[#E4E4E7] leading-relaxed whitespace-pre-line">
                  {draft.aboutBio || DEFAULT_APP_SETTINGS.aboutBio}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {safeHighlights
                    .filter((t) => t.trim().length > 0)
                    .map((text, idx) => (
                      <div
                        key={idx}
                        className="rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] px-2.5 py-2 text-[11px] text-white leading-snug"
                      >
                        {text}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: CATEGORIAS */}
      {section === 'categorias' && (
        <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-white">
                Nomes das Categorias
              </h3>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                Ex: mude &ldquo;Crochet&rdquo; para &ldquo;Crochet Braids&rdquo; sem perder nenhum serviço.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('servicos')}
              className="h-8 px-3 rounded-[8px] border border-[#2A2A2E] bg-[#1C1C1E] hover:border-dk-accent text-white text-[11px] shrink-0 cursor-pointer"
            >
              Editar serviços
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SERVICE_CATEGORIES_FORM.map((cat) => (
              <div key={cat} className="space-y-1">
                <label className="block text-[11px] text-[#A1A1AA]">
                  Categoria original: <span className="text-white">{cat}</span>
                </label>
                <input
                  type="text"
                  value={draft.categoryLabels[cat] ?? cat}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      categoryLabels: {
                        ...draft.categoryLabels,
                        [cat]: e.target.value,
                      },
                    })
                  }
                  placeholder={cat}
                  className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm focus:outline-none focus:border-dk-accent"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => commitSave()}
            className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold tracking-[0.08em] uppercase cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      )}

      {/* SECTION 4: GALERIA & CAPA */}
      {section === 'galeria' && (
        <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-white">
              Galeria e Foto de Capa
            </h3>
            <p className="text-[11px] text-[#A1A1AA]">
              Na aba Galeria você pode editar títulos, trocar fotos, reordenar e marcar qual foto vai para a capa inicial.
            </p>
          </div>

          <div className="rounded-[12px] bg-[#1C1C1E] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            {featuredPhoto ? (
              <img
                src={featuredPhoto.image}
                alt={featuredPhoto.title}
                className="w-24 h-20 rounded-[10px] object-cover shrink-0 bg-[#121212]"
              />
            ) : (
              <div className="w-24 h-20 rounded-[10px] bg-[#121212] border border-dashed border-[#3A3A3E] flex items-center justify-center shrink-0">
                <ImageIcon className="w-5 h-5 text-[#A1A1AA]" strokeWidth={1.4} />
              </div>
            )}
            <div className="space-y-1 min-w-0 flex-1">
              <p className="text-xs font-medium text-white">
                {featuredPhoto
                  ? `Capa atual: ${featuredPhoto.title}`
                  : 'Usando a capa padrão do app'}
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                {galleryItems.length} foto(s) cadastrada(s) na galeria.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('galeria')}
              className="h-10 px-4 rounded-[10px] bg-dk-accent text-[#0F0F0F] text-xs font-bold shrink-0 cursor-pointer"
            >
              Abrir Galeria
            </button>
          </div>
        </div>
      )}

      {/* SECTION 5: REGRAS, CUPONS, RETORNO & MENSAGENS */}
      {section === 'regras' && (
        <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-5">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-white">
              Fidelidade, Cupons e Retorno
            </h3>
            <p className="text-[11px] text-[#A1A1AA]">
              Ajuste os prazos e descontos automáticos usados no app.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">
                Tranças p/ fidelidade
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={draft.loyaltyTarget}
                onChange={(e) =>
                  setDraft({ ...draft, loyaltyTarget: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">
                Fidelidade (% OFF)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={draft.loyaltyDiscountPercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    loyaltyDiscountPercent: Number(e.target.value),
                  })
                }
                className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">
                Indicação (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={referralInput}
                onChange={(e) => setReferralInput(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">
                Aniversário (% OFF)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={draft.birthdayDiscountPercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    birthdayDiscountPercent: Number(e.target.value),
                  })
                }
                className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#2A2A2E]">
            <p className="text-xs font-medium text-white">
              Validade da trança (dias para retorno)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['boxBraids', 'Box Braids'],
                  ['nago', 'Nagô'],
                  ['crochet', 'Crochet'],
                  ['twist', 'Twist'],
                  ['fulani', 'Fulani'],
                  ['goddess', 'Goddess'],
                  ['infantil', 'Infantil'],
                  ['defaultDays', 'Padrão'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <label className="block text-[11px] text-[#A1A1AA]">
                    {label}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={draft.returnDays[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        returnDays: {
                          ...draft.returnDays,
                          [key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#2A2A2E]">
            <div>
              <p className="text-xs font-medium text-white">
                Mensagens prontas de WhatsApp
              </p>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                Use [Nome], [Serviço], [Data], [Hora], [TaxaEscova], [Sinal], [Dias], [Cupom] e [Desconto].
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">Lembrete</label>
              <textarea
                rows={2}
                value={draft.templates.reminder}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    templates: { ...draft.templates, reminder: e.target.value },
                  })
                }
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">Retorno</label>
              <textarea
                rows={2}
                value={draft.templates.returnMsg}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    templates: { ...draft.templates, returnMsg: e.target.value },
                  })
                }
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">
                Aniversário
              </label>
              <textarea
                rows={2}
                value={draft.templates.birthday}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    templates: { ...draft.templates, birthday: e.target.value },
                  })
                }
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[#A1A1AA]">
                Reativação (cliente sumida)
              </label>
              <textarea
                rows={2}
                value={draft.templates.reactivation}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    templates: { ...draft.templates, reactivation: e.target.value },
                  })
                }
                className="w-full p-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] text-white text-xs focus:outline-none focus:border-dk-accent"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => commitSave()}
            className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold tracking-[0.08em] uppercase cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      )}

      {/* SECTION 6: CORES */}
      {section === 'cores' && (
        <div className="rounded-[16px] bg-[#121212] border border-[#2A2A2E] p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-white">Cor de Destaque</h3>
            <p className="text-[11px] text-[#A1A1AA]">
              O fundo preto permanece igual em todas as opções. Muda apenas a cor dos detalhes.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(Object.keys(THEME_PRESETS) as ThemePreset[]).map((presetKey) => {
              const preset = THEME_PRESETS[presetKey];
              const active = draft.themePreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => {
                    const updated = { ...draft, themePreset: presetKey };
                    setDraft(updated);
                    commitSave(updated);
                  }}
                  className={`rounded-[12px] p-4 border text-left transition-colors cursor-pointer bg-[#1C1C1E] ${
                    active ? 'border-dk-accent' : 'border-[#2A2A2E] hover:border-[#4A4A50]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-5 h-5 rounded-full border border-white/10"
                        style={{ backgroundColor: preset.accent }}
                      />
                      <span
                        className="w-5 h-5 rounded-full border border-white/10"
                        style={{ backgroundColor: preset.softPink }}
                      />
                    </div>
                    {active && <Check className="w-4 h-4 text-dk-accent" />}
                  </div>
                  <p className="text-sm font-medium text-white">{preset.label}</p>
                  <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => commitSave()}
            className="w-full h-11 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold tracking-[0.08em] uppercase cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      )}
    </section>
  );
};
