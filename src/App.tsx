import {handleClientLinkClick, navigateTo} from './navigation';
import React, {lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Compass,
  ExternalLink,
  HelpCircle,
  LayoutDashboard,
  LineChart,
  MessageSquareText,
  Moon,
  ReceiptText,
  Settings,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type {
  AnnualPaymentsCount,
  AppState,
  CountryPresetCode,
  CurrencyCode,
  DebtAccount,
  GigInputs,
  LanguageCode,
  SavingsGoal,
  SubscriptionItem,
  Transaction,
  TransactionCategory,
  WorkspaceTab,
} from './types/finance';
import {UI_COPY, getProfileDisplayName, getRoleDisplayLabel} from './services/i18nService';
import {createBlankState, PERSONA_PRESETS, type PersonaPreset} from './services/personasData';
import {CHALLENGES_CATALOG, getChallengeStepChecks} from './services/connectorRegistry';
import {
  COUNTRY_PAYROLL_PRESETS,
  COUNTRY_PRESET_ORDER,
  SUPPORTED_CURRENCIES,
  applyCountrySelectionToProfile,
  buildPayrollSettings,
  getCountryPayrollPreset,
  getEffectiveAnnualPayments,
  getProfileCountryCode,
} from './services/payrollService';
import {
  reconcileLinkedDebtPayment,
  type RecurringCandidate,
} from './services/financeService';
import {categorizeMerchant} from './services/importerService';
import {
  applyGuidedPlanToState,
  type GuidedPlanAnswers,
} from './services/guidedPlanService';
import {
  StoragePersistenceError,
  hasSetupDraft,
  storageRepository,
  type StateSnapshot,
} from './services/storageService';
import {
  buildBackupFilename,
  hasExistingWorkspaceData,
  type StorageAlert,
} from './services/storageDiagnostics';
import {
  FinMentorLockup,
  OfflineIndicator,
  PWAInstallButton,
} from './components/BrandLogo';
import {PersonaLauncher} from './components/PersonaLauncher';
import {ProfileAvatar} from './components/ProfileAvatar';
import type {PayrollModalSavePayload} from './components/PayrollModal';
import {NotificationBell} from './components/NotificationBell';
import {TutorDrawer} from './components/TutorDrawer';
import {PWAUpdateBanner} from './components/PWAUpdateBanner';
import {ChunkErrorBoundary, ModalChunkErrorBoundary, ViewLoadingFallback} from './components/LazyBoundary';
import {useDialog} from './hooks/useDialog';
import {useTutorSession} from './hooks/useTutorSession';
import {
  StorageAlertBanner,
  WorkspaceConfirmModal,
  type PendingOverwriteAction,
} from './components/StorageSafetyDialogs';
import type {VaultNotice} from './components/HubAboutPrivacyViews';

const LANGUAGE_STORAGE_KEY = 'finmentor_language';

const OverviewView = lazy(() =>
  import('./components/OverviewView').then((module) => ({default: module.OverviewView})),
);
const LedgerCsvView = lazy(() =>
  import('./components/LedgerCsvView').then((module) => ({default: module.LedgerCsvView})),
);
const SimulatorEmpowermentView = lazy(() =>
  import('./components/SimulatorEmpowermentView').then((module) => ({
    default: module.SimulatorEmpowermentView,
  })),
);
const TeacherView = lazy(() =>
  import('./components/TeacherView').then((module) => ({default: module.TeacherView})),
);
const LearnView = lazy(() =>
  import('./components/LearnView').then((module) => ({default: module.LearnView})),
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((module) => ({default: module.ProfileView})),
);
const AboutMissionView = lazy(() =>
  import('./components/HubAboutPrivacyViews').then((module) => ({default: module.AboutMissionView})),
);
const ChallengesHubView = lazy(() =>
  import('./components/HubAboutPrivacyViews').then((module) => ({default: module.ChallengesHubView})),
);
const PrivacyVaultView = lazy(() =>
  import('./components/HubAboutPrivacyViews').then((module) => ({default: module.PrivacyVaultView})),
);
const ProfileWizardModal = lazy(() =>
  import('./components/ProfileWizardModal').then((module) => ({default: module.ProfileWizardModal})),
);
const GuidedOnboardingWizard = lazy(() =>
  import('./components/GuidedOnboardingWizard').then((module) => ({
    default: module.GuidedOnboardingWizard,
  })),
);
const PayrollModal = lazy(() =>
  import('./components/PayrollModal').then((module) => ({default: module.PayrollModal})),
);
const AppTourModal = lazy(() =>
  import('./components/AppTourModal').then((module) => ({default: module.AppTourModal})),
);
const QuickLogSheet = lazy(() =>
  import('./components/QuickLogSheet').then((module) => ({default: module.QuickLogSheet})),
);

function getWorkspaceTabFromPath(pathname: string): WorkspaceTab {
  const path = pathname.replace(/\/+$/, '') || '/';
  switch (path) {
    case '/ledger':
      return 'ledger';
    case '/simulator':
      return 'simulator';
    case '/tutor':
    case '/teacher':
      return 'teacher';
    case '/learn':
    case '/glossary':
      return 'learn';
    case '/privacy':
      return 'privacy';
    case '/profile':
      return 'profile';
    case '/hub':
      return 'hub';
    case '/about':
      return 'about';
    default:
      return 'overview';
  }
}

function getPathForWorkspaceTab(tab: WorkspaceTab): string {
  switch (tab) {
    case 'ledger':
      return '/ledger';
    case 'simulator':
      return '/simulator';
    case 'teacher':
      return '/tutor';
    case 'learn':
      return '/learn';
    case 'privacy':
      return '/privacy';
    case 'profile':
      return '/profile';
    case 'hub':
      return '/hub';
    case 'about':
      return '/about';
    default:
      return '/overview';
  }
}

function readInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'es';
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === 'es' || stored === 'en') return stored;
  } catch {
    // ignore storage restriction
  }
  return 'es';
}

function saveLanguagePreference(lang: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage restriction
  }
}

interface TransactionUndoSnapshot {
  transactions: Transaction[];
  debts: DebtAccount[];
  action: 'edited' | 'deleted';
}

export default function App() {
  const [appState, setAppState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    typeof window === 'undefined' ? 'overview' : getWorkspaceTabFromPath(window.location.pathname),
  );
  const activeTabRef = useRef(activeTab);
  const pendingPopStateRef = useRef(false);
  activeTabRef.current = activeTab;
  const [launcherCountry, setLauncherCountry] = useState<CountryPresetCode>('PA');
  const [launcherLanguage, setLauncherLanguage] = useState<LanguageCode>(readInitialLanguage);
  const [showTour, setShowTour] = useState(false);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [showGuidedWizard, setShowGuidedWizard] = useState(false);
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [showTutorDrawer, setShowTutorDrawer] = useState(false);
  const [tutorQuestionPrefill, setTutorQuestionPrefill] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const [floatingTutorToast, setFloatingTutorToast] = useState(false);
  const [countryBanner, setCountryBanner] = useState<{
    countryCode: CountryPresetCode;
    offerPayrollPreset: boolean;
  } | null>(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showDesktopProfileMenu, setShowDesktopProfileMenu] = useState(false);
  const [storageAlert, setStorageAlert] = useState<StorageAlert | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingOverwriteAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [snapshots, setSnapshots] = useState<StateSnapshot[]>([]);
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [restoreNotice, setRestoreNotice] = useState<VaultNotice | null>(null);
  const [transactionUndo, setTransactionUndo] = useState<TransactionUndoSnapshot | null>(null);
  const tutorSession = useTutorSession();
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const floatingTutorToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tutorPrefillNonceRef = useRef(0);
  const mobileMenuDialogRef = useRef<HTMLDivElement | null>(null);
  const desktopProfileMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopProfileTriggerRef = useRef<HTMLButtonElement | null>(null);
  useDialog({
    dialogRef: mobileMenuDialogRef,
    isOpen: showMobileMenu,
    onClose: () => setShowMobileMenu(false),
  });

  useEffect(() => {
    if (!showDesktopProfileMenu) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!desktopProfileMenuRef.current?.contains(event.target as Node)) {
        setShowDesktopProfileMenu(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setShowDesktopProfileMenu(false);
      desktopProfileTriggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showDesktopProfileMenu]);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('finmentor_theme') === 'dark';
  });

  const activeLang: LanguageCode =
    appState && appState.hasEnteredWorkspace ? appState.profile.language : launcherLanguage;

  useEffect(() => {
    document.documentElement.lang = activeLang;
  }, [activeLang]);

  useEffect(
    () => () => {
      if (undoTimerRef.current !== null) clearTimeout(undoTimerRef.current);
      if (floatingTutorToastTimerRef.current !== null) {
        clearTimeout(floatingTutorToastTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-tema', isDark ? 'oscuro' : 'claro');
    try {
      window.localStorage.setItem('finmentor_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const refreshSnapshots = useCallback(async () => {
    setSnapshotsLoading(true);
    try {
      const list = await storageRepository.listSnapshots();
      setSnapshots(list);
    } catch {
      setSnapshots([]);
    } finally {
      setSnapshotsLoading(false);
    }
  }, []);

  const saveWorkspaceState = useCallback(async (next: AppState): Promise<boolean> => {
    try {
      await storageRepository.saveState(next);
      setStorageAlert((prev) =>
        prev?.kind === 'save_failed' || prev?.kind === 'storage_unavailable' ? null : prev,
      );
      return true;
    } catch (err) {
      const kind =
        err instanceof StoragePersistenceError && err.code === 'snapshot_failed'
          ? 'snapshot_failed'
          : 'save_failed';
      setStorageAlert({
        kind,
        detail: err instanceof Error ? err.message : undefined,
        retryAction: 'save',
        pendingState: next,
      });
      return false;
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    try {
      const {state: saved, errorCode} = await storageRepository.loadStateWithStatus();
      if (errorCode) {
        setStorageAlert({
          kind: errorCode,
          retryAction: 'reload',
        });
      } else {
        setStorageAlert((prev) =>
          prev?.kind === 'corrupt_data' || prev?.kind === 'storage_unavailable' ? null : prev,
        );
      }

      if (saved) {
        setAppState(saved);
        setLauncherCountry(getProfileCountryCode(saved.profile));
        setLauncherLanguage(saved.profile.language);
      } else if (
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('autostart') === '1'
      ) {
        const cloned = JSON.parse(JSON.stringify(PERSONA_PRESETS[0].state)) as AppState;
        cloned.profile.language = readInitialLanguage();
        setAppState(cloned);
        if (!errorCode) {
          await saveWorkspaceState(cloned);
        }
      }
      await refreshSnapshots();
    } catch (err) {
      setStorageAlert({
        kind: 'storage_unavailable',
        detail: err instanceof Error ? err.message : undefined,
        retryAction: 'reload',
      });
    } finally {
      setLoading(false);
    }
  }, [refreshSnapshots, saveWorkspaceState]);

  useEffect(() => {
    let mounted = true;
    async function init() {
      if (!mounted) return;
      await loadWorkspace();
    }
    void init();
    return () => {
      mounted = false;
    };
  }, [loadWorkspace]);

  useEffect(() => {
    if (activeTab === 'privacy') {
      void refreshSnapshots();
    }
  }, [activeTab, refreshSnapshots]);

  useEffect(() => {
    const handlePopState = () => {
      const nextTab = getWorkspaceTabFromPath(window.location.pathname);
      if (nextTab !== activeTabRef.current) {
        pendingPopStateRef.current = true;
        setActiveTab(nextTab);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (pendingPopStateRef.current) {
      pendingPopStateRef.current = false;
      return;
    }
    if (!appState?.hasEnteredWorkspace) return;
    const path = getPathForWorkspaceTab(activeTab);
    if (window.location.pathname === path) return;
    window.history.pushState(
      {tab: activeTab},
      '',
      `${path}${window.location.search}${window.location.hash}`,
    );
  }, [activeTab, appState?.hasEnteredWorkspace]);

  const clearTransactionUndo = () => {
    if (undoTimerRef.current !== null) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setTransactionUndo(null);
  };

  const persistState = (next: AppState) => {
    clearTransactionUndo();
    setAppState(next);
    void saveWorkspaceState(next);
  };

  const showTransactionUndo = (
    previousState: AppState,
    action: TransactionUndoSnapshot['action'],
  ) => {
    if (undoTimerRef.current !== null) clearTimeout(undoTimerRef.current);
    setTransactionUndo({
      transactions: previousState.transactions,
      debts: previousState.debts,
      action,
    });
    undoTimerRef.current = setTimeout(() => {
      undoTimerRef.current = null;
      setTransactionUndo(null);
    }, 8000);
  };

  const downloadBackupForState = (target: AppState) => {
    const json = storageRepository.exportJson(target);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildBackupFilename(target.profile.language);
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleChangeLauncherLanguage = (nextLang: LanguageCode) => {
    setLauncherLanguage(nextLang);
    saveLanguagePreference(nextLang);
  };

  const applyPersonaPreset = (preset: PersonaPreset) => {
    const cloned: AppState = JSON.parse(JSON.stringify(preset.state)) as AppState;
    // Keep the user's explicit language choice independent of the demo's country/currency
    cloned.profile.language = launcherLanguage;
    const resolved = getProfileCountryCode(cloned.profile);
    cloned.profile.countryCode = resolved;
    setLauncherCountry(resolved);
    setCountryBanner(null);
    setRestoreNotice(null);
    persistState(cloned);
    setActiveTab('overview');
  };

  const handleSelectPersona = (preset: PersonaPreset) => {
    if (appState && hasExistingWorkspaceData(appState)) {
      setPendingAction({kind: 'persona_switch', preset});
      return;
    }
    applyPersonaPreset(preset);
  };

  const handleStartGuided = () => {
    setShowGuidedWizard(true);
  };

  const handleCompleteWizard = (nextState: AppState) => {
    if (appState && hasExistingWorkspaceData(appState)) {
      try {
        void storageRepository.saveSnapshot(appState, 'start_blank').catch(() => {});
      } catch {
        // A restore point is best effort and must never delay profile setup.
      }
    }
    setLauncherCountry(getProfileCountryCode(nextState.profile));
    setLauncherLanguage(nextState.profile.language);
    saveLanguagePreference(nextState.profile.language);
    setCountryBanner(null);
    setRestoreNotice(null);
    persistState(nextState);
    setShowWizard(false);
    setShowGuidedWizard(false);
    setActiveTab('overview');
  };

  const handleEnterDashboardWithoutSetup = () => {
    setShowWizard(false);
    setShowGuidedWizard(false);
    setCountryBanner(null);
    setRestoreNotice(null);
    setActiveTab('overview');

    const nextState = appState
      ? {...appState, hasEnteredWorkspace: true}
      : createBlankState(
          getCountryPayrollPreset(launcherCountry).region,
          launcherLanguage,
          launcherCountry,
        );
    if (!appState) {
      nextState.profile.incomePerCycle = 0;
      nextState.profile.liquidSavings = 0;
      nextState.profile.showFloatingTutor = true;
    }
    nextState.profile.language = launcherLanguage;
    setLauncherCountry(getProfileCountryCode(nextState.profile));
    setLauncherLanguage(nextState.profile.language);
    saveLanguagePreference(nextState.profile.language);
    persistState(nextState);
  };

  const handleCloseSetup = () => {
    setShowWizard(false);
    setShowGuidedWizard(false);
    if (!appState?.hasEnteredWorkspace) handleEnterDashboardWithoutSetup();
  };

  const handleReturnToLauncher = () => {
    setCountryBanner(null);
    setShowTutorDrawer(false);
    if (!appState) return;
    setLauncherLanguage(appState.profile.language);
    setLauncherCountry(getProfileCountryCode(appState.profile));
    const next = {...appState, hasEnteredWorkspace: false};
    persistState(next);
  };

  const handleWipeAllData = async () => {
    clearTransactionUndo();
    try {
      await storageRepository.wipeAll();
      tutorSession.clearSession();
      setStorageAlert(null);
      setRestoreNotice(null);
      setSnapshots([]);
      setShowTutorDrawer(false);
      setAppState(null);
      setActiveTab('overview');
    } catch (err) {
      setStorageAlert({
        kind: err instanceof StoragePersistenceError && err.code === 'snapshot_failed' ? 'snapshot_failed' : 'wipe_failed',
        detail: err instanceof Error ? err.message : undefined,
        retryAction: 'wipe',
      });
    }
  };

  const handleConfirmPendingAction = async (saveRestorePoint = true) => {
    if (!pendingAction || !appState) {
      setPendingAction(null);
      return;
    }
    setConfirmBusy(true);
    try {
      if (pendingAction.kind === 'persona_switch') {
        if (saveRestorePoint) {
          await storageRepository.saveSnapshot(appState, 'persona_switch');
          await refreshSnapshots();
        }
        applyPersonaPreset(pendingAction.preset);
        setPendingAction(null);
        return;
      }

      if (pendingAction.kind === 'restore_json') {
        if (saveRestorePoint) {
          await storageRepository.saveSnapshot(appState, 'before_restore');
        }
        const nextState: AppState = {...pendingAction.nextState, hasEnteredWorkspace: true};
        setLauncherCountry(getProfileCountryCode(nextState.profile));
        setLauncherLanguage(nextState.profile.language);
        saveLanguagePreference(nextState.profile.language);
        setCountryBanner(null);
        persistState(nextState);
        if (saveRestorePoint) await refreshSnapshots();
        const restoredLang = nextState.profile.language;
        const restoredName = getProfileDisplayName(nextState.profile, restoredLang);
        setRestoreNotice({
          kind: 'success',
          message:
            restoredLang === 'es'
              ? `Copia restaurada: "${restoredName}" (${nextState.transactions.length} movimientos). ${saveRestorePoint ? 'Guardamos un punto previo.' : 'No guardamos el espacio anterior.'}`
              : `Backup restored: "${restoredName}" (${nextState.transactions.length} transactions). ${saveRestorePoint ? 'Saved a previous restore point.' : 'The previous workspace was not saved.'}`,
        });
        setPendingAction(null);
        return;
      }

      if (pendingAction.kind === 'restore_snapshot') {
        // Read target snapshot before rotating the list so restoring the 5th snapshot never evicts it
        const restored = await storageRepository.restoreSnapshot(pendingAction.snapshot.id);
        if (!restored) {
          setRestoreNotice({
            kind: 'error',
            message:
              activeLang === 'es'
                ? 'El punto de guardado seleccionado ya no está disponible.'
                : 'The selected restore point is no longer available.',
          });
          setPendingAction(null);
          return;
        }
        if (saveRestorePoint) {
          await storageRepository.saveSnapshot(appState, 'before_restore');
        }
        const nextState: AppState = {...restored, hasEnteredWorkspace: true};
        setLauncherCountry(getProfileCountryCode(nextState.profile));
        setLauncherLanguage(nextState.profile.language);
        saveLanguagePreference(nextState.profile.language);
        setCountryBanner(null);
        persistState(nextState);
        if (saveRestorePoint) await refreshSnapshots();
        const restoredLang = nextState.profile.language;
        const restoredName = getProfileDisplayName(nextState.profile, restoredLang);
        setRestoreNotice({
          kind: 'success',
          message:
            restoredLang === 'es'
              ? `Punto de guardado restaurado: "${restoredName}" (${nextState.transactions.length} movimientos). ${saveRestorePoint ? 'Guardamos una copia previa.' : 'No guardamos el espacio anterior.'}`
              : `Restore point restored: "${restoredName}" (${nextState.transactions.length} transactions). ${saveRestorePoint ? 'Saved a previous copy.' : 'The previous workspace was not saved.'}`,
        });
        setPendingAction(null);
      }
    } catch (err) {
      setStorageAlert({
        kind: err instanceof StoragePersistenceError ? err.code : 'snapshot_failed',
        detail: err instanceof Error ? err.message : undefined,
      });
      setPendingAction(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleRetryStorageAlert = () => {
    if (!storageAlert?.retryAction) return;
    if (storageAlert.retryAction === 'reload') {
      void loadWorkspace();
    } else if (storageAlert.retryAction === 'save' && storageAlert.pendingState) {
      void saveWorkspaceState(storageAlert.pendingState);
    } else if (storageAlert.retryAction === 'wipe') {
      void handleWipeAllData();
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
        FinMentor...
      </div>
    );
  }

  // Entry Launcher (unless user entered workspace or passed ?autostart=1)
  if (!appState || !appState.hasEnteredWorkspace) {
    return (
      <>
      <div id="app-content" className="relative min-h-screen min-h-[100dvh]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[var(--bg-surface)] focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-[var(--text-primary)] focus:shadow-lg"
        >
          {launcherLanguage === 'es' ? 'Ir al contenido' : 'Skip to main content'}
        </a>
        {storageAlert && (
          <div className="relative z-20 mx-auto max-w-6xl px-3.5 pt-3.5 sm:px-6 sm:pt-4">
            <StorageAlertBanner
              alert={storageAlert}
              lang={launcherLanguage}
              canDownloadBackup={Boolean(
                appState &&
                  storageAlert?.kind !== 'corrupt_data' &&
                  storageAlert?.kind !== 'storage_unavailable',
              )}
              onRetry={handleRetryStorageAlert}
              onDownloadBackup={appState ? () => downloadBackupForState(appState) : undefined}
              onDismiss={() => setStorageAlert(null)}
            />
          </div>
        )}
        <PersonaLauncher
          selectedLanguage={launcherLanguage}
          selectedCountry={launcherCountry}
          isDark={isDark}
          onChangeLanguage={handleChangeLauncherLanguage}
          onChangeCountry={setLauncherCountry}
          onToggleTheme={() => setIsDark((d) => !d)}
          onSelectPersona={handleSelectPersona}
          onStartGuided={handleStartGuided}
          hasGuidedSetupDraft={hasSetupDraft('guided')}
          onEnterDashboard={handleEnterDashboardWithoutSetup}
          onOpenAbout={() => {
            const base = appState ?? (JSON.parse(JSON.stringify(PERSONA_PRESETS[0].state)) as AppState);
            persistState({
              ...base,
              hasEnteredWorkspace: true,
              profile: {...base.profile, language: launcherLanguage},
            });
            setActiveTab('about');
          }}
        />
      </div>
        {showWizard && (
          <ModalChunkErrorBoundary lang={launcherLanguage} onClose={handleCloseSetup}>
            <Suspense fallback={null}>
              <ProfileWizardModal
                isOpen={showWizard}
                initialLanguage={launcherLanguage}
                initialCountry={launcherCountry}
                onClose={handleCloseSetup}
                onComplete={handleCompleteWizard}
              />
            </Suspense>
          </ModalChunkErrorBoundary>
        )}
        {showGuidedWizard && (
          <ModalChunkErrorBoundary lang={launcherLanguage} onClose={handleCloseSetup}>
            <Suspense fallback={null}>
              <GuidedOnboardingWizard
                isOpen={showGuidedWizard}
                initialLanguage={launcherLanguage}
                initialCountry={launcherCountry}
                onClose={handleCloseSetup}
                onComplete={handleCompleteWizard}
              />
            </Suspense>
          </ModalChunkErrorBoundary>
        )}
        <WorkspaceConfirmModal
          isOpen={pendingAction !== null}
          action={pendingAction}
          currentState={appState}
          lang={launcherLanguage}
          busy={confirmBusy}
          onDownloadBackup={() => {
            if (appState) downloadBackupForState(appState);
          }}
          onConfirm={() => void handleConfirmPendingAction()}
          onConfirmWithoutSave={() => void handleConfirmPendingAction(false)}
          onCancel={() => {
            if (!confirmBusy) setPendingAction(null);
          }}
        />
        <OfflineIndicator label={UI_COPY[launcherLanguage].actions.offlineMode} />
        <PWAUpdateBanner lang={launcherLanguage} />
      </>
    );
  }

  const {profile} = appState;
  const lang = profile.language;
  const copy = UI_COPY[lang];
  const activeCountry = getProfileCountryCode(profile);

  const handleChangeWorkspaceLanguage = (nextLang: LanguageCode) => {
    setLauncherLanguage(nextLang);
    saveLanguagePreference(nextLang);
    persistState({
      ...appState,
      profile: {
        ...profile,
        language: nextLang,
      },
    });
  };

  const handleChangeCountry = (nextCountry: CountryPresetCode) => {
    setLauncherCountry(nextCountry);
    const {profile: nextProfile, shouldPromptPayrollPreset} = applyCountrySelectionToProfile(
      profile,
      nextCountry,
      {applyPayrollPreset: false},
    );
    persistState({
      ...appState,
      profile: nextProfile,
    });
    if (shouldPromptPayrollPreset || nextCountry === 'CUSTOM') {
      setCountryBanner({countryCode: nextCountry, offerPayrollPreset: shouldPromptPayrollPreset});
    } else {
      setCountryBanner(null);
    }
  };

  const handleApplyCountryPayrollPreset = () => {
    if (!countryBanner) return;
    const {profile: nextProfile} = applyCountrySelectionToProfile(
      profile,
      countryBanner.countryCode,
      {applyPayrollPreset: true, customCurrency: profile.currency},
    );
    persistState({
      ...appState,
      profile: nextProfile,
    });
    setCountryBanner(null);
  };

  const handleCustomCurrencyChange = (nextCurrency: CurrencyCode) => {
    persistState({
      ...appState,
      profile: {
        ...profile,
        currency: nextCurrency,
      },
    });
  };

  const handleCustomAnnualChange = (nextCount: AnnualPaymentsCount) => {
    const nextPayroll = profile.payroll
      ? buildPayrollSettings(
          profile.payroll.inputMode === 'gross'
            ? profile.payroll.grossPerCycle
            : profile.payroll.netPerCycle,
          profile.payroll.inputMode,
          profile.payCycle,
          {
            ...profile.payroll,
            annualPaymentsCount: nextCount,
            includeThirteenthMonth: nextCount === 13,
          },
        ).settings
      : undefined;
    persistState({
      ...appState,
      profile: {
        ...profile,
        ...(nextPayroll ? {payroll: nextPayroll, incomePerCycle: nextPayroll.netPerCycle} : {}),
      },
    });
  };

  const handleUpdateProfile = (patch: Partial<AppState['profile']>) => {
    let nextPayroll = patch.payroll !== undefined ? patch.payroll : profile.payroll;
    const nextPayCycle = patch.payCycle ?? profile.payCycle;
    const nextIncome = patch.incomePerCycle ?? profile.incomePerCycle;
    if (
      patch.payroll === undefined &&
      profile.payroll &&
      (patch.incomePerCycle !== undefined || patch.payCycle !== undefined)
    ) {
      nextPayroll = buildPayrollSettings(nextIncome, 'net', nextPayCycle, profile.payroll).settings;
    }
    persistState({
      ...appState,
      profile: {
        ...profile,
        ...patch,
        ...(nextPayroll ? {payroll: nextPayroll} : {}),
      },
    });
  };

  const handleSetFloatingTutorVisible = (visible: boolean) => {
    handleUpdateProfile({showFloatingTutor: visible});
    if (floatingTutorToastTimerRef.current !== null) {
      clearTimeout(floatingTutorToastTimerRef.current);
      floatingTutorToastTimerRef.current = null;
    }
    if (!visible) {
      setFloatingTutorToast(true);
      floatingTutorToastTimerRef.current = setTimeout(() => {
        floatingTutorToastTimerRef.current = null;
        setFloatingTutorToast(false);
      }, 5000);
    } else {
      setFloatingTutorToast(false);
    }
  };

  const handleAskTutor = (prompt?: string) => {
    const text = prompt?.trim();
    setTutorQuestionPrefill(text ? {text, nonce: ++tutorPrefillNonceRef.current} : null);
    setShowTutorDrawer(true);
  };

  const handleSavePayroll = (update: PayrollModalSavePayload) => {
    const nextPreset = getCountryPayrollPreset(update.countryCode);
    setLauncherCountry(update.countryCode);
    setCountryBanner(null);
    persistState({
      ...appState,
      profile: {
        ...profile,
        countryCode: update.countryCode,
        region: nextPreset.region,
        currency: update.currency,
        payCycle: update.payCycle,
        incomePerCycle: update.payroll.netPerCycle,
        payroll: update.payroll,
      },
    });
  };

  const handleUpdateGigInputs = (patch: Partial<GigInputs>) => {
    persistState({
      ...appState,
      profile: {
        ...profile,
        gigInputs: {...profile.gigInputs, ...patch},
      },
    });
  };

  const handleToggleLaunchpadMission = (missionId: string) => {
    const exists = appState.completedMicroMissions.includes(missionId);
    const nextMissions = exists
      ? appState.completedMicroMissions.filter((id) => id !== missionId)
      : [...appState.completedMicroMissions, missionId];
    persistState({...appState, completedMicroMissions: nextMissions});
  };

  const handleSaveQuickLog = (tx: Transaction) => {
    clearTransactionUndo();
    const reconciliation = reconcileLinkedDebtPayment(appState.debts, undefined, tx);
    const queuedTransaction = reconciliation.transaction ?? tx;
    const stateWithReconciledDebt = {...appState, debts: reconciliation.debts};
    void (async () => {
      try {
        const updated = await storageRepository.queueOfflineTransaction(
          stateWithReconciledDebt,
          queuedTransaction,
        );
        setAppState(updated);
        setStorageAlert((prev) =>
          prev?.kind === 'save_failed' || prev?.kind === 'storage_unavailable' ? null : prev,
        );
      } catch (err) {
        const fallbackNext: AppState = {
          ...stateWithReconciledDebt,
          schemaVersion: 3,
          transactions: [queuedTransaction, ...stateWithReconciledDebt.transactions],
          lastUpdatedIso: new Date().toISOString(),
        };
        setAppState(fallbackNext);
        setStorageAlert({
          kind:
            err instanceof StoragePersistenceError && err.code === 'snapshot_failed'
              ? 'snapshot_failed'
              : 'save_failed',
          detail: err instanceof Error ? err.message : undefined,
          retryAction: 'save',
          pendingState: fallbackNext,
        });
      }
    })();
  };

  const handleImportCsv = (txs: Transaction[], detectedSubs: SubscriptionItem[]) => {
    const mergedSubs = [...appState.subscriptions];
    for (const ds of detectedSubs) {
      if (!mergedSubs.some((s) => s.name.toLowerCase() === ds.name.toLowerCase())) {
        mergedSubs.push(ds);
      }
    }
    persistState({
      ...appState,
      transactions: [...txs, ...appState.transactions],
      subscriptions: mergedSubs,
    });
  };

  const handleUpsertEnvelope = (category: TransactionCategory, monthlyLimit: number) => {
    persistState({
      ...appState,
      envelopes: [
        ...(appState.envelopes ?? []).filter((envelope) => envelope.category !== category),
        {category, monthlyLimit},
      ],
    });
  };

  const handleRemoveEnvelope = (category: TransactionCategory) => {
    persistState({
      ...appState,
      envelopes: (appState.envelopes ?? []).filter((envelope) => envelope.category !== category),
    });
  };

  const handleAddSavingsGoal = (goal: SavingsGoal) => {
    persistState({...appState, savingsGoals: [...(appState.savingsGoals ?? []), goal]});
  };

  const handleCreateSavingsGoalFromTutor = (title: string, targetAmount: number) => {
    handleAddSavingsGoal({
      id: crypto.randomUUID(),
      title,
      targetAmount,
      currentAmount: 0,
    });
  };

  const handleUpdateSavingsGoalAmount = (id: string, currentAmount: number) => {
    persistState({
      ...appState,
      savingsGoals: (appState.savingsGoals ?? []).map((goal) =>
        goal.id === id ? {...goal, currentAmount} : goal,
      ),
    });
  };

  const handleDeleteSavingsGoal = (id: string) => {
    persistState({
      ...appState,
      savingsGoals: (appState.savingsGoals ?? []).filter((goal) => goal.id !== id),
    });
  };

  const handleConfirmRecurringCandidate = (candidate: RecurringCandidate) => {
    const normalizedName = candidate.description.trim().toLowerCase().replace(/\s+/g, ' ');
    const alreadyTracked = appState.subscriptions.some(
      (subscription) =>
        subscription.name.trim().toLowerCase().replace(/\s+/g, ' ') === normalizedName,
    );
    const subscriptionCategory =
      categorizeMerchant(candidate.description, candidate.estimatedMonthlyAmount, profile.currency)
        .subCategory ?? 'streaming';
    const dismissedRecurringKeys = Array.from(
      new Set([...(appState.dismissedRecurringKeys ?? []), candidate.key]),
    );

    persistState({
      ...appState,
      subscriptions: alreadyTracked
        ? appState.subscriptions
        : [
            ...appState.subscriptions,
            {
              id: crypto.randomUUID(),
              name: candidate.description,
              monthlyCost: candidate.estimatedMonthlyAmount,
              category: subscriptionCategory,
              activeInRotation: true,
            },
          ],
      dismissedRecurringKeys,
    });
  };

  const handleDismissRecurringCandidate = (key: string) => {
    const dismissedRecurringKeys = appState.dismissedRecurringKeys ?? [];
    if (dismissedRecurringKeys.some((dismissedKey) => dismissedKey.toLowerCase() === key.toLowerCase())) {
      return;
    }
    persistState({
      ...appState,
      dismissedRecurringKeys: [...dismissedRecurringKeys, key],
    });
  };

  const handleEditTx = (updatedTransaction: Transaction) => {
    const previousTransaction = appState.transactions.find(
      (transaction) => transaction.id === updatedTransaction.id,
    );
    if (!previousTransaction) return;

    const reconciliation = reconcileLinkedDebtPayment(
      appState.debts,
      previousTransaction,
      updatedTransaction,
    );
    const transaction = reconciliation.transaction ?? updatedTransaction;
    const nextState: AppState = {
      ...appState,
      transactions: appState.transactions.map((item) =>
        item.id === transaction.id ? transaction : item,
      ),
      debts: reconciliation.debts,
    };
    persistState(nextState);
    showTransactionUndo(appState, 'edited');
  };

  const handleDeleteTx = (id: string) => {
    const previousTransaction = appState.transactions.find((transaction) => transaction.id === id);
    if (!previousTransaction) return;
    const reconciliation = reconcileLinkedDebtPayment(appState.debts, previousTransaction);
    const nextState: AppState = {
      ...appState,
      transactions: appState.transactions.filter((transaction) => transaction.id !== id),
      debts: reconciliation.debts,
    };
    persistState(nextState);
    showTransactionUndo(appState, 'deleted');
  };

  const handleUndoTransactionChange = () => {
    if (!transactionUndo) return;
    const previous = transactionUndo;
    clearTransactionUndo();
    persistState({
      ...appState,
      transactions: previous.transactions,
      debts: previous.debts,
    });
  };

  const handleToggleSubRotation = (id: string) => {
    persistState({
      ...appState,
      subscriptions: appState.subscriptions.map((s) =>
        s.id === id ? {...s, activeInRotation: !s.activeInRotation} : s,
      ),
    });
  };

  const handleDeleteSubscription = (id: string) => {
    persistState({
      ...appState,
      subscriptions: appState.subscriptions.filter((s) => s.id !== id),
    });
  };

  const handleAddDebt = (debt: DebtAccount) => {
    persistState({...appState, debts: [...appState.debts, debt]});
  };

  const handleApplyGuidedPlan = (answers: GuidedPlanAnswers) => {
    persistState(applyGuidedPlanToState(appState, answers));
  };

  const handleDeleteDebt = (id: string) => {
    persistState({
      ...appState,
      debts: appState.debts.filter((d) => d.id !== id),
    });
  };

  const handleToggleChallengeStep = (challengeId: string, stepIndex: number) => {
    const challenge = CHALLENGES_CATALOG.find((item) => item.id === challengeId);
    if (!challenge) return;
    const currentChecks = getChallengeStepChecks(
      challenge,
      appState.challengeChecklists,
      appState.challengeProgress,
    );
    if (stepIndex < 0 || stepIndex >= currentChecks.length) return;
    const nextChecks = currentChecks.map((checked, index) =>
      index === stepIndex ? !checked : checked,
    );
    const completedCount = nextChecks.filter(Boolean).length;
    persistState({
      ...appState,
      challengeChecklists: {
        ...(appState.challengeChecklists ?? {}),
        [challengeId]: nextChecks,
      },
      challengeProgress: {
        ...appState.challengeProgress,
        [challengeId]: completedCount,
      },
    });
  };

  const handleExportJson = () => {
    downloadBackupForState(appState);
  };

  const handleClearSnapshots = async (): Promise<boolean> => {
    try {
      await storageRepository.clearSnapshots();
      await refreshSnapshots();
      return true;
    } catch (err) {
      setStorageAlert({
        kind: err instanceof StoragePersistenceError ? err.code : 'snapshot_failed',
        detail: err instanceof Error ? err.message : undefined,
      });
      return false;
    }
  };

  const handleOpenGlossaryFromDrawer = () => {
    setShowTutorDrawer(false);
    setTutorQuestionPrefill(null);
    setActiveTab('learn');
  };

  const handleOpenPrivacyFromDrawer = () => {
    setShowTutorDrawer(false);
    setTutorQuestionPrefill(null);
    setActiveTab('privacy');
    if (typeof window !== 'undefined') {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  };

  const primaryNavItems: {id: WorkspaceTab; label: string; icon: React.ReactNode}[] = [
    {id: 'overview', label: copy.nav.overview, icon: <LayoutDashboard className="h-4 w-4" />},
    {id: 'ledger', label: copy.nav.ledger, icon: <ReceiptText className="h-4 w-4" />},
    {id: 'simulator', label: copy.nav.simulator, icon: <LineChart className="h-4 w-4" />},
    {id: 'teacher', label: copy.nav.teacher, icon: <MessageSquareText className="h-4 w-4" />},
  ];

  const workspaceTabLabels: Record<WorkspaceTab, string> = {
    overview: copy.nav.overview,
    ledger: copy.nav.ledger,
    simulator: copy.nav.simulator,
    teacher: copy.nav.teacher,
    learn: copy.nav.learn,
    hub: copy.nav.hub,
    about: copy.nav.about,
    privacy: copy.nav.privacy,
    profile: copy.nav.profile,
  };

  type SettingsSection = 'profile' | 'privacy' | 'about';
  const settingsSections: SettingsSection[] = ['profile', 'privacy', 'about'];
  const settingsSectionLabels: Record<SettingsSection, string> = {
    profile: lang === 'es' ? 'Perfil' : 'Profile',
    privacy: lang === 'es' ? 'Privacidad' : 'Privacy',
    about: lang === 'es' ? 'Acerca de' : 'About & plans',
  };
  const isSettingsArea =
    activeTab === 'profile' || activeTab === 'privacy' || activeTab === 'about';

  const handleSettingsTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: SettingsSection,
  ) => {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    const currentIndex = settingsSections.indexOf(current);
    const next =
      settingsSections[(currentIndex + direction + settingsSections.length) % settingsSections.length];
    setActiveTab(next);
    document.getElementById(`settings-tab-${next}`)?.focus();
  };

  const hasBlockingModal =
    showTour ||
    showQuickLog ||
    showWizard ||
    showGuidedWizard ||
    showPayrollModal ||
    pendingAction !== null;

  return (
    <>
    <div
      id="app-content"
      className="relative min-h-screen min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[var(--bg-surface)] focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-[var(--text-primary)] focus:shadow-lg"
      >
        {lang === 'es' ? 'Ir al contenido' : 'Skip to main content'}
      </a>
      <div
        aria-hidden="true"
        className="fm-canvas-atmosphere pointer-events-none fixed inset-0 z-0"
      />
      <div className="relative z-10 mx-auto flex min-h-screen min-h-[100dvh] max-w-[1440px]">
        {/* Desktop Left Rail */}
        <aside className="hidden w-60 shrink-0 flex-col justify-between gap-4 overflow-y-auto overscroll-contain border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 md:sticky md:top-0 md:flex md:h-screen md:max-h-screen">
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleReturnToLauncher}
              className="inline-flex w-full items-center rounded-xl py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
            >
              <FinMentorLockup
                variant="bare"
                iconSize={42}
                wordmarkClassName="text-[20px] leading-none"
              />
            </button>

            <nav
              aria-label={lang === 'es' ? 'Navegación principal' : 'Main navigation'}
              className="mt-6 space-y-1.5"
            >
              {primaryNavItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] ${
                      active
                        ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]'
                        : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleStartGuided}
              className="mt-3 flex min-h-[42px] w-full items-center justify-start gap-3 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
            >
              <Compass className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span className="truncate">{copy.setup.guidedSetup}</span>
            </button>
          </div>

          <div className="shrink-0 space-y-3 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-current={isSettingsArea ? 'page' : undefined}
              aria-label={
                lang === 'es'
                  ? `Ajustes de ${getProfileDisplayName(profile, lang)}`
                  : `Settings for ${getProfileDisplayName(profile, lang)}`
              }
              className={`fm-gradient-border flex w-full min-w-0 items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] ${
                isSettingsArea
                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/45'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-emerald)]'
              }`}
            >
              <ProfileAvatar
                name={getProfileDisplayName(profile, lang)}
                avatarDataUrl={profile.avatarDataUrl}
                size="sm"
                alt={getProfileDisplayName(profile, lang)}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {getProfileDisplayName(profile, lang)}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {getRoleDisplayLabel(profile, lang)}
                </p>
              </div>
              <Settings className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleReturnToLauncher}
              className="fm-btn-secondary fm-gradient-border flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
            >
              <Users className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span className="truncate">{copy.actions.switchPersona}</span>
            </button>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">{copy.disclaimer}</p>
          </div>
        </aside>

        {/* Main Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact top bar: app mark on mobile and active page title on desktop. */}
          <div className="fm-safe-top sticky top-0 z-30 bg-[var(--bg-canvas)] px-3 pt-2 pb-2 sm:px-6">
            <header className="pointer-events-auto flex h-14 items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 shadow-sm backdrop-blur-md sm:gap-3 sm:px-4">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="inline-flex min-w-0 items-center rounded-xl py-1 text-left md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
                  aria-label={lang === 'es' ? 'Ir a Mi plan' : 'Go to My plan'}
                >
                  <FinMentorLockup
                    variant="bare"
                    iconSize={34}
                  />
                </button>
                <span className="hidden truncate font-display text-base font-bold tracking-tight md:inline">
                  {workspaceTabLabels[activeTab]}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <NotificationBell
                  state={appState}
                  onUpdateSettings={(notificationSettings) => handleUpdateProfile({notificationSettings})}
                  onNavigate={setActiveTab}
                  onAskTutor={handleAskTutor}
                />

                <div className="hidden md:block">
                  <PWAInstallButton
                    label={copy.actions.installApp}
                    lang={lang}
                    variant="header"
                    alwaysShow
                  />
                </div>

                <div className="relative hidden md:block" ref={desktopProfileMenuRef}>
                  <button
                    ref={desktopProfileTriggerRef}
                    type="button"
                    onClick={() => setShowDesktopProfileMenu((open) => !open)}
                    aria-label={lang === 'es' ? 'Abrir opciones de perfil' : 'Open profile options'}
                    aria-expanded={showDesktopProfileMenu}
                    aria-controls="desktop-profile-menu"
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-full p-[2px] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${showDesktopProfileMenu ? "bg-gradient-to-tr from-[#56D4C3] via-[#7AD692] to-[#FF8176]" : "hover:bg-gradient-to-tr hover:from-[#56D4C3] hover:via-[#7AD692] hover:to-[#FF8176]"}`}
                  >
                    <ProfileAvatar
                      name={getProfileDisplayName(profile, lang)}
                      avatarDataUrl={profile.avatarDataUrl}
                      size="sm"
                      alt={getProfileDisplayName(profile, lang)}
                    />
                  </button>

                  {showDesktopProfileMenu && (
                    <div
                      id="desktop-profile-menu"
                      role="region"
                      aria-label={lang === 'es' ? 'Opciones rápidas' : 'Quick options'}
                      className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-xl"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('profile');
                          setShowDesktopProfileMenu(false);
                        }}
                        className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-[var(--bg-canvas)]"
                      >
                        <ProfileAvatar
                          name={getProfileDisplayName(profile, lang)}
                          avatarDataUrl={profile.avatarDataUrl}
                          size="sm"
                          alt={getProfileDisplayName(profile, lang)}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-[var(--text-primary)]">
                            {lang === 'es' ? 'Ajustes y perfil' : 'Settings and profile'}
                          </span>
                          <span className="block truncate text-[11px] text-[var(--text-secondary)]">
                            {getRoleDisplayLabel(profile, lang)}
                          </span>
                        </span>
                      </button>

                      <div className="mt-2 border-t border-[var(--border-hairline)] pt-2">
                        <p className="px-2 text-[11px] font-semibold text-[var(--text-secondary)]">
                          {copy.actions.languageGroupLabel}
                        </p>
                        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
                          {(['es', 'en'] as const).map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => handleChangeWorkspaceLanguage(code)}
                              aria-pressed={lang === code}
                              className={`min-h-[32px] rounded-lg text-xs font-semibold transition-colors ${lang === code ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)] shadow-sm' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'}`}
                            >
                              {code.toUpperCase()}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsDark((dark) => !dark)}
                        className="mt-2 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                      >
                        {isDark ? <Sun className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" /> : <Moon className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />}
                        {isDark
                          ? lang === 'es' ? 'Claro' : 'Light'
                          : lang === 'es' ? 'Oscuro' : 'Dark'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDesktopProfileMenu(false);
                          setShowTour(true);
                        }}
                        className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                      >
                        <HelpCircle className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                        {copy.actions.tour}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('privacy');
                          setShowDesktopProfileMenu(false);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                      >
                        <Shield className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                        {copy.nav.privacy}
                      </button>
                      <div className="mt-1">
                        <PWAInstallButton
                          label={lang === 'es' ? 'Instalar app' : 'Install app'}
                          lang={lang}
                          variant="menu"
                          alwaysShow
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDesktopProfileMenu(false);
                          handleReturnToLauncher();
                        }}
                        className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                      >
                        <Users className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                        {lang === 'es' ? 'Cambiar de espacio' : 'Switch workspace'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDesktopProfileMenu(false);
                          navigateTo('/landing');
                        }}
                        className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                      >
                        <ExternalLink className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                        {lang === 'es' ? 'Página pública' : 'Public site'}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowMobileMenu(true)}
                  aria-label={lang === 'es' ? 'Abrir opciones de perfil' : 'Open profile options'}
                  aria-expanded={showMobileMenu}
                  aria-controls="mobile-profile-menu"
                  aria-haspopup="dialog"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-transparent hover:border-[var(--border-control)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] md:hidden"
                >
                  <ProfileAvatar
                    name={getProfileDisplayName(profile, lang)}
                    avatarDataUrl={profile.avatarDataUrl}
                    size="sm"
                    alt={getProfileDisplayName(profile, lang)}
                  />
                </button>
              </div>
          </header>
          </div>

          {/* Mobile Menu Drawer */}
          {showMobileMenu && createPortal((
            <div
              ref={mobileMenuDialogRef}
              id="mobile-profile-menu"
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 md:hidden"
              role="dialog"
              aria-modal="true"
              aria-label={lang === 'es' ? 'Menú de FinMentor' : 'FinMentor menu'}
            >
              <div className="max-h-[90dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl pb-safe">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                  <FinMentorLockup
                    variant="bare"
                    iconSize={38}
                    interactive={false}
                    pulseDot={false}
                    wordmarkClassName="text-[20px] leading-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMobileMenu(false)}
                    aria-label={lang === 'es' ? 'Cerrar menú' : 'Close menu'}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setShowMobileMenu(false);
                  }}
                  className="fm-gradient-border mt-3 flex w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ProfileAvatar
                      name={getProfileDisplayName(profile, lang)}
                      avatarDataUrl={profile.avatarDataUrl}
                      size="md"
                      alt={getProfileDisplayName(profile, lang)}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {getProfileDisplayName(profile, lang)}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-secondary)]">
                        {getRoleDisplayLabel(profile, lang)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[var(--accent-emerald)]">
                    {lang === 'es' ? 'Ajustes' : 'Settings'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    handleStartGuided();
                  }}
                  className="mt-2 flex min-h-[44px] w-full items-center justify-start gap-3 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <Compass className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{copy.setup.guidedSetup}</span>
                </button>

                <div className="mt-4 space-y-4">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {copy.actions.languageGroupLabel}
                    </p>
                    <div role="group" aria-label={copy.actions.languageGroupLabel} className="mt-1.5 grid grid-cols-2 gap-2">
                      {(['es', 'en'] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleChangeWorkspaceLanguage(code)}
                          aria-pressed={lang === code}
                          className={`min-h-[40px] rounded-xl border text-xs font-semibold ${lang === code ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]' : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'}`}
                        >
                          {code.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label
                      htmlFor="mobile-ws-region"
                      className="block min-w-0 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {copy.actions.countryLabel}
                      <select
                        id="mobile-ws-region"
                        value={activeCountry}
                        onChange={(e) => handleChangeCountry(e.target.value as CountryPresetCode)}
                        className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs font-medium"
                      >
                        {COUNTRY_PRESET_ORDER.map((code) => {
                          const item = COUNTRY_PAYROLL_PRESETS[code];
                          return (
                            <option key={code} value={code}>
                              {item.shortLabel[lang]}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    <label htmlFor="mobile-ws-currency" className="block min-w-0 text-xs font-medium text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Moneda' : 'Currency'}
                      <select
                        id="mobile-ws-currency"
                        value={profile.currency}
                        onChange={(event) => handleUpdateProfile({currency: event.target.value as CurrencyCode})}
                        className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs font-medium"
                      >
                        {SUPPORTED_CURRENCIES.map((option) => (
                          <option key={option.code} value={option.code}>{option.code}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDark((d) => !d);
                      }}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold"
                    >
                      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                      <span>
                        {isDark
                          ? lang === 'es'
                            ? 'Modo claro'
                            : 'Light mode'
                          : lang === 'es'
                            ? 'Modo oscuro'
                            : 'Dark mode'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileMenu(false);
                        setShowTour(true);
                      }}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold"
                    >
                      <HelpCircle className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                      <span>{copy.actions.tour}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        {id: 'learn', label: copy.nav.learn},
                        {id: 'hub', label: copy.nav.hub},
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(sub.id);
                          setShowMobileMenu(false);
                        }}
                        aria-current={activeTab === sub.id ? 'page' : undefined}
                        className={`min-h-[40px] rounded-xl px-2 text-xs font-semibold ${
                          activeTab === sub.id
                            ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileMenu(false);
                        handleReturnToLauncher();
                      }}
                      className="fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold"
                    >
                      <Users className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                      <span>{lang === 'es' ? 'Cambiar de espacio' : 'Switch workspace'}</span>
                    </button>
                    <PWAInstallButton
                      label={copy.actions.installApp}
                      lang={lang}
                      variant="menu"
                      alwaysShow
                    />
                  </div>
                </div>
              </div>
            </div>
          ), document.body)}

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 sm:p-6 md:pb-10"
          >
            <StorageAlertBanner
              alert={storageAlert}
              lang={lang}
              canDownloadBackup
              onRetry={handleRetryStorageAlert}
              onDownloadBackup={handleExportJson}
              onDismiss={() => setStorageAlert(null)}
            />
            {countryBanner && (
              <div
                role="status"
                className="mb-4 flex flex-col gap-3 rounded-2xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)]/50 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {countryBanner.countryCode === 'CUSTOM'
                      ? lang === 'es'
                        ? 'País personalizado activo'
                        : 'Custom country template active'
                      : lang === 'es'
                        ? `Cambiaste a ${getCountryPayrollPreset(countryBanner.countryCode).countryLabel.es} (${profile.currency})`
                        : `Switched to ${getCountryPayrollPreset(countryBanner.countryCode).countryLabel.en} (${profile.currency})`}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {countryBanner.offerPayrollPreset
                      ? lang === 'es'
                        ? 'Tu idioma y tus deducciones personalizadas siguen intactos. ¿Quieres aplicar las tasas referenciales de este país (conservando tus descuentos personales)?'
                        : 'Your language and custom deductions stayed intact. Would you like to apply this country’s starter reference rates (keeping your personal extra deductions)?'
                      : lang === 'es'
                        ? 'Elige tu moneda local y, si lo deseas, ajusta tus pagas al año y deducciones.'
                        : 'Choose your local currency and adjust your annual payments or deductions whenever you like.'}
                  </p>
                  {countryBanner.countryCode === 'CUSTOM' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label htmlFor="banner-currency" className="sr-only">
                        {lang === 'es' ? 'Moneda' : 'Currency'}
                      </label>
                      <select
                        id="banner-currency"
                        value={profile.currency}
                        onChange={(e) => handleCustomCurrencyChange(e.target.value as CurrencyCode)}
                        className="min-h-[34px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs font-medium"
                      >
                        {SUPPORTED_CURRENCIES.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label[lang]}
                          </option>
                        ))}
                      </select>
                      {profile.payroll && (
                        <select
                          aria-label={lang === 'es' ? 'Pagas al año' : 'Annual payments'}
                          value={getEffectiveAnnualPayments(profile.payroll)}
                          onChange={(e) =>
                            handleCustomAnnualChange(Number(e.target.value) as AnnualPaymentsCount)
                          }
                          className="min-h-[34px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs font-medium"
                        >
                          <option value={12}>{lang === 'es' ? '12 pagas/año' : '12 pays/yr'}</option>
                          <option value={13}>{lang === 'es' ? '13 pagas/año' : '13 pays/yr'}</option>
                          <option value={14}>{lang === 'es' ? '14 pagas/año' : '14 pays/yr'}</option>
                        </select>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {countryBanner.offerPayrollPreset ? (
                    <>
                      <button
                        type="button"
                        onClick={handleApplyCountryPayrollPreset}
                        className="min-h-[36px] rounded-lg bg-[var(--btn-primary-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]"
                      >
                        {lang === 'es'
                          ? `Aplicar plantilla de ${getCountryPayrollPreset(countryBanner.countryCode).shortLabel.es}`
                          : `Apply ${getCountryPayrollPreset(countryBanner.countryCode).shortLabel.en} preset`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCountryBanner(null)}
                        className="fm-btn-secondary min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium"
                      >
                        {lang === 'es' ? 'Mantener mis deducciones' : 'Keep my deductions'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCountryBanner(null);
                          setShowPayrollModal(true);
                        }}
                        className="min-h-[36px] rounded-lg bg-[var(--btn-primary-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]"
                      >
                        {lang === 'es' ? 'Configurar salario' : 'Set up salary'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCountryBanner(null)}
                        className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        {lang === 'es' ? 'Cerrar' : 'Dismiss'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            {isSettingsArea && (
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="tablist"
                  aria-label={lang === 'es' ? 'Secciones de ajustes' : 'Settings sections'}
                  className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 sm:w-auto sm:min-w-[22rem]"
                >
                  {settingsSections.map((section) => {
                    const selected = activeTab === section;
                    return (
                      <button
                        key={section}
                        id={`settings-tab-${section}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls="settings-panel"
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setActiveTab(section)}
                        onKeyDown={(event) => handleSettingsTabKeyDown(event, section)}
                        className={`min-h-[42px] min-w-0 rounded-lg px-2 text-xs font-semibold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
                          selected
                            ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)] shadow-sm'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {settingsSectionLabels[section]}
                      </button>
                    );
                  })}
                </div>
                <a
                  href="/landing"
                  onClick={(event) => handleClientLinkClick(event, '/landing')}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 self-start rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] sm:self-auto"
                >
                  <span>{lang === 'es' ? 'Página pública' : 'Public overview'}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
            <ChunkErrorBoundary key={activeTab} lang={lang}>
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                {activeTab === 'overview' && (
                  <OverviewView
                    state={appState}
                    onUpdateProfile={handleUpdateProfile}
                    onUpdateGigInputs={handleUpdateGigInputs}
                    onToggleLaunchpadMission={handleToggleLaunchpadMission}
                    onOpenQuickLog={() => setShowQuickLog(true)}
                    onOpenPayroll={() => setShowPayrollModal(true)}
                    onOpenTutor={() => setShowTutorDrawer(true)}
                    onOpenTour={() => setShowTour(true)}
                    onNavigate={setActiveTab}
                    onUpsertEnvelope={handleUpsertEnvelope}
                    onRemoveEnvelope={handleRemoveEnvelope}
                    onAddSavingsGoal={handleAddSavingsGoal}
                    onUpdateSavingsGoalAmount={handleUpdateSavingsGoalAmount}
                    onDeleteSavingsGoal={handleDeleteSavingsGoal}
                  />
                )}

                {activeTab === 'ledger' && (
                  <LedgerCsvView
                    state={appState}
                    onImportTransactions={handleImportCsv}
                    onDeleteTransaction={handleDeleteTx}
                    onEditTransaction={handleEditTx}
                    onToggleSubscriptionRotation={handleToggleSubRotation}
                    onDeleteSubscription={handleDeleteSubscription}
                    onConfirmRecurringCandidate={handleConfirmRecurringCandidate}
                    onDismissRecurringCandidate={handleDismissRecurringCandidate}
                    debts={appState.debts}
                    onOpenQuickLog={() => setShowQuickLog(true)}
                  />
                )}

                {activeTab === 'simulator' && (
                  <SimulatorEmpowermentView
                    state={appState}
                    onAddDebt={handleAddDebt}
                    onDeleteDebt={handleDeleteDebt}
                    onNavigate={setActiveTab}
                    onAskTutor={handleAskTutor}
                  />
                )}

                {activeTab === 'teacher' && (
                  <TeacherView
                    state={appState}
                    exchanges={tutorSession.session.exchanges}
                    activeMode={tutorSession.session.activeMode}
                    prefilledQuestion={tutorQuestionPrefill}
                    notes={tutorSession.session.notes}
                    notesError={tutorSession.notesError}
                    onClearNotesError={tutorSession.clearNotesError}
                    onSetActiveMode={tutorSession.setActiveMode}
                    onAddExchange={tutorSession.addExchange}
                    onClearHistory={tutorSession.clearHistory}
                    onSaveNote={tutorSession.saveNote}
                    onDeleteNote={tutorSession.deleteNote}
                    onCreateSavingsGoal={handleCreateSavingsGoalFromTutor}
                    onApplyGuidedPlan={handleApplyGuidedPlan}
                    onNavigateOverview={() => setActiveTab('overview')}
                    onNavigatePrivacy={() => setActiveTab('privacy')}
                    onNavigateLearn={() => setActiveTab('learn')}
                    onNavigateSimulator={() => setActiveTab('simulator')}
                    showFloatingTutor={profile.showFloatingTutor !== false}
                    onSetFloatingTutorVisible={handleSetFloatingTutorVisible}
                  />
                )}

                {activeTab === 'learn' && (
                  <LearnView
                    state={appState}
                    onAskTutor={handleAskTutor}
                  />
                )}

                {activeTab === 'hub' && (
                  <ChallengesHubView
                    state={appState}
                    onToggleChallengeStep={handleToggleChallengeStep}
                    onNavigate={setActiveTab}
                  />
                )}

                {isSettingsArea && (
                  <div
                    id="settings-panel"
                    role="tabpanel"
                    aria-labelledby={`settings-tab-${activeTab}`}
                    className="min-w-0"
                  >
                    {activeTab === 'about' && (
                      <AboutMissionView
                        lang={lang}
                        onRestartTour={() => setShowTour(true)}
                      />
                    )}

                    {activeTab === 'privacy' && (
                      <PrivacyVaultView
                        state={appState}
                        snapshots={snapshots}
                        snapshotsLoading={snapshotsLoading}
                        restoreNotice={restoreNotice}
                        onClearRestoreNotice={() => setRestoreNotice(null)}
                        onToggleLocalOnly={() =>
                          handleUpdateProfile({
                            privacySettings: {
                              ...profile.privacySettings,
                              localOnly: !profile.privacySettings.localOnly,
                            },
                          })
                        }
                        onToggleAiEnabled={() =>
                          handleUpdateProfile({
                            privacySettings: {
                              ...profile.privacySettings,
                              aiEnabled: !profile.privacySettings.aiEnabled,
                            },
                          })
                        }
                        onExportJson={handleExportJson}
                        onRequestRestoreBackup={(nextState, exportedAt) => {
                          setRestoreNotice(null);
                          setPendingAction({kind: 'restore_json', nextState, exportedAt});
                        }}
                        onRequestRestoreSnapshot={(snapshot) => {
                          setRestoreNotice(null);
                          setPendingAction({kind: 'restore_snapshot', snapshot});
                        }}
                        onClearSnapshots={handleClearSnapshots}
                        onWipeAllData={() => {
                          void handleWipeAllData();
                        }}
                      />
                    )}

                    {activeTab === 'profile' && (
                      <ProfileView
                        state={appState}
                        onUpdateProfile={handleUpdateProfile}
                        onChangeCountry={handleChangeCountry}
                        onOpenPayroll={() => setShowPayrollModal(true)}
                        onOpenQuickLog={() => setShowQuickLog(true)}
                        onOpenTour={() => setShowTour(true)}
                        onSwitchPersona={handleReturnToLauncher}
                        onNavigate={setActiveTab}
                        showFloatingTutor={profile.showFloatingTutor !== false}
                        onSetFloatingTutorVisible={handleSetFloatingTutorVisible}
                        hasGuidedSetupDraft={hasSetupDraft('guided')}
                        onResumeManualSetup={() => {
                          setShowGuidedWizard(false);
                          setShowWizard(true);
                        }}
                        onResumeGuidedSetup={() => {
                          setShowWizard(false);
                          setShowGuidedWizard(true);
                        }}
                        isDark={isDark}
                        onToggleTheme={() => setIsDark((dark) => !dark)}
                        onChangeLanguage={handleChangeWorkspaceLanguage}
                      />
                    )}
                  </div>
                )}
              </Suspense>
            </ChunkErrorBoundary>

            <footer className="mt-8 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-muted)] md:hidden">
              {copy.disclaimer}
            </footer>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label={lang === 'es' ? 'Navegación móvil' : 'Mobile navigation'}
        className="fixed bottom-0 left-0 right-0 z-40 grid min-h-[56px] grid-cols-5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        {[
          {id: 'overview' as const, label: lang === 'es' ? 'Plan' : 'Plan', icon: <LayoutDashboard className="h-4 w-4" />},
          {id: 'ledger' as const, label: lang === 'es' ? 'Gastos' : 'Activity', icon: <ReceiptText className="h-4 w-4" />},
          {id: 'simulator' as const, label: lang === 'es' ? 'Simular' : 'Sim', icon: <LineChart className="h-4 w-4" />},
          {id: 'teacher' as const, label: lang === 'es' ? 'Tutor' : 'Tutor', icon: <MessageSquareText className="h-4 w-4" />},
          {id: 'profile' as const, label: lang === 'es' ? 'Ajustes' : 'Settings', icon: <Settings className="h-4 w-4" />},
        ].map((tab) => {
          const active = tab.id === 'profile' ? isSettingsArea : activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center text-[10px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
                active ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <span aria-hidden="true">{tab.icon}</span>
              <span className="max-w-full truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>

      {showTour && (
        <ModalChunkErrorBoundary lang={lang} onClose={() => setShowTour(false)}>
          <Suspense fallback={null}>
            <AppTourModal
              isOpen={showTour}
              lang={lang}
              onClose={() => {
                setShowTour(false);
                if (!profile.tourCompleted) {
                  handleUpdateProfile({tourCompleted: true});
                }
              }}
            />
          </Suspense>
        </ModalChunkErrorBoundary>
      )}

      {showQuickLog && (
        <ModalChunkErrorBoundary lang={lang} onClose={() => setShowQuickLog(false)}>
          <Suspense fallback={null}>
            <QuickLogSheet
              isOpen={showQuickLog}
              lang={lang}
              currency={profile.currency}
              profileMode={profile.mode}
              debts={appState.debts}
              onClose={() => setShowQuickLog(false)}
              onSave={handleSaveQuickLog}
            />
          </Suspense>
        </ModalChunkErrorBoundary>
      )}

      {transactionUndo && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="fixed bottom-4 left-3 right-3 z-[70] mx-auto flex max-w-xl items-center justify-between gap-3 rounded-xl border border-[var(--accent-emerald)]/50 bg-[var(--bg-surface)] px-4 py-3 pb-safe text-sm text-[var(--text-primary)] shadow-2xl"
        >
          <p className="min-w-0 flex-1 text-xs font-medium">
            {lang === 'es'
              ? transactionUndo.action === 'edited'
                ? 'Movimiento editado.'
                : 'Movimiento eliminado.'
              : transactionUndo.action === 'edited'
                ? 'Transaction edited.'
                : 'Transaction deleted.'}
          </p>
          <button
            type="button"
            onClick={handleUndoTransactionChange}
            className="inline-flex min-h-[40px] shrink-0 items-center rounded-lg bg-[var(--accent-emerald)] px-3 py-2 text-xs font-bold text-white hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            {lang === 'es' ? 'Deshacer' : 'Undo'}
          </button>
          <button
            type="button"
            onClick={clearTransactionUndo}
            aria-label={lang === 'es' ? 'Cerrar aviso' : 'Dismiss notification'}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {floatingTutorToast && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="fixed bottom-20 left-3 right-3 z-[70] mx-auto flex max-w-xl items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 pb-safe text-sm text-[var(--text-primary)] shadow-2xl md:bottom-4"
        >
          <p className="min-w-0 flex-1 text-xs font-medium">{copy.floatingTutor.hiddenToast}</p>
          <button
            type="button"
            onClick={() => handleSetFloatingTutorVisible(true)}
            className="inline-flex min-h-[40px] shrink-0 items-center rounded-lg bg-[var(--accent-emerald)] px-3 py-2 text-xs font-bold text-[var(--btn-primary-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            {copy.floatingTutor.undo}
          </button>
        </div>
      )}

      {showPayrollModal && (
        <ModalChunkErrorBoundary lang={lang} onClose={() => setShowPayrollModal(false)}>
          <Suspense fallback={null}>
            <PayrollModal
              isOpen={showPayrollModal}
              profile={profile}
              onClose={() => setShowPayrollModal(false)}
              onSave={handleSavePayroll}
            />
          </Suspense>
        </ModalChunkErrorBoundary>
      )}

      {showWizard && (
        <ModalChunkErrorBoundary lang={lang} onClose={handleCloseSetup}>
          <Suspense fallback={null}>
            <ProfileWizardModal
              isOpen={showWizard}
              initialLanguage={lang}
              initialCountry={getProfileCountryCode(profile)}
              onClose={handleCloseSetup}
              onComplete={handleCompleteWizard}
            />
          </Suspense>
        </ModalChunkErrorBoundary>
      )}

      {showGuidedWizard && (
        <ModalChunkErrorBoundary lang={lang} onClose={handleCloseSetup}>
          <Suspense fallback={null}>
            <GuidedOnboardingWizard
              isOpen={showGuidedWizard}
              initialLanguage={lang}
              initialCountry={getProfileCountryCode(profile)}
              onClose={handleCloseSetup}
              onComplete={handleCompleteWizard}
            />
          </Suspense>
        </ModalChunkErrorBoundary>
      )}

      <WorkspaceConfirmModal
        isOpen={pendingAction !== null}
        action={pendingAction}
        currentState={appState}
        lang={lang}
        busy={confirmBusy}
        onDownloadBackup={handleExportJson}
        onConfirm={() => void handleConfirmPendingAction()}
        onConfirmWithoutSave={() => void handleConfirmPendingAction(false)}
        onCancel={() => {
          if (!confirmBusy) setPendingAction(null);
        }}
      />

      <TutorDrawer
        state={appState}
        activeTab={activeTab}
        isOpen={showTutorDrawer && !hasBlockingModal}
        hideTrigger={hasBlockingModal}
        prefilledQuestion={tutorQuestionPrefill}
        exchanges={tutorSession.session.exchanges}
        activeMode={tutorSession.session.activeMode}
        onSetActiveMode={tutorSession.setActiveMode}
        onAddExchange={tutorSession.addExchange}
        onClearHistory={tutorSession.clearHistory}
        floatingTutorVisible={profile.showFloatingTutor !== false}
        onOpen={() => setShowTutorDrawer(true)}
        onClose={() => {
          setShowTutorDrawer(false);
          setTutorQuestionPrefill(null);
        }}
        onSetFloatingTutorVisible={handleSetFloatingTutorVisible}
        onOpenGlossary={handleOpenGlossaryFromDrawer}
        onOpenWorkspace={(draftQuestion) => {
          const text = draftQuestion?.trim();
          setTutorQuestionPrefill(text ? {text, nonce: ++tutorPrefillNonceRef.current} : null);
          setShowTutorDrawer(false);
          setActiveTab('teacher');
        }}
        onOpenPrivacy={handleOpenPrivacyFromDrawer}
      />

      <OfflineIndicator label={copy.actions.offlineMode} />
      <PWAUpdateBanner lang={lang} />
    </>
  );
}
