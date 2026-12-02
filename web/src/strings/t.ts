import en from './en.json'

export type StringKey = keyof typeof en

/** Looks up a UI string and fills {placeholders}. All visible UI text goes through here (README §13). */
export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  return en[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))
}
