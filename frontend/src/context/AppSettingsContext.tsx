import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import {
  AppSettings,
  defaultAppSettings,
  getCachedAppSettings,
  fetchAppSettings,
  saveAppSettings as apiSaveAppSettings,
  resetAppSettings as apiResetAppSettings,
} from '../features/services/appSettingService';
import { fetchBillPrintSettings } from '../features/services/billPrintSettingService';
import {
  isStoredSuperAdmin,
  hasStoredModule,
  hasStoredPermission,
} from '@/core/rbac/usePermission';

interface AppSettingsContextType {
  settings: AppSettings;
  loading: boolean;
  error: string | null;
  updateSettings: (newSettings: Partial<AppSettings>) => void;
  saveSettings: (newSettings: Partial<AppSettings>) => Promise<AppSettings>;
  resetSettings: () => Promise<AppSettings>;
  refreshSettings: () => Promise<void>;
  formatCurrency: (amount: number | string | null | undefined, decimals?: number) => string;
  formatNumber: (value: number | string | null | undefined, decimals?: number) => string;
  formatDate: (date: Date | string | null | undefined) => string;
  formatTime: (time: Date | string | null | undefined) => string;
}

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined);

export const useAppSettings = () => {
  const context = useContext(AppSettingsContext);
  if (context === undefined) {
    throw new Error('useAppSettings must be used within an AppSettingsProvider');
  }
  return context;
};

interface AppSettingsProviderProps {
  children: ReactNode;
}

const isDarkHexColor = (hex?: string | null): boolean => {
  if (!hex) return false;
  const cleaned = hex.trim().replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  // Relative sRGB luminance check
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
};

export const AppSettingsProvider: React.FC<AppSettingsProviderProps> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(defaultAppSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    const token = localStorage.getItem('authToken');
    const canFetchAppSettings =
      Boolean(token) &&
      (isStoredSuperAdmin() || hasStoredModule('appSettings') || hasStoredPermission('appSettings:view'));

    if (!canFetchAppSettings) {
      setSettings(getCachedAppSettings());
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await fetchAppSettings();
      setSettings(data);

      const canFetchBillPrint =
        isStoredSuperAdmin() ||
        hasStoredModule('billsAndPrintSettings') ||
        hasStoredPermission('billsAndPrintSettings:view');
      if (canFetchBillPrint) {
        void fetchBillPrintSettings().catch(() => undefined);
      }
    } catch (err) {
      console.error('Error loading app settings:', err);
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Apply CSS custom properties to root
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--side-menu-bg-color', settings.sideMenuBgColor || '#010A2E');
    root.style.setProperty('--side-menu-bg-end-color', settings.sideMenuBgEndColor || '#06164A');
    root.style.setProperty('--side-menu-font-color', settings.sideMenuFontColor || '#ffffff');
    root.style.setProperty('--side-menu-hover-font-color', settings.sideMenuHoverFontColor || '#ffffff');
    root.style.setProperty('--side-menu-hover-bg-color', settings.sideMenuHoverBgColor || '#495057');
    root.style.setProperty('--top-menu-bg-color', settings.topMenuBgColor || '#ffffff');
    root.style.setProperty('--top-menu-font-color', settings.topMenuFontColor || '#000000');
    root.style.setProperty('--top-menu-logo-color', settings.topMenuLogoColor || 'default');
    const appBg = settings.appBgColor || '#f8f9fa';
    const appFg = settings.appForegroundColor || '#212529';
    root.style.setProperty('--app-bg-color', appBg);
    root.style.setProperty('--app-foreground-color', appFg);
    root.style.setProperty('--app-surface-fg', isDarkHexColor(appBg) ? '#1e293b' : appFg);
    root.style.setProperty('--app-currency', `"${settings.currency || 'रु'}"`);

    // Update document language attribute
    const langMap: Record<string, string> = {
      English: 'en',
      Spanish: 'es',
      French: 'fr',
      German: 'de',
      Chinese: 'zh',
    };
    document.documentElement.lang = langMap[settings.language] || 'en';

    // Synchronize to localStorage cache
    try {
      localStorage.setItem('khatabook_app_settings_cache', JSON.stringify(settings));
    } catch {}

    // Update Favicon if provided
    if (settings.faviconPath) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.type = 'image/x-icon';
        link.rel = 'shortcut icon';
        document.getElementsByTagName('head')[0].appendChild(link);
      }
      link.href = settings.faviconPath;
    }
  }, [settings]);

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...newSettings };
      try {
        localStorage.setItem('khatabook_app_settings_cache', JSON.stringify(merged));
      } catch {}
      return merged;
    });
  };

  const saveSettings = async (newSettings: Partial<AppSettings>): Promise<AppSettings> => {
    try {
      setLoading(true);
      const updated = await apiSaveAppSettings(newSettings);
      setSettings(updated);
      return updated;
    } finally {
      setLoading(false);
    }
  };

  const resetSettings = async (): Promise<AppSettings> => {
    try {
      setLoading(true);
      const reset = await apiResetAppSettings();
      setSettings(reset);
      return reset;
    } finally {
      setLoading(false);
    }
  };

  const refreshSettings = async () => {
    await loadSettings();
  };

  // Number formatting helper
  const formatNumber = useCallback(
    (value: number | string | null | undefined, decimals = 2): string => {
      if (value === null || value === undefined || value === '') return '0';
      let num = typeof value === 'number' ? value : parseFloat(String(value));
      if (isNaN(num)) return '0';
      if (Math.abs(num) < 1e-9) num = 0;

      const format = settings.numberFormat || '1,234.56';
      const fixed = num.toFixed(decimals);
      const [intPart, decPart] = fixed.split('.');
      const trimmedDec = decPart ? decPart.replace(/0+$/, '') : '';

      if (format === '1.234,56') {
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return trimmedDec ? `${formattedInt},${trimmedDec}` : formattedInt;
      } else if (format === '1234.56') {
        return trimmedDec ? `${intPart}.${trimmedDec}` : intPart;
      } else {
        // Standard 1,234.56
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return trimmedDec ? `${formattedInt}.${trimmedDec}` : formattedInt;
      }
    },
    [settings.numberFormat]
  );

  // Currency formatting helper
  const formatCurrency = useCallback(
    (amount: number | string | null | undefined, decimals = 2): string => {
      const formatted = formatNumber(amount, decimals);
      const curr = settings.currency || 'रु';
      const pos = settings.currencyPosition || 'before';

      return pos === 'after' ? `${formatted} ${curr}` : `${curr} ${formatted}`;
    },
    [formatNumber, settings.currency, settings.currencyPosition]
  );

  // Date formatting helper
  const formatDate = useCallback(
    (dateInput: Date | string | null | undefined): string => {
      if (!dateInput) return '';
      const d = new Date(dateInput);
      if (isNaN(d.getTime())) return String(dateInput);

      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();

      switch (settings.dateFormat) {
        case 'MM/DD/YYYY':
          return `${month}/${day}/${year}`;
        case 'YYYY-MM-DD':
          return `${year}-${month}-${day}`;
        case 'DD/MM/YYYY':
        default:
          return `${day}/${month}/${year}`;
      }
    },
    [settings.dateFormat]
  );

  // Time formatting helper
  const formatTime = useCallback(
    (timeInput: Date | string | null | undefined): string => {
      if (!timeInput) return '';
      const d = typeof timeInput === 'string' && timeInput.includes(':') && !timeInput.includes('T')
        ? new Date(`1970-01-01T${timeInput}`)
        : new Date(timeInput);

      if (isNaN(d.getTime())) return String(timeInput);

      if (settings.timeFormat === 'hh:mm A') {
        let hours = d.getHours();
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12; // 0 becomes 12
        return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
      }

      // Default 24-hour HH:mm
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${minutes}`;
    },
    [settings.timeFormat]
  );

  const value: AppSettingsContextType = {
    settings,
    loading,
    error,
    updateSettings,
    saveSettings,
    resetSettings,
    refreshSettings,
    formatCurrency,
    formatNumber,
    formatDate,
    formatTime,
  };

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
};