import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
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
  getAudienceBadge,
  getAvailableDates,
  getServiceAudience,
  isDateFullyBlocked,
  isLoyaltyUnlocked,
  isSundayIso,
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

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    initialServiceId ?? activeServices[0]?.id ?? ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    availableDates[0]?.iso ?? ''
  );
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [clientName, setClientName] = useState(loyaltyClient?.name ?? '');
  const [whatsapp, setWhatsapp] = useState(loyaltyClient?.whatsapp ?? '');
  const [copiedPix, setCopiedPix] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [prepWashed, setPrepWashed] = useState(false);
  const [prepDry, setPrepDry] = useState(false);
  const [prepBlowdried, setPrepBlowdried] = useState(false);
  const allHairPrepChecked = prepWashed && prepDry && prepBlowdried;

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

  useEffect(() => {
    if (initialServiceId && activeServices.some((s) => s.id === initialServiceId)) {
      setSelectedServiceId(initialServiceId);
    }
  }, [initialServiceId, activeServices]);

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
    () => activeServices.find((s) => s.id === selectedServiceId) ?? activeServices[0],
    [activeServices, selectedServiceId]
  );
  const selectedAudience = getServiceAudience(selectedService);
  const isMaleService = selectedAudience === 'masculino';

  // Reset the 3rd prep checkbox if switching between male & female rules
  useEffect(() => {
    setPrepBlowdried(false);
  }, [isMaleService]);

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

  const finalPrice = Math.max(0, Math.round((originalPrice - discountAmount) * 100) / 100);
  const depositAmt = useMemo(
    () => calculateDepositAmount(finalPrice, settings.depositPercent),
    [finalPrice, settings.depositPercent]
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
      setFormError('Informe seu nome.');
      return;
    }
    if (whatsapp.replace(/\D/g, '').length < 10) {
      setFormError('Informe um WhatsApp válido.');
      return;
    }
    if (!allHairPrepChecked) {
      setFormError('Confirme os 3 itens de preparação do cabelo para agendar.');
      return;
    }

    const usedCoupon =
      !loyaltyActive && activeCouponResult?.valid && activeCouponResult.coupon
        ? activeCouponResult.coupon.code
        : undefined;

    const created = onConfirmBooking({
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      servicePrice: finalPrice,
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
      hairPrepConfirmed: true,
      serviceAudience: selectedAudience,
      isClientCreated: true,
    });

    setApplyLoyalty(false);
    setAppliedCouponCode(null);
    setCouponFeedback(null);
    setCouponInput('');
    setPrepWashed(false);
    setPrepDry(false);
    setPrepBlowdried(false);
    setConfirmedBooking(created);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (confirmedBooking) {
    const confirmedPct = confirmedBooking.depositPercent ?? settings.depositPercent;
    const confirmedRemaining = Math.max(
      0,
      confirmedBooking.servicePrice - confirmedBooking.depositAmount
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
            <div className="flex justify-between gap-4 pt-3 border-t border-[#2A2A2A]">
              <span className="text-[#A8A8A8] font-light">Total</span>
              <span className="font-display font-semibold text-[#C6A15B] tabular-nums">
                {formatCurrency(confirmedBooking.servicePrice)}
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

  return (
    <form
      onSubmit={handleSubmit}
      className="px-5 md:px-0 py-6 md:py-10 space-y-10 max-w-2xl mx-auto animate-fade-in"
    >
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Voltar ao início"
          className="w-10 h-10 rounded-[12px] bg-[#1A1A1A] border border-[#2A2A2A] flex items-center justify-center text-white hover:border-[#C6A15B]/60 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <h1 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-white uppercase">
          Agendar Horário
        </h1>
      </div>

      {/* Passo 1: Serviço */}
      <section className="space-y-4">
        <p className="text-[11px] tracking-[0.2em] uppercase text-[#A8A8A8]">
          01 · Escolha o serviço
        </p>
        <div className="space-y-2.5">
          {activeServices.map((service) => {
            const isSelected = service.id === selectedService?.id;
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => setSelectedServiceId(service.id)}
                className={`w-full px-3.5 py-3 rounded-[12px] border text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1A1A1A] border-[#C6A15B]'
                    : 'bg-[#1A1A1A] border-[#262626] hover:border-[#3A3A3A]'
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
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="font-display text-sm font-semibold tracking-[0.03em] text-white truncate">
                      {service.name}
                    </p>
                    {(() => {
                      const badge = getAudienceBadge(service.audience);
                      return (
                        <span
                          title={badge.title}
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-[5px] shrink-0 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </div>
                  <p className="text-xs text-[#A8A8A8] font-light tabular-nums">
                    {service.duration}
                  </p>
                </div>
                <span className="font-display text-sm font-semibold text-[#C6A15B] tabular-nums shrink-0 mr-1">
                  {formatCurrency(service.price)}
                </span>
                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#C6A15B] border-[#C6A15B] text-[#0F0F0F]'
                      : 'border-[#3A3A3A]'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" strokeWidth={2.4} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="gold-rule" aria-hidden="true" />

      {/* Passo 2: Dia */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#A8A8A8]">
            02 · Escolha o dia
          </p>
          <span className="text-[11px] text-[#A8A8A8] font-light">
            {settings.hoursLabel} · Domingo fechado
          </span>
        </div>
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 md:mx-0 md:px-0">
          {availableDates.map((d) => {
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
                  setFormError('');
                  setSelectedDate(d.iso);
                }}
                className={`min-w-[70px] py-3 px-2 rounded-[12px] border flex flex-col items-center gap-0.5 shrink-0 transition-colors tabular-nums ${
                  fullBlock
                    ? 'bg-[#141414] border-[#222222] text-[#5A5A5A] cursor-not-allowed'
                    : isSelected
                      ? 'bg-[#C6A15B] border-[#C6A15B] text-[#0F0F0F] cursor-pointer'
                      : 'bg-[#1A1A1A] border-[#2A2A2A] text-white hover:border-[#444444] cursor-pointer'
                }`}
              >
                <span
                  className={`text-[10px] tracking-[0.08em] uppercase ${
                    fullBlock
                      ? 'text-[#5A5A5A]'
                      : isSelected
                        ? 'text-[#0F0F0F]/80 font-medium'
                        : 'text-[#A8A8A8]'
                  }`}
                >
                  {d.isToday ? 'Hoje' : d.weekdayShort}
                </span>
                <span
                  className={`font-display text-lg font-bold leading-tight ${
                    fullBlock ? 'line-through' : ''
                  }`}
                >
                  {d.dayNumber}
                </span>
                <span
                  className={`text-[9px] leading-tight ${
                    fullBlock
                      ? 'text-[#7A7A7A]'
                      : isSelected
                        ? 'text-[#0F0F0F]/75'
                        : 'text-[#7A7A7A]'
                  }`}
                >
                  {fullBlock ? 'Indisponível' : d.monthShort}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Passo 3: Hora */}
      <section className="space-y-4">
        <p className="text-[11px] tracking-[0.2em] uppercase text-[#A8A8A8]">
          03 · Escolha a hora
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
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
                  setFormError('');
                  setSelectedTime(slot);
                }}
                className={`min-h-[48px] py-1.5 rounded-[12px] border text-sm font-medium tabular-nums flex flex-col items-center justify-center transition-colors ${
                  isBusy
                    ? 'bg-[#141414] border-[#222222] text-[#5A5A5A] cursor-not-allowed'
                    : isSelected
                      ? 'bg-[#C6A15B] border-[#C6A15B] text-[#0F0F0F] font-bold cursor-pointer'
                      : 'bg-[#1A1A1A] border-[#2A2A2A] text-white hover:border-[#444444] cursor-pointer'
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
            className="text-xs text-[#C6A15B] bg-[#1A1A1A] border border-[#C6A15B]/35 rounded-[10px] px-3.5 py-2.5"
          >
            {slotNotice}
          </p>
        )}
      </section>

      <div className="gold-rule" aria-hidden="true" />

      {/* Passo 4: Nome + WhatsApp */}
      <section className="space-y-4">
        <p className="text-[11px] tracking-[0.2em] uppercase text-[#A8A8A8]">
          04 · Seus dados
        </p>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="booking-name"
              className="block text-xs text-[#A8A8A8] tracking-[0.06em]"
            >
              Nome
            </label>
            <input
              id="booking-name"
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Seu nome"
              className="w-full h-12 px-4 rounded-[12px] bg-[#1A1A1A] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-sm focus:outline-none focus:border-[#555555] transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="booking-whatsapp"
              className="block text-xs text-[#A8A8A8] tracking-[0.06em]"
            >
              WhatsApp
            </label>
            <input
              id="booking-whatsapp"
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(formatPhoneMask(e.target.value))}
              placeholder="(11) 99999-9999"
              className="w-full h-12 px-4 rounded-[12px] bg-[#1A1A1A] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-sm tabular-nums focus:outline-none focus:border-[#555555] transition-colors"
            />
          </div>
        </div>
      </section>

      {/* Cupom & Fidelidade */}
      <section className="card-noir p-5 space-y-4">
        {loyaltyActive && loyaltyClient && (
          <div className="flex items-center justify-between gap-3 rounded-[10px] bg-[#1C1C1E] border border-[#C9A86A]/45 px-3.5 py-2.5">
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

        <div className="space-y-2">
          <label
            htmlFor="booking-coupon"
            className="flex items-center gap-1.5 text-xs text-[#A8A8A8] tracking-[0.04em]"
          >
            <Tag className="w-3.5 h-3.5 text-[#C6A15B]" strokeWidth={1.6} />
            Tem cupom? Digite aqui
          </label>
          <div className="flex items-center gap-2">
            <input
              id="booking-coupon"
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Ex: DK10"
              className="flex-1 h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white placeholder:text-[#666666] text-sm uppercase tracking-[0.06em] focus:outline-none focus:border-[#C6A15B]"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="h-11 px-5 rounded-[10px] border border-[#C6A15B] hover:bg-[#C6A15B] hover:text-[#0F0F0F] text-[#C6A15B] text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer shrink-0"
            >
              Aplicar
            </button>
          </div>

          {activeCouponResult && !activeCouponResult.valid && !loyaltyActive && (
            <p role="alert" className="text-xs text-red-400">
              {activeCouponResult.message}
            </p>
          )}

          {couponFeedback && (
            <div className="flex items-center justify-between gap-2">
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
                  className="text-[11px] text-[#A8A8A8] hover:text-white cursor-pointer"
                >
                  Remover
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Summary Card */}
      <section className="card-noir p-6 space-y-4">
        <h2 className="font-display text-xs font-bold tracking-[0.18em] text-white uppercase">
          Resumo
        </h2>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-[#A8A8A8] font-light">Serviço</span>
            <span className="text-white font-medium text-right">
              {selectedService?.name ?? '—'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#A8A8A8] font-light">Data</span>
            <span className="text-white tabular-nums">
              {selectedDate ? formatDateBR(selectedDate) : '—'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#A8A8A8] font-light">Hora</span>
            <span className="text-white tabular-nums">
              {selectedTime
                ? selectedSlotEval?.endTime
                  ? `${selectedTime} – ${selectedSlotEval.endTime}`
                  : selectedTime
                : 'Selecione um horário'}
            </span>
          </div>
          {discountAmount > 0 && (
            <>
              <div className="flex justify-between gap-4 text-[#A8A8A8]">
                <span className="font-light">Subtotal</span>
                <span className="line-through tabular-nums">
                  {formatCurrency(originalPrice)}
                </span>
              </div>
              <div className="flex justify-between gap-4 text-emerald-400">
                <span className="font-light">{discountLabel}</span>
                <span className="font-medium tabular-nums">
                  - {formatCurrency(discountAmount)}
                </span>
              </div>
            </>
          )}
          <div className="pt-3.5 border-t border-[#2A2A2A] flex items-baseline justify-between gap-4">
            <span className="text-white font-medium">Total</span>
            <span className="font-display text-xl font-bold text-[#C6A15B] tabular-nums">
              {selectedService ? formatCurrency(finalPrice) : '—'}
            </span>
          </div>
          {selectedService && (
            <div className="rounded-[10px] bg-[#141414] border border-[#2A2A2A] px-3.5 py-2.5 text-xs text-[#D4D4D4] tabular-nums leading-relaxed">
              Total: <span className="text-white font-medium">{formatCurrency(finalPrice)}</span>{' '}
              | Sinal para confirmar:{' '}
              <span className="text-[#C6A15B] font-medium">
                {formatCurrency(depositAmt)} ({settings.depositPercent}%)
              </span>{' '}
              | Restante no dia:{' '}
              <span className="text-white font-medium">{formatCurrency(remainingAmt)}</span>
            </div>
          )}
        </div>

        <div className="gold-rule" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3 text-xs text-[#A8A8A8]">
          <span className="truncate">
            Sinal {formatCurrency(depositAmt)} ({settings.depositPercent}%) · Pix:{' '}
            <span className="text-white">{settings.pixKey}</span>
          </span>
          <button
            type="button"
            onClick={handleCopyPix}
            className="inline-flex items-center gap-1 text-dk-accent font-medium shrink-0 cursor-pointer hover:text-white transition-colors"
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

      {/* Hair Prep Checklist */}
      <section className="card-noir p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xs font-bold tracking-[0.14em] text-white uppercase">
            Preparação do cabelo pré-atendimento
          </h2>
          <p className="text-xs text-[#A8A8A8] font-light">
            Marque os 3 itens abaixo para confirmar seu horário:
          </p>
        </div>
        <div className="space-y-2.5">
          {[
            {
              id: 'prep-washed',
              checked: prepWashed,
              onChange: setPrepWashed,
              label: 'Meu cabelo vai estar Lavado',
            },
            {
              id: 'prep-dry',
              checked: prepDry,
              onChange: setPrepDry,
              label: 'Meu cabelo vai estar Seco',
            },
            {
              id: 'prep-blowdried',
              checked: prepBlowdried,
              onChange: setPrepBlowdried,
              label: isMaleService
                ? 'Meu cabelo vai estar Sem produto (gel/pomada)'
                : 'Meu cabelo vai estar Com escova',
            },
          ].map((item) => (
            <label
              key={item.id}
              htmlFor={item.id}
              className={`flex items-center gap-3 px-3.5 py-3 rounded-[10px] border cursor-pointer transition-colors ${
                item.checked
                  ? 'bg-[#1F1C16] border-[#C6A15B]/70 text-white'
                  : 'bg-[#141414] border-[#2A2A2A] text-[#D4D4D4] hover:border-[#3A3A3A]'
              }`}
            >
              <input
                id={item.id}
                type="checkbox"
                checked={item.checked}
                onChange={(e) => {
                  item.onChange(e.target.checked);
                  setFormError('');
                }}
                className="w-4 h-4 accent-[#C6A15B] shrink-0 cursor-pointer"
              />
              <span className="text-xs sm:text-sm font-medium">{item.label}</span>
            </label>
          ))}
        </div>
        {isMaleService ? (
          <p className="text-xs text-[#8FA8BE] leading-relaxed">
            Venha com cabelo lavado e seco, sem gel ou pomada.
          </p>
        ) : (
          <p className="text-xs text-[#C6A15B] leading-relaxed">
            Caso não esteja feito a escova, é cobrado taxa de{' '}
            <span className="font-semibold tabular-nums">
              {formatCurrency(settings.blowdryFee)}
            </span>{' '}
            pelo procedimento.
          </p>
        )}
      </section>

      {/* Highlighted Real Rules */}
      <section className="rounded-[12px] bg-[#161412] border border-[#C6A15B]/45 p-5 space-y-2.5 text-xs text-[#D4D4D4] leading-relaxed">
        <p className="text-[#C6A15B] font-semibold">
          Escolha o modelo certo, não é permitido troca de modelo na hora do atendimento.
        </p>
        <p>
          Para agendar é necessário sinal de {settings.depositPercent}% do valor, somente assim é confirmado seu horário. Sem comparecimento o valor NÃO será devolvido.
        </p>
        <p>
          Tolerância de atraso somente {settings.lateToleranceMinutes} min após o horário, sem comparecimento automaticamente seu horário é cancelado.
        </p>
        <p className="text-white font-medium">
          Não é permitido acompanhantes.
        </p>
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
          !allHairPrepChecked
        }
        className="w-full h-[54px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed text-[#121212] font-display text-xs sm:text-sm font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer"
      >
        Confirmar agendamento
      </button>

      {onOpenAboutModal && (
        <div className="pt-2 mb-10 flex justify-center">
          <button
            type="button"
            onClick={onOpenAboutModal}
            aria-label="Toque para conhecer a Drika"
            className="flex items-center gap-3 rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] hover:border-[#C9A86A]/60 px-4 py-2.5 transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-full overflow-hidden border border-[#C9A86A] p-0.5 bg-[#121212] shrink-0">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#121212]">
                <img
                  src={settings.profilePhoto?.trim() || DEFAULT_PROFILE_PHOTO}
                  alt="Andrielly (Drika)"
                  className="w-full h-full object-cover object-center scale-[1.02]"
                />
              </div>
            </div>
            <div className="text-left min-w-0">
              <p className="text-xs text-white font-medium truncate">
                {settings.salonName}
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                {settings.aboutHintText?.trim() || 'Toque para me conhecer 💖'}
              </p>
            </div>
          </button>
        </div>
      )}
    </form>
  );
};
