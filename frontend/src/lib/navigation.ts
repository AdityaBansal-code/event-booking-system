/**
 * ProtectedRoute remembers the page a visitor asked for in the router state, so after logging in
 * they can be sent back there. The state arrives as `unknown`, so it is checked before use.
 */
export function destinationAfterLogin(state: unknown): string {
  const from = (state as { from?: { pathname?: unknown; search?: unknown } } | null)?.from

  if (typeof from?.pathname === 'string' && from.pathname !== '/login' && from.pathname !== '/register') {
    return from.pathname + (typeof from.search === 'string' ? from.search : '')
  }

  return '/'
}
