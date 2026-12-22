import { useEffect, useMemo, useState } from 'react';
import { AboutDrikaModal } from './components/AboutDrikaModal';
import { AdminScreen } from './components/AdminScreen';
import { BookingScreen } from './components/BookingScreen';
import { GalleryScreen } from './components/GalleryScreen';
import { HomeScreen } from './components/HomeScreen';
import { MyBookingsScreen } from './components/MyBookingsScreen';
import { BottomTabBar, DesktopTopBar } from './components/NavigationChrome';
import { ProfileScreen } from './components/ProfileScreen';
import {
  createInitialBookings,
  INITIAL_CLIENTS,
  INITIAL_SERVICES,
} from './data/initialData';
import {
  DEFAULT_APP_SETTINGS,
  mergeAppSettings,
  THEME_PRESETS,
} from './data/defaultSettings';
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
  TabId,
} from './types';
import {
  addDaysIso,
  canSendReactivation,
  computeReturnEntries,
  generateReferralCouponCode,
  getBirthdayCouponCode,
  getClientLoyaltyCount,
  getMonthBirthdayClients,
  getMonthRangeIso,
  getTodayIso,
  isClientInactive60Days,
  isDepositPaid,
  isRemainingPaid,
  loadFromStorage,
  mergeInitialServices,
  saveToStorage,
  STORAGE_KEYS,
  upsertClientRecord,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [loyaltyDiscountClientId, setLoyaltyDiscountClientId] = useState<string | null>(
    null
  );
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [previewFromAdmin, setPreviewFromAdmin] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() =>
    mergeAppSettings(
      loadFromStorage<Partial<AppSettings> | null>(STORAGE_KEYS.settings, null)
    )
  );

  const [services, setServices] = useState<Service[]>(() =>
    mergeInitialServices(
      loadFromStorage<Service[]>(STORAGE_KEYS.services, INITIAL_SERVICES),
      INITIAL_SERVICES
    )
  );

  const [bookings, setBookings] = useState<Booking[]>(() => {
    const stored = loadFromStorage<Booking[] | null>(STORAGE_KEYS.bookings, null);
    if (Array.isArray(stored)) return stored;
    return createInitialBookings();
  });

  const [clients, setClients] = useState<ClientRecord[]>(() =>
    loadFromStorage<ClientRecord[]>(STORAGE_KEYS.clients, INITIAL_CLIENTS)
  );

  const [blockedEntries, setBlockedEntries] = useState<BlockedEntry[]>(() =>
    loadFromStorage<BlockedEntry[]>(STORAGE_KEYS.blocked, [])
  );

  const [expenses, setExpenses] = useState<Expense[]>(() =>
    loadFromStorage<Expense[]>(STORAGE_KEYS.expenses, [])
  );

  const [monthlyGoal, setMonthlyGoal] = useState<number>(() =>
    loadFromStorage<number>(STORAGE_KEYS.monthlyGoal, 3000)
  );

  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(() =>
    loadFromStorage<GalleryItem[]>(STORAGE_KEYS.gallery, [])
  );

  const [coupons, setCoupons] = useState<Coupon[]>(() =>
    loadFromStorage<Coupon[]>(STORAGE_KEYS.coupons, [])
  );

  const [referrals, setReferrals] = useState<ReferralRecord[]>(() =>
    loadFromStorage<ReferralRecord[]>(STORAGE_KEYS.referrals, [])
  );

  const [reviews, setReviews] = useState<ReviewRecord[]>(() =>
    loadFromStorage<ReviewRecord[]>(STORAGE_KEYS.reviews, [])
  );

  const [savedClientName, setSavedClientName] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.clientName, '')
  );

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.settings, settings);
    const preset = THEME_PRESETS[settings.themePreset] ?? THEME_PRESETS.rose;
    document.documentElement.style.setProperty('--dk-accent', preset.accent);
    document.documentElement.style.setProperty('--dk-pink', preset.softPink);
  }, [settings]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.services, services);
  }, [services]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.bookings, bookings);
  }, [bookings]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.clients, clients);
  }, [clients]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.blocked, blockedEntries);
  }, [blockedEntries]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.expenses, expenses);
  }, [expenses]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.monthlyGoal, monthlyGoal);
  }, [monthlyGoal]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.gallery, galleryItems);
  }, [galleryItems]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.coupons, coupons);
  }, [coupons]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.referrals, referrals);
  }, [referrals]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.reviews, reviews);
  }, [reviews]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.clientName, savedClientName);
  }, [savedClientName]);

  // Automation 5: Auto-create NIVER-[NOME] (15% OFF) coupons for current month birthdays
  useEffect(() => {
    const birthdays = getMonthBirthdayClients(clients);
    if (birthdays.length === 0) return;

    const monthRange = getMonthRangeIso();
    const monthKey = monthRange.start.slice(0, 7);

    setCoupons((prev) => {
      const additions: Coupon[] = [];
      for (const client of birthdays) {
        const code = getBirthdayCouponCode(client.name);
        const alreadyExists = prev.some(
          (c) =>
            c.code.toUpperCase() === code &&
            c.isBirthday &&
            c.expiresAt.startsWith(monthKey)
        );
        if (!alreadyExists) {
          additions.push({
            id: `cpn-niver-${client.id}-${monthKey}`,
            code,
            type: 'percent',
            value: settings.birthdayDiscountPercent,
            expiresAt: monthRange.end,
            maxUses: 1,
            usedCount: 0,
            serviceId: 'all',
            active: true,
            createdAt: new Date().toISOString(),
            isBirthday: true,
            assignedClientId: client.id,
            assignedClientName: client.name,
            note: `Aniversário de ${client.name} (${monthRange.label})`,
          });
        }
      }
      return additions.length > 0 ? [...additions, ...prev] : prev;
    });
  }, [clients, settings.birthdayDiscountPercent]);

  // Match active client for Loyalty card & Referral section
  const activeClient = useMemo(() => {
    const trimmed = savedClientName.trim().toLowerCase();
    if (trimmed) {
      const byName = clients.find(
        (c) => c.name.trim().toLowerCase() === trimmed
      );
      if (byName) return byName;
    }
    const lastClientBooking = bookings.find((b) => b.isClientCreated);
    if (lastClientBooking) {
      const phone = lastClientBooking.whatsapp.replace(/\D/g, '');
      const name = lastClientBooking.clientName.trim().toLowerCase();
      return (
        clients.find(
          (c) =>
            (phone && c.whatsapp.replace(/\D/g, '') === phone) ||
            c.name.trim().toLowerCase() === name
        ) ?? null
      );
    }
    return null;
  }, [clients, bookings, savedClientName]);

  const loyaltyIntentClient = useMemo(
    () =>
      loyaltyDiscountClientId
        ? clients.find((c) => c.id === loyaltyDiscountClientId) ?? null
        : null,
    [clients, loyaltyDiscountClientId]
  );

  // Increment client loyalty & detect recovered inactive clients when booking completes
  const markClientEffectsOnCompletion = (booking: Booking) => {
    const phoneDigits = booking.whatsapp.replace(/\D/g, '');
    const lowerName = booking.clientName.trim().toLowerCase();
    const returnEntries = computeReturnEntries({
      clients,
      bookings,
      returnDaysConfig: settings.returnDays,
    });

    setClients((prev) =>
      prev.map((c) => {
        const matches =
          (phoneDigits && c.whatsapp.replace(/\D/g, '') === phoneDigits) ||
          c.name.trim().toLowerCase() === lowerName;
        if (!matches) return c;

        const countedIds = c.loyaltyBookingIds ?? [];
        const alreadyCounted = countedIds.includes(booking.id);
        const nextCount = alreadyCounted
          ? getClientLoyaltyCount(c)
          : Math.min(settings.loyaltyTarget, getClientLoyaltyCount(c) + 1);

        const wasSumida = isClientInactive60Days({
          client: c,
          bookings: bookings.filter((b) => b.id !== booking.id),
          returnEntries,
        });

        const isRecovered =
          Boolean(c.wasInactiveRecovered) ||
          wasSumida ||
          booking.couponCode?.toUpperCase() === 'VOLTA10';

        return {
          ...c,
          loyaltyCount: nextCount,
          loyaltyBookingIds: alreadyCounted ? countedIds : [...countedIds, booking.id],
          wasInactiveRecovered: isRecovered || undefined,
          recoveredAt: isRecovered ? c.recoveredAt ?? new Date().toISOString() : undefined,
        };
      })
    );
  };

  const navigateToTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookService = (service: Service) => {
    setSelectedServiceId(service.id);
    navigateToTab('agendar');
  };

  const handleSelectGalleryInspiration = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    navigateToTab('agendar');
  };

  const handleQuickBook = () => {
    const firstActive = services.find((s) => s.active !== false) ?? services[0];
    if (!selectedServiceId && firstActive) {
      setSelectedServiceId(firstActive.id);
    }
    navigateToTab('agendar');
  };

  const handleUseLoyaltyDiscount = (clientId: string) => {
    const target = clients.find((c) => c.id === clientId);
    if (!target || getClientLoyaltyCount(target) < settings.loyaltyTarget) return;
    setLoyaltyDiscountClientId(clientId);
    setSavedClientName(target.name);
    handleQuickBook();
  };

  const handleConfirmBooking = (
    payload: Omit<Booking, 'id' | 'createdAt' | 'status'>
  ): Booking => {
    const usedCode = payload.couponCode?.trim().toUpperCase();
    const isBirthdayCoupon = Boolean(usedCode && usedCode.startsWith('NIVER-'));
    const currentMonthKey = getTodayIso().slice(0, 7);

    const newBooking: Booking = {
      ...payload,
      id: `bk-${Date.now()}`,
      status: 'Aguardando sinal',
      depositPaid: false,
      remainingPaid: false,
      paymentMethod: 'Pix',
      isBirthdayConverted: isBirthdayCoupon || undefined,
      createdAt: new Date().toISOString(),
    };
    setBookings((prev) => [newBooking, ...prev]);
    setClients((prev) => {
      const updated = upsertClientRecord(prev, newBooking);
      if (!isBirthdayCoupon) return updated;
      const phoneDigits = newBooking.whatsapp.replace(/\D/g, '');
      const lowerName = newBooking.clientName.trim().toLowerCase();
      return updated.map((c) => {
        const matches =
          (phoneDigits && c.whatsapp.replace(/\D/g, '') === phoneDigits) ||
          c.name.trim().toLowerCase() === lowerName;
        return matches ? { ...c, birthdayConvertedMonth: currentMonthKey } : c;
      });
    });
    setSavedClientName(newBooking.clientName);

    // Increment coupon usage count (respects personalized client-assigned coupons)
    if (usedCode) {
      const lowerName = newBooking.clientName.trim().toLowerCase();
      setCoupons((prev) => {
        let incremented = false;
        return prev.map((c) => {
          if (incremented) return c;
          const matchesCode = c.code.trim().toUpperCase() === usedCode;
          const matchesClient =
            !c.assignedClientName ||
            c.assignedClientName.trim().toLowerCase() === lowerName;
          if (matchesCode && matchesClient && c.active) {
            incremented = true;
            return { ...c, usedCount: c.usedCount + 1 };
          }
          return c;
        });
      });
    }

    // Reset loyalty cycle immediately after using 20% OFF so it cannot be reused
    if (newBooking.loyaltyDiscountApplied) {
      const phoneDigits = newBooking.whatsapp.replace(/\D/g, '');
      const lowerName = newBooking.clientName.trim().toLowerCase();
      setClients((prev) =>
        prev.map((c) => {
          const matches =
            (newBooking.loyaltyClientId && c.id === newBooking.loyaltyClientId) ||
            (phoneDigits && c.whatsapp.replace(/\D/g, '') === phoneDigits) ||
            c.name.trim().toLowerCase() === lowerName;
          if (!matches) return c;
          return {
            ...c,
            loyaltyCount: 0,
            loyaltyBookingIds: [],
            loyaltyRewardUsedCount: (c.loyaltyRewardUsedCount ?? 0) + 1,
          };
        })
      );
      setLoyaltyDiscountClientId(null);
    }

    return newBooking;
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelado' } : b))
    );
  };

  const handleUpdateBookingStatus = (
    bookingId: string,
    status: BookingStatus
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    const nowIso = new Date().toISOString();
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId) return b;
        if (status === 'Concluído e Pago') {
          return {
            ...b,
            status: 'Concluído e Pago',
            depositPaid: true,
            remainingPaid: true,
            completedAt: b.completedAt ?? nowIso,
          };
        }
        return {
          ...b,
          status,
          depositRetained: status === 'Faltou' ? true : false,
          completedAt:
            status === 'Concluído' ? b.completedAt ?? nowIso : b.completedAt,
          depositPaid:
            status === 'Aguardando sinal'
              ? false
              : status === 'Confirmado' || status === 'Concluído' || status === 'Faltou'
                ? true
                : b.depositPaid,
        };
      })
    );
    if (target && (status === 'Concluído' || status === 'Concluído e Pago')) {
      markClientEffectsOnCompletion(target);
    }
  };

  const handleToggleDepositPaid = (bookingId: string, method?: PaymentMethod) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId || b.status === 'Cancelado' || b.status === 'Faltou') {
          return b;
        }
        const nextPaid = !isDepositPaid(b);
        const remPaid = isRemainingPaid(b);
        let nextStatus: BookingStatus = b.status;
        if (nextPaid && remPaid) {
          nextStatus = 'Concluído e Pago';
        } else if (nextPaid) {
          nextStatus = b.status === 'Concluído' ? 'Concluído' : 'Confirmado';
        } else {
          nextStatus = 'Aguardando sinal';
        }
        return {
          ...b,
          depositPaid: nextPaid,
          depositPaymentMethod: method ?? b.depositPaymentMethod ?? b.paymentMethod,
          paymentMethod: method ?? b.paymentMethod,
          status: nextStatus,
        };
      })
    );
  };

  const handleToggleRemainingPaid = (bookingId: string, method?: PaymentMethod) => {
    const target = bookings.find((b) => b.id === bookingId);
    const nowIso = new Date().toISOString();
    let becameCompleted = false;
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId || b.status === 'Cancelado' || b.status === 'Faltou') {
          return b;
        }
        const nextRemPaid = !isRemainingPaid(b);
        const depPaid = nextRemPaid ? true : isDepositPaid(b);
        const nextStatus: BookingStatus = nextRemPaid
          ? 'Concluído e Pago'
          : depPaid
            ? 'Confirmado'
            : 'Aguardando sinal';
        if (nextRemPaid) becameCompleted = true;
        return {
          ...b,
          depositPaid: depPaid,
          remainingPaid: nextRemPaid,
          remainingPaymentMethod: method ?? b.remainingPaymentMethod ?? b.paymentMethod,
          paymentMethod: method ?? b.paymentMethod,
          status: nextStatus,
          completedAt: nextRemPaid ? b.completedAt ?? nowIso : b.completedAt,
        };
      })
    );
    if (target && becameCompleted) {
      markClientEffectsOnCompletion(target);
    }
  };

  const handleToggleBlowdryFee = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId || b.status === 'Cancelado' || b.status === 'Faltou') {
          return b;
        }
        const matchService = services.find((s) => s.id === b.serviceId);
        const effAudience = b.serviceAudience ?? matchService?.audience ?? 'feminino';
        if (effAudience === 'masculino') return b;
        const nextApplied = !b.blowdryFeeApplied;
        return {
          ...b,
          blowdryFeeApplied: nextApplied,
          blowdryFeeAmount: nextApplied ? settings.blowdryFee : undefined,
        };
      })
    );
  };

  const handleMarkNoShow = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId || b.status === 'Cancelado') return b;
        return {
          ...b,
          status: 'Faltou',
          depositRetained: true,
          depositPaid: true,
          remainingPaid: false,
        };
      })
    );
  };

  const handleSetPaymentMethod = (bookingId: string, method: PaymentMethod) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, paymentMethod: method } : b))
    );
  };

  const handleAddBlock = (entry: Omit<BlockedEntry, 'id'>) => {
    setBlockedEntries((prev) => [
      { ...entry, id: `blk-${Date.now()}` },
      ...prev,
    ]);
  };

  const handleRemoveBlock = (id: string) => {
    setBlockedEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleAddService = (payload: Omit<Service, 'id' | 'rating'>) => {
    const newService: Service = {
      ...payload,
      id: `srv-${Date.now()}`,
      rating: 5.0,
      active: true,
    };
    setServices((prev) => [...prev, newService]);
  };

  const handleUpdateService = (
    serviceId: string,
    updates: Partial<Omit<Service, 'id'>>
  ) => {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, ...updates } : s))
    );
  };

  const handleToggleServiceActive = (serviceId: string) => {
    setServices((prev) =>
      prev.map((s) =>
        s.id === serviceId ? { ...s, active: s.active === false } : s
      )
    );
  };

  const handleMoveService = (serviceId: string, direction: 'up' | 'down') => {
    setServices((prev) => {
      const idx = prev.findIndex((s) => s.id === serviceId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleDuplicateService = (service: Service) => {
    const copy: Service = {
      ...service,
      id: `srv-${Date.now()}`,
      name: `${service.name} (Cópia)`,
      active: true,
    };
    setServices((prev) => {
      const idx = prev.findIndex((s) => s.id === service.id);
      if (idx === -1) return [...prev, copy];
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleToggleClientVip = (clientId: string) => {
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, isVip: !c.isVip } : c))
    );
  };

  const handleUpdateClientNotes = (clientId: string, notes: string) => {
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, notes } : c))
    );
  };

  const handleUpdateClientBirthDate = (clientId: string, birthDate: string) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId ? { ...c, birthDate: birthDate || undefined } : c
      )
    );
  };

  const handleResetClientLoyalty = (clientId: string) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? { ...c, loyaltyCount: 0, loyaltyBookingIds: [] }
          : c
      )
    );
    if (loyaltyDiscountClientId === clientId) {
      setLoyaltyDiscountClientId(null);
    }
  };

  const handleCreateReferral = (params: {
    referrerName: string;
    referrerClientId?: string;
    friendName: string;
  }) => {
    const newReferral: ReferralRecord = {
      id: `ref-${Date.now()}`,
      referrerName: params.referrerName.trim(),
      referrerClientId: params.referrerClientId,
      friendName: params.friendName.trim(),
      createdAt: new Date().toISOString(),
      completed: false,
      rewardGranted: false,
    };
    setReferrals((prev) => [newReferral, ...prev]);
  };

  const handleToggleReferralCompleted = (referralId: string) => {
    setReferrals((prev) =>
      prev.map((r) =>
        r.id === referralId ? { ...r, completed: !r.completed } : r
      )
    );
  };

  const handleGrantReferralCoupon = (client: ClientRecord): string => {
    let code = generateReferralCouponCode(client.name);
    while (coupons.some((c) => c.code === code)) {
      code = generateReferralCouponCode(client.name);
    }

    const expiry = addDaysIso(getTodayIso(), 60);

    const newCoupon: Coupon = {
      id: `cpn-${Date.now()}`,
      code,
      type: 'fixed',
      value: settings.referralDiscountAmount,
      expiresAt: expiry,
      maxUses: 1,
      usedCount: 0,
      serviceId: 'all',
      active: true,
      createdAt: new Date().toISOString(),
      note: `Indicação de ${client.name}`,
    };

    setCoupons((prev) => [newCoupon, ...prev]);

    const lowerName = client.name.trim().toLowerCase();
    setReferrals((prev) =>
      prev.map((r) => {
        const matches =
          r.referrerClientId === client.id ||
          r.referrerName.trim().toLowerCase() === lowerName;
        if (!matches || !r.completed || r.rewardGranted) return r;
        return { ...r, rewardGranted: true, couponCode: code };
      })
    );

    return code;
  };

  // Automation 7: Create VOLTA10 (10% OFF, 15 days, exclusive to client) + 60-day cooldown
  const handleSendReactivation = (
    client: ClientRecord
  ): { allowed: boolean; couponCode?: string } => {
    const guard = canSendReactivation(client);
    if (!guard.allowed) return { allowed: false };

    const expiresAt = addDaysIso(getTodayIso(), 15);
    const couponCode = 'VOLTA10';

    setCoupons((prev) => [
      {
        id: `cpn-volta-${client.id}-${Date.now()}`,
        code: couponCode,
        type: 'percent',
        value: 10,
        expiresAt,
        maxUses: 1,
        usedCount: 0,
        serviceId: 'all',
        active: true,
        createdAt: new Date().toISOString(),
        isReactivation: true,
        assignedClientId: client.id,
        assignedClientName: client.name,
        note: `Reativação exclusiva: ${client.name}`,
      },
      ...prev,
    ]);

    setClients((prev) =>
      prev.map((c) =>
        c.id === client.id
          ? { ...c, lastReactivationSentAt: new Date().toISOString() }
          : c
      )
    );

    return { allowed: true, couponCode };
  };

  // Automation 8: Strict rule — ONLY 3, 4 and 5 star reviews are public
  const handleSubmitReview = (
    payload: Omit<ReviewRecord, 'id' | 'createdAt' | 'isPublic'>
  ) => {
    const isPublic = payload.rating >= 3;
    const newReview: ReviewRecord = {
      ...payload,
      id: `rev-${Date.now()}`,
      isPublic,
      resolved: payload.rating >= 4 ? true : false,
      createdAt: new Date().toISOString(),
    };
    setReviews((prev) => [newReview, ...prev]);
  };

  const handleToggleReviewResolved = (reviewId: string) => {
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, resolved: !r.resolved } : r))
    );
  };

  const handleAddExpense = (expense: Omit<Expense, 'id'>) => {
    setExpenses((prev) => [
      { ...expense, id: `exp-${Date.now()}` },
      ...prev,
    ]);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const handleAddGalleryItem = (item: Omit<GalleryItem, 'id' | 'createdAt'>) => {
    const newItem: GalleryItem = {
      ...item,
      id: `gal-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setGalleryItems((prev) => [newItem, ...prev]);
  };

  const handleUpdateGalleryCategory = (id: string, category: GalleryCategory) => {
    setGalleryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, category } : item))
    );
  };

  const handleUpdateGalleryItem = (
    id: string,
    updates: Partial<Omit<GalleryItem, 'id' | 'createdAt'>>
  ) => {
    setGalleryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const handleMoveGalleryItem = (id: string, direction: 'up' | 'down') => {
    setGalleryItems((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleToggleGalleryFeatured = (id: string) => {
    setGalleryItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, featured: !item.featured }
          : { ...item, featured: false }
      )
    );
  };

  const handleDeleteGalleryItem = (id: string) => {
    setGalleryItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(mergeAppSettings(next));
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_APP_SETTINGS);
  };

  const handlePreviewAsClient = () => {
    setPreviewFromAdmin(true);
    navigateToTab('inicio');
  };

  const handleAddCoupon = (
    payload: Omit<Coupon, 'id' | 'usedCount' | 'createdAt' | 'active'>
  ) => {
    const newCoupon: Coupon = {
      ...payload,
      id: `cpn-${Date.now()}`,
      usedCount: 0,
      active: true,
      createdAt: new Date().toISOString(),
    };
    setCoupons((prev) => [newCoupon, ...prev]);
  };

  const handleToggleCouponActive = (id: string) => {
    setCoupons((prev) =>
      prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
    );
  };

  const handleDeleteCoupon = (id: string) => {
    setCoupons((prev) => prev.filter((c) => c.id !== id));
  };

  const activeBookingsCount = bookings.filter(
    (b) =>
      b.status !== 'Cancelado' &&
      b.status !== 'Faltou' &&
      b.status !== 'Concluído' &&
      b.status !== 'Concluído e Pago'
  ).length;

  const featuredGalleryImage = useMemo(
    () => galleryItems.find((g) => g.featured && g.consentGranted)?.image,
    [galleryItems]
  );

  return (
    <div className="min-h-screen bg-[#121212] text-white flex flex-col overflow-y-auto">
      {previewFromAdmin && activeTab !== 'admin' && (
        <div className="sticky top-0 z-50 bg-[#1C1C1E] border-b border-dk-accent px-4 py-2 flex items-center justify-between gap-3 text-xs">
          <span className="text-[#D4D4D8]">Visualizando como a cliente vê</span>
          <button
            type="button"
            onClick={() => {
              setPreviewFromAdmin(false);
              navigateToTab('admin');
            }}
            className="h-7 px-3 rounded-[8px] bg-dk-accent text-[#0F0F0F] font-bold cursor-pointer shrink-0"
          >
            Voltar ao Admin
          </button>
        </div>
      )}

      <DesktopTopBar
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        bookingCount={activeBookingsCount}
        salonName={settings.salonName}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto md:px-6 md:pt-8 pb-[120px] md:pb-20">
        {activeTab === 'inicio' && (
          <HomeScreen
            services={services}
            settings={settings}
            featuredImage={featuredGalleryImage}
            onBookService={handleBookService}
            onQuickBook={handleQuickBook}
            onOpenAboutModal={() => setShowAboutModal(true)}
          />
        )}

        {activeTab === 'galeria' && (
          <GalleryScreen
            items={galleryItems}
            services={services}
            onSelectInspiration={handleSelectGalleryInspiration}
          />
        )}

        {activeTab === 'agendar' && (
          <BookingScreen
            services={services}
            settings={settings}
            initialServiceId={selectedServiceId}
            existingBookings={bookings}
            blockedEntries={blockedEntries}
            coupons={coupons}
            loyaltyClient={loyaltyIntentClient}
            onClearLoyaltyIntent={() => setLoyaltyDiscountClientId(null)}
            onConfirmBooking={handleConfirmBooking}
            onGoToMyBookings={() => navigateToTab('agendas')}
            onBackHome={() => navigateToTab('inicio')}
            onOpenAboutModal={() => setShowAboutModal(true)}
          />
        )}

        {activeTab === 'agendas' && (
          <MyBookingsScreen
            bookings={bookings}
            reviews={reviews}
            activeClient={activeClient}
            clients={clients}
            settings={settings}
            onSelectClientName={setSavedClientName}
            onUseLoyaltyDiscount={handleUseLoyaltyDiscount}
            onSubmitReview={handleSubmitReview}
            onCancelBooking={handleCancelBooking}
            onStartBooking={handleQuickBook}
          />
        )}

        {activeTab === 'perfil' && (
          <ProfileScreen
            activeClient={activeClient}
            clients={clients}
            settings={settings}
            savedClientName={savedClientName}
            onUpdateClientName={setSavedClientName}
            onUseLoyaltyDiscount={handleUseLoyaltyDiscount}
            onCreateReferral={handleCreateReferral}
            onQuickBook={handleQuickBook}
          />
        )}

        {activeTab === 'admin' && (
          <AdminScreen
            services={services}
            bookings={bookings}
            clients={clients}
            blockedEntries={blockedEntries}
            expenses={expenses}
            galleryItems={galleryItems}
            coupons={coupons}
            referrals={referrals}
            reviews={reviews}
            settings={settings}
            monthlyGoal={monthlyGoal}
            isAuthenticated={adminAuthenticated}
            onLogin={() => setAdminAuthenticated(true)}
            onLogout={() => {
              setAdminAuthenticated(false);
              setPreviewFromAdmin(false);
            }}
            onUpdateMonthlyGoal={setMonthlyGoal}
            onSaveSettings={handleSaveSettings}
            onResetSettings={handleResetSettings}
            onPreviewAsClient={handlePreviewAsClient}
            onUpdateBookingStatus={handleUpdateBookingStatus}
            onToggleDepositPaid={handleToggleDepositPaid}
            onToggleRemainingPaid={handleToggleRemainingPaid}
            onToggleBlowdryFee={handleToggleBlowdryFee}
            onMarkNoShow={handleMarkNoShow}
            onSetPaymentMethod={handleSetPaymentMethod}
            onAddBlock={handleAddBlock}
            onRemoveBlock={handleRemoveBlock}
            onAddService={handleAddService}
            onUpdateService={handleUpdateService}
            onToggleServiceActive={handleToggleServiceActive}
            onMoveService={handleMoveService}
            onDuplicateService={handleDuplicateService}
            onToggleClientVip={handleToggleClientVip}
            onUpdateClientNotes={handleUpdateClientNotes}
            onUpdateClientBirthDate={handleUpdateClientBirthDate}
            onResetClientLoyalty={handleResetClientLoyalty}
            onToggleReferralCompleted={handleToggleReferralCompleted}
            onGrantReferralCoupon={handleGrantReferralCoupon}
            onSendReactivation={handleSendReactivation}
            onToggleReviewResolved={handleToggleReviewResolved}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onAddGalleryItem={handleAddGalleryItem}
            onUpdateGalleryCategory={handleUpdateGalleryCategory}
            onUpdateGalleryItem={handleUpdateGalleryItem}
            onMoveGalleryItem={handleMoveGalleryItem}
            onToggleGalleryFeatured={handleToggleGalleryFeatured}
            onDeleteGalleryItem={handleDeleteGalleryItem}
            onAddCoupon={handleAddCoupon}
            onToggleCouponActive={handleToggleCouponActive}
            onDeleteCoupon={handleDeleteCoupon}
            onExit={() => navigateToTab('inicio')}
          />
        )}

        <footer className="mt-16 px-5 md:px-0 pt-6 border-t border-[#2A2A2E] flex items-center justify-between gap-4 text-[11px] tracking-[0.08em] text-[#A8A8A8]">
          <p>
            {settings.salonName} · {settings.neighborhood}
          </p>
          <button
            type="button"
            onClick={() => {
              setPreviewFromAdmin(false);
              navigateToTab('admin');
            }}
            className="text-[#A8A8A8] hover:text-dk-accent transition-colors py-1.5 cursor-pointer"
          >
            Sou a DK
          </button>
        </footer>
      </main>

      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        bookingCount={activeBookingsCount}
      />

      {showAboutModal && (
        <AboutDrikaModal
          settings={settings}
          onClose={() => setShowAboutModal(false)}
          onBookNow={() => {
            setShowAboutModal(false);
            handleQuickBook();
          }}
          onOpenGallery={() => {
            setShowAboutModal(false);
            navigateToTab('galeria');
          }}
        />
      )}
    </div>
  );
}
