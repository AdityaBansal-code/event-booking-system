import { describe, expect, it, vi } from 'vitest'
import { ApiError, createApiClient } from './client'

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function setup(options: { token?: string | null; response?: Response; failure?: Error } = {}) {
  const fetchFn = vi.fn<typeof fetch>(async () => {
    if (options.failure) throw options.failure
    return options.response ?? jsonResponse(200, {})
  })
  const onUnauthorized = vi.fn()
  const client = createApiClient({
    fetchFn,
    getToken: () => options.token ?? null,
    onUnauthorized,
  })
  return { client, fetchFn, onUnauthorized }
}

function lastRequest(fetchFn: ReturnType<typeof setup>['fetchFn']) {
  const [url, init] = fetchFn.mock.calls[0]
  return { url, init: init as RequestInit & { headers: Record<string, string> } }
}

describe('api client', () => {
  it('returns the parsed JSON of a successful response', async () => {
    const { client } = setup({ response: jsonResponse(200, [{ id: '1' }]) })

    await expect(client.request('/api/events')).resolves.toEqual([{ id: '1' }])
  })

  it('can return the response headers alongside the data', async () => {
    const response = new Response(JSON.stringify([{ id: '1' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'X-Total-Count': '42' },
    })
    const { client } = setup({ response })

    const result = await client.requestWithHeaders('/api/events')

    expect(result.data).toEqual([{ id: '1' }])
    expect(result.headers.get('x-total-count')).toBe('42')
  })

  it('sends the body as JSON with the matching method and content type', async () => {
    const { client, fetchFn } = setup({ response: jsonResponse(201, { id: 'new' }) })

    await client.request('/api/events', { method: 'POST', body: { name: 'Rock' } })

    const { url, init } = lastRequest(fetchFn)
    expect(url).toBe('/api/events')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ name: 'Rock' }))
    expect(init.headers['Content-Type']).toBe('application/json')
  })

  it('does not send a body or content type for a plain GET', async () => {
    const { client, fetchFn } = setup()

    await client.request('/api/events')

    const { init } = lastRequest(fetchFn)
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(init.headers['Content-Type']).toBeUndefined()
  })

  it('attaches the Bearer token when the user is logged in', async () => {
    const { client, fetchFn } = setup({ token: 'abc.def.ghi' })

    await client.request('/api/events')

    expect(lastRequest(fetchFn).init.headers.Authorization).toBe('Bearer abc.def.ghi')
  })

  it('sends no Authorization header when there is no token', async () => {
    const { client, fetchFn } = setup({ token: null })

    await client.request('/api/auth/login', { method: 'POST', body: {} })

    expect(lastRequest(fetchFn).init.headers.Authorization).toBeUndefined()
  })

  it('returns undefined for a 204 response with no body', async () => {
    const { client } = setup({ response: new Response(null, { status: 204 }) })

    await expect(client.request('/api/events/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('throws an ApiError carrying the status, code and message from the backend', async () => {
    const { client } = setup({
      response: jsonResponse(409, { error: { code: 'DUPLICATE_EVENT_CODE', message: 'Event code ROCK-1 is already in use' } }),
    })

    const failure = await client.request('/api/events', { method: 'POST', body: {} }).catch((error) => error)

    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).toMatchObject({
      status: 409,
      code: 'DUPLICATE_EVENT_CODE',
      message: 'Event code ROCK-1 is already in use',
    })
  })

  it('reports an expired session when a request that carried a token is rejected with 401', async () => {
    const { client, onUnauthorized } = setup({
      token: 'old.token',
      response: jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Invalid or expired token' } }),
    })

    await expect(client.request('/api/events')).rejects.toBeInstanceOf(ApiError)

    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('does not treat a 401 without a token as an expired session, such as a wrong password at login', async () => {
    const { client, onUnauthorized } = setup({
      token: null,
      response: jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Invalid email or password' } }),
    })

    await expect(client.request('/api/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 401,
      message: 'Invalid email or password',
    })

    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('turns a network failure into an ApiError the screens can show', async () => {
    const { client } = setup({ failure: new TypeError('Failed to fetch') })

    await expect(client.request('/api/events')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the server. Check your connection and try again.',
    })
  })

  it('turns an error response that is not our JSON shape into a generic ApiError', async () => {
    const htmlFromAProxy = new Response('<html>Bad Gateway</html>', { status: 502 })
    const { client } = setup({ response: htmlFromAProxy })

    await expect(client.request('/api/events')).rejects.toMatchObject({
      status: 502,
      code: 'UNKNOWN_ERROR',
      message: 'Something went wrong. Please try again.',
    })
  })
})

describe('api client base address', () => {
  it('sends requests to the configured server when the frontend is hosted separately from the API', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => jsonResponse(200, {}))
    const client = createApiClient({
      baseUrl: 'https://api.example.com/',
      fetchFn,
      getToken: () => null,
      onUnauthorized: vi.fn(),
    })

    await client.request('/api/events')

    expect(fetchFn.mock.calls[0][0]).toBe('https://api.example.com/api/events')
  })
})
