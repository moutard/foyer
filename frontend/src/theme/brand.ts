/**
 * Foyer appearance presets (light / dark). Same brand identity; surfaces and
 * ink adapt. Switch via setActiveBrand() — updates live without a page reload.
 */

export interface Brand {
  key: 'foyer' | 'foyer_dark';
  name: string;
  tagline: string;
  dark: boolean;
  primary: string;
  accent: string;
  /** wordmark / logo text colour */
  wordmark: string;
  bgLayout: string;
  bgContainer: string;
  text: string;
  heading: string;
  borderSecondary: string;
  menuSelectedBg: string;
  menuItemColor: string;
  tableHeaderBg: string;
  /** single-hue for line/area charts */
  sequential: string;
  success: string;
  danger: string;
  /** fixed-order categorical palette (CVD-safe), tuned per light/dark surface */
  categorical: readonly [string, string, string, string, string, string, string, string];
  /** axis label / muted ink on chart surfaces */
  chartInk: string;
  chartGrid: string;
  /** assistant chat bubble (assistant side) */
  bubble: string;
  loginBg: string;
}

const FOYER: Brand = {
  key: 'foyer',
  name: 'Foyer',
  tagline: 'Le patrimoine de toute la famille, réuni sous un même toit.',
  dark: false,
  primary: '#c0543a',
  accent: '#d99a2b',
  wordmark: '#3a241c',
  bgLayout: '#f4ece1',
  bgContainer: '#fffdf9',
  text: '#3d3229',
  heading: '#3a241c',
  borderSecondary: '#ece2d5',
  menuSelectedBg: '#f6e4dc',
  menuItemColor: '#6a5c50',
  tableHeaderBg: '#faf5ee',
  sequential: '#c0543a',
  success: '#3d7a2f',
  danger: '#c0392b',
  categorical: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  chartInk: '#8a7d70',
  chartGrid: 'rgba(0,0,0,0.06)',
  bubble: '#f4f0ea',
  loginBg: 'radial-gradient(120% 120% at 50% 0%, #f7e9dd 0%, #f4ece1 55%)',
};

/** Dark companion to Foyer — same terracotta/gold identity on warm charcoal surfaces. */
const FOYER_DARK: Brand = {
  key: 'foyer_dark',
  name: 'Foyer',
  tagline: 'Le patrimoine de toute la famille, réuni sous un même toit.',
  dark: true,
  primary: '#e07a5f',
  accent: '#e0b04a',
  wordmark: '#f3ebe1',
  bgLayout: '#1a1410',
  bgContainer: '#241c17',
  text: '#d9cfc3',
  heading: '#f3ebe1',
  borderSecondary: '#3a2e26',
  menuSelectedBg: '#3d2a22',
  menuItemColor: '#b8a99a',
  tableHeaderBg: '#2c231c',
  sequential: '#e07a5f',
  success: '#6bb05a',
  danger: '#e0766a',
  categorical: ['#5a9ae8', '#3ecf8e', '#e8b020', '#4aba4a', '#9b8ce8', '#e66767', '#e87ba4', '#eb6834'],
  chartInk: '#a89888',
  chartGrid: 'rgba(255,255,255,0.08)',
  bubble: '#2e241c',
  loginBg: 'radial-gradient(120% 120% at 50% 0%, #2c2018 0%, #1a1410 55%)',
};

export const BRANDS = { foyer: FOYER, foyer_dark: FOYER_DARK };
export type BrandKey = keyof typeof BRANDS;

const STORAGE_KEY = 'brand';
const DEFAULT_BRAND: BrandKey = 'foyer';

/** Map legacy Écrin choice to Foyer dark. */
function migrateStoredKey(stored: string | null): BrandKey | null {
  if (!stored) {
    return null;
  }
  if (stored === 'ecrin') {
    return 'foyer_dark';
  }
  if (stored in BRANDS) {
    return stored as BrandKey;
  }
  return null;
}

function resolveActive(): Brand {
  try {
    const key = migrateStoredKey(localStorage.getItem(STORAGE_KEY));
    if (key) {
      if (localStorage.getItem(STORAGE_KEY) === 'ecrin') {
        localStorage.setItem(STORAGE_KEY, key);
      }
      return BRANDS[key];
    }
  } catch {
    // localStorage unavailable — fall back to default
  }
  return BRANDS[DEFAULT_BRAND];
}

let activeBrand: Brand = resolveActive();
const listeners = new Set<() => void>();

export function getActiveBrand(): Brand {
  return activeBrand;
}

export function subscribeBrand(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

export function setActiveBrand(key: BrandKey): void {
  if (activeBrand.key === key) {
    return;
  }
  localStorage.setItem(STORAGE_KEY, key);
  activeBrand = BRANDS[key];
  listeners.forEach((listener) => listener());
}
