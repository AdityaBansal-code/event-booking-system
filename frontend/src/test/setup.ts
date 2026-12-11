import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Without globals, React Testing Library does not unmount rendered components between tests by itself.
afterEach(cleanup)
