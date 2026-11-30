import { describe, expect, it } from 'vitest'

import { NEW_MENU, planCategoryMenus, planTableMenus } from './plan'

const LUNCH = 1
const DINNER = 2

describe('planCategoryMenus', () => {
     it('ticking adds the menu; unticking removes it; others untouched', () => {
          expect(
               planCategoryMenus(
                    [
                         { id: 10, menus: [DINNER] },
                         { id: 11, menus: [LUNCH, DINNER] },
                         { id: 12, menus: [DINNER] },
                    ],
                    LUNCH,
                    [10],
               ),
          ).toEqual([
               { id: 10, menus: [DINNER, LUNCH] },
               { id: 11, menus: [DINNER] },
          ])
     })

     it('unticking the only menu leaves the category in no menu (hidden, not spread)', () => {
          expect(planCategoryMenus([{ id: 30, menus: [LUNCH] }], LUNCH, [])).toEqual([
               { id: 30, menus: [] },
          ])
     })

     it('a category in no menu is added when ticked', () => {
          expect(planCategoryMenus([{ id: 20, menus: [] }], LUNCH, [20])).toEqual([
               { id: 20, menus: [LUNCH] },
          ])
     })

     it('a new menu: ticked categories get it added', () => {
          expect(planCategoryMenus([{ id: 40, menus: [LUNCH] }], NEW_MENU, [40])).toEqual([
               { id: 40, menus: [LUNCH, NEW_MENU] },
          ])
     })
})

describe('planTableMenus', () => {
     it('ticked tables get the menu; unticked ones that had it are freed; others untouched', () => {
          expect(
               planTableMenus(
                    [
                         { id: 1, menu: null },
                         { id: 2, menu: LUNCH },
                         { id: 3, menu: DINNER },
                    ],
                    LUNCH,
                    [1],
               ),
          ).toEqual([
               { id: 1, menu: LUNCH },
               { id: 2, menu: null },
          ])
     })
})
