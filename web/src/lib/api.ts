export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

/** Calls our API. Throws ApiError for an HTTP error and ApiError(0, 'network') when there is no connection. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: init.body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw new ApiError(0, 'network')
  }
  if (!res.ok) {
    const detail = await res.json().then((d) => d.detail, () => '')
    throw new ApiError(res.status, typeof detail === 'string' ? detail : 'other')
  }
  return res.status === 204 ? (undefined as T) : res.json()
}
