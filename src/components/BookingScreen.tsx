import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  MessageCircle,
  Tag,
  X,
} from 'lucide-react';
import {
  AppSettings,
  BlockedEntry,
  Booking,
  ClientRecord,
  Coupon,
  Service,
} from '../types';
import {
  calculateDepositAmount,
  DEFAULT_APP_SETTINGS,
  DEFAULT_PROFILE_PHOTO,
} from '../data/defaultSettings';
import {
  buildBookingWhatsAppUrl,
  evaluateSlotAvailability,
  formatCurrency,
  formatDateBR,
  formatPhoneMask,
  getAvailableDates,
  getAvailableDatesForMonth,
  getServiceAudience,
  isDateFullyBlocked,
  isLoyaltyUnlocked,
  isSundayIso,
  matchesCatalogGender,
  TIME_SLOTS,
  validateAndCalculateCoupon,
} from '../utils/storage';
import { ServiceArtwork } from './ServiceArtwork';

interface BookingScreenProps {
  services: Service[];
  settings?: AppSettings;
  initialServiceId?: string | null;
  existingBookings: Booking[];
  blockedEntries: BlockedEntry[];
  coupons: Coupon[];
  currentClient?: ClientRecord | null;
  loyaltyClient?: ClientRecord | null;
  onClearLoyaltyIntent?: () => void;
  onConfirmBooking: (booking: Omit<Booking, 'id' | 'createdAt' | 'status'>) => Booking;
  onGoToMyBookings: () => void;
  onBackHome: () => void;
  onOpenAboutModal?: () => void;
}

export const BookingScreen: React.FC<BookingScreenProps> = ({
  services,
  settings = DEFAULT_APP_SETTINGS,
  initialServiceId,
  existingBookings,
  blockedEntries,
  coupons,
  currentClient,
  loyaltyClient,
  onClearLoyaltyIntent,
  onConfirmBooking,
  onGoToMyBookings,
  onBackHome,
  onOpenAboutModal,
}) => {
  const dynamicTimeSlots = useMemo(() => {
    const slots: string[] = [];
    const start = Math.min(21, Math.max(5, settings.workStartHour));
    const end = Math.min(23, Math.max(start + 1, settings.workEndHour));
    for (let h = start; h < end; h += 1) {
      slots.push(`${String(h).padStart(2, '0')}:00`);
    }
    return slots.length > 0 ? slots : TIME_SLOTS;
  }, [settings.workStartHour, settings.workEndHour]);
  const activeServices = useMemo(
    () => services.filter((s) => s.active !== false),
    [services]
  );
  const availableDates = useMemo(() => getAvailableDates(14), []);
  const monthNamesUpper = [
    'JANEIRO',
    'FEVEREIRO',
    'MARÇO',
    'ABRIL',
    'MAIO',
    'JUNHO',
    'JULHO',
    'AGOSTO',
    'SETEMBRO',
    'OUTUBRO',
    'NOVEMBRO',
    'DEZEMBRO',
  ];
  const initialCalendarDate = useMemo(() => {
    const first = availableDates[0]?.iso;
    if (first) {
      const [y, m] = first.split('-').map(Number);
      if (y && m) return { year: y, monthIndex: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  }, [availableDates]);
  const [viewYear, setViewYear] = useState(initialCalendarDate.year);
  const [viewMonth, setViewMonth] = useState(initialCalendarDate.monthIndex);
  const isViewingCurrentMonth =
    viewYear === initialCalendarDate.year &&
    viewMonth === initialCalendarDate.monthIndex;
  const monthDates = useMemo(
    () => getAvailableDatesForMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const handleChangeMonth = (delta: -1 | 1) => {
    const next = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0, 0);
    const nextYear = next.getFullYear();
    const nextMonth = next.getMonth();
    if (
      nextYear < initialCalendarDate.year ||
      (nextYear === initialCalendarDate.year &&
        nextMonth < initialCalendarDate.monthIndex)
    ) {
      return;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
    setSelectedDate('');
    setSlotNotice('');
  };

  const handleJumpToToday = () => {
    if (isViewingCurrentMonth) return;
    setViewYear(initialCalendarDate.year);
    setViewMonth(initialCalendarDate.monthIndex);
    setSelectedDate('');
    setSlotNotice('');
  };

  const [serviceGenderTab, setServiceGenderTab] = useState<'feminino' | 'masculino'>(
    () => {
      const initial = initialServiceId
        ? activeServices.find((s) => s.id === initialServiceId)
        : undefined;
      return initial?.audience === 'masculino' ? 'masculino' : 'feminino';
    }
  );

  const visibleServices = useMemo(
    () =>
      activeServices.filter((service) =>
        matchesCatalogGender(service.audience, serviceGenderTab)
      ),
    [activeServices, serviceGenderTab]
  );

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    initialServiceId ?? activeServices[0]?.id ?? ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    availableDates[0]?.iso ?? ''
  );
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [clientName, setClientName] = useState(
    currentClient?.name ?? loyaltyClient?.name ?? ''
  );
  const [whatsapp, setWhatsapp] = useState(
    currentClient?.whatsapp ? formatPhoneMask(currentClient.whatsapp) : loyaltyClient?.whatsapp ?? ''
  );
  const [copiedPix, setCopiedPix] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [hairPrepOption, setHairPrepOption] = useState<'ready' | 'salon_blowdry' | null>(
    null
  );
  const [rulesExpanded, setRulesExpanded] = useState(false);
  const hasHairPrepChoice = hairPrepOption !== null;

  const goToStep = (step: 1 | 2 | 3 | 4) => {
    setFormError('');
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Coupon & Loyalty state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);
  const [applyLoyalty, setApplyLoyalty] = useState<boolean>(
    Boolean(loyaltyClient && isLoyaltyUnlocked(loyaltyClient))
  );

  const handleSwitchServiceGender = (next: 'feminino' | 'masculino') => {
    setServiceGenderTab(next);
    setFormError('');
    const nextList = activeServices.filter((service) =>
      matchesCatalogGender(service.audience, next)
    );
    if (!nextList.some((s) => s.id === selectedServiceId)) {
      setSelectedServiceId(nextList[0]?.id ?? '');
    }
  };

  useEffect(() => {
    if (initialServiceId) {
      const target = activeServices.find((s) => s.id === initialServiceId);
      if (target) {
        setSelectedServiceId(initialServiceId);
        if (target.audience === 'masculino') {
          setServiceGenderTab('masculino');
        } else {
          setServiceGenderTab('feminino');
        }
      }
    }
  }, [initialServiceId, activeServices]);

  useEffect(() => {
    if (currentClient) {
      setClientName(currentClient.name);
      setWhatsapp(formatPhoneMask(currentClient.whatsapp));
    }
  }, [currentClient?.id, currentClient?.name, currentClient?.whatsapp]);

  useEffect(() => {
    if (loyaltyClient && isLoyaltyUnlocked(loyaltyClient)) {
      setApplyLoyalty(true);
      setAppliedCouponCode(null);
      setCouponFeedback(null);
      if (!clientName) setClientName(loyaltyClient.name);
      if (!whatsapp) setWhatsapp(loyaltyClient.whatsapp);
    } else if (!loyaltyClient) {
      setApplyLoyalty(false);
    }
  }, [loyaltyClient]);

  const selectedService = useMemo(
    () =>
      visibleServices.find((s) => s.id === selectedServiceId) ??
      visibleServices[0],
    [visibleServices, selectedServiceId]
  );
  const selectedAudience = getServiceAudience(selectedService);

  // Revalidate applied coupon when service changes
  const activeCouponResult = useMemo(() => {
    if (!appliedCouponCode || !selectedService) return null;
    return validateAndCalculateCoupon({
      rawCode: appliedCouponCode,
      coupons,
      serviceId: selectedService.id,
      servicePrice: selectedService.price,
      clientName,
    });
  }, [appliedCouponCode, coupons, selectedService, clientName]);

  const loyaltyActive = Boolean(
    applyLoyalty && loyaltyClient && isLoyaltyUnlocked(loyaltyClient)
  );

  const originalPrice = selectedService?.price ?? 0;
  const discountAmount = useMemo(() => {
    if (!selectedService) return 0;
    if (loyaltyActive) {
      return (
        Math.round(((originalPrice * settings.loyaltyDiscountPercent) / 100) * 100) /
        100
      );
    }
    if (activeCouponResult?.valid) {
      return activeCouponResult.discountAmount;
    }
    return 0;
  }, [selectedService, loyaltyActive, originalPrice, activeCouponResult, settings.loyaltyDiscountPercent]);

  const finalServicePrice = Math.max(
    0,
    Math.round((originalPrice - discountAmount) * 100) / 100
  );
  const blowdryAddonFee =
    hairPrepOption === 'salon_blowdry' ? settings.blowdryFee : 0;
  const finalPrice = Math.max(
    0,
    Math.round((finalServicePrice + blowdryAddonFee) * 100) / 100
  );
  const depositAmt = useMemo(
    () => calculateDepositAmount(finalServicePrice, settings.depositPercent),
    [finalServicePrice, settings.depositPercent]
  );
  const remainingAmt = Math.max(0, Math.round((finalPrice - depositAmt) * 100) / 100);
  const discountLabel = loyaltyActive
    ? `Fidelidade (${settings.loyaltyDiscountPercent}% OFF)`
    : activeCouponResult?.valid && activeCouponResult.coupon
      ? `Cupom ${activeCouponResult.coupon.code}`
      : undefined;

  const [slotNotice, setSlotNotice] = useState('');

  const slotEvaluations = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateSlotAvailability>>();
    const duration = selectedService?.duration ?? '1h';
    dynamicTimeSlots.forEach((slot) => {
      map.set(
        slot,
        evaluateSlotAvailability({
          dateIso: selectedDate,
          time: slot,
          serviceDuration: duration,
          existingBookings,
          blockedEntries,
          workStartHour: settings.workStartHour,
          workEndHour: settings.workEndHour,
          bufferMinutes: settings.bufferMinutes,
        })
      );
    });
    return map;
  }, [
    existingBookings,
    blockedEntries,
    selectedDate,
    selectedService?.duration,
    dynamicTimeSlots,
    settings.workStartHour,
    settings.workEndHour,
    settings.bufferMinutes,
  ]);

  const selectedSlotEval = selectedTime
    ? slotEvaluations.get(selectedTime)
    : undefined;

  useEffect(() => {
    if (!selectedTime) return;
    const evaluation = slotEvaluations.get(selectedTime);
    if (evaluation && !evaluation.available) {
      setSlotNotice(evaluation.message ?? 'Horário indisponível');
      setSelectedTime('');
    } else {
      setSlotNotice('');
    }
  }, [selectedDate, selectedService?.duration, slotEvaluations, selectedTime]);

  const handleApplyCoupon = () => {
    if (!selectedService) return;
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      setAppliedCouponCode(null);
      setCouponFeedback({ valid: false, message: 'Cupom inválido' });
      return;
    }
    const result = validateAndCalculateCoupon({
      rawCode: trimmed,
      coupons,
      serviceId: selectedService.id,
      servicePrice: selectedService.price,
      clientName,
    });
    if (result.valid && result.coupon) {
      if (loyaltyActive) {
        setApplyLoyalty(false);
        onClearLoyaltyIntent?.();
      }
      setAppliedCouponCode(result.coupon.code);
      setCouponFeedback({ valid: true, message: result.message });
    } else {
      setAppliedCouponCode(null);
      setCouponFeedback({ valid: false, message: result.message });
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode(null);
    setCouponInput('');
    setCouponFeedback(null);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedService) {
      setFormError('Escolha um serviço para continuar.');
      return;
    }
    if (!selectedDate || isSundayIso(selectedDate)) {
      setFormError(`Horário indisponível · Atendimento apenas ${settings.hoursLabel}.`);
      return;
    }
    if (!selectedTime) {
      setFormError(slotNotice || 'Escolha um horário livre.');
      return;
    }
    const finalCheck = evaluateSlotAvailability({
      dateIso: selectedDate,
      time: selectedTime,
      serviceDuration: selectedService.duration,
      existingBookings,
      blockedEntries,
      workStartHour: settings.workStartHour,
      workEndHour: settings.workEndHour,
      bufferMinutes: settings.bufferMinutes,
    });
    if (!finalCheck.available) {
      setFormError(finalCheck.message ?? 'Horário indisponível');
      return;
    }
    if (clientName.trim().length < 2) {
      setFormError('Complete seu nome no Perfil antes de agendar.');
      return;
    }
    if (whatsapp.replace(/\D/g, '').length < 10) {
      setFormError('Complete seu WhatsApp no Perfil antes de agendar.');
      return;
    }
    if (!hairPrepOption) {
      setFormError('Escolha uma opção de preparação do cabelo para agendar.');
      return;
    }

    const usedCoupon =
      !loyaltyActive && activeCouponResult?.valid && activeCouponResult.coupon
        ? activeCouponResult.coupon.code
        : undefined;

    const created = onConfirmBooking({
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      servicePrice: finalServicePrice,
      originalPrice: discountAmount > 0 ? originalPrice : undefined,
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      discountLabel: discountAmount > 0 ? discountLabel : undefined,
      couponCode: usedCoupon,
      loyaltyDiscountApplied: loyaltyActive || undefined,
      loyaltyClientId: loyaltyActive ? loyaltyClient?.id : undefined,
      serviceDuration: selectedService.duration,
      date: selectedDate,
      time: selectedTime,
      clientName: clientName.trim(),
      whatsapp,
      hairType: 'Crespo',
      material: 'Com material da DK',
      depositAmount: depositAmt,
      depositPercent: settings.depositPercent,
      blowdryFeeApplied: blowdryAddonFee > 0 || undefined,
      blowdryFeeAmount: blowdryAddonFee > 0 ? blowdryAddonFee : undefined,
      hairPrepConfirmed: true,
      serviceAudience: selectedAudience,
      isClientCreated: true,
      cliente_id: currentClient?.id,
    });

    setApplyLoyalty(false);
    setAppliedCouponCode(null);
    setCouponFeedback(null);
    setCouponInput('');
    setHairPrepOption(null);
    setConfirmedBooking(created);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (confirmedBooking) {
    const confirmedPct = confirmedBooking.depositPercent ?? settings.depositPercent;
    const confirmedBlowdryFee = confirmedBooking.blowdryFeeApplied
      ? confirmedBooking.blowdryFeeAmount ?? settings.blowdryFee
      : 0;
    const confirmedTotal = confirmedBooking.servicePrice + confirmedBlowdryFee;
    const confirmedRemaining = Math.max(
      0,
      confirmedTotal - confirmedBooking.depositAmount
    );
    const waUrl = buildBookingWhatsAppUrl({
      serviceName: confirmedBooking.serviceName,
      dateIso: confirmedBooking.date,
      time: confirmedBooking.time,
      clientName: confirmedBooking.clientName,
      studioWhatsapp: settings.whatsappNumber,
      depositPercent: confirmedPct,
      depositAmount: confirmedBooking.depositAmount,
      blowdryFee: settings.blowdryFee,
      lateToleranceMinutes: settings.lateToleranceMinutes,
      serviceAudience: confirmedBooking.serviceAudience,
    });

    return (
      <div className="px-5 md:px-0 py-10 md:py-14 max-w-lg mx-auto animate-sheet-up">
        <div className="card-noir p-7 sm:p-9 text-center space-y-6">
          <div className="w-12 h-12 rounded-full border border-[#C6A15B] flex items-center justify-center mx-auto">
            <Check className="w-5 h-5 text-[#C6A15B]" strokeWidth={1.8} />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-white uppercase">
              Agendamento Confirmado
            </h1>
            <p className="text-sm text-[#A8A8A8] font-light">
              DK vai te chamar no WhatsApp
            </p>
          </div>

          <div className="gold-rule w-full" aria-hidden="true" />

          <div className="space-y-3 text-sm text-left">
            <div className="flex justify-between gap-4">
              <span className="text-[#A8A8A8] font-light">Serviço</span>
              <span className="font-medium text-white text-right">
                {confirmedBooking.serviceName}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#A8A8A8] font-light">Data</span>
              <span className="text-white tabular-nums">
                {formatDateBR(confirmedBooking.date)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#A8A8A8] font-light">Hora</span>
              <span className="text-white tabular-nums">
                {confirmedBooking.time}
              </span>
            </div>
            {confirmedBooking.discountAmount && confirmedBooking.discountAmount > 0 && (
              <div className="flex justify-between gap-4 text-emerald-400">
                <span className="font-light">
                  {confirmedBooking.discountLabel || 'Desconto'}
                </span>
                <span className="font-medium tabular-nums">
                  - {formatCurrency(confirmedBooking.discountAmount)}
                </span>
              </div>
            )}
            {confirmedBlowdryFee > 0 && (
              <div className="flex justify-between gap-4 text-[#C9A86A]">
                <span className="font-light">Escova no salão</span>
                <span className="font-medium tabular-nums">
                  + {formatCurrency(confirmedBlowdryFee)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4 pt-3 border-t border-[#2A2A2A]">
              <span className="text-[#A8A8A8] font-light">Total</span>
              <span className="font-display font-semibold text-[#C6A15B] tabular-nums">
                {formatCurrency(confirmedTotal)}
              </span>
            </div>
            <div className="flex justify-between gap-4 text-xs">
              <span className="text-[#A8A8A8] font-light">
                Sinal ({confirmedPct}%)
              </span>
              <span className="text-white tabular-nums font-medium">
                {formatCurrency(confirmedBooking.depositAmount)}
              </span>
            </div>
            <div className="flex justify-between gap-4 text-xs">
              <span className="text-[#A8A8A8] font-light">Restante no dia</span>
              <span className="text-white tabular-nums font-medium">
                {formatCurrency(confirmedRemaining)}
              </span>
            </div>
          </div>

          <div className="rounded-[12px] bg-[#141414] border border-[#C9A86A]/45 p-4 text-left space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C9A86A]">
              Pagamento via PIX · Sinal ({confirmedPct}%)
            </p>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-[#D4D4D4] truncate">
                Chave: <span className="text-white font-medium">{settings.pixKey}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyPix}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-[#C9A86A] text-[#121212] font-semibold shrink-0 cursor-pointer hover:opacity-90 transition-colors"
              >
                {copiedPix ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar PIX
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-[#A1A1AA]">
              Valor do sinal: <span className="text-white font-medium tabular-nums">{formatCurrency(confirmedBooking.depositAmount)}</span>
            </p>
          </div>

          <div className="rounded-[12px] bg-[#141414] border border-[#2A2A2A] p-4 text-left space-y-2 text-xs text-[#D4D4D4] leading-relaxed">
            <p className="text-[#C6A15B] font-medium">
              Modelo escolhido: {confirmedBooking.serviceName}. Lembrete: não é feita troca de modelo na hora.
            </p>
            <p>
              Para agendar é necessário sinal de {confirmedPct}% do valor, somente assim é confirmado seu horário. Sem comparecimento o valor NÃO será devolvido.
            </p>
            <p>
              Tolerância de atraso somente {settings.lateToleranceMinutes} min após o horário, sem comparecimento automaticamente seu horário é cancelado.
            </p>
            <p className="font-medium text-white">
              Não é permitido acompanhantes.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-[52px] rounded-[12px] bg-[#C6A15B] hover:bg-[#D4B06A] active:scale-[0.98] text-[#0F0F0F] font-display text-xs sm:text-sm font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" strokeWidth={1.8} />
              Chamar no WhatsApp
            </a>

            <button
              type="button"
              onClick={onGoToMyBookings}
              className="w-full h-[52px] rounded-[12px] bg-transparent hover:bg-white/5 border border-white/75 text-white font-display text-xs sm:text-sm font-medium tracking-[0.1em] uppercase transition-colors cursor-pointer"
            >
              Minhas Agendas
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmedBooking(null);
                setSelectedTime('');
                onBackHome();
              }}
              className="w-full pt-2 text-xs text-[#A8A8A8] hover:text-white tracking-[0.06em] cursor-pointer"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      </div>
    );
  }

  const wizardSteps: { step: 1 | 2 | 3 | 4; label: string }[] = [
    { step: 1, label: 'Serviço' },
    { step: 2, label: 'Data' },
    { step: 3, label: 'Horário' },
    { step: 4, label: 'Confirmar' },
  ];

  const handleBackClick = () => {
    if (currentStep > 1) {
      goToStep((currentStep - 1) as 1 | 2 | 3 | 4);
    } else {
      onBackHome();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="px-5 md:px-0 py-6 md:py-10 space-y-6 max-w-2xl mx-auto animate-fade-in"
    >
      {/* Header with Back button */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBackClick}
          className="h-9 px-3 rounded-[10px] bg-[#1C1C1E] border border-[#2A2A2E] hover:border-[#C9A86A]/60 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#C9A86A]" strokeWidth={1.8} />
          Voltar
        </button>
        <h1 className="font-display text-sm sm:text-base font-bold tracking-[0.14em] text-white uppercase">
          Agendar Horário
        </h1>
        <span className="w-[68px] shrink-0" aria-hidden="true" />
      </div>

      {/* Compact Step Progress Bar */}
      <nav aria-label="Progresso do agendamento" className="px-1">
        <ol className="flex items-center justify-between gap-1">
          {wizardSteps.map((item, idx) => {
            const isActive = currentStep === item.step;
            const isDone = currentStep > item.step;
            return (
              <React.Fragment key={item.step}>
                <li className="flex flex-col items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!isDone}
                    onClick={() => {
                      if (isDone) goToStep(item.step);
                    }}
                    className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center transition-colors ${
                      isDone
                        ? 'bg-[#C9A86A] text-[#121212] cursor-pointer'
                        : isActive
                          ? 'border border-[#C9A86A] bg-[#1C1C1E] text-[#C9A86A] cursor-default'
                          : 'border border-[#2A2A2E] bg-[#141414] text-[#71717A] cursor-default'
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" strokeWidth={2.6} /> : item.step}
                  </button>
                  <span
                    className={`text-[10px] tracking-[0.04em] whitespace-nowrap ${
                      isActive || isDone ? 'text-[#C9A86A] font-semibold' : 'text-[#71717A]'
                    }`}
                  >
                    {item.step} {item.label}
                  </span>
                </li>
                {idx < wizardSteps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`flex-1 h-[1px] mb-4 transition-colors ${
                      currentStep > item.step ? 'bg-[#C9A86A]' : 'bg-[#2A2A2E]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </ol>
      </nav>

      {/* TELA 1 - SERVIÇO */}
      {currentStep === 1 && (
        <section className="space-y-4 animate-fade-in">
          <div
            role="tablist"
            aria-label="Filtrar serviços por público"
            className="grid grid-cols-2 gap-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={serviceGenderTab === 'feminino'}
              onClick={() => handleSwitchServiceGender('feminino')}
              className={`h-[46px] rounded-[12px] border font-display text-xs tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                serviceGenderTab === 'feminino'
                  ? 'bg-[#C9A86A] border-[#C9A86A] text-[#0F0F0F] font-semibold'
                  : 'bg-[#121212] border-[#C9A86A]/70 text-[#C9A86A] font-medium hover:bg-[#1C1C1E]'
              }`}
            >
              Feminino
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={serviceGenderTab === 'masculino'}
              onClick={() => handleSwitchServiceGender('masculino')}
              className={`h-[46px] rounded-[12px] border font-display text-xs tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                serviceGenderTab === 'masculino'
                  ? 'bg-[#C9A86A] border-[#C9A86A] text-[#0F0F0F] font-semibold'
                  : 'bg-[#121212] border-[#C9A86A]/70 text-[#C9A86A] font-medium hover:bg-[#1C1C1E]'
              }`}
            >
              Masculino
            </button>
          </div>

          {visibleServices.length === 0 ? (
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-6 text-center space-y-1.5">
              <p className="text-sm text-white font-medium">
                {serviceGenderTab === 'masculino'
                  ? 'Em breve serviços masculinos disponíveis'
                  : 'Nenhum serviço feminino disponível'}
              </p>
              <p className="text-xs text-[#A1A1AA]">
                A DK ativa os modelos diretamente no painel Admin.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleServices.map((service) => {
                const isSelected = service.id === selectedService?.id;
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => {
                      setSelectedServiceId(service.id);
                      goToStep(2);
                    }}
                    className={`w-full px-3.5 py-3 rounded-[12px] border text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1C1C1E] border-[#C9A86A]'
                        : 'bg-[#1C1C1E] border-[#2A2A2E] hover:border-[#3A3A3E]'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-[8px] overflow-hidden shrink-0 bg-[#121212]">
                      <ServiceArtwork
                        name={service.name}
                        image={service.image}
                        artwork={service.artwork}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold tracking-[0.02em] text-white leading-snug break-words">
                        {service.name}
                      </p>
                      <p className="text-xs text-[#A8A8A8] font-light tabular-nums mt-0.5">
                        {service.duration}
                      </p>
                    </div>
                    <span className="font-display text-sm font-semibold text-[#C9A86A] tabular-nums shrink-0 mr-1">
                      {formatCurrency(service.price)}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212]'
                          : 'border-[#3A3A3A]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" strokeWidth={2.4} />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TELA 2 - DATA */}
      {currentStep === 2 && (
        <section className="space-y-4 animate-fade-in">
          {/* Month Navigation Bar */}
          <div className="flex items-center justify-between gap-2 bg-[#1C1C1E] border border-[#2A2A2E] rounded-[12px] p-2">
            <button
              type="button"
              onClick={() => handleChangeMonth(-1)}
              disabled={isViewingCurrentMonth}
              aria-label="Mês anterior"
              className="w-10 h-10 rounded-[10px] border border-[#2A2A2E] bg-[#141414] flex items-center justify-center text-[#C9A86A] hover:border-[#C9A86A]/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2} />
            </button>

            <div className="flex items-center justify-center gap-2 min-w-0 flex-1">
              <span className="font-display text-sm sm:text-base font-bold tracking-[0.08em] text-[#C9A86A] uppercase truncate">
                {monthNamesUpper[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={handleJumpToToday}
                disabled={isViewingCurrentMonth}
                className={`px-2 py-1 rounded-[6px] text-[10px] font-semibold uppercase tracking-[0.06em] border transition-colors shrink-0 ${
                  isViewingCurrentMonth
                    ? 'border-[#2A2A2E] text-[#71717A] cursor-default'
                    : 'border-[#C9A86A]/60 text-[#C9A86A] hover:bg-[#C9A86A] hover:text-[#121212] cursor-pointer'
                }`}
              >
                Hoje
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleChangeMonth(1)}
              aria-label="Próximo mês"
              className="w-10 h-10 rounded-[10px] border border-[#2A2A2E] bg-[#141414] flex items-center justify-center text-[#C9A86A] hover:border-[#C9A86A]/60 transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-[0.14em] uppercase text-white">
              Escolha a data
            </h2>
            <span className="text-[11px] text-[#A1A1AA]">
              {settings.hoursLabel} · Domingo fechado
            </span>
          </div>

          {monthDates.length === 0 ? (
            <div className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-6 text-center space-y-1.5">
              <p className="text-sm text-white font-medium">
                Sem dias disponíveis neste mês
              </p>
              <p className="text-xs text-[#A1A1AA]">
                Toque na seta para avançar para o próximo mês.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {monthDates.map((d) => {
                const fullBlock = isDateFullyBlocked(d.iso, blockedEntries);
                const isSelected = d.iso === selectedDate && !fullBlock;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    aria-disabled={Boolean(fullBlock)}
                    onClick={() => {
                      if (fullBlock) {
                        setSelectedDate(d.iso);
                        setSelectedTime('');
                        setSlotNotice(
                          `Horário indisponível · Data bloqueada (${fullBlock.reason}).`
                        );
                        return;
                      }
                      setSlotNotice('');
                      setSelectedDate(d.iso);
                      goToStep(3);
                    }}
                    className={`py-3.5 px-2 rounded-[12px] border flex flex-col items-center gap-0.5 transition-colors tabular-nums ${
                      fullBlock
                        ? 'bg-[#141414] border-[#222222] text-[#5A5A5A] cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212] cursor-pointer'
                          : 'bg-[#1C1C1E] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60 cursor-pointer'
                    }`}
                  >
                    <span
                      className={`text-[10px] tracking-[0.08em] uppercase ${
                        fullBlock
                          ? 'text-[#5A5A5A]'
                          : isSelected
                            ? 'text-[#121212]/80 font-medium'
                            : 'text-[#A1A1AA]'
                      }`}
                    >
                      {d.isToday ? 'Hoje' : d.weekdayShort}
                    </span>
                    <span
                      className={`font-display text-xl font-bold leading-tight ${
                        fullBlock ? 'line-through' : ''
                      }`}
                    >
                      {d.dayNumber}
                    </span>
                    <span
                      className={`text-[10px] leading-tight ${
                        fullBlock
                          ? 'text-[#7A7A7A]'
                          : isSelected
                            ? 'text-[#121212]/75'
                            : 'text-[#7A7A7A]'
                      }`}
                    >
                      {fullBlock ? 'Indisponível' : d.monthShort}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {slotNotice && (
            <p
              role="status"
              className="text-xs text-[#C9A86A] bg-[#1C1C1E] border border-[#C9A86A]/35 rounded-[10px] px-3.5 py-2.5"
            >
              {slotNotice}
            </p>
          )}
        </section>
      )}

      {/* TELA 3 - HORÁRIO */}
      {currentStep === 3 && (
        <section className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-[0.14em] uppercase text-white">
              Escolha o horário
            </h2>
            {selectedDate && (
              <span className="text-xs text-[#C9A86A] font-medium tabular-nums">
                {formatDateBR(selectedDate)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {dynamicTimeSlots.map((slot) => {
              const evaluation = slotEvaluations.get(slot);
              const isBusy = evaluation ? !evaluation.available : false;
              const isSelected = selectedTime === slot && !isBusy;
              return (
                <button
                  key={slot}
                  type="button"
                  aria-disabled={isBusy}
                  onClick={() => {
                    if (isBusy) {
                      setSelectedTime('');
                      setSlotNotice(evaluation?.message ?? 'Horário indisponível');
                      return;
                    }
                    setSlotNotice('');
                    setSelectedTime(slot);
                    goToStep(4);
                  }}
                  className={`min-h-[54px] py-2 rounded-[12px] border text-sm font-medium tabular-nums flex flex-col items-center justify-center transition-colors ${
                    isBusy
                      ? 'bg-[#141414] border-[#222222] text-[#5A5A5A] cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#C9A86A] border-[#C9A86A] text-[#121212] font-bold cursor-pointer'
                        : 'bg-[#1C1C1E] border-[#2A2A2E] text-white hover:border-[#C9A86A]/60 cursor-pointer'
                  }`}
                >
                  <span className={isBusy ? 'line-through' : ''}>{slot}</span>
                  {isBusy && (
                    <span className="text-[9px] font-normal leading-tight text-[#7A7A7A]">
                      Indisponível
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {slotNotice && (
            <p
              role="status"
              className="text-xs text-[#C9A86A] bg-[#1C1C1E] border border-[#C9A86A]/35 rounded-[10px] px-3.5 py-2.5"
            >
              {slotNotice}
            </p>
          )}
        </section>
      )}

      {/* TELA 4 - RESUMO E CONFIRMAÇÃO */}
      {currentStep === 4 && (
        <div className="space-y-4 animate-fade-in">
          {/* Compact Summary Card */}
          <section className="bg-[#1C1C1E] border border-[#2A2A2E] rounded-[12px] p-5 space-y-3">
            <h2 className="font-display text-xs font-bold tracking-[0.16em] text-white uppercase">
              Resumo
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#A1A1AA] font-light">Serviço</span>
                <span className="text-white font-medium text-right">
                  {selectedService?.name ?? '—'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#A1A1AA] font-light">Data</span>
                <span className="text-white tabular-nums">
                  {selectedDate ? formatDateBR(selectedDate) : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#A1A1AA] font-light">Horário</span>
                <span className="text-white tabular-nums">
                  {selectedTime
                    ? selectedSlotEval?.endTime
                      ? `${selectedTime} – ${selectedSlotEval.endTime}`
                      : selectedTime
                    : '—'}
                </span>
              </div>
              {clientName.trim() && (
                <div className="flex justify-between gap-4 text-xs pt-1 border-t border-[#2A2A2E]">
                  <span className="text-[#A1A1AA]">Cliente</span>
                  <span className="text-[#D4D4D4] truncate">
                    {clientName.trim()}
                    {whatsapp.trim() ? ` · ${whatsapp}` : ''}
                  </span>
                </div>
              )}
              {discountAmount > 0 && (
                <>
                  <div className="flex justify-between gap-4 text-[#A1A1AA] text-xs">
                    <span>Subtotal</span>
                    <span className="line-through tabular-nums">
                      {formatCurrency(originalPrice)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-emerald-400 text-xs">
                    <span>{discountLabel}</span>
                    <span className="font-medium tabular-nums">
                      - {formatCurrency(discountAmount)}
                    </span>
                  </div>
                </>
              )}
              {blowdryAddonFee > 0 && (
                <div className="flex justify-between gap-4 text-[#C9A86A] text-xs">
                  <span>Escova no salão</span>
                  <span className="font-medium tabular-nums">
                    + {formatCurrency(blowdryAddonFee)}
                  </span>
                </div>
              )}
              <div className="pt-3 border-t border-[#2A2A2E] flex items-baseline justify-between gap-4">
                <span className="text-white font-medium">Valor total</span>
                <span className="font-display text-xl font-bold text-[#C9A86A] tabular-nums">
                  {selectedService ? formatCurrency(finalPrice) : '—'}
                </span>
              </div>
              {selectedService && (
                <p className="text-[11px] text-[#A1A1AA] tabular-nums">
                  Sinal ({settings.depositPercent}%):{' '}
                  <span className="text-[#C9A86A] font-medium">
                    {formatCurrency(depositAmt)}
                  </span>{' '}
                  · Restante no dia:{' '}
                  <span className="text-white font-medium">
                    {formatCurrency(remainingAmt)}
                  </span>
                </p>
              )}
            </div>
          </section>

          {/* Hair Prep (2 single-select options) */}
          <section className="bg-[#1C1C1E] border border-[#2A2A2E] rounded-[12px] p-4 space-y-3">
            <h2 className="text-xs font-semibold tracking-[0.1em] text-white uppercase">
              Preparação do cabelo
            </h2>
            <div role="radiogroup" aria-label="Preparação do cabelo" className="space-y-2.5">
              {[
                {
                  value: 'ready' as const,
                  title: 'Vou chegar com o cabelo lavado, seco e com escova',
                  description: 'Sem taxa extra',
                },
                {
                  value: 'salon_blowdry' as const,
                  title: 'Fazer escova na hora, no salão',
                  description: `Taxa de ${formatCurrency(settings.blowdryFee)} adicionada no valor final`,
                },
              ].map((option) => {
                const isSelected = hairPrepOption === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setHairPrepOption(option.value);
                      setFormError('');
                    }}
                    className={`w-full flex items-start gap-3 px-3.5 py-3 rounded-[10px] border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1F1C16] border-[#C9A86A]'
                        : 'bg-[#141414] border-[#2A2A2E] hover:border-[#3A3A3E]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'border-[#C9A86A]' : 'border-[#52525B]'
                      }`}
                    >
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-[#C9A86A]" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span
                        className={`block text-sm leading-snug ${
                          isSelected ? 'text-white font-medium' : 'text-[#E4E4E7]'
                        }`}
                      >
                        {option.title}
                      </span>
                      <span
                        className={`block text-xs ${
                          option.value === 'salon_blowdry' && isSelected
                            ? 'text-[#C9A86A]'
                            : 'text-[#A1A1AA]'
                        }`}
                      >
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Cupom & Fidelidade */}
          <section className="bg-[#1C1C1E] border border-[#2A2A2E] rounded-[12px] p-4 space-y-3">
            {loyaltyActive && loyaltyClient && (
              <div className="flex items-center justify-between gap-3 rounded-[10px] bg-[#141414] border border-[#C9A86A]/45 px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="w-4 h-4 text-[#C9A86A] shrink-0" />
                  <p className="text-xs text-white font-medium truncate">
                    Fidelidade {loyaltyClient.name}: {settings.loyaltyDiscountPercent}% OFF aplicado
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setApplyLoyalty(false);
                    onClearLoyaltyIntent?.();
                  }}
                  aria-label="Remover desconto de fidelidade"
                  className="text-[#A8A8A8] hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              <label
                htmlFor="booking-coupon"
                className="flex items-center gap-1.5 text-xs text-[#A8A8A8] tracking-[0.04em]"
              >
                <Tag className="w-3.5 h-3.5 text-[#C9A86A]" strokeWidth={1.6} />
                Tem cupom? Digite aqui
              </label>
              <input
                id="booking-coupon"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyCoupon();
                  }
                }}
                placeholder="Tem cupom? Digite aqui"
                className="w-full h-12 px-4 rounded-[12px] bg-[#141414] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-sm uppercase tracking-[0.06em] focus:outline-none focus:border-[#C9A86A] transition-colors"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="w-full h-[46px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-[#121212] text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer"
              >
                Aplicar
              </button>

              {activeCouponResult && !activeCouponResult.valid && !loyaltyActive && (
                <p role="alert" className="text-xs text-red-400">
                  {activeCouponResult.message}
                </p>
              )}

              {couponFeedback && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <p
                    role={couponFeedback.valid ? 'status' : 'alert'}
                    className={`text-xs font-medium ${
                      couponFeedback.valid ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {couponFeedback.valid && activeCouponResult?.valid
                      ? activeCouponResult.message
                      : couponFeedback.message}
                  </p>
                  {appliedCouponCode && (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-[11px] text-[#A8A8A8] hover:text-white cursor-pointer shrink-0"
                    >
                      Remover
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Collapsible Rules Accordion */}
          <section className="bg-[#1C1C1E] border border-[#2A2A2E] rounded-[12px] overflow-hidden">
            <button
              type="button"
              onClick={() => setRulesExpanded((prev) => !prev)}
              aria-expanded={rulesExpanded}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
            >
              <span className="text-xs font-semibold tracking-[0.1em] text-white uppercase">
                Regras do agendamento
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#C9A86A] shrink-0 transition-transform duration-200 ${
                  rulesExpanded ? 'rotate-180' : ''
                }`}
                strokeWidth={1.8}
              />
            </button>
            {rulesExpanded && (
              <ul className="px-4 pb-4 pt-1 border-t border-[#2A2A2E] space-y-2 text-xs text-[#D4D4D4] leading-relaxed list-disc list-inside">
                <li>Modelo não pode ser trocado na hora</li>
                <li>
                  Sinal de {settings.depositPercent}% para confirmar. Falta = sem reembolso
                </li>
                <li>Tolerância de atraso: {settings.lateToleranceMinutes} min</li>
              </ul>
            )}
          </section>

          {formError && (
            <p
              role="alert"
              className="text-xs text-white bg-[#1A1A1A] border border-[#C6A15B]/55 rounded-[12px] px-4 py-3 text-center"
            >
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={
              Boolean(slotNotice && !selectedTime) ||
              (selectedSlotEval ? !selectedSlotEval.available : false) ||
              !hasHairPrepChoice
            }
            className="w-full h-[54px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] disabled:bg-[#2A2A2E] disabled:text-[#71717A] disabled:opacity-100 disabled:cursor-not-allowed text-[#121212] font-display text-xs sm:text-sm font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer"
          >
            Confirmar agendamento
          </button>
        </div>
      )}
    </form>
  );
};
