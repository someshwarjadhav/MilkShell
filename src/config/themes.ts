export type Palette = 'indigo' | 'emerald' | 'sunset' | 'ocean';
export type ThemeMode = 'light' | 'dark';
export type ThemeId = `${Palette}-${ThemeMode}`;

export interface ThemeDef {
  id: ThemeId;
  name: string;
  note: string;
  mode: ThemeMode;
  palette: Palette;
}

export const PALETTES: { id: Palette; label: string; swatch: [string, string] }[] = [
  { id: 'indigo', label: 'Indigo', swatch: ['#5B46DA', '#947CFF'] },
  { id: 'emerald', label: 'Emerald', swatch: ['#129662', '#4ACD96'] },
  { id: 'sunset', label: 'Sunset', swatch: ['#DE4E3A', '#FF8C60'] },
  { id: 'ocean', label: 'Ocean', swatch: ['#1470D6', '#40B2FF'] },
];

const MODES: ThemeMode[] = ['light', 'dark'];

export const THEMES: ThemeDef[] = PALETTES.flatMap((p) =>
  MODES.map((mode) => ({
    id: `${p.id}-${mode}` as ThemeId,
    name: `${p.label} ${mode === 'dark' ? 'Dark' : 'Light'}`,
    note: `${p.label} palette, ${mode} mode`,
    mode,
    palette: p.id,
  })),
);

export const DEFAULT_PALETTE: Palette = 'indigo';
export const DEFAULT_THEME: ThemeId = 'indigo-light';

export const makeThemeId = (palette: Palette, mode: ThemeMode): ThemeId => `${palette}-${mode}`;

export function getTheme(id: string | null | undefined): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}

export const isPalette = (v: string | null | undefined): v is Palette => PALETTES.some((p) => p.id === v);

export const rgb = (triplet: string, alpha?: number): string =>
  alpha === undefined ? `rgb(${triplet})` : `rgb(${triplet} / ${alpha})`;

export function applyTheme(theme: ThemeDef): void {
  const root = document.documentElement;
  root.setAttribute('data-palette', theme.palette);
  root.dataset.theme = theme.id;
  root.classList.toggle('dark', theme.mode === 'dark');
  root.style.colorScheme = theme.mode;
  const deep = getComputedStyle(root).getPropertyValue('--deep').trim();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && deep) meta.setAttribute('content', rgb(deep));
}
