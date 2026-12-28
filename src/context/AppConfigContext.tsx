import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { DEFAULT_REMOTE_CONFIG } from '../config/defaultConfig';
import { RemoteAppConfig } from '../types';

const CONFIG_CACHE_KEY = '@caloviet/remote_config_v1';
const BACKEND_URL_KEY = '@caloviet/backend_url_v1';

function getDefaultBackendUrl(): string {
  const envUrl =
    typeof process !== 'undefined' ? (process.env?.EXPO_PUBLIC_API_URL || '').trim() : '';
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    if (window.location.port === '8081' || window.location.port === '19006') {
      return `http://${window.location.hostname}:4000`;
    }
    return window.location.origin;
  }
  return 'https://caloviet.onrender.com';
}

function mergeConfig(incoming: Partial<RemoteAppConfig> | null): RemoteAppConfig {
  if (!incoming || typeof incoming !== 'object') return DEFAULT_REMOTE_CONFIG;
  return {
    version: incoming.version ?? DEFAULT_REMOTE_CONFIG.version,
    updatedAt: incoming.updatedAt ?? DEFAULT_REMOTE_CONFIG.updatedAt,
    presetId: incoming.presetId ?? DEFAULT_REMOTE_CONFIG.presetId,
    theme: {
      ...DEFAULT_REMOTE_CONFIG.theme,
      ...(incoming.theme ?? {}),
    },
    content: {
      ...DEFAULT_REMOTE_CONFIG.content,
      ...(incoming.content ?? {}),
      tabLabels: {
        home: incoming.content?.tabLabels?.home ?? DEFAULT_REMOTE_CONFIG.content.tabLabels.home,
        progress:
          incoming.content?.tabLabels?.progress ??
          DEFAULT_REMOTE_CONFIG.content.tabLabels.progress,
        scan: incoming.content?.tabLabels?.scan ?? DEFAULT_REMOTE_CONFIG.content.tabLabels.scan,
        formCheck:
          incoming.content?.tabLabels?.formCheck ??
          DEFAULT_REMOTE_CONFIG.content.tabLabels.formCheck,
        profile:
          incoming.content?.tabLabels?.profile ??
          DEFAULT_REMOTE_CONFIG.content.tabLabels.profile,
      },
      buttons: {
        ...DEFAULT_REMOTE_CONFIG.content.buttons,
        ...(incoming.content?.buttons ?? {}),
      },
      icons: {
        ...DEFAULT_REMOTE_CONFIG.content.icons,
        ...(incoming.content?.icons ?? {}),
        tabIcons: {
          ...DEFAULT_REMOTE_CONFIG.content.icons.tabIcons,
          ...(incoming.content?.icons?.tabIcons ?? {}),
        },
      },
      sectionTexts: {
        ...DEFAULT_REMOTE_CONFIG.content.sectionTexts,
        ...(incoming.content?.sectionTexts ?? {}),
      },
      aiTexts: {
        ...DEFAULT_REMOTE_CONFIG.content.aiTexts,
        ...(incoming.content?.aiTexts ?? {}),
      },
    },
    ux: {
      ...DEFAULT_REMOTE_CONFIG.ux,
      ...(incoming.ux ?? {}),
      homeSections:
        Array.isArray(incoming.ux?.homeSections) && incoming.ux.homeSections.length > 0
          ? incoming.ux.homeSections
          : DEFAULT_REMOTE_CONFIG.ux.homeSections,
      progressSections:
        Array.isArray(incoming.ux?.progressSections) && incoming.ux.progressSections.length > 0
          ? incoming.ux.progressSections
          : DEFAULT_REMOTE_CONFIG.ux.progressSections,
    },
    ai: {
      geminiApiKey:
        typeof incoming.ai?.geminiApiKey === 'string'
          ? incoming.ai.geminiApiKey
          : DEFAULT_REMOTE_CONFIG.ai?.geminiApiKey ?? '',
      geminiModel:
        incoming.ai?.geminiModel === 'gemini-3.5-flash-lite'
          ? 'gemini-3.5-flash-lite'
          : 'gemini-4-hydrogen',
      openrouterApiKey:
        typeof incoming.ai?.openrouterApiKey === 'string'
          ? incoming.ai.openrouterApiKey
          : DEFAULT_REMOTE_CONFIG.ai?.openrouterApiKey ?? '',
      hasServerKey: Boolean(
        incoming.ai?.hasServerKey ||
          incoming.ai?.geminiApiKey ||
          incoming.ai?.openrouterApiKey
      ),
    },
    customBlocks: Array.isArray(incoming.customBlocks) ? incoming.customBlocks : [],
    managedFoods: Array.isArray(incoming.managedFoods) ? incoming.managedFoods : [],
    achievements:
      Array.isArray(incoming.achievements) && incoming.achievements.length > 0
        ? incoming.achievements
        : DEFAULT_REMOTE_CONFIG.achievements,
  };
}

export type SyncStatus = 'idle' | 'connected' | 'offline';

interface AppConfigContextValue {
  config: RemoteAppConfig;
  theme: RemoteAppConfig['theme'];
  content: RemoteAppConfig['content'];
  ux: RemoteAppConfig['ux'];
  backendUrl: string;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  setBackendUrl: (url: string) => void;
  syncNow: () => Promise<boolean>;
}

const AppConfigContext = createContext<AppConfigContextValue>({
  config: DEFAULT_REMOTE_CONFIG,
  theme: DEFAULT_REMOTE_CONFIG.theme,
  content: DEFAULT_REMOTE_CONFIG.content,
  ux: DEFAULT_REMOTE_CONFIG.ux,
  backendUrl: getDefaultBackendUrl(),
  syncStatus: 'idle',
  lastSyncedAt: null,
  setBackendUrl: () => {},
  syncNow: async () => false,
});

export function AppConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<RemoteAppConfig>(DEFAULT_REMOTE_CONFIG);
  const [backendUrl, setBackendUrlState] = useState<string>(getDefaultBackendUrl());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const updatedAtRef = useRef<string>(DEFAULT_REMOTE_CONFIG.updatedAt);
  const backendUrlRef = useRef<string>(getDefaultBackendUrl());

  const fetchFromBackend = useCallback(async (urlOverride?: string): Promise<boolean> => {
    const base = (urlOverride ?? backendUrlRef.current).replace(/\/+$/, '');
    if (!base) return false;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(`${base}/api/config`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        setSyncStatus('offline');
        return false;
      }
      const data = (await res.json()) as Partial<RemoteAppConfig>;
      const merged = mergeConfig(data);
      if (merged.updatedAt !== updatedAtRef.current) {
        updatedAtRef.current = merged.updatedAt;
        setConfig(merged);
        AsyncStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(merged)).catch(() => {});
      }
      setSyncStatus('connected');
      setLastSyncedAt(new Date().toISOString());
      return true;
    } catch {
      setSyncStatus('offline');
      return false;
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [cachedRaw, savedUrl] = await Promise.all([
          AsyncStorage.getItem(CONFIG_CACHE_KEY),
          AsyncStorage.getItem(BACKEND_URL_KEY),
        ]);
        if (cachedRaw) {
          const parsed = mergeConfig(JSON.parse(cachedRaw));
          updatedAtRef.current = parsed.updatedAt;
          setConfig(parsed);
        }
        const defaultUrl = getDefaultBackendUrl();
        let initialUrl = defaultUrl;
        if (Platform.OS !== 'web' && savedUrl && savedUrl.trim()) {
          const cleanSaved = savedUrl.trim().replace(/\/+$/, '');
          const isStaleTemp =
            cleanSaved !== defaultUrl &&
            (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(cleanSaved) ||
              /^http:\/\/192\.168\./i.test(cleanSaved) ||
              /^http:\/\/10\./i.test(cleanSaved) ||
              /^http:\/\/localhost/i.test(cleanSaved));
          if (isStaleTemp && defaultUrl.startsWith('https://')) {
            initialUrl = defaultUrl;
            AsyncStorage.setItem(BACKEND_URL_KEY, defaultUrl).catch(() => {});
          } else {
            initialUrl = cleanSaved;
          }
        }
        backendUrlRef.current = initialUrl;
        setBackendUrlState(initialUrl);
        await fetchFromBackend(initialUrl);
      } catch {
        // Silent offline fallback
      }
    })();

    const interval = setInterval(() => {
      fetchFromBackend();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchFromBackend]);

  const setBackendUrl = useCallback(
    (url: string) => {
      const clean = url.trim().replace(/\/+$/, '');
      backendUrlRef.current = clean;
      setBackendUrlState(clean);
      AsyncStorage.setItem(BACKEND_URL_KEY, clean).catch(() => {});
      fetchFromBackend(clean);
    },
    [fetchFromBackend]
  );

  const syncNow = useCallback(() => fetchFromBackend(), [fetchFromBackend]);

  return (
    <AppConfigContext.Provider
      value={{
        config,
        theme: config.theme,
        content: config.content,
        ux: config.ux,
        backendUrl,
        syncStatus,
        lastSyncedAt,
        setBackendUrl,
        syncNow,
      }}
    >
      {children}
    </AppConfigContext.Provider>
  );
}

export function useAppConfig(): AppConfigContextValue {
  return useContext(AppConfigContext);
}
