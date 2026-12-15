import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AlertTriangle, Bell, ChevronRight, MessageSquareText, Sparkles, Volume2, VolumeX, X} from 'lucide-react';
import type {AppState, NotificationSettings, WorkspaceTab} from '../types/finance';
import {
  buildBudgetNotifications,
  getBrowserNotificationPermission,
  playNotificationChime,
  triggerNotificationVibration,
  requestBrowserNotificationPermission,
  resolveNotificationSettings,
  type BrowserNotifyStatus,
} from '../services/notificationService';

interface NotificationBellProps {
  state: AppState;
  onUpdateSettings: (next: NotificationSettings) => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onAskTutor: (prompt?: string) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({state, onUpdateSettings, onNavigate, onAskTutor}) => {
  const lang = state.profile.language;
  const es = lang === 'es';
  const prefs = resolveNotificationSettings(state.profile);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [perm, setPerm] = useState<BrowserNotifyStatus>(() => getBrowserNotificationPermission());
  const boxRef = useRef<HTMLDivElement>(null);

  const items = useMemo(
    () => buildBudgetNotifications(state, lang).filter((n) => !dismissed.includes(n.id)),
    [state, lang, dismissed],
  );
  const hasUrgent = items.some((n) => n.severity !== 'tip');
  const prevCount = useRef(items.length);

  useEffect(() => {
    if(items.length>prevCount.current&&hasUrgent){if(prefs.soundEnabled)playNotificationChime();if(prefs.vibrationEnabled)triggerNotificationVibration();}
    prevCount.current = items.length;
  }, [items.length, prefs.soundEnabled, hasUrgent]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const toggleBrowser = async () => {
    const nextPerm = await requestBrowserNotificationPermission();
    setPerm(nextPerm);
    onUpdateSettings({...prefs, browserNotificationsEnabled: nextPerm === 'granted' ? !prefs.browserNotificationsEnabled : false});
  };
  return (
    <div ref={boxRef} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={es ? 'Alertas' : 'Alerts'} className="relative inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] hover:border-[var(--accent-emerald)]">
        <Bell className="h-4 w-4" aria-hidden="true" />
        {items.length > 0 && <span className={`absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-[var(--fm-tinta-accion)] ${hasUrgent ? 'bg-[var(--fm-coral)]' : 'bg-[var(--accent-emerald)]'}`}>{items.length}</span>}
      </button>
      {open && (
        <div role="region" aria-label={es ? 'Centro de alertas' : 'Alert center'} className="fixed inset-x-3 top-[68px] z-50 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
            <p className="font-display text-sm font-bold">{es ? 'Alertas y tips' : 'Alerts & tips'}</p>
            <button type="button" onClick={() => setOpen(false)} aria-label={es ? 'Cerrar' : 'Close'} className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"><X className="h-4 w-4" /></button>
          </div>
          <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-0.5">
            {items.length === 0 ? (
              <p className="rounded-xl bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">{es ? 'Todo en orden por ahora.' : 'All balanced for now.'}</p>
            ) : items.map((n) => (
              <div key={n.id} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    {n.severity === 'tip' ? <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" /> : <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${n.severity === 'critical' ? 'text-[var(--fm-deuda)]' : 'text-[var(--fm-cautela)]'}`} />}
                    <div className="min-w-0"><p className="text-xs font-semibold">{n.title}</p><p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{n.body}</p></div>
                  </div>
                  <button type="button" onClick={() => setDismissed((d) => [...d, n.id])} aria-label={es ? 'Ocultar' : 'Dismiss'} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"><X className="h-3.5 w-3.5" /></button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => {setOpen(false); onNavigate(n.targetTab);}} className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--accent-emerald)] hover:underline"><span>{es ? 'Revisar' : 'Open'}</span><ChevronRight className="h-3 w-3" /></button>
                  {n.tutorPrompt && <button type="button" onClick={() => {setOpen(false); onAskTutor(n.tutorPrompt);}} className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold hover:underline"><MessageSquareText className="h-3 w-3 text-[var(--accent-emerald)]" /><span>{es ? 'Preguntar al Tutor' : 'Ask Tutor'}</span></button>}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => {const v = !prefs.soundEnabled; if (v) playNotificationChime(); onUpdateSettings({...prefs, soundEnabled: v});}} className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-control)] px-2 text-[11px] font-medium">{prefs.soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[var(--accent-emerald)]" /> : <VolumeX className="h-3.5 w-3.5" />}<span>{es ? 'Sonido' : 'Sound'}</span></button>
              <button type="button" onClick={() => {const v = !prefs.vibrationEnabled; if (v) triggerNotificationVibration(); onUpdateSettings({...prefs, vibrationEnabled: v});}} className={`inline-flex min-h-[34px] items-center rounded-lg border px-2 text-[11px] font-medium ${prefs.vibrationEnabled ? 'border-[var(--accent-emerald)] text-[var(--accent-emerald)]' : 'border-[var(--border-control)]'}`}>{es ? 'Vibrar' : 'Vibrate'}</button>
              {perm !== 'unsupported' && (
                <button type="button" onClick={() => void toggleBrowser()} className={`inline-flex min-h-[34px] items-center rounded-lg border px-2 text-[11px] font-medium ${prefs.browserNotificationsEnabled && perm === 'granted' ? 'border-[var(--accent-emerald)] text-[var(--accent-emerald)]' : 'border-[var(--border-control)]'}`}>{es ? 'Aviso dispositivo' : 'Device alerts'}</button>
              )}
            </div>
            <button type="button" onClick={() => {setOpen(false); onNavigate('profile');}} className="text-[11px] font-semibold text-[var(--accent-emerald)] hover:underline">{es ? 'Configurar en Mi perfil' : 'Configure in My profile'}</button>
          </div>
        </div>
      )}
    </div>
  );
};
