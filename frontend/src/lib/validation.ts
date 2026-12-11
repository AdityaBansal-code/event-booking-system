/** A light shape check only; the server is the final judge of whether an address is acceptable. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export const MIN_PASSWORD_LENGTH = 8
