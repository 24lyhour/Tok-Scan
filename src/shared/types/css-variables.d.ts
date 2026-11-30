/** Lets React `style` objects set CSS variables (`--tpl-bg: …`) with type checking — no casts. */
import 'react'

declare module 'react' {
     interface CSSProperties {
          [variable: `--${string}`]: string | number | undefined
     }
}
