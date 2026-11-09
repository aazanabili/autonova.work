'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

type Theme = 'dark' | 'light';

const THEME_KEY = 'autonova-theme';
/** Same-tab notification — the `storage` event only fires in OTHER tabs. */
const THEME_EVENT = 'autonova-theme-change';

function subscribe(callback: () => void): () => void {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function readTheme(): Theme {
  return window.localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
}

const getServerTheme = (): Theme => 'dark';
const emptySubscribe = () => () => {};
const getClientSnapshot = (): boolean => true;
const getServerSnapshot = (): boolean => false;

export function useTheme() {
  // External-store sync (localStorage) instead of setState inside an effect:
  // the client snapshot reads the stored theme, the server snapshot keeps the
  // SSR output stable, and toggling notifies the store.
  const theme = useSyncExternalStore(subscribe, readTheme, getServerTheme);
  const mounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);

  useEffect(() => {
    if (!mounted) return;

    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme, mounted]);

  const toggleTheme = useCallback(() => {
    localStorage.setItem(THEME_KEY, readTheme() === 'dark' ? 'light' : 'dark');
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  return { theme, toggleTheme, mounted };
}
