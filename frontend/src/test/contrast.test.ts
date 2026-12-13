// This test reads a file from disk, which only Node can do; the app code itself never uses Node.
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
  jsdom draws nothing, so axe cannot measure colour contrast. This reads the real colour tokens from
  index.css, for the light and the dark theme, and checks the WCAG AA ratios for the pairs the pages use:
  4.5:1 for text, 3:1 for the borders of form fields and the focus ring.
*/
// Vitest runs from the frontend folder (locally and in CI).
const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8')

function tokensIn(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
}

const light = tokensIn(css.slice(css.indexOf('@theme'), css.indexOf('@keyframes')))
const dark = { ...light, ...tokensIn(css.slice(css.indexOf('prefers-color-scheme: dark'), css.indexOf('@layer base'))) }

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

const TEXT = 4.5
const NON_TEXT = 3

// [foreground, background, minimum ratio]
const pairs: [string, string, number][] = [
  ['ink', 'page', TEXT],
  ['ink', 'surface', TEXT],
  ['ink-muted', 'page', TEXT],
  ['ink-muted', 'surface', TEXT],
  ['accent', 'page', TEXT],
  ['accent', 'surface', TEXT],
  ['accent', 'accent-soft', TEXT],
  ['on-accent', 'accent', TEXT],
  ['on-accent', 'accent-hover', TEXT],
  ['success', 'surface', TEXT],
  ['success', 'success-soft', TEXT],
  ['warning', 'surface', TEXT],
  ['warning', 'warning-soft', TEXT],
  ['danger', 'surface', TEXT],
  ['danger', 'danger-soft', TEXT],
  ['field', 'surface', NON_TEXT],
  ['field', 'page', NON_TEXT],
  ['accent', 'page', NON_TEXT],
]

describe.each([
  ['light', light],
  ['dark', dark],
])('Colour contrast, %s theme', (_theme, tokens) => {
  it.each(pairs)('%s on %s meets %s:1', (foreground, background, minimum) => {
    expect(tokens[foreground], `--color-${foreground} is defined`).toBeDefined()
    expect(tokens[background], `--color-${background} is defined`).toBeDefined()

    expect(contrast(tokens[foreground], tokens[background])).toBeGreaterThanOrEqual(minimum)
  })
})
