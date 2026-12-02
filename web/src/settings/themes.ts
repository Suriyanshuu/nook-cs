// Colour tokens per theme (README §5, §10). Only this file holds colours.
export type Tokens = {
  bg: string
  surface: string
  text: string
  'text-muted': string
  accent: string
  'accent-text': string
  'accent-soft': string // tint for the current step, a chosen answer and Comparison boxes
  border: string
  focus: string
  ok: string
  'ok-soft': string
  'not-yet': string // muted ochre, never alarm-red
  'not-yet-soft': string
  'code-bg': string
  // Calm syntax colours (README §5): few, low saturation, readable on code-bg.
  'code-string': string
  'code-number': string
  'code-keyword': string
}
export type ThemeName = 'standard' | 'soft' | 'high'
export type Mode = 'light' | 'dark'

// A muted green-teal and ochre palette (README §5: soft blues/greens/neutrals; green and brown were preferred).
export const themes: Record<ThemeName, Record<Mode, Tokens>> = {
  standard: {
    light: {
      bg: '#F2F4F1', surface: '#FFFFFF', text: '#1C2A2E', 'text-muted': '#4A585C',
      accent: '#2E6A64', 'accent-text': '#FFFFFF', 'accent-soft': '#E1ECE8', border: '#7C8B88', focus: '#1F5C56',
      ok: '#36704F', 'ok-soft': '#E5EFE8', 'not-yet': '#7A5B2C', 'not-yet-soft': '#F4ECDD', 'code-bg': '#ECF0EE',
      'code-string': '#7A4E1F', 'code-number': '#2F5D86', 'code-keyword': '#1F5C56',
    },
    dark: {
      bg: '#161E20', surface: '#1E282B', text: '#E3EAE8', 'text-muted': '#A9B7B4',
      accent: '#86C2B8', 'accent-text': '#0E2321', 'accent-soft': '#24393A', border: '#63736F', focus: '#A5D6CD',
      ok: '#8FC9A4', 'ok-soft': '#1F3328', 'not-yet': '#D9B57A', 'not-yet-soft': '#3A3020', 'code-bg': '#121A1C',
      'code-string': '#D9B57A', 'code-number': '#9CC3E6', 'code-keyword': '#86C2B8',
    },
  },
  // Soft is the one theme allowed below 4.5:1 for body text. It is never the default.
  soft: {
    light: {
      bg: '#E9ECE8', surface: '#F1F3EF', text: '#455357', 'text-muted': '#5C6A6D',
      accent: '#4E7E78', 'accent-text': '#FFFFFF', 'accent-soft': '#DCE5E1', border: '#7A8784', focus: '#43706A',
      ok: '#527C62', 'ok-soft': '#DFE8E1', 'not-yet': '#806A47', 'not-yet-soft': '#ECE4D6', 'code-bg': '#E2E6E2',
      'code-string': '#755B38', 'code-number': '#4A6985', 'code-keyword': '#43706A',
    },
    dark: {
      bg: '#252C2E', surface: '#2C3436', text: '#B8C3C0', 'text-muted': '#9DA9A6',
      accent: '#86ABA5', 'accent-text': '#1B2726', 'accent-soft': '#33413F', border: '#74837F', focus: '#9DC0BA',
      ok: '#97BBA3', 'ok-soft': '#2F3D34', 'not-yet': '#C6AC82', 'not-yet-soft': '#3E3829', 'code-bg': '#222A2C',
      'code-string': '#C6AC82', 'code-number': '#9DB6CC', 'code-keyword': '#86ABA5',
    },
  },
  high: {
    light: {
      bg: '#FFFFFF', surface: '#FFFFFF', text: '#000000', 'text-muted': '#1F1F1F',
      accent: '#00463F', 'accent-text': '#FFFFFF', 'accent-soft': '#D9EFEA', border: '#000000', focus: '#000000',
      ok: '#00562B', 'ok-soft': '#E0F2E6', 'not-yet': '#5C3D00', 'not-yet-soft': '#F7EBD2', 'code-bg': '#F0F0F0',
      'code-string': '#5C3D00', 'code-number': '#003A66', 'code-keyword': '#00463F',
    },
    dark: {
      bg: '#000000', surface: '#000000', text: '#FFFFFF', 'text-muted': '#EBEBEB',
      accent: '#8FE3D6', 'accent-text': '#000000', 'accent-soft': '#0F2E2A', border: '#FFFFFF', focus: '#FFFFFF',
      ok: '#8DF0B5', 'ok-soft': '#0C2617', 'not-yet': '#FFD27A', 'not-yet-soft': '#2E2410', 'code-bg': '#161616',
      'code-string': '#FFD27A', 'code-number': '#A6D8FF', 'code-keyword': '#8FE3D6',
    },
  },
}

/** WCAG relative-luminance contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
