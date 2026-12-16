// Any setup scripts you might need go here

// Load .env files
import 'dotenv/config'

import { vi } from 'vitest'

// Pulled in through the modules' page exports: a font loader is a Next.js build step, so under
// Vitest every font is an empty class name. `then` must stay undefined: a mocked module with a
// `then` is taken for a promise and awaited forever (int tests hung on import).
vi.mock(
     'next/font/google',
     () =>
          new Proxy(
               {},
               {
                    has: (_, key) => key !== 'then',
                    get: (_, key) =>
                         key === 'then'
                              ? undefined
                              : () => ({ className: '', variable: '', style: {} }),
               },
          ),
)
vi.mock('next/font/local', () => ({ default: () => ({ className: '', variable: '', style: {} }) }))
