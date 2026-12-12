import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Without globals, React Testing Library does not unmount rendered components between tests by itself.
afterEach(cleanup)

// The default 1 second wait for something to appear is tight on a busy machine or a CI runner, and led to
// tests that passed alone but failed when the whole suite ran with coverage.
configure({ asyncUtilTimeout: 4000 })
