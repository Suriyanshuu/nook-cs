import { useSyncExternalStore } from 'react'

/** A value kept in localStorage. Reads and writes never throw: storage can be blocked or full. */
export function persisted<T>(key: string, initial: T) {
  let value: T = initial
  try {
    const raw = localStorage.getItem(key)
    if (raw) value = { ...initial, ...JSON.parse(raw) }
  } catch {
    /* storage unavailable: keep the in-memory value */
  }
  const listeners = new Set<() => void>()
  const store = {
    get: () => value,
    set(next: T) {
      value = next
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        /* the value still lives in memory for this visit */
      }
      listeners.forEach((l) => l())
    },
    subscribe(l: () => void) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    use: () => useSyncExternalStore(store.subscribe, store.get),
  }
  return store
}
