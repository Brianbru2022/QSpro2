import { useState, useEffect, useRef, useCallback } from 'react';
import { Project, ItemLibrary, TradePackage } from '../types';
import {
  loadPersistedAppState,
  parseStoredJson,
  persistAppState,
  type PersistenceBackend,
} from '../utils/appPersistence';

const PERSIST_DEBOUNCE_MS = 400;
const PERSISTENCE_KEYS = ['projects', 'libraries', 'trades'] as const;

type PersistKey = typeof PERSISTENCE_KEYS[number];

export const useProjectData = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [libraries, setLibraries] = useState<ItemLibrary[]>([]);
  const [trades, setTrades] = useState<TradePackage[]>([]);

  const persistTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDataRef = useRef({ projects, libraries, trades });
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saving');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [persistenceBackend, setPersistenceBackend] = useState<PersistenceBackend>('localStorage');
  const persistenceBackendRef = useRef<PersistenceBackend>('localStorage');
  const lastPersistedStateRef = useRef<Record<PersistKey, string>>({
    projects: '[]',
    libraries: '[]',
    trades: '[]',
  });

  latestDataRef.current = { projects, libraries, trades };

  const applyPersistenceOutcome = useCallback((backend: PersistenceBackend) => {
    persistenceBackendRef.current = backend;
    setPersistenceBackend(backend);
    setLastSavedAt(Date.now());

    if (backend === 'sqlite') {
      setSaveStatus('saved');
      setSaveError(null);
      return;
    }

    setSaveStatus('error');
    setSaveError('Primary SQLite storage is unavailable. Saving is currently using a temporary browser fallback.');
  }, []);

  const persistLatestState = useCallback(async () => {
    const serializedState: Record<PersistKey, string> = {
      projects: JSON.stringify(latestDataRef.current.projects),
      libraries: JSON.stringify(latestDataRef.current.libraries),
      trades: JSON.stringify(latestDataRef.current.trades),
    };
    const changedKeys = PERSISTENCE_KEYS.filter(
      (key) => serializedState[key] !== lastPersistedStateRef.current[key]
    );

    if (changedKeys.length === 0) {
      applyPersistenceOutcome(persistenceBackendRef.current);
      return;
    }

    const backend = await persistAppState(latestDataRef.current, { changedKeys });
    applyPersistenceOutcome(backend);

    if (backend === 'sqlite') {
      lastPersistedStateRef.current = serializedState;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      return;
    }

    if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    retryTimeoutRef.current = setTimeout(() => {
      void persistLatestState().catch((error) => {
        console.warn('Background SQLite retry failed', error);
      });
    }, 2000);
  }, [applyPersistenceOutcome]);

  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        const persisted = await loadPersistedAppState();
        if (cancelled) return;

        latestDataRef.current = {
          projects: persisted.projects,
          libraries: persisted.libraries,
          trades: persisted.trades,
        };
        lastPersistedStateRef.current = {
          projects: JSON.stringify(persisted.projects),
          libraries: JSON.stringify(persisted.libraries),
          trades: JSON.stringify(persisted.trades),
        };

        setProjects(persisted.projects);
        setLibraries(persisted.libraries);
        setTrades(persisted.trades);
        applyPersistenceOutcome(persisted.backend);
      } catch (error) {
        console.warn('Persistence hydration failed', error);
        if (cancelled) return;
        setSaveStatus('error');
        setSaveError(error instanceof Error ? error.message : 'Storage hydration failed');
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    };

    void hydrate();

    return () => {
      cancelled = true;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
    };
  }, [applyPersistenceOutcome]);

  useEffect(() => {
    if (!isHydrated) return;

    const flush = async () => {
      try {
        await persistLatestState();
      } catch (error) {
        console.warn('Storage write failed', error);
        setSaveStatus('error');
        setSaveError(error instanceof Error ? error.message : 'Storage write failed');
      }
      persistTimeoutRef.current = null;
    };

    setSaveStatus('saving');
    if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current);
    persistTimeoutRef.current = setTimeout(() => {
      void flush();
    }, PERSIST_DEBOUNCE_MS);

    return () => {
      // Keep the pending timer alive across rerenders; unload/pagehide handles the last flush.
    };
  }, [projects, libraries, trades, isHydrated, persistLatestState]);

  useEffect(() => {
    const flushPending = () => {
      if (!isHydrated) return;
      if (!persistTimeoutRef.current) return;

      clearTimeout(persistTimeoutRef.current);
      persistTimeoutRef.current = null;

      void persistLatestState().catch((error) => {
        console.warn('Storage flush failed', error);
        setSaveStatus('error');
        setSaveError(error instanceof Error ? error.message : 'Storage write failed');
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPending();
    };

    window.addEventListener('beforeunload', flushPending);
    window.addEventListener('pagehide', flushPending);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', flushPending);
      window.removeEventListener('pagehide', flushPending);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      flushPending();
    };
  }, [isHydrated, persistLatestState]);

  const updateProject = (projectId: string, updates: Partial<Project>) => {
    setProjects((prev) =>
      prev.map((project) =>
        project.id === projectId
          ? { ...project, ...updates, updatedAt: new Date().toISOString() }
          : project
      )
    );
  };

  return {
    projects,
    setProjects,
    libraries,
    setLibraries,
    trades,
    setTrades,
    updateProject,
    saveStatus,
    lastSavedAt,
    saveError,
    persistenceBackend,
    isHydrated,
  };
};

export { parseStoredJson };
