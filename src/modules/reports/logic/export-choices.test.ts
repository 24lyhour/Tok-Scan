import { describe, expect, it } from 'vitest'

import { draftBase, keptDraft, keptSheets, keptShifts, shiftsToKeep } from './export-choices'
import { EXPORT_SHEETS } from './export-sheets'

const ALL = ['s1', 's2', 'outside']

describe('keptSheets', () => {
     it('keeps the saved sheets in file order and drops unknown ones', () => {
          expect(keptSheets(['journal', 'gone', 'summary'])).toEqual(['summary', 'journal'])
     })
     it('keeps an empty choice (the dialog asks for a sheet)', () => {
          expect(keptSheets([])).toEqual([])
     })
     it('falls back to every sheet when nothing saved is known or it is not a list', () => {
          expect(keptSheets(['gone'])).toEqual([...EXPORT_SHEETS])
          expect(keptSheets('summary')).toEqual([...EXPORT_SHEETS])
          expect(keptSheets(undefined)).toEqual([...EXPORT_SHEETS])
     })
})

describe('keptShifts', () => {
     it('keeps the shifts that still exist', () => {
          expect(keptShifts(['s2', 'old'], ALL)).toEqual(['s2'])
     })
     it('reads every shift, or none known, as null (= every shift)', () => {
          expect(keptShifts(['s1', 's2', 'outside'], ALL)).toBeNull()
          expect(keptShifts(['old'], ALL)).toBeNull()
          expect(keptShifts(null, ALL)).toBeNull()
     })
     it('keeps an empty choice', () => {
          expect(keptShifts([], ALL)).toEqual([])
     })
})

describe('shiftsToKeep', () => {
     it('saves every shift as null so later shifts are included', () => {
          expect(shiftsToKeep(['outside', 's1', 's2'], ALL)).toBeNull()
          expect(shiftsToKeep(['s1'], ALL)).toEqual(['s1'])
     })
})

describe('keptDraft', () => {
     const initial = {
          from: '2026-12-01',
          to: '2026-12-07',
          scope: 'outlet' as const,
          shifts: null,
     }
     const base = draftBase(initial)
     const draft = {
          base,
          open: true,
          from: '2026-12-02',
          to: '2026-12-05',
          scope: 'all',
          tab: 'items',
     }

     it('brings back the draft of the same page', () => {
          expect(keptDraft(draft, base)).toEqual({ ...draft, shifts: undefined })
     })
     it('ignores a draft of other days or a broken one', () => {
          expect(keptDraft(draft, draftBase({ ...initial, to: '2026-12-08' }))).toBeNull()
          expect(keptDraft({ ...draft, from: 'yesterday' }, base)).toBeNull()
          expect(keptDraft({ ...draft, to: '2026-11-30' }, base)).toBeNull()
          expect(keptDraft({ ...draft, scope: 'planet' }, base)).toBeNull()
          expect(keptDraft('x', base)).toBeNull()
     })
     it('falls back to the first tab and keeps shift choices', () => {
          expect(keptDraft({ ...draft, tab: 'gone', shifts: ['s1', 3] }, base)).toMatchObject({
               tab: 'summary',
               shifts: ['s1'],
          })
     })
})
