/**
 * Brand presets. Switch the whole look (name, logo, palette, light/dark) by
 * changing ACTIVE below — everything else derives from it.
 */

export interface Brand {
  key: 'foyer' | 'ecrin';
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

const ECRIN: Brand = {
  key: 'ecrin',
  name: 'Écrin',
  tagline: 'Votre patrimoine, précieusement réuni.',
  dark: true,
  primary: '#a05a8c',
  accent: '#c79a4b',
  wordmark: '#f3edf1',
  bgLayout: '#161016',
  bgContainer: '#211a26',
  text: '#cfc6d1',
  heading: '#f3edf1',
  borderSecondary: '#352b3a',
  menuSelectedBg: '#3a2740',
  menuItemColor: '#b3a8b8',
  tableHeaderBg: '#2a2130',
  sequential: '#c79a4b',
  success: '#5bb46a',
  danger: '#e0766a',
  // dark-surface tuned categorical set (brighter steps, CVD-safe as a group)
  categorical: ['#3987e5', '#199e70', '#c98500', '#2f9e2f', '#9085e9', '#e66767', '#d55181', '#d95926'],
  chartInk: '#a99fae',
  chartGrid: 'rgba(255,255,255,0.08)',
  bubble: '#2b2230',
  loginBg: 'radial-gradient(120% 120% at 50% 0%, #2a1c2c 0%, #161016 55%)',
};

export const BRANDS = { foyer: FOYER, ecrin: ECRIN };
export type BrandKey = keyof typeof BRANDS;

const STORAGE_KEY = 'brand';
const DEFAULT_BRAND: BrandKey = 'ecrin';

function resolveActive(): Brand {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && stored in BRANDS) {
      return BRANDS[stored as BrandKey];
    }
  } catch {
    // localStorage unavailable — fall back to default
  }
  return BRANDS[DEFAULT_BRAND];
}

/**
 * The brand in effect for this session. Resolved once at startup from the
 * user's saved choice; call setActiveBrand() to change it (reloads the app so
 * the theme re-initialises cleanly).
 */
export const ACTIVE: Brand = resolveActive();

export function setActiveBrand(key: BrandKey): void {
  localStorage.setItem(STORAGE_KEY, key);
  window.location.reload();
}
