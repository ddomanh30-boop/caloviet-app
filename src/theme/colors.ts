import { ORGANIC_OLIVE_THEME } from '../config/defaultConfig';

export const COLORS = {
  primary: ORGANIC_OLIVE_THEME.primary,
  primaryDark: ORGANIC_OLIVE_THEME.primaryDark,
  primarySoft: ORGANIC_OLIVE_THEME.primarySoft,
  primaryBorder: ORGANIC_OLIVE_THEME.primaryBorder,

  text: ORGANIC_OLIVE_THEME.text,
  textSecondary: ORGANIC_OLIVE_THEME.textSecondary,
  textMuted: ORGANIC_OLIVE_THEME.textMuted,

  background: ORGANIC_OLIVE_THEME.background,
  surface: ORGANIC_OLIVE_THEME.surface,
  surfaceAlt: ORGANIC_OLIVE_THEME.surfaceAlt,
  heroBg: ORGANIC_OLIVE_THEME.heroBg,
  border: ORGANIC_OLIVE_THEME.border,
  divider: ORGANIC_OLIVE_THEME.divider,

  protein: ORGANIC_OLIVE_THEME.protein,
  proteinSoft: ORGANIC_OLIVE_THEME.proteinSoft,
  carb: ORGANIC_OLIVE_THEME.carb,
  carbSoft: ORGANIC_OLIVE_THEME.carbSoft,
  fat: ORGANIC_OLIVE_THEME.fat,
  fatSoft: ORGANIC_OLIVE_THEME.fatSoft,

  warning: ORGANIC_OLIVE_THEME.warning,
  warningSoft: ORGANIC_OLIVE_THEME.warningSoft,
  danger: ORGANIC_OLIVE_THEME.danger,
  dangerSoft: ORGANIC_OLIVE_THEME.dangerSoft,
  info: ORGANIC_OLIVE_THEME.info,
  infoSoft: ORGANIC_OLIVE_THEME.infoSoft,
} as const;

export const SHADOW = {
  card: {
    shadowColor: '#2A2820',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  floating: {
    shadowColor: '#2A2820',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 4,
  },
} as const;
