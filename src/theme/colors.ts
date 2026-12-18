/**
 * Google Material 3 Expressive dark color tokens paired with LifeTraker
 * cloud themes stored on `users/{uid}.activeTheme`.
 */

export interface ThemePalette {
  id: string;
  name: string;
  accent: string;
  accent2: string;
  accentDim: string;
  onAccent: string;
  accentContainer: string;
  onAccentContainer: string;
  secondary: string;
  secondaryContainer: string;
  bg: string;
  bg2: string;
  bg3: string;
  bg4: string;
  border: string;
  border2: string;
  text: string;
  text2: string;
  text3: string;
  green: string;
  greenDim: string;
  red: string;
  redDim: string;
  amber: string;
  amberDim: string;
  blue: string;
  blueDim: string;
}

export const THEME_PRESETS: Record<string, ThemePalette> = {
  'pixel-blue': {
    id: 'pixel-blue',
    name: 'Google Blue',
    accent: '#8AB4F8',
    accent2: '#669DF6',
    accentDim: 'rgba(138, 180, 248, 0.16)',
    onAccent: '#062E6F',
    accentContainer: '#1A3B6E',
    onAccentContainer: '#D3E3FD',
    secondary: '#7FCFB6',
    secondaryContainer: '#163D34',
    bg: '#0B1018',
    bg2: '#131B27',
    bg3: '#1B2636',
    bg4: '#243247',
    border: '#233044',
    border2: '#334661',
    text: '#F1F5F9',
    text2: '#BAC6D8',
    text3: '#7F91AA',
    green: '#5CDB95',
    greenDim: 'rgba(92, 219, 149, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FCC934',
    amberDim: 'rgba(252, 201, 52, 0.16)',
    blue: '#8AB4F8',
    blueDim: 'rgba(138, 180, 248, 0.16)',
  },
  'cyber-lime': {
    id: 'cyber-lime',
    name: 'Cyber Lime',
    accent: '#C8F135',
    accent2: '#A8D020',
    accentDim: 'rgba(200, 241, 53, 0.16)',
    onAccent: '#121E00',
    accentContainer: '#26380B',
    onAccentContainer: '#E2FF70',
    secondary: '#7DD3FC',
    secondaryContainer: '#153448',
    bg: '#0B0F14',
    bg2: '#131A22',
    bg3: '#1B2430',
    bg4: '#243040',
    border: '#253140',
    border2: '#354559',
    text: '#F3F6FA',
    text2: '#B5C2D1',
    text3: '#7B8A9C',
    green: '#4ADE80',
    greenDim: 'rgba(74, 222, 128, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#60A5FA',
    blueDim: 'rgba(96, 165, 250, 0.16)',
  },
  'emerald-fit': {
    id: 'emerald-fit',
    name: 'Fit Mint',
    accent: '#34D399',
    accent2: '#10B981',
    accentDim: 'rgba(52, 211, 153, 0.16)',
    onAccent: '#022C22',
    accentContainer: '#123D32',
    onAccentContainer: '#A7F3D0',
    secondary: '#8AB4F8',
    secondaryContainer: '#1A3454',
    bg: '#081110',
    bg2: '#101D1B',
    bg3: '#182A27',
    bg4: '#213834',
    border: '#1E3530',
    border2: '#2D4D46',
    text: '#F0FDF9',
    text2: '#AED0C6',
    text3: '#73988E',
    green: '#34D399',
    greenDim: 'rgba(52, 211, 153, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#60A5FA',
    blueDim: 'rgba(96, 165, 250, 0.16)',
  },
  'ocean-breeze': {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    accent: '#5CA9FF',
    accent2: '#3B82F6',
    accentDim: 'rgba(92, 169, 255, 0.16)',
    onAccent: '#032047',
    accentContainer: '#153459',
    onAccentContainer: '#CBE2FF',
    secondary: '#5EEAD4',
    secondaryContainer: '#143938',
    bg: '#080E17',
    bg2: '#101A28',
    bg3: '#182538',
    bg4: '#21324B',
    border: '#20314A',
    border2: '#2E4566',
    text: '#F1F5FB',
    text2: '#AFC1D8',
    text3: '#748AA6',
    green: '#4ADE80',
    greenDim: 'rgba(74, 222, 128, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#5CA9FF',
    blueDim: 'rgba(92, 169, 255, 0.16)',
  },
  'amethyst-dream': {
    id: 'amethyst-dream',
    name: 'Amethyst Dream',
    accent: '#B794F4',
    accent2: '#9F7AEA',
    accentDim: 'rgba(183, 148, 244, 0.16)',
    onAccent: '#250D4F',
    accentContainer: '#34205C',
    onAccentContainer: '#E9D8FD',
    secondary: '#7DD3FC',
    secondaryContainer: '#163549',
    bg: '#0C0A15',
    bg2: '#151223',
    bg3: '#201B33',
    bg4: '#2B2444',
    border: '#2B2442',
    border2: '#3D345C',
    text: '#F6F3FD',
    text2: '#BFB5D9',
    text3: '#877CA6',
    green: '#4ADE80',
    greenDim: 'rgba(74, 222, 128, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#60A5FA',
    blueDim: 'rgba(96, 165, 250, 0.16)',
  },
  'sunset-gold': {
    id: 'sunset-gold',
    name: 'Sunset Gold',
    accent: '#FFA94D',
    accent2: '#F59F00',
    accentDim: 'rgba(255, 169, 77, 0.16)',
    onAccent: '#2E1600',
    accentContainer: '#42260C',
    onAccentContainer: '#FFE0B8',
    secondary: '#8AB4F8',
    secondaryContainer: '#1A3454',
    bg: '#100C09',
    bg2: '#1B1510',
    bg3: '#261E17',
    bg4: '#33281F',
    border: '#34281E',
    border2: '#48382A',
    text: '#FAF5F0',
    text2: '#CEBEB0',
    text3: '#948171',
    green: '#4ADE80',
    greenDim: 'rgba(74, 222, 128, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#60A5FA',
    blueDim: 'rgba(96, 165, 250, 0.16)',
  },
  'neon-crimson': {
    id: 'neon-crimson',
    name: 'Neon Crimson',
    accent: '#FF6B6B',
    accent2: '#EE5253',
    accentDim: 'rgba(255, 107, 107, 0.16)',
    onAccent: '#3B0808',
    accentContainer: '#4B1618',
    onAccentContainer: '#FFD6D6',
    secondary: '#8AB4F8',
    secondaryContainer: '#1A3454',
    bg: '#11090B',
    bg2: '#1C1013',
    bg3: '#27171B',
    bg4: '#342025',
    border: '#361D22',
    border2: '#4B282F',
    text: '#FDF2F2',
    text2: '#CFAEB2',
    text3: '#967479',
    green: '#4ADE80',
    greenDim: 'rgba(74, 222, 128, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.18)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#60A5FA',
    blueDim: 'rgba(96, 165, 250, 0.16)',
  },
  'stealth-mono': {
    id: 'stealth-mono',
    name: 'Stealth Mono',
    accent: '#E2E8F0',
    accent2: '#CBD5E1',
    accentDim: 'rgba(226, 232, 240, 0.14)',
    onAccent: '#0F172A',
    accentContainer: '#262E3B',
    onAccentContainer: '#F8FAFC',
    secondary: '#94A3B8',
    secondaryContainer: '#1E2530',
    bg: '#090B0E',
    bg2: '#12151B',
    bg3: '#1B1F27',
    bg4: '#252A35',
    border: '#252B36',
    border2: '#353E4D',
    text: '#F8FAFC',
    text2: '#B8C2CE',
    text3: '#7C8797',
    green: '#4ADE80',
    greenDim: 'rgba(74, 222, 128, 0.16)',
    red: '#FF6B6B',
    redDim: 'rgba(255, 107, 107, 0.16)',
    amber: '#FBBF24',
    amberDim: 'rgba(251, 191, 36, 0.16)',
    blue: '#60A5FA',
    blueDim: 'rgba(96, 165, 250, 0.16)',
  },
};

export const THEME_LIST = Object.values(THEME_PRESETS);
export const DEFAULT_THEME = THEME_PRESETS['pixel-blue'];

export function resolveTheme(themeId?: string | null): ThemePalette {
  if (themeId && THEME_PRESETS[themeId]) {
    return THEME_PRESETS[themeId];
  }
  return THEME_PRESETS['pixel-blue'];
}
