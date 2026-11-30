// Interface preferences, saved in this browser only (never sent to the server).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const KEY = 'acade.prefs';
const DEFAULTS = { theme: 'system', profile: '', defaultYear: '', defaultSemester: '' };
const PrefsContext = createContext(null);

function load() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    /* ignore unreadable storage */
  }
  // A shared link like /analytics?profile=Maple selects that profile.
  const fromUrl = new URLSearchParams(window.location.search).get('profile')?.trim();
  return { ...DEFAULTS, ...saved, ...(fromUrl && fromUrl.length <= 60 ? { profile: fromUrl } : {}) };
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(load);
  const [sysDark, setSysDark] = useState(systemDark);
  const [profiles, setProfiles] = useState({ status: 'loading', list: [] });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSysDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const resolvedTheme = prefs.theme === 'system' ? (sysDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage may be unavailable (private mode); preferences then last for this visit */
    }
  }, [prefs]);

  const update = useCallback((patch) => setPrefs((p) => ({ ...p, ...patch })), []);
  const reset = useCallback(() => setPrefs(DEFAULTS), []);

  const reloadProfiles = useCallback(() => {
    return api
      .profiles()
      .then((list) => setProfiles({ status: 'ready', list }))
      .catch((error) => setProfiles((p) => ({ status: 'error', list: p.list, error })));
  }, []);

  useEffect(() => {
    reloadProfiles();
  }, [reloadProfiles]);

  const value = useMemo(
    () => ({ prefs, update, reset, resolvedTheme, profiles, reloadProfiles }),
    [prefs, update, reset, resolvedTheme, profiles, reloadProfiles],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);
