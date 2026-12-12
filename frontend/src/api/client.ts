/** A failed API call, carrying the backend's error code so screens can react to specific cases. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export interface ApiClientOptions {
  getToken: () => string | null
  /** Called when the server rejects a token we sent, meaning the session has expired. */
  onUnauthorized: () => void
  fetchFn?: typeof fetch
  /** Where the API lives. Empty (the default) means the same address as the page, as in development. */
  baseUrl?: string
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
}

const NETWORK_MESSAGE = 'Cannot reach the server. Check your connection and try again.'
const UNKNOWN_MESSAGE = 'Something went wrong. Please try again.'

/** Reads the backend's { error: { code, message } } shape; anything else becomes a generic error. */
async function toApiError(response: Response): Promise<ApiError> {
  try {
    const { error } = await response.json()
    if (typeof error?.code === 'string' && typeof error?.message === 'string') {
      return new ApiError(response.status, error.code, error.message)
    }
  } catch {
    // The body was not JSON, for example an HTML error page from a proxy.
  }
  return new ApiError(response.status, 'UNKNOWN_ERROR', UNKNOWN_MESSAGE)
}

export function createApiClient({
  baseUrl = '',
  getToken,
  onUnauthorized,
  fetchFn = (input, init) => fetch(input, init),
}: ApiClientOptions) {
  const apiOrigin = baseUrl.replace(/\/+$/, '')

  /** Like request, but also hands back the response headers, for endpoints that report extra facts in them. */
  async function requestWithHeaders<T = unknown>(
    path: string,
    { method = 'GET', body }: RequestOptions = {},
  ): Promise<{ data: T; headers: Headers }> {
    const token = getToken()
    const headers: Record<string, string> = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = `Bearer ${token}`

    let response: Response
    try {
      response = await fetchFn(`${apiOrigin}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', NETWORK_MESSAGE)
    }

    if (response.ok) {
      const data = (response.status === 204 ? undefined : await response.json()) as T
      return { data, headers: response.headers }
    }

    // A 401 with no token is just a failed login, not an expired session.
    if (response.status === 401 && token) onUnauthorized()
    throw await toApiError(response)
  }

  async function request<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return (await requestWithHeaders<T>(path, options)).data
  }

  return { request, requestWithHeaders }
}

export type ApiClient = ReturnType<typeof createApiClient>
