import type * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_PALETTE,
  THEMES,
  applyTheme,
  getTheme,
  isPalette,
  makeThemeId,
  type Palette,
  type ThemeDef,
  type ThemeId,
  type ThemeMode,
} from '../config/themes';

const KEY = 'smartx-theme';

interface ThemeCtx {
  theme: ThemeDef;
  themes: ThemeDef[];
  palette: Palette;
  setTheme: (id: ThemeId) => void;
  setPalette: (p: Palette) => void;
  setMode: (m: ThemeMode) => void;
  toggleMode: () => void;
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

function readSaved(): ThemeDef {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return getTheme(saved);
    const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    return getTheme(makeThemeId(DEFAULT_PALETTE, dark ? 'dark' : 'light'));
  } catch {
    return getTheme(makeThemeId(DEFAULT_PALETTE, 'light'));
  }
}

export function bootTheme(): void {
  applyTheme(readSaved());
}

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeDef>(readSaved);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(KEY, theme.id);
    } catch {
    }
  }, [theme]);

  const setTheme = useCallback((id: ThemeId) => setThemeState(getTheme(id)), []);
  const setPalette = useCallback(
    (p: Palette) => setThemeState((cur) => (isPalette(p) ? getTheme(makeThemeId(p, cur.mode)) : cur)),
    [],
  );
  const setMode = useCallback((m: ThemeMode) => setThemeState((cur) => getTheme(makeThemeId(cur.palette, m))), []);
  const toggleMode = useCallback(
    () => setThemeState((cur) => getTheme(makeThemeId(cur.palette, cur.mode === 'dark' ? 'light' : 'dark'))),
    [],
  );

  const value = useMemo(
    () => ({ theme, themes: THEMES, palette: theme.palette, setTheme, setPalette, setMode, toggleMode, toggle: toggleMode }),
    [theme, setTheme, setPalette, setMode, toggleMode],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export function useTheme(): ThemeCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useTheme must be used inside ThemeProvider');
  return c;
}

const hex = (triplet: string) => {
  const [r, g, b] = triplet.trim().split(/\s+/).map(Number);
  return `#${[r, g, b].map((n) => Math.max(0, Math.min(255, n || 0)).toString(16).padStart(2, '0')).join('')}`;
};

/** Chart colours follow the active palette: they are read from the same CSS variables the rest of the UI uses. */
export function useChartColors() {
  const { theme } = useTheme();
  return useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string) => hex(css.getPropertyValue(`--${name}`));
    return {
      grid: v('line'),
      tick: v('mute'),
      panel: v('panel'),
      ink: v('ink'),
      brand: v('brand'),
      glow: v('glow'),
      line: v('line'),
      cow: v('cow'),
      buffalo: v('buffalo'),
      mix: v('mix'),
      ok: v('ok'),
      danger: v('danger'),
      warn: v('warn'),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme.id]);
}
