import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  List,
  Menu,
  Plus,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { AnnualCalendar } from './components/AnnualCalendar';
import { DayDetailDrawer } from './components/DayDetailDrawer';
import { EventFormModal } from './components/EventFormModal';
import { EventsTable } from './components/EventsTable';
import { FinancialSummary } from './components/FinancialSummary';
import { GoogleCalendarModal } from './components/GoogleCalendarModal';
import {
  GoogleConfirmModal,
  type GoogleMutationPreview,
} from './components/GoogleConfirmModal';
import { ImportModal } from './components/ImportModal';
import { KpiSummary } from './components/KpiSummary';
import { SEED_EVENTS } from './data/seedEvents';
import type { AppView, CalendarEvent, EventType, PaymentStatus } from './types/calendar';
import {
  exportEventsToCSV,
  exportEventsToJSON,
  generateId,
  getTodayISO,
  isEventInYear,
  isEventOnDate,
  parseImportedJSON,
} from './utils/formatters';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from './utils/googleAuth';
import {
  GoogleAuthExpiredError,
  createGoogleEvent,
  deleteGoogleEvent,
  fetchGoogleEventsForYear,
  inferEventTypeFromText,
  updateGoogleEvent,
} from './utils/googleCalendarApi';

const STORAGE_KEY = 'calendario_eventos_v1';
const DISMISSED_GOOGLE_KEY = 'calendario_dismissed_google_v1';
const AUTO_IMPORT_GOOGLE_KEY = 'calendario_google_auto_import_v1';
const AUTO_SYNC_INTERVAL_MS = 60_000;

interface Notice {
  id: number;
  type: 'success' | 'error';
  message: string;
}

type PendingGoogleAction =
  | { kind: 'send'; events: CalendarEvent[]; preview: GoogleMutationPreview }
  | { kind: 'delete'; eventId: string; googleEventId: string; preview: GoogleMutationPreview };

function loadInitialEvents(): CalendarEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_EVENTS));
      return SEED_EVENTS;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as CalendarEvent[];
    }
    return SEED_EVENTS;
  } catch {
    return SEED_EVENTS;
  }
}

function loadDismissedGoogleIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_GOOGLE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function loadAutoImportGoogle(): boolean {
  try {
    return localStorage.getItem(AUTO_IMPORT_GOOGLE_KEY) === 'true';
  } catch {
    return false;
  }
}

function formatCurrentTimeHM(): string {
  return new Intl.DateTimeFormat('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof CalendarDays }[] = [
  { id: 'anual', label: 'Calendário Anual', icon: CalendarDays },
  { id: 'lista', label: 'Lista de Eventos', icon: List },
  { id: 'resumo', label: 'Resumo Financeiro', icon: BarChart3 },
];

export default function App() {
  const [events, setEvents] = useState<CalendarEvent[]>(loadInitialEvents);
  const [dismissedGoogleIds, setDismissedGoogleIds] = useState<string[]>(
    loadDismissedGoogleIds
  );
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [activeView, setActiveView] = useState<AppView>('anual');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [formDefaultDate, setFormDefaultDate] = useState<string | null>(null);

  const [pendingImport, setPendingImport] = useState<CalendarEvent[] | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Google Calendar OAuth & Sync State (token kept strictly in memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isLoggingInGoogle, setIsLoggingInGoogle] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [pendingGoogleAction, setPendingGoogleAction] =
    useState<PendingGoogleAction | null>(null);
  const [isProcessingGoogle, setIsProcessingGoogle] = useState(false);
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [autoImportGoogle, setAutoImportGoogle] = useState<boolean>(
    loadAutoImportGoogle
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const eventsRef = useRef(events);
  const dismissedRef = useRef(dismissedGoogleIds);
  const autoImportRef = useRef(autoImportGoogle);
  const isSyncingRef = useRef(false);

  eventsRef.current = events;
  dismissedRef.current = dismissedGoogleIds;
  autoImportRef.current = autoImportGoogle;

  // Sync events to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch {
      showNotice('error', 'Não foi possível guardar os dados no armazenamento local.');
    }
  }, [events]);

  useEffect(() => {
    try {
      localStorage.setItem(DISMISSED_GOOGLE_KEY, JSON.stringify(dismissedGoogleIds));
    } catch {
      // Ignore storage quota issues for dismissed IDs
    }
  }, [dismissedGoogleIds]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_IMPORT_GOOGLE_KEY, String(autoImportGoogle));
    } catch {
      // Ignore storage quota issues
    }
  }, [autoImportGoogle]);

  // Initialize Firebase Google Auth listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Auto-dismiss notifications
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setNotice({ id: Date.now(), type, message });
  };

  const handleGoogleTokenExpired = useCallback(() => {
    clearAccessToken();
    setGoogleToken(null);
    showNotice('error', 'A sessão Google expirou. Inicie sessão novamente.');
  }, []);

  // Automatic background read-sync FROM Google Calendar
  const syncFromGoogle = useCallback(
    async (tokenOverride?: string, showToastOnChanges = false) => {
      const token = tokenOverride || getAccessToken() || googleToken;
      if (!token || isSyncingRef.current) return;

      isSyncingRef.current = true;
      setIsAutoSyncing(true);
      try {
        const googleItems = await fetchGoogleEventsForYear(token, selectedYear);
        const dismissedSet = new Set(dismissedRef.current);
        const currentEvents = eventsRef.current;

        const googleMap = new Map(googleItems.map((item) => [item.id, item]));
        const existingGoogleIds = new Set(
          currentEvents.map((e) => e.googleEventId).filter(Boolean)
        );

        let addedCount = 0;
        let updatedCount = 0;

        // Update existing linked events if title or dates changed on Google Calendar
        const updatedEvents = currentEvents.map((ev) => {
          if (!ev.googleEventId) return ev;
          const remote = googleMap.get(ev.googleEventId);
          if (!remote) return ev;
          if (
            remote.summary !== ev.title ||
            remote.date !== ev.date ||
            (remote.endDate ?? undefined) !== (ev.endDate ?? undefined)
          ) {
            updatedCount += 1;
            return {
              ...ev,
              title: remote.summary,
              date: remote.date,
              ...(remote.endDate ? { endDate: remote.endDate } : { endDate: undefined }),
            };
          }
          return ev;
        });

        // Add newly created Google Calendar events only if auto-import is enabled
        const newEvents: CalendarEvent[] = [];
        if (autoImportRef.current) {
          for (const item of googleItems) {
            if (existingGoogleIds.has(item.id) || dismissedSet.has(item.id)) {
              continue;
            }
            const inferredType = inferEventTypeFromText(
              item.summary,
              item.description
            );
            const noteParts = [item.location, item.description].filter(Boolean);
            newEvents.push({
              id: generateId(),
              date: item.date,
              ...(item.endDate ? { endDate: item.endDate } : {}),
              title: item.summary,
              type: inferredType,
              amount: 0,
              status: 'Pendente',
              notes: noteParts.join(' — '),
              createdAt: new Date().toISOString(),
              googleEventId: item.id,
              importedFromGoogle: true,
            });
            addedCount += 1;
          }
        }

        if (addedCount > 0 || updatedCount > 0) {
          setEvents([...updatedEvents, ...newEvents]);
          if (showToastOnChanges) {
            showNotice(
              'success',
              `Google Calendar atualizado (${addedCount} novo(s), ${updatedCount} atualizado(s)).`
            );
          }
        }
        setLastSyncAt(formatCurrentTimeHM());
      } catch (err) {
        if (err instanceof GoogleAuthExpiredError) {
          handleGoogleTokenExpired();
        }
      } finally {
        isSyncingRef.current = false;
        setIsAutoSyncing(false);
      }
    },
    [googleToken, selectedYear, handleGoogleTokenExpired]
  );

  // Auto-sync on connect, year change, window focus, and every 60s
  useEffect(() => {
    if (!googleToken) return;

    void syncFromGoogle(googleToken, false);

    const intervalId = window.setInterval(() => {
      void syncFromGoogle(googleToken, false);
    }, AUTO_SYNC_INTERVAL_MS);

    const handleFocus = () => {
      void syncFromGoogle(googleToken, false);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [googleToken, selectedYear, syncFromGoogle]);

  const yearEvents = useMemo(
    () => events.filter((ev) => isEventInYear(ev, selectedYear)),
    [events, selectedYear]
  );

  const dayEvents = useMemo(() => {
    if (!selectedDay) return [];
    return events.filter((ev) => isEventOnDate(ev, selectedDay));
  }, [events, selectedDay]);

  const isGoogleConnected = Boolean(googleUser && googleToken);

  const openCreateForm = (dateOverride?: string) => {
    setEditingEvent(null);
    const defaultDate =
      dateOverride ||
      (selectedYear === new Date().getFullYear()
        ? getTodayISO()
        : `${selectedYear}-01-15`);
    setFormDefaultDate(defaultDate);
    setIsFormOpen(true);
    setMobileMenuOpen(false);
  };

  const openEditForm = (event: CalendarEvent) => {
    setEditingEvent(event);
    setFormDefaultDate(event.date);
    setIsFormOpen(true);
  };

  const handleSaveEvent = (data: {
    id?: string;
    date: string;
    endDate?: string;
    title: string;
    type: EventType;
    amount: number;
    status: PaymentStatus;
    paidDate?: string;
    notes: string;
  }) => {
    const eventYear = Number(data.date.slice(0, 4));
    const normalizedPaidDate =
      data.type !== 'Reunião' && data.status === 'Pago' && data.paidDate
        ? data.paidDate
        : undefined;
    let savedEvent: CalendarEvent;

    if (data.id) {
      const existing = events.find((e) => e.id === data.id);
      savedEvent = {
        id: data.id,
        date: data.date,
        ...(data.endDate ? { endDate: data.endDate } : {}),
        title: data.title,
        type: data.type,
        amount: data.amount,
        status: data.status,
        ...(normalizedPaidDate ? { paidDate: normalizedPaidDate } : {}),
        notes: data.notes,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        googleEventId: existing?.googleEventId,
      };
      setEvents((prev) =>
        prev.map((ev) => (ev.id === data.id ? savedEvent : ev))
      );
      showNotice('success', 'Evento atualizado.');
    } else {
      savedEvent = {
        id: generateId(),
        date: data.date,
        ...(data.endDate ? { endDate: data.endDate } : {}),
        title: data.title,
        type: data.type,
        amount: data.amount,
        status: data.status,
        ...(normalizedPaidDate ? { paidDate: normalizedPaidDate } : {}),
        notes: data.notes,
        createdAt: new Date().toISOString(),
      };
      setEvents((prev) => [...prev, savedEvent]);
      showNotice('success', 'Evento registado no calendário.');
    }

    if (Number.isFinite(eventYear) && eventYear !== selectedYear) {
      setSelectedYear(eventYear);
    }

    setIsFormOpen(false);
    setEditingEvent(null);

    // If connected to Google Calendar, immediately offer 1-click confirmation to sync
    if (isGoogleConnected) {
      const isUpdate = Boolean(savedEvent.googleEventId);
      setPendingGoogleAction({
        kind: 'send',
        events: [savedEvent],
        preview: {
          action: isUpdate ? 'update' : 'create',
          title: isUpdate
            ? 'Atualizar no Google Calendar?'
            : 'Enviar para o Google Calendar?',
          description: isUpdate
            ? 'Este evento está ligado ao Google Calendar. Deseja atualizar as alterações na sua agenda Google?'
            : 'Deseja adicionar também este evento ao seu Google Calendar?',
          items: [
            {
              id: savedEvent.id,
              title: savedEvent.title,
              date: savedEvent.date,
              endDate: savedEvent.endDate,
            },
          ],
          confirmLabel: isUpdate ? 'Atualizar no Google' : 'Enviar para o Google',
          cancelLabel: 'Manter só local',
        },
      });
    }
  };

  const handleDeleteEvent = (id: string) => {
    const target = events.find((ev) => ev.id === id);
    setEvents((prev) => prev.filter((ev) => ev.id !== id));

    if (target?.googleEventId) {
      const gId = target.googleEventId;
      setDismissedGoogleIds((prev) =>
        prev.includes(gId) ? prev : [...prev, gId]
      );

      if (isGoogleConnected) {
        setPendingGoogleAction({
          kind: 'delete',
          eventId: target.id,
          googleEventId: gId,
          preview: {
            action: 'delete',
            title: 'Apagar do Google Calendar?',
            description:
              'Este evento foi apagado localmente. Pretende apagá-lo também do seu Google Calendar?',
            items: [
              {
                id: target.id,
                title: target.title,
                date: target.date,
                endDate: target.endDate,
              },
            ],
            confirmLabel: 'Apagar do Google',
            cancelLabel: 'Manter no Google',
          },
        });
        return;
      }
    }

    showNotice('success', 'Evento apagado.');
  };

  const handleToggleStatus = (id: string) => {
    const today = getTodayISO();
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== id) return ev;
        if (ev.status === 'Pago') {
          return { ...ev, status: 'Pendente', paidDate: undefined };
        }
        return { ...ev, status: 'Pago', paidDate: ev.paidDate || today };
      })
    );
  };

  const handleUpdatePaidDate = (id: string, paidDate: string) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === id ? { ...ev, status: 'Pago', paidDate } : ev
      )
    );
    showNotice('success', 'Dia de pagamento atualizado.');
  };

  const handleTriggerImport = () => {
    setMobileMenuOpen(false);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const imported = parseImportedJSON(text);
      if (imported.length === 0) {
        showNotice('error', 'O ficheiro não contém eventos válidos para importar.');
        return;
      }
      setPendingImport(imported);
    } catch {
      showNotice('error', 'Ficheiro JSON inválido. Verifique o formato da cópia de segurança.');
    }
  };

  const handleMergeImport = () => {
    if (!pendingImport) return;
    setEvents((prev) => {
      const existingIds = new Set(prev.map((e) => e.id));
      const newOnes = pendingImport.filter((e) => !existingIds.has(e.id));
      return [...prev, ...newOnes];
    });
    showNotice(
      'success',
      `Importação concluída (${pendingImport.length} eventos processados).`
    );
    setPendingImport(null);
  };

  const handleReplaceImport = () => {
    if (!pendingImport) return;
    setEvents(pendingImport);
    showNotice(
      'success',
      `Histórico substituído com ${pendingImport.length} eventos.`
    );
    setPendingImport(null);
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingInGoogle(true);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
      showNotice('success', 'Conta Google ligada.');

      await syncFromGoogle(result.accessToken, true);

      // Offer 1-click push of local events in the selected year that aren't in Google yet
      const unsyncedLocal = eventsRef.current.filter(
        (ev) => isEventInYear(ev, selectedYear) && !ev.googleEventId
      );
      if (unsyncedLocal.length > 0) {
        setPendingGoogleAction({
          kind: 'send',
          events: unsyncedLocal,
          preview: {
            action: 'create',
            title: 'Enviar eventos locais para o Google Calendar?',
            description: `Existem ${unsyncedLocal.length} evento(s) em ${selectedYear} ainda não sincronizados com o Google Calendar. Deseja enviá-los agora?`,
            items: unsyncedLocal.map((e) => ({
              id: e.id,
              title: e.title,
              date: e.date,
              endDate: e.endDate,
            })),
            confirmLabel: 'Sincronizar agora',
            cancelLabel: 'Agora não',
          },
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup')
          ? 'A janela de autenticação foi fechada antes de concluir.'
          : 'Não foi possível iniciar sessão com o Google.';
      showNotice('error', msg);
    } finally {
      setIsLoggingInGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setGoogleToken(null);
    setLastSyncAt(null);
    showNotice('success', 'Sessão Google terminada.');
  };

  const handleImportFromGoogle = (newEvents: CalendarEvent[]) => {
    const importedGoogleIds = newEvents
      .map((e) => e.googleEventId)
      .filter((id): id is string => Boolean(id));
    if (importedGoogleIds.length > 0) {
      setDismissedGoogleIds((prev) =>
        prev.filter((id) => !importedGoogleIds.includes(id))
      );
    }

    setEvents((prev) => {
      const existingGoogleIds = new Set(
        prev.map((e) => e.googleEventId).filter(Boolean)
      );
      const unique = newEvents.filter(
        (e) => !e.googleEventId || !existingGoogleIds.has(e.googleEventId)
      );
      return [...prev, ...unique];
    });
    showNotice(
      'success',
      `${newEvents.length} ${newEvents.length === 1 ? 'evento importado' : 'eventos importados'} do Google Calendar.`
    );
  };

  const handleRemoveLocalOnly = (eventIds: string[]) => {
    if (eventIds.length === 0) return;
    const idSet = new Set(eventIds);
    const removedGoogleIds = events
      .filter((ev) => idSet.has(ev.id) && ev.googleEventId)
      .map((ev) => ev.googleEventId as string);

    if (removedGoogleIds.length > 0) {
      setDismissedGoogleIds((prev) => {
        const merged = new Set(prev);
        for (const gId of removedGoogleIds) merged.add(gId);
        return Array.from(merged);
      });
    }

    setEvents((prev) => prev.filter((ev) => !idSet.has(ev.id)));
    showNotice(
      'success',
      `${eventIds.length} ${
        eventIds.length === 1
          ? 'evento removido apenas desta aplicação (mantido no Google Calendar).'
          : 'eventos removidos apenas desta aplicação (mantidos no Google Calendar).'
      }`
    );
  };

  const handleToggleAutoImport = (enabled: boolean) => {
    setAutoImportGoogle(enabled);
    autoImportRef.current = enabled;
    if (enabled && googleToken) {
      void syncFromGoogle(googleToken, true);
    } else {
      showNotice(
        'success',
        enabled
          ? 'Importação automática do Google Calendar ativada.'
          : 'Importação automática desativada. Novos eventos pessoais não serão adicionados.'
      );
    }
  };

  const handleExecutePendingGoogleAction = async () => {
    if (!pendingGoogleAction) return;
    const token = getAccessToken() || googleToken;
    if (!token) {
      setPendingGoogleAction(null);
      handleGoogleTokenExpired();
      return;
    }

    setIsProcessingGoogle(true);
    try {
      if (pendingGoogleAction.kind === 'send') {
        const updatedMap = new Map<string, string>();
        for (const ev of pendingGoogleAction.events) {
          if (ev.googleEventId) {
            await updateGoogleEvent(token, ev.googleEventId, ev);
            updatedMap.set(ev.id, ev.googleEventId);
          } else {
            const createdId = await createGoogleEvent(token, ev);
            updatedMap.set(ev.id, createdId);
          }
        }
        setEvents((prev) =>
          prev.map((ev) => {
            const gId = updatedMap.get(ev.id);
            return gId ? { ...ev, googleEventId: gId } : ev;
          })
        );
        setLastSyncAt(formatCurrentTimeHM());
        showNotice(
          'success',
          `${pendingGoogleAction.events.length} ${
            pendingGoogleAction.events.length === 1
              ? 'evento sincronizado'
              : 'eventos sincronizados'
          } com o Google Calendar.`
        );
      } else if (pendingGoogleAction.kind === 'delete') {
        await deleteGoogleEvent(token, pendingGoogleAction.googleEventId);
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === pendingGoogleAction.eventId
              ? { ...ev, googleEventId: undefined }
              : ev
          )
        );
        setLastSyncAt(formatCurrentTimeHM());
        showNotice('success', 'Evento removido do Google Calendar.');
      }
      setPendingGoogleAction(null);
    } catch (err) {
      setPendingGoogleAction(null);
      if (err instanceof GoogleAuthExpiredError) {
        handleGoogleTokenExpired();
      } else {
        showNotice(
          'error',
          err instanceof Error
            ? err.message
            : 'Não foi possível concluir a operação no Google Calendar.'
        );
      }
    } finally {
      setIsProcessingGoogle(false);
    }
  };

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const openGoogleModal = () => {
    setMobileMenuOpen(false);
    setIsGoogleModalOpen(true);
  };

  const activeViewLabel =
    NAV_ITEMS.find((item) => item.id === activeView)?.label ?? 'Calendário Anual';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Hidden file input for JSON restore */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Fixed Top Navigation Bar (Desktop & Simplified Mobile) */}
      <header className="fixed top-0 inset-x-0 z-30 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSelectView('anual')}
            className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarDays className="w-5 h-5 text-[#0F172A] shrink-0" aria-hidden="true" />
            <span>Calendário</span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectView(item.id)}
                  className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#0F172A] border-[#0F172A]'
                      : 'text-slate-600 border-transparent hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateForm()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Novo Evento</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Simplified Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 space-y-3">
            <div className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectView(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-100 text-[#0F172A]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#0F172A]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={openGoogleModal}
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>Google Calendar</span>
                </span>
                <span
                  className={`text-xs ${
                    isGoogleConnected ? 'text-[#047857] font-medium' : 'text-slate-400'
                  }`}
                >
                  {isGoogleConnected ? 'Ligado' : 'Ligar'}
                </span>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-slate-500">Ano</span>
              <div
                className="inline-flex items-center bg-slate-100 rounded-lg p-0.5"
                role="group"
                aria-label="Selecionar ano no menu"
              >
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y - 1)}
                  aria-label="Ano anterior"
                  className="p-1.5 text-slate-600 hover:text-[#0F172A] hover:bg-white rounded-md transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-semibold text-[#0F172A] tabular-nums">
                  {selectedYear}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y + 1)}
                  aria-label="Ano seguinte"
                  className="p-1.5 text-slate-600 hover:text-[#0F172A] hover:bg-white rounded-md transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Workspace (offset for fixed top bar) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-20 lg:pt-24 pb-10 space-y-6">
        {/* Hero / Page Header (desktop always top; on mobile sits cleanly above non-calendar views) */}
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            activeView === 'anual' ? 'hidden md:flex' : ''
          }`}
        >
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              {activeViewLabel}
            </h1>
            <p className="text-sm sm:text-base text-slate-500">
              Organização de jogos, arbitragens, torneios e reuniões em {selectedYear}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={openGoogleModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAutoSyncing ? (
                <RefreshCw
                  className="w-4 h-4 shrink-0 text-[#059669] animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Calendar
                  className={`w-4 h-4 shrink-0 ${
                    isGoogleConnected ? 'text-[#059669]' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>
                {isGoogleConnected
                  ? lastSyncAt
                    ? `Google Calendar (${lastSyncAt})`
                    : 'Google Calendar (Ativo)'
                  : 'Google Calendar'}
              </span>
            </button>

            <div
              className="inline-flex items-center bg-white border border-[#E2E8F0] rounded-lg p-1 shrink-0"
              role="group"
              aria-label="Selecionar ano"
            >
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                aria-label="Ano anterior"
                className="p-1.5 text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                aria-label="Ano seguinte"
                className="p-1.5 text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content Stack: On mobile calendar view, Monthly Calendar appears FIRST; on desktop, KPIs first */}
        <div className="flex flex-col gap-6">
          <div className={activeView === 'anual' ? 'order-2 md:order-1' : 'order-1'}>
            <KpiSummary year={selectedYear} events={yearEvents} />
          </div>

          <div className={activeView === 'anual' ? 'order-1 md:order-2' : 'order-2'}>
            {activeView === 'anual' && (
              <AnnualCalendar
                year={selectedYear}
                events={yearEvents}
                selectedDate={selectedDay}
                onSelectDate={(iso) => setSelectedDay(iso)}
                onAddEventOnDate={(iso) => openCreateForm(iso)}
                onChangeYear={setSelectedYear}
              />
            )}

            {activeView === 'lista' && (
              <EventsTable
                year={selectedYear}
                events={yearEvents}
                allEventsCount={yearEvents.length}
                onToggleStatus={handleToggleStatus}
                onUpdatePaidDate={handleUpdatePaidDate}
                onEdit={openEditForm}
                onDelete={handleDeleteEvent}
                onAddNew={() => openCreateForm()}
              />
            )}

            {activeView === 'resumo' && (
              <FinancialSummary year={selectedYear} events={yearEvents} />
            )}
          </div>
        </div>

        {/* Backup & Google Calendar Footer */}
        <footer
          aria-label="Cópia de segurança e sincronização"
          className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-xs text-slate-500">
            Dados guardados localmente no navegador. Exporte o histórico ou sincronize com o Google Calendar.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openGoogleModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Calendar
                className={`w-3.5 h-3.5 ${
                  isGoogleConnected ? 'text-[#059669]' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>
                {isGoogleConnected ? 'Google Calendar (Ativo)' : 'Google Calendar'}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportEventsToJSON(
                  events,
                  `calendario-backup-${getTodayISO()}.json`
                )
              }
              disabled={events.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Exportar JSON ({events.length})</span>
            </button>
            <button
              type="button"
              onClick={handleTriggerImport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Importar JSON</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportEventsToCSV(yearEvents, `calendario-${selectedYear}.csv`)
              }
              disabled={yearEvents.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Exportar CSV ({selectedYear})</span>
            </button>
          </div>
        </footer>
      </main>

      {/* Day Detail Drawer */}
      <DayDetailDrawer
        date={selectedDay}
        events={dayEvents}
        onClose={() => setSelectedDay(null)}
        onAddEvent={(iso) => openCreateForm(iso)}
        onEditEvent={(ev) => openEditForm(ev)}
        onDeleteEvent={handleDeleteEvent}
        onToggleStatus={handleToggleStatus}
        onUpdatePaidDate={handleUpdatePaidDate}
      />

      {/* Add / Edit Event Modal */}
      <EventFormModal
        isOpen={isFormOpen}
        editingEvent={editingEvent}
        defaultDate={formDefaultDate}
        onClose={() => {
          setIsFormOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
      />

      {/* JSON Import Confirmation Modal */}
      <ImportModal
        pendingImport={pendingImport}
        onCancel={() => setPendingImport(null)}
        onMerge={handleMergeImport}
        onReplace={handleReplaceImport}
      />

      {/* Google Calendar Integration Modal */}
      <GoogleCalendarModal
        isOpen={isGoogleModalOpen}
        year={selectedYear}
        user={googleUser}
        accessToken={googleToken}
        isLoggingIn={isLoggingInGoogle}
        isAutoSyncing={isAutoSyncing}
        lastSyncAt={lastSyncAt}
        autoImportGoogle={autoImportGoogle}
        localYearEvents={yearEvents}
        allLocalEvents={events}
        onClose={() => setIsGoogleModalOpen(false)}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onTokenExpired={handleGoogleTokenExpired}
        onSyncNow={() => syncFromGoogle(undefined, true)}
        onToggleAutoImport={handleToggleAutoImport}
        onImportEvents={handleImportFromGoogle}
        onRemoveLocalOnly={handleRemoveLocalOnly}
        onRequestGoogleSend={(eventsToSend, preview) =>
          setPendingGoogleAction({ kind: 'send', events: eventsToSend, preview })
        }
      />

      {/* Explicit Confirmation Modal for Google Calendar Mutations */}
      <GoogleConfirmModal
        pending={pendingGoogleAction?.preview ?? null}
        isProcessing={isProcessingGoogle}
        onConfirm={() => void handleExecutePendingGoogleAction()}
        onCancel={() => !isProcessingGoogle && setPendingGoogleAction(null)}
      />

      {/* Toast Notification */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-[70] flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-medium ${
            notice.type === 'success'
              ? 'bg-white text-[#0F172A] border-[#E2E8F0]'
              : 'bg-red-50 text-red-900 border-red-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
          )}
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dispensar notificação"
            className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
