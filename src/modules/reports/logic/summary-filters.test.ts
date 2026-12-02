import { describe, expect, it } from 'vitest'

import { EXPORT_SHEETS } from './export-sheets'
import { daysBetween, MAX_REPORT_DAYS, parseSummaryFilters, summaryQuery } from './summary-filters'

const TODAY = '2026-12-02'

describe('parseSummaryFilters', () => {
     it('defaults: today, this branch, every shift, every sheet', () => {
          expect(parseSummaryFilters({}, TODAY)).toEqual({
               from: TODAY,
               to: TODAY,
               scope: 'outlet',
               shifts: null,
               sheets: [...EXPORT_SHEETS],
          })
     })

     it('reads dates, all branches, shifts and sheets (wrong ones dropped)', () => {
          expect(
               parseSummaryFilters(
                    {
                         from: '2026-11-25',
                         to: '2026-12-01',
                         scope: 'all',
                         shift: ['Night', 'outside'],
                         sheet: ['items', 'nope', 'journal'],
                    },
                    TODAY,
               ),
          ).toEqual({
               from: '2026-11-25',
               to: '2026-12-01',
               scope: 'all',
               shifts: ['Night', 'outside'],
               sheets: ['items', 'journal'],
          })
     })

     it('swaps dates the wrong way round; ignores dates that are not dates', () => {
          const f = parseSummaryFilters({ from: '2026-12-02', to: '2026-11-30' }, TODAY)
          expect([f.from, f.to]).toEqual(['2026-11-30', '2026-12-02'])
          expect(parseSummaryFilters({ from: '2026-13-45', to: 'x' }, TODAY).from).toBe(TODAY)
     })

     it('cuts a range longer than a quarter', () => {
          const f = parseSummaryFilters({ from: '2025-01-01', to: '2026-12-02' }, TODAY)
          expect(f.to).toBe('2026-12-02')
          expect(daysBetween(f.from, f.to)).toBe(MAX_REPORT_DAYS)
     })
})

describe('summaryQuery', () => {
     it('writes the filters back as an address query', () => {
          const f = parseSummaryFilters(
               {
                    from: '2026-12-01',
                    to: '2026-12-02',
                    scope: 'all',
                    shift: 'Night',
                    sheet: 'items',
               },
               TODAY,
          )
          expect(summaryQuery(f)).toBe('from=2026-12-01&to=2026-12-02&scope=all&shift=Night')
          expect(summaryQuery(f, true)).toBe(
               'from=2026-12-01&to=2026-12-02&scope=all&shift=Night&sheet=items',
          )
     })
})
