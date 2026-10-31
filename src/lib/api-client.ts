const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
const HTTP_STATUS_NO_CONTENT = 204

export class ApiError extends Error {
  status: number
  /** Machine-readable reason, when the API sends one. Today only
   * `MEMBERSHIP_REQUIRED`, which the admin shell uses to send someone to
   * the membership screen rather than showing a generic failure. */
  code?: string
  /** Whatever else came back in the error body — e.g. `membershipStatus`,
   * which decides whether that screen reads as a first-time pitch or a
   * renewal. */
  details?: Record<string, unknown>

  constructor(status: number, message: string, body?: Record<string, unknown>) {
    super(message)
    this.status = status
    this.code = typeof body?.code === 'string' ? body.code : undefined
    this.details = body
  }
}

// The access token lives in `AuthProvider`'s React state (in memory only,
// never `localStorage`), but `apiFetch` is a plain function every feature's
// api.ts calls directly — not a hook — so it can't read that state itself.
// `AuthProvider` mirrors the token here on every change (login, refresh,
// logout) via `setAuthToken`, so every call site gets it attached
// automatically instead of every single hook across every module having to
// pull it from `useAuth()` and thread it through by hand.
let currentAccessToken: string | null = null

export function setAuthToken(token: string | null) {
  currentAccessToken = token
}

/**
 * Paths that must never trigger the refresh-and-retry below. `/auth/refresh`
 * answering 401 means the session is genuinely over, and retrying it would
 * recurse; `/auth/login` answering 401 means the password was wrong.
 */
const NO_RETRY = ['/auth/refresh', '/auth/login']

/**
 * One in-flight refresh shared by every caller. Without this, a screen that
 * fires six queries on mount past the access token's expiry would start six
 * refreshes, five of which race and lose.
 */
let refreshing: Promise<boolean> | null = null

function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return false
      const body = (await res.json()) as { accessToken?: string }
      if (!body.accessToken) return false
      currentAccessToken = body.accessToken
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })

  return refreshing
}

function request(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(currentAccessToken ? { Authorization: `Bearer ${currentAccessToken}` } : {}),
      ...init?.headers,
    },
  })
}

/**
 * Thin `fetch` wrapper — `credentials: 'include'` so the httpOnly refresh
 * cookie travels with every request, the current access token attached as
 * `Authorization: Bearer …` when one exists, JSON in/out, and a typed
 * `ApiError` on any non-2xx (parsed from Nest's default `{ message }` error
 * body). No HTTP-client dependency added for this — nothing else in this
 * app needs more than that yet.
 *
 * **A 401 is retried once behind a silent refresh.** The access token lives
 * 15 minutes and only in memory, and it used to be refreshed exactly once,
 * when `AuthProvider` mounted. So a tab left open past that expiry failed
 * every write with a bare `Unauthorized` — Apply, moving a candidate, saving
 * a job — and the only cure a user could find was reloading the page. The
 * refresh cookie outlives the access token by design; this is what makes
 * that worth anything.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await request(path, init)

  if (res.status === 401 && !NO_RETRY.some((skip) => path.startsWith(skip))) {
    const refreshed = await refreshSession()
    // Only once: if the retry is refused too, the session really is over and
    // the 401 belongs to the caller.
    if (refreshed) res = await request(path, init)
  }

  if (!res.ok) {
    const body = await res
      .json()
      .then((parsed: Record<string, unknown>) => parsed)
      .catch(() => undefined)
    const raw = body?.message
    const message = Array.isArray(raw) ? String(raw[0]) : typeof raw === 'string' ? raw : undefined
    throw new ApiError(
      res.status,
      message ?? `Request failed with status ${res.status}`,
      body,
    )
  }

  if (res.status === HTTP_STATUS_NO_CONTENT) return undefined as T
  return res.json() as Promise<T>
}
