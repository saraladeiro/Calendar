import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Download,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CalendarEvent, EventType } from '../types/calendar';
import { EVENT_TYPE_LIST, EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import { formatCurrencyEUR, formatDateRangePT, generateId } from '../utils/formatters';
import {
  GoogleAuthExpiredError,
  fetchGoogleEventsForYear,
  inferEventTypeFromText,
  type GoogleCalendarEventItem,
} from '../utils/googleCalendarApi';
import type { GoogleMutationPreview } from './GoogleConfirmModal';

interface GoogleCalendarModalProps {
  isOpen: boolean;
  year: number;
  user: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  isAutoSyncing: boolean;
  lastSyncAt: string | null;
  localYearEvents: CalendarEvent[];
  allLocalEvents: CalendarEvent[];
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onTokenExpired: () => void;
  onSyncNow: () => Promise<void>;
  onImportEvents: (newEvents: CalendarEvent[]) => void;
  onRequestGoogleSend: (
    eventsToSend: CalendarEvent[],
    preview: GoogleMutationPreview
  ) => void;
  onRequestGoogleDelete: (
    event: CalendarEvent,
    preview: GoogleMutationPreview
  ) => void;
}

export function GoogleCalendarModal({
  isOpen,
  year,
  user,
  accessToken,
  isLoggingIn,
  isAutoSyncing,
  lastSyncAt,
  localYearEvents,
  allLocalEvents,
  onClose,
  onSignIn,
  onSignOut,
  onTokenExpired,
  onSyncNow,
  onImportEvents,
  onRequestGoogleSend,
  onRequestGoogleDelete,
}: GoogleCalendarModalProps) {
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedImportIds, setSelectedImportIds] = useState<Set<string>>(new Set());
  const [importTypes, setImportTypes] = useState<Record<string, EventType>>({});
  const [selectedExportIds, setSelectedExportIds] = useState<Set<string>>(new Set());

  const existingGoogleIds = useMemo(() => {
    const set = new Set<string>();
    for (const ev of allLocalEvents) {
      if (ev.googleEventId) set.add(ev.googleEventId);
    }
    return set;
  }, [allLocalEvents]);

  const loadFromGoogle = useCallback(async () => {
    if (!accessToken) return;
    setIsLoadingGoogle(true);
    setLoadError(null);
    try {
      const items = await fetchGoogleEventsForYear(accessToken, year);
      setGoogleEvents(items);

      const defaultTypes: Record<string, EventType> = {};
      const defaultSelected = new Set<string>();
      for (const item of items) {
        defaultTypes[item.id] = inferEventTypeFromText(item.summary, item.description);
        if (!existingGoogleIds.has(item.id)) {
          defaultSelected.add(item.id);
        }
      }
      setImportTypes(defaultTypes);
      setSelectedImportIds(defaultSelected);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setLoadError(err.message);
      } else {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar os eventos do Google Calendar.'
        );
      }
    } finally {
      setIsLoadingGoogle(false);
    }
  }, [accessToken, year, existingGoogleIds, onTokenExpired]);

  useEffect(() => {
    if (isOpen && accessToken && activeTab === 'import') {
      void loadFromGoogle();
    }
  }, [isOpen, accessToken, activeTab, loadFromGoogle]);

  useEffect(() => {
    if (!isOpen) return;
    const unsynced = new Set(
      localYearEvents.filter((e) => !e.googleEventId).map((e) => e.id)
    );
    setSelectedExportIds(unsynced);
  }, [isOpen, localYearEvents]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isConnected = Boolean(user && accessToken);

  const toggleImportId = (id: string) => {
    setSelectedImportIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExportId = (id: string) => {
    setSelectedExportIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmImport = () => {
    const toImport: CalendarEvent[] = googleEvents
      .filter((item) => selectedImportIds.has(item.id) && !existingGoogleIds.has(item.id))
      .map((item) => {
        const type = importTypes[item.id] ?? 'Jogo';
        const noteParts = [item.location, item.description].filter(Boolean);
        return {
          id: generateId(),
          date: item.date,
          ...(item.endDate ? { endDate: item.endDate } : {}),
          title: item.summary,
          type,
          amount: 0,
          status: 'Pago',
          notes: noteParts.join(' — '),
          createdAt: new Date().toISOString(),
          googleEventId: item.id,
        };
      });

    if (toImport.length > 0) {
      onImportEvents(toImport);
    }
  };

  const handlePrepareExport = () => {
    const chosen = localYearEvents.filter((ev) => selectedExportIds.has(ev.id));
    if (chosen.length === 0) return;

    const newCount = chosen.filter((e) => !e.googleEventId).length;
    const updateCount = chosen.length - newCount;

    const parts: string[] = [];
    if (newCount > 0) parts.push(`criar ${newCount} evento(s)`);
    if (updateCount > 0) parts.push(`atualizar ${updateCount} evento(s)`);

    onRequestGoogleSend(chosen, {
      action: updateCount > 0 && newCount === 0 ? 'update' : 'create',
      title: 'Sincronizar com o Google Calendar',
      description: `Pretende ${parts.join(' e ')} no seu Google Calendar principal?`,
      items: chosen.map((e) => ({
        id: e.id,
        title: e.title,
        date: e.date,
        endDate: e.endDate,
      })),
      confirmLabel: 'Confirmar envio',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-calendar-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div>
            <h2
              id="google-calendar-modal-title"
              className="text-base font-semibold text-[#0F172A]"
            >
              Google Calendar
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atualização automática da agenda Google e sincronização de eventos em {year}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela do Google Calendar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {!isConnected ? (
          <div className="p-8 text-center space-y-5">
            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Ligar à sua conta Google
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ao iniciar sessão com o Google, os novos compromissos do Google Calendar são importados automaticamente e qualquer evento criado ou alterado aqui pode ser sincronizado de imediato.
              </p>
            </div>

            {loadError && (
              <div
                role="alert"
                className="max-w-md mx-auto p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                {loadError}
              </div>
            )}

            <div className="flex justify-center">
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={() => void onSignIn()}
                className="gsi-material-button inline-flex items-center justify-center bg-white border border-[#747775] hover:bg-slate-50 active:bg-slate-100 rounded-full px-5 h-11 text-sm font-medium text-[#1F1F1F] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <div className="gsi-material-button-content-wrapper flex items-center gap-3">
                  <div className="gsi-material-button-icon w-5 h-5 shrink-0">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents whitespace-nowrap">
                    {isLoggingIn ? 'A ligar...' : 'Iniciar sessão com o Google'}
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Connected Account Bar + Auto-Sync Status */}
            <div className="px-6 py-3 bg-slate-50 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Ligado como{' '}
                    <strong className="text-[#0F172A]">
                      {user?.email || user?.displayName}
                    </strong>
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 pl-6 tabular-nums">
                  {isAutoSyncing
                    ? 'A atualizar do Google Calendar...'
                    : lastSyncAt
                      ? `Atualização automática ativa · Última leitura às ${lastSyncAt}`
                      : 'Atualização automática ativa'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isAutoSyncing}
                  onClick={() => void onSyncNow()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-md hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isAutoSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Atualizar agora</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A] hover:bg-slate-200/60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sair</span>
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-6 pt-3 border-b border-[#E2E8F0] flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('export')}
                className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'export'
                    ? 'text-[#0F172A] border-[#0F172A]'
                    : 'text-slate-500 border-transparent hover:text-[#0F172A]'
                }`}
              >
                Estado dos Eventos ({year})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('import')}
                className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'import'
                    ? 'text-[#0F172A] border-[#0F172A]'
                    : 'text-slate-500 border-transparent hover:text-[#0F172A]'
                }`}
              >
                Explorar Google Calendar ({year})
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {activeTab === 'import' ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      Novos eventos do Google Calendar são adicionados automaticamente ao abrir e a cada atualização.
                    </p>
                    <button
                      type="button"
                      disabled={isLoadingGoogle}
                      onClick={() => void loadFromGoogle()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingGoogle ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Recarregar</span>
                    </button>
                  </div>

                  {loadError && (
                    <div
                      role="alert"
                      className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                    >
                      {loadError}
                    </div>
                  )}

                  {isLoadingGoogle ? (
                    <div className="space-y-2 py-4">
                      {[1, 2, 3].map((row) => (
                        <div
                          key={row}
                          className="h-14 rounded-lg bg-slate-100 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : googleEvents.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                      Nenhum evento encontrado no Google Calendar para {year}.
                    </div>
                  ) : (
                    <div className="border border-[#E2E8F0] rounded-xl divide-y divide-slate-100">
                      {googleEvents.map((item) => {
                        const alreadyImported = existingGoogleIds.has(item.id);
                        const isSelected = selectedImportIds.has(item.id);
                        const selectedType = importTypes[item.id] ?? 'Jogo';

                        return (
                          <div
                            key={item.id}
                            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <label className="flex items-start gap-3 min-w-0 cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={alreadyImported}
                                checked={alreadyImported || isSelected}
                                onChange={() => toggleImportId(item.id)}
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0F172A] focus:ring-[#0F172A]"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#0F172A] truncate">
                                  {item.summary}
                                </p>
                                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                                  {formatDateRangePT(item.date, item.endDate)}
                                  {item.location ? ` · ${item.location}` : ''}
                                </p>
                              </div>
                            </label>

                            {alreadyImported ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#047857] shrink-0">
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Sincronizado</span>
                              </span>
                            ) : (
                              <select
                                aria-label={`Tipo para ${item.summary}`}
                                value={selectedType}
                                onChange={(e) =>
                                  setImportTypes((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value as EventType,
                                  }))
                                }
                                className="px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A] shrink-0 cursor-pointer"
                              >
                                {EVENT_TYPE_LIST.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    Ao criar, editar ou apagar um evento na aplicação com a conta ligada, a sincronização com o Google Calendar é proposta de imediato. Também pode sincronizar em lote abaixo.
                  </p>

                  {localYearEvents.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                      Sem eventos registados em {year} para sincronizar.
                    </div>
                  ) : (
                    <div className="border border-[#E2E8F0] rounded-xl divide-y divide-slate-100">
                      {localYearEvents.map((ev) => {
                        const isSynced = Boolean(ev.googleEventId);
                        const isSelected = selectedExportIds.has(ev.id);
                        const theme = EVENT_TYPE_THEME[ev.type];

                        return (
                          <div
                            key={ev.id}
                            className="p-3.5 flex items-center justify-between gap-3"
                          >
                            <label className="flex items-start gap-3 min-w-0 cursor-pointer flex-1">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleExportId(ev.id)}
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0F172A] focus:ring-[#0F172A]"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#0F172A] truncate">
                                  {ev.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                                  <span>{formatDateRangePT(ev.date, ev.endDate)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className={`font-medium ${theme.textClass}`}>
                                    {ev.type}
                                  </span>
                                  {ev.type !== 'Reunião' && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{formatCurrencyEUR(ev.amount)}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </label>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-xs ${
                                  isSynced ? 'text-[#047857] font-medium' : 'text-slate-400'
                                }`}
                              >
                                {isSynced ? 'Sincronizado' : 'Por enviar'}
                              </span>
                              {isSynced && (
                                <button
                                  type="button"
                                  title="Remover do Google Calendar"
                                  aria-label={`Remover ${ev.title} do Google Calendar`}
                                  onClick={() =>
                                    onRequestGoogleDelete(ev, {
                                      action: 'delete',
                                      title: 'Remover do Google Calendar',
                                      description:
                                        'Tem a certeza de que pretende apagar este evento do seu Google Calendar? O evento continuará guardado localmente na aplicação.',
                                      items: [
                                        {
                                          id: ev.id,
                                          title: ev.title,
                                          date: ev.date,
                                          endDate: ev.endDate,
                                        },
                                      ],
                                      confirmLabel: 'Remover do Google',
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Fechar
              </button>

              {activeTab === 'import' ? (
                <button
                  type="button"
                  disabled={
                    googleEvents.filter(
                      (i) => selectedImportIds.has(i.id) && !existingGoogleIds.has(i.id)
                    ).length === 0
                  }
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Importar selecionados (
                    {
                      googleEvents.filter(
                        (i) => selectedImportIds.has(i.id) && !existingGoogleIds.has(i.id)
                      ).length
                    }
                    )
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={selectedExportIds.size === 0}
                  onClick={handlePrepareExport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Sincronizar selecionados ({selectedExportIds.size})</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
