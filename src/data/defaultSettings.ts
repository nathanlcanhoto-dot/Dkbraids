import { AppSettings, ThemePreset } from '../types';

export const DEFAULT_PROFILE_PHOTO = '/assets/dk-profile.jpg';
export const DEFAULT_ABOUT_PHOTO = '/assets/drika-sobre.jpg';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  salonName: 'DK Braids - by Drika',
  slogan: 'No primeiro atendimento você já vira minha amiga!',
  profilePhoto: DEFAULT_PROFILE_PHOTO,
  whatsappNumber: '5511999999999',
  pixKey: 'dkbroids@email.com',
  address: 'Rua das Tranças, 123 - Guarulhos/SP',
  neighborhood: 'Guarulhos - SP',
  instagram: '@dk.braids',
  hoursLabel: 'Seg a Sáb 9h às 19h',
  workStartHour: 9,
  workEndHour: 19,
  depositPercent: 50,
  blowdryFee: 25,
  lateToleranceMinutes: 20,
  bufferMinutes: 30,
  bookingRulesText:
    'Para agendar é necessário sinal de 50% do valor, somente assim é confirmado seu horário. Sem comparecimento o valor NÃO será devolvido. Tolerância de atraso somente 20 min após o horário, sem comparecimento automaticamente seu horário é cancelado.',

  homeTitle: 'DK Braids - by Drika',
  homeSubtitle: 'TRANÇAS & PENTEADOS',
  homeHowItWorksText:
    'Escolha sua trança, dia e hora e confirme com sinal de 50% via Pix. O restante é pago no dia.',
  homeDepositText:
    'Reserva confirmada mediante sinal de 50% via Pix. Sem comparecimento o valor NÃO será devolvido. O restante é pago no dia.',
  homeCtaText: 'AGENDAR HORÁRIO',

  aboutTitle: 'Andrielly, mas pode me chamar de Drika 🥰',
  aboutLocation: 'São Domingos - Guarulhos',
  aboutBio:
    'Oie! Prazer, meu nome é Andrielly mas conhecida como Drika. Nasci em SP mesmo, sou guarulhense, e minha história com as tranças começou em 2023. Já gostava das tranças há um tempo até que tive a curiosidade de praticar e fazer em mim mesma, como esperado não saiu tão boa, até que melhorei e resolvi ter cobaias em 2024 que me ajudaram a chegar nos resultados que tenho hoje! Ainda não cheguei onde eu quero, mas sei que já estou longe de onde comecei! A cada dia que passa meu foco é evoluir.',
  aboutHintText: 'Toque para me conhecer 💖',
  aboutHighlights: [
    'Trancista há 3 anos, trabalho com trança solta e nagô',
    'Amo trocar de cabelo!',
    'Gosto de comer e conhecer lugares novos',
    'No primeiro atendimento você já vira minha amiga(o)! Amo conversar.',
  ],
  aboutPhoto: DEFAULT_ABOUT_PHOTO,

  categoryLabels: {
    'Box Braids': 'Box Braids',
    Nagô: 'Nagô',
    Crochet: 'Crochet',
    Twist: 'Twist',
    Infantil: 'Infantil',
    Outro: 'Outro',
  },

  loyaltyTarget: 5,
  loyaltyDiscountPercent: 20,
  referralDiscountAmount: 20,
  birthdayDiscountPercent: 15,
  returnDays: {
    boxBraids: 45,
    nago: 15,
    crochet: 30,
    twist: 30,
    fulani: 30,
    goddess: 30,
    infantil: 20,
    defaultDays: 30,
  },
  templates: {
    reminder:
      'Oi [Nome]! Amanhã é seu dia 💖 Sua [Serviço] está marcada para [Data] às [Hora]. Lembre: cabelo lavado, seco e com escova, senão tem taxa de R$ [TaxaEscova]. Sem acompanhante, tá? Tolerância de 20 min. Modelo escolhido: [Serviço]. Lembrete: não é feita troca de modelo na hora. Sinal: [Sinal]. Te espero!',
    returnMsg:
      'Oi [Nome]! Sua [Serviço] já fez [Dias] dias, já está na hora do retoque pra não quebrar seu cabelo e manter linda. Tenho [Data] às [Hora] livre, quer que eu já deixe reservado pra você? 💖',
    birthday:
      'Feliz aniversário [Nome]! 🎂 A DK preparou um presente pra você: [Desconto]% OFF em qualquer trança esse mês com o cupom [Cupom]. Já deixa sua data garantida, que o mês lota! Quer agendar?',
    reactivation:
      'Saudade de você, [Nome]! Faz 2 meses que não faz trança. Tenho um horário [Data] às [Hora] com 10% OFF só pra você voltar. Quer que eu já deixe reservado? 💖',
  },

  themePreset: 'rose',
};

export const THEME_PRESETS: Record<
  ThemePreset,
  {
    label: string;
    description: string;
    accent: string;
    softPink: string;
  }
> = {
  rose: {
    label: 'Rosa atual',
    description: 'Dourado champanhe e rosa suave',
    accent: '#C6A15B',
    softPink: '#E8A0B4',
  },
  lilac: {
    label: 'Lilás',
    description: 'Destaque lilás elegante',
    accent: '#B997E6',
    softPink: '#D2BDF0',
  },
  mint: {
    label: 'Verde menta',
    description: 'Destaque verde menta suave',
    accent: '#7CC4A8',
    softPink: '#A3D9C4',
  },
};

export function calculateDepositAmount(total: number, percent = 50): number {
  const safePercent = Math.min(100, Math.max(0, Number(percent) || 0));
  return Math.round(((Math.max(0, total) * safePercent) / 100) * 100) / 100;
}

export function mergeAppSettings(
  stored: (Partial<AppSettings> & { depositAmount?: number }) | null | undefined
): AppSettings {
  if (!stored) return DEFAULT_APP_SETTINGS;

  // Migrate old stored rules/reminder text containing legacy R$ 50 or 15 min
  const rawRules = stored.bookingRulesText ?? '';
  const shouldMigrateRules =
    !rawRules.trim() || rawRules.includes('R$ 50') || rawRules.includes('15 min');

  const rawDepositText = stored.homeDepositText ?? '';
  const shouldMigrateDepositText =
    !rawDepositText.trim() || rawDepositText.includes('R$ 50');

  const rawReminder = stored.templates?.reminder ?? '';
  const shouldMigrateReminder =
    !rawReminder.trim() ||
    !rawReminder.includes('20 min') ||
    !rawReminder.toLowerCase().includes('acompanhante');

  const rawSalonName = stored.salonName?.trim() ?? '';
  const shouldMigrateSalonName =
    !rawSalonName || rawSalonName.toUpperCase() === 'DK BRAIDS';

  const rawHomeTitle = stored.homeTitle?.trim() ?? '';
  const shouldMigrateHomeTitle =
    !rawHomeTitle || rawHomeTitle.toUpperCase() === 'DK BRAIDS';

  const rawSlogan = stored.slogan?.trim() ?? '';
  const shouldMigrateSlogan =
    !rawSlogan || rawSlogan === 'Tranças que empoderam';

  const mergedHighlights =
    Array.isArray(stored.aboutHighlights) &&
    stored.aboutHighlights.some((item) => item?.trim())
      ? stored.aboutHighlights.map((item) => item ?? '')
      : DEFAULT_APP_SETTINGS.aboutHighlights;

  const rawHowItWorks = stored.homeHowItWorksText?.trim() ?? '';
  const shouldMigrateHowItWorks =
    !rawHowItWorks ||
    rawHowItWorks ===
      'Escolha sua trança, defina dia e hora livres e confirme sua vaga em poucos toques.';

  const rawAboutTitle = stored.aboutTitle?.trim() ?? '';
  const shouldMigrateAboutTitle =
    !rawAboutTitle || rawAboutTitle === 'Quem sou eu?';

  const rawAboutBio = stored.aboutBio?.trim() ?? '';
  const shouldMigrateAboutBio =
    !rawAboutBio ||
    rawAboutBio.startsWith('Oie! Prazer, meu nome é Andrielly mas conhecida como Drika 🥰') ||
    rawAboutBio.startsWith('Nasci em SP mesmo, sou guarulhense');

  const unifiedProfilePhoto = stored.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO;
  const rawAboutPhoto = stored.aboutPhoto?.trim() ?? '';
  const shouldMigrateAboutPhoto =
    !rawAboutPhoto ||
    rawAboutPhoto === DEFAULT_PROFILE_PHOTO ||
    rawAboutPhoto ===
      '/assets/aistudio/Screenshot_20261222_144601_Instagram_d6c36dfd.jpg';

  return {
    ...DEFAULT_APP_SETTINGS,
    ...stored,
    salonName: shouldMigrateSalonName
      ? DEFAULT_APP_SETTINGS.salonName
      : rawSalonName,
    slogan: shouldMigrateSlogan ? DEFAULT_APP_SETTINGS.slogan : rawSlogan,
    profilePhoto: unifiedProfilePhoto,
    aboutPhoto: shouldMigrateAboutPhoto ? DEFAULT_ABOUT_PHOTO : rawAboutPhoto,
    aboutTitle: shouldMigrateAboutTitle
      ? DEFAULT_APP_SETTINGS.aboutTitle
      : rawAboutTitle,
    aboutLocation:
      stored.aboutLocation?.trim() || DEFAULT_APP_SETTINGS.aboutLocation,
    aboutBio: shouldMigrateAboutBio
      ? DEFAULT_APP_SETTINGS.aboutBio
      : rawAboutBio,
    aboutHintText:
      stored.aboutHintText?.trim() || DEFAULT_APP_SETTINGS.aboutHintText,
    aboutHighlights: mergedHighlights,
    homeTitle: shouldMigrateHomeTitle
      ? DEFAULT_APP_SETTINGS.homeTitle
      : rawHomeTitle,
    homeHowItWorksText: shouldMigrateHowItWorks
      ? DEFAULT_APP_SETTINGS.homeHowItWorksText
      : rawHowItWorks,
    homeCtaText: stored.homeCtaText?.trim() || DEFAULT_APP_SETTINGS.homeCtaText,
    homeDepositText: shouldMigrateDepositText
      ? DEFAULT_APP_SETTINGS.homeDepositText
      : rawDepositText,
    bookingRulesText: shouldMigrateRules
      ? DEFAULT_APP_SETTINGS.bookingRulesText
      : rawRules,
    depositPercent:
      typeof stored.depositPercent === 'number' &&
      stored.depositPercent >= 0 &&
      stored.depositPercent <= 100
        ? stored.depositPercent
        : DEFAULT_APP_SETTINGS.depositPercent,
    blowdryFee:
      typeof stored.blowdryFee === 'number' && stored.blowdryFee >= 0
        ? stored.blowdryFee
        : DEFAULT_APP_SETTINGS.blowdryFee,
    lateToleranceMinutes:
      typeof stored.lateToleranceMinutes === 'number' &&
      stored.lateToleranceMinutes >= 1
        ? Math.round(stored.lateToleranceMinutes)
        : DEFAULT_APP_SETTINGS.lateToleranceMinutes,
    bufferMinutes:
      typeof stored.bufferMinutes === 'number' && stored.bufferMinutes >= 0
        ? stored.bufferMinutes
        : DEFAULT_APP_SETTINGS.bufferMinutes,
    workStartHour:
      typeof stored.workStartHour === 'number'
        ? Math.min(22, Math.max(5, stored.workStartHour))
        : DEFAULT_APP_SETTINGS.workStartHour,
    workEndHour:
      typeof stored.workEndHour === 'number'
        ? Math.min(23, Math.max(8, stored.workEndHour))
        : DEFAULT_APP_SETTINGS.workEndHour,
    loyaltyTarget:
      typeof stored.loyaltyTarget === 'number' && stored.loyaltyTarget >= 1
        ? Math.round(stored.loyaltyTarget)
        : DEFAULT_APP_SETTINGS.loyaltyTarget,
    loyaltyDiscountPercent:
      typeof stored.loyaltyDiscountPercent === 'number' &&
      stored.loyaltyDiscountPercent >= 1
        ? Math.min(100, Math.round(stored.loyaltyDiscountPercent))
        : DEFAULT_APP_SETTINGS.loyaltyDiscountPercent,
    referralDiscountAmount:
      typeof stored.referralDiscountAmount === 'number' &&
      stored.referralDiscountAmount >= 1
        ? stored.referralDiscountAmount
        : DEFAULT_APP_SETTINGS.referralDiscountAmount,
    birthdayDiscountPercent:
      typeof stored.birthdayDiscountPercent === 'number' &&
      stored.birthdayDiscountPercent >= 1
        ? Math.min(100, Math.round(stored.birthdayDiscountPercent))
        : DEFAULT_APP_SETTINGS.birthdayDiscountPercent,
    categoryLabels: {
      ...DEFAULT_APP_SETTINGS.categoryLabels,
      ...(stored.categoryLabels ?? {}),
    },
    returnDays: {
      ...DEFAULT_APP_SETTINGS.returnDays,
      ...(stored.returnDays ?? {}),
    },
    templates: {
      ...DEFAULT_APP_SETTINGS.templates,
      ...(stored.templates ?? {}),
      reminder: shouldMigrateReminder
        ? DEFAULT_APP_SETTINGS.templates.reminder
        : rawReminder,
    },
    themePreset:
      stored.themePreset && stored.themePreset in THEME_PRESETS
        ? stored.themePreset
        : 'rose',
  };
}

export function applyTemplate(
  template: string,
  vars: Record<string, string | number | undefined>
): string {
  return template.replace(/\[([^\]]+)\]/g, (match, key) => {
    const k = String(key).trim();
    const val = vars[k];
    return val !== undefined ? String(val) : match;
  });
}

export function parseFlexiblePrice(raw: string): number {
  const cleaned = raw.trim().replace(/[^\d.,]/g, '');
  if (!cleaned) return NaN;
  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    return Number(normalized);
  }
  return Number(cleaned);
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('55') ? digits : `55${digits}`;
}

export function formatWhatsAppDisplay(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return raw;
}

