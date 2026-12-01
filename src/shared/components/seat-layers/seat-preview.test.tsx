import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SeatPreview } from './seat-preview'

const count = (html: string, seat: string) => html.split(`data-seat="${seat}"`).length - 1

describe('SeatPreview', () => {
     it('draws the same seats as the floor plan, by shape', () => {
          expect(
               count(
                    renderToStaticMarkup(<SeatPreview shape="square" seats={4} label="T01" />),
                    'chair',
               ),
          ).toBe(4)
          expect(
               count(
                    renderToStaticMarkup(<SeatPreview shape="bar" seats={5} label="T02" />),
                    'stool',
               ),
          ).toBe(5)
          expect(
               count(
                    renderToStaticMarkup(<SeatPreview shape="booth" seats={4} label="T03" />),
                    'bench',
               ),
          ).toBe(2)
     })
     it('turns the table, keeps the text, and names itself for screen readers', () => {
          const html = renderToStaticMarkup(
               <SeatPreview shape="long" seats={6} rotation={90} label="T04" caption="6 seats" />,
          )
          expect(html).toContain('data-rotation="90"')
          expect(html).toContain('rotate(90)')
          expect(html).toContain('aria-label="T04 · 6 seats"')
          expect(html).toContain('>6 seats</text>')
     })
     it('the box is the same size for every shape and turn (no jumping)', () => {
          const box = (html: string) => html.match(/viewBox="([^"]+)"/)?.[1]
          expect(box(renderToStaticMarkup(<SeatPreview shape="bar" seats={2} label="A" />))).toBe(
               box(
                    renderToStaticMarkup(
                         <SeatPreview shape="round" seats={8} rotation={270} label="B" />,
                    ),
               ),
          )
     })
})
