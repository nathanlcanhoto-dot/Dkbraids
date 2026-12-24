import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Images, Lock } from 'lucide-react';
import { AboutDrikaModal } from './components/AboutDrikaModal';
import { AdminScreen, AdminTab } from './components/AdminScreen';
import { BookingScreen } from './components/BookingScreen';
import { ClientAuthScreen } from './components/ClientAuthScreen';
import { GalleryScreen } from './components/GalleryScreen';
import { HomeScreen } from './components/HomeScreen';
import { MyBookingsScreen } from './components/MyBookingsScreen';
import {
  AdminNavSection,
  BottomTabBar,
  DesktopTopBar,
} from './components/NavigationChrome';
import { ProfileScreen } from './components/ProfileScreen';
import {
  createInitialBookings,
  INITIAL_CLIENTS,
  INITIAL_SERVICES,
  isSeedBooking,
  SEED_CLIENT_IDS,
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
import {
  bookingBelongsToClient,
  findExistingClientByWhatsApp,
  generateClientId,
  getActiveCouponsForClient,
  getBookingsForClient,
  getReferralsForClient,
  isFutureBookingDate,
  normalizeWhatsAppOnlyDigits,
} from './utils/clientAccount';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [loyaltyDiscountClientId, setLoyaltyDiscountClientId] = useState<string | null>(
    null
  );
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [activeAdminSection, setActiveAdminSection] = useState<AdminTab>('inicio');
  const [blockedAdminRoute, setBlockedAdminRoute] = useState<
    'hoje' | 'financeiro' | null
  >(null);
  const [pendingAdminTarget, setPendingAdminTarget] = useState<
    'hoje' | 'financeiro' | null
  >(null);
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
    if (Array.isArray(stored)) {
      return stored.filter((b) => b && !isSeedBooking(b));
    }
    return createInitialBookings();
  });

  const [clients, setClients] = useState<ClientRecord[]>(() => {
    const stored = loadFromStorage<ClientRecord[] | null>(STORAGE_KEYS.clients, null);
    if (Array.isArray(stored)) {
      return stored.filter((c) => c && !SEED_CLIENT_IDS.has(c.id));
    }
    return INITIAL_CLIENTS;
  });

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

  const [currentClientId, setCurrentClientId] = useState<string | null>(() =>
    loadFromStorage<string | null>(STORAGE_KEYS.currentClientId, null)
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [unauthorizedBookingNotice, setUnauthorizedBookingNotice] = useState(false);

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

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.currentClientId, currentClientId);
  }, [currentClientId]);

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

  // Logged-in client account (strictly isolated per client)
  const currentClient = useMemo(
    () =>
      currentClientId
        ? clients.find((c) => c.id === currentClientId) ?? null
        : null,
    [clients, currentClientId]
  );

  // Deep-link guard: block opening another client's booking via URL param
  useEffect(() => {
    if (!currentClient || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const linkedBookingId =
      params.get('agendamento') || params.get('booking') || '';
    if (!linkedBookingId) return;
    const target = bookings.find((b) => b.id === linkedBookingId);
    if (!target) return;
    if (!bookingBelongsToClient(target, currentClient)) {
      setUnauthorizedBookingNotice(true);
      setActiveTab('agendas');
    } else {
      setUnauthorizedBookingNotice(false);
      setActiveTab('agendas');
    }
  }, [currentClient?.id, bookings]);

  // Strict per-client slices (Admin still receives full arrays)
  const clientBookings = useMemo(
    () => getBookingsForClient(bookings, currentClient),
    [bookings, currentClient]
  );

  const clientCoupons = useMemo(
    () => getActiveCouponsForClient(coupons, currentClient),
    [coupons, currentClient]
  );

  const clientReferrals = useMemo(
    () => getReferralsForClient(referrals, currentClient),
    [referrals, currentClient]
  );

  const handleClientAuthEnter = (payload: {
    name: string;
    whatsappDigits: string;
    birthDate?: string;
    isRecovery: boolean;
  }): { ok: boolean; error?: string } => {
    const cleanDigits = normalizeWhatsAppOnlyDigits(payload.whatsappDigits);
    const trimmedName = payload.name.trim();
    if (trimmedName.length < 2) {
      return { ok: false, error: 'Informe seu nome completo.' };
    }
    if (cleanDigits.length < 10) {
      return { ok: false, error: 'Informe seu WhatsApp com DDD (só números).' };
    }

    const existing = payload.isRecovery
      ? findExistingClientByWhatsApp(clients, cleanDigits)
      : undefined;
    const nowIso = new Date().toISOString();

    if (existing) {
      const nextName = trimmedName || existing.name.trim();
      setClients((prev) =>
        prev.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                name: nextName,
                birthDate: payload.birthDate || c.birthDate,
                createdAt: c.createdAt ?? nowIso,
                consentAcceptedAt: c.consentAcceptedAt ?? nowIso,
              }
            : c
        )
      );
      setBookings((prev) =>
        prev.map((b) => {
          const samePhone =
            normalizeWhatsAppOnlyDigits(b.whatsapp) === cleanDigits;
          if (!b.cliente_id && samePhone) {
            return { ...b, cliente_id: existing.id, clientName: nextName };
          }
          if (
            b.cliente_id === existing.id &&
            nextName &&
            nextName !== existing.name
          ) {
            return { ...b, clientName: nextName };
          }
          return b;
        })
      );
      if (nextName && nextName !== existing.name) {
        setReferrals((prev) =>
          prev.map((r) =>
            r.referrerClientId === existing.id ||
            r.referrerName.trim().toLowerCase() ===
              existing.name.trim().toLowerCase()
              ? { ...r, referrerName: nextName, referrerClientId: existing.id }
              : r
          )
        );
        setCoupons((prev) =>
          prev.map((c) =>
            c.assignedClientId === existing.id
              ? { ...c, assignedClientName: nextName }
              : c
          )
        );
      }
      setCurrentClientId(existing.id);
      setSavedClientName(nextName);
      setAuthNotice(null);
      setUnauthorizedBookingNotice(false);
      setActiveTab('inicio');
      return { ok: true };
    }

    const newClient: ClientRecord = {
      id: generateClientId(),
      name: trimmedName,
      whatsapp: cleanDigits,
      lastStyle: 'Primeira visita',
      visits: 0,
      isVip: false,
      notes: '',
      loyaltyCount: 0,
      loyaltyBookingIds: [],
      birthDate: payload.birthDate || undefined,
      createdAt: nowIso,
      consentAcceptedAt: nowIso,
    };
    setClients((prev) => [newClient, ...prev]);
    setCurrentClientId(newClient.id);
    setSavedClientName(newClient.name);
    setAuthNotice(null);
    setUnauthorizedBookingNotice(false);
    setActiveTab('inicio');
    return { ok: true };
  };

  const handleLogoutClient = () => {
    setCurrentClientId(null);
    setLoyaltyDiscountClientId(null);
    setUnauthorizedBookingNotice(false);
    setAuthNotice(null);
    setActiveTab('inicio');
  };

  const handleUpdateCurrentClientProfile = (updates: {
    name?: string;
    whatsappDigits?: string;
    birthDate?: string;
  }): { ok: boolean; error?: string } => {
    if (!currentClient) return { ok: false, error: 'Conta não encontrada.' };

    if (updates.whatsappDigits !== undefined) {
      const clean = normalizeWhatsAppOnlyDigits(updates.whatsappDigits);
      if (clean.length < 10) {
        return { ok: false, error: 'Informe um WhatsApp válido com DDD.' };
      }
      const conflict = clients.find(
        (c) =>
          c.id !== currentClient.id &&
          normalizeWhatsAppOnlyDigits(c.whatsapp) === clean
      );
      if (conflict) {
        return {
          ok: false,
          error: 'Esse WhatsApp já está vinculado a outra conta.',
        };
      }
    }

    if (updates.name !== undefined && updates.name.trim().length < 2) {
      return { ok: false, error: 'Informe um nome válido.' };
    }

    const nextName =
      updates.name !== undefined ? updates.name.trim() : currentClient.name;

    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== currentClient.id) return c;
        return {
          ...c,
          name: nextName,
          whatsapp:
            updates.whatsappDigits !== undefined
              ? normalizeWhatsAppOnlyDigits(updates.whatsappDigits)
              : c.whatsapp,
          birthDate:
            updates.birthDate !== undefined
              ? updates.birthDate || undefined
              : c.birthDate,
        };
      })
    );

    if (updates.name !== undefined && nextName !== currentClient.name) {
      const oldNameLower = currentClient.name.trim().toLowerCase();
      setSavedClientName(nextName);
      setBookings((prev) =>
        prev.map((b) =>
          bookingBelongsToClient(b, currentClient)
            ? { ...b, clientName: nextName }
            : b
        )
      );
      setReferrals((prev) =>
        prev.map((r) =>
          r.referrerClientId === currentClient.id ||
          r.referrerName.trim().toLowerCase() === oldNameLower
            ? { ...r, referrerName: nextName, referrerClientId: currentClient.id }
            : r
        )
      );
      setCoupons((prev) =>
        prev.map((c) =>
          c.assignedClientId === currentClient.id
            ? { ...c, assignedClientName: nextName }
            : c
        )
      );
    }
    return { ok: true };
  };

  const handleDeleteCurrentClientAccount = () => {
    if (!currentClient) return;
    const target = currentClient;

    // Cancel future/pending bookings belonging to this client
    setBookings((prev) =>
      prev.map((b) => {
        if (!bookingBelongsToClient(b, target)) return b;
        if (
          b.status === 'Concluído' ||
          b.status === 'Concluído e Pago' ||
          b.status === 'Faltou' ||
          b.status === 'Cancelado'
        ) {
          return b;
        }
        if (isFutureBookingDate(b.date)) {
          return { ...b, status: 'Cancelado' };
        }
        return b;
      })
    );

    // Remove exclusive coupons tied only to this account
    setCoupons((prev) =>
      prev.filter((c) => c.assignedClientId !== target.id)
    );

    // Remove client record and log out
    setClients((prev) => prev.filter((c) => c.id !== target.id));
    setCurrentClientId(null);
    setSavedClientName('');
    setLoyaltyDiscountClientId(null);
    setUnauthorizedBookingNotice(false);
    setAuthNotice('Conta excluída. Esperamos te ver de novo! 💖');
    setActiveTab('inicio');
  };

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
        const matches = booking.cliente_id
          ? c.id === booking.cliente_id
          : (phoneDigits && c.whatsapp.replace(/\D/g, '') === phoneDigits) ||
            (!phoneDigits && c.name.trim().toLowerCase() === lowerName);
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

  // Route guard for direct /hoje or /financeiro access
  useEffect(() => {
    const checkRestrictedRoute = () => {
      const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      const hash = window.location.hash
        .toLowerCase()
        .replace(/^#\/?/, '')
        .replace(/\/+$/, '');
      let target: 'hoje' | 'financeiro' | null = null;
      if (path === '/hoje' || path.endsWith('/hoje') || hash === 'hoje') {
        target = 'hoje';
      } else if (
        path === '/financeiro' ||
        path.endsWith('/financeiro') ||
        hash === 'financeiro'
      ) {
        target = 'financeiro';
      }

      if (!target) {
        setBlockedAdminRoute(null);
        return;
      }

      if (adminAuthenticated) {
        setBlockedAdminRoute(null);
        setPreviewFromAdmin(false);
        setActiveAdminSection(target);
        setActiveTab('admin');
      } else {
        setBlockedAdminRoute(target);
      }
    };

    checkRestrictedRoute();
    window.addEventListener('popstate', checkRestrictedRoute);
    window.addEventListener('hashchange', checkRestrictedRoute);
    return () => {
      window.removeEventListener('popstate', checkRestrictedRoute);
      window.removeEventListener('hashchange', checkRestrictedRoute);
    };
  }, [adminAuthenticated]);

  const clearRestrictedUrl = () => {
    if (window.location.pathname !== '/' || window.location.hash) {
      window.history.replaceState(null, '', '/');
    }
    setBlockedAdminRoute(null);
  };

  const handleOpenAdminSection = (section: AdminNavSection) => {
    if (!adminAuthenticated) {
      setBlockedAdminRoute(section === 'financeiro' ? 'financeiro' : 'hoje');
      return;
    }
    setBlockedAdminRoute(null);
    setPreviewFromAdmin(false);
    setActiveAdminSection(section);
    setActiveTab('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToTab = (tab: TabId) => {
    setBlockedAdminRoute(null);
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
      cliente_id: payload.cliente_id ?? currentClient?.id,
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
          const matches = newBooking.cliente_id
            ? c.id === newBooking.cliente_id
            : (newBooking.loyaltyClientId && c.id === newBooking.loyaltyClientId) ||
              (phoneDigits && c.whatsapp.replace(/\D/g, '') === phoneDigits) ||
              (!phoneDigits && c.name.trim().toLowerCase() === lowerName);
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

  const handleUpdateAttendanceStep = (
    bookingId: string,
    step: 'chegou' | 'comecou' | 'terminou'
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    const nowIso = new Date().toISOString();
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId) return b;
        if (step === 'terminou') {
          const nextStatus: BookingStatus =
            b.status === 'Concluído e Pago' ? 'Concluído e Pago' : 'Concluído';
          return {
            ...b,
            attendanceStep: 'terminou',
            status: nextStatus,
            completedAt: b.completedAt ?? nowIso,
          };
        }
        return { ...b, attendanceStep: step };
      })
    );
    if (
      step === 'terminou' &&
      target &&
      target.status !== 'Concluído' &&
      target.status !== 'Concluído e Pago'
    ) {
      markClientEffectsOnCompletion(target);
    }
  };

  const handleAddBlock = (entry: Omit<BlockedEntry, 'id'>) => {
    setBlockedEntries((prev) => [
      {
        ...entry,
        id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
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

  const activeBookingsCount = clientBookings.filter(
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

  // Security lock screen when a client tries to open /hoje or /financeiro directly
  if (blockedAdminRoute && !adminAuthenticated) {
    return (
      <div className="min-h-screen bg-[#121212] text-white flex items-center justify-center px-5">
        <div className="w-full max-w-sm rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-7 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-[#141414] border border-[#C9A86A]/60 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-[#C9A86A]" strokeWidth={1.7} />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-bold text-white tracking-[0.04em]">
              Essa área é só da DK
            </h1>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Você não tem permissão para acessar esta página.
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                clearRestrictedUrl();
                navigateToTab('inicio');
              }}
              className="w-full h-11 rounded-[12px] bg-[#C9A86A] hover:opacity-90 text-[#121212] font-display text-xs font-bold uppercase tracking-[0.1em] cursor-pointer"
            >
              Voltar ao Início
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingAdminTarget(blockedAdminRoute);
                clearRestrictedUrl();
                setPreviewFromAdmin(false);
                navigateToTab('admin');
              }}
              className="w-full h-9 text-xs text-[#A1A1AA] hover:text-[#C9A86A] cursor-pointer transition-colors"
            >
              Sou a DK
            </button>
          </div>
        </div>
      </div>
    );
  }

  // First-time client onboarding / account recovery (Admin and Admin preview stay directly accessible)
  if (!currentClient && activeTab !== 'admin' && !previewFromAdmin && !adminAuthenticated) {
    return (
      <ClientAuthScreen
        settings={settings}
        noticeMessage={authNotice}
        onEnter={handleClientAuthEnter}
        onOpenAdmin={() => {
          setPreviewFromAdmin(false);
          navigateToTab('admin');
        }}
      />
    );
  }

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
        isAdminAuthenticated={adminAuthenticated && !previewFromAdmin}
        activeAdminSection={activeAdminSection}
        onOpenAdminSection={handleOpenAdminSection}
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
            currentClient={currentClient}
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
            bookings={clientBookings}
            reviews={reviews}
            activeClient={currentClient}
            clients={clients}
            settings={settings}
            unauthorizedBookingNotice={unauthorizedBookingNotice}
            onDismissUnauthorizedNotice={() => setUnauthorizedBookingNotice(false)}
            onUseLoyaltyDiscount={handleUseLoyaltyDiscount}
            onSubmitReview={handleSubmitReview}
            onCancelBooking={handleCancelBooking}
            onStartBooking={handleQuickBook}
          />
        )}

        {activeTab === 'perfil' && (
          <div className="space-y-5">
            {adminAuthenticated && !previewFromAdmin && (
              <div className="px-5 md:px-0 pt-5 md:pt-0">
                <div className="rounded-[14px] bg-[#1C1C1E] border border-[#C9A86A]/40 p-4 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C9A86A]">
                    Atalhos da DK
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigateToTab('galeria')}
                      className="h-10 rounded-[10px] bg-[#141414] border border-[#2A2A2E] hover:border-[#C9A86A] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Images className="w-3.5 h-3.5 text-[#C9A86A]" />
                      Galeria
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToTab('agendar')}
                      className="h-10 rounded-[10px] bg-[#141414] border border-[#2A2A2E] hover:border-[#C9A86A] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-[#C9A86A]" />
                      Agendar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {currentClient ? (
              <ProfileScreen
                currentClient={currentClient}
                clients={clients}
                clientBookings={clientBookings}
                clientCoupons={clientCoupons}
                clientReferrals={clientReferrals}
                settings={settings}
                onUpdateProfile={handleUpdateCurrentClientProfile}
                onLogout={handleLogoutClient}
                onDeleteAccount={handleDeleteCurrentClientAccount}
                onUseLoyaltyDiscount={handleUseLoyaltyDiscount}
                onCreateReferral={handleCreateReferral}
                onQuickBook={handleQuickBook}
              />
            ) : (
              adminAuthenticated && (
                <div className="px-5 md:px-0">
                  <div className="rounded-[16px] bg-[#1C1C1E] border border-[#2A2A2E] p-5 space-y-4">
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-bold text-white">
                        Conta DK (Admin)
                      </h2>
                      <p className="text-xs text-[#A1A1AA]">
                        Acesso total ao painel de gestão.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminAuthenticated(false);
                        setActiveAdminSection('hoje');
                        setPreviewFromAdmin(false);
                        navigateToTab('inicio');
                      }}
                      className="w-full h-11 rounded-[10px] border border-[#3A3A3E] hover:border-white text-white text-xs font-semibold cursor-pointer"
                    >
                      Sair do modo Admin
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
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
            activeTab={activeAdminSection}
            onChangeTab={setActiveAdminSection}
            onLogin={() => {
              setAdminAuthenticated(true);
              setActiveAdminSection(pendingAdminTarget ?? 'inicio');
              setPendingAdminTarget(null);
            }}
            onLogout={() => {
              setAdminAuthenticated(false);
              setActiveAdminSection('inicio');
              setPendingAdminTarget(null);
              setPreviewFromAdmin(false);
            }}
            onUpdateMonthlyGoal={setMonthlyGoal}
            onSaveSettings={handleSaveSettings}
            onResetSettings={handleResetSettings}
            onPreviewAsClient={handlePreviewAsClient}
            onOpenNewBooking={() => {
              setPreviewFromAdmin(true);
              handleQuickBook();
            }}
            onUpdateBookingStatus={handleUpdateBookingStatus}
            onUpdateAttendanceStep={handleUpdateAttendanceStep}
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
        isAdminAuthenticated={adminAuthenticated && !previewFromAdmin}
        activeAdminSection={activeAdminSection}
        onOpenAdminSection={handleOpenAdminSection}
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
