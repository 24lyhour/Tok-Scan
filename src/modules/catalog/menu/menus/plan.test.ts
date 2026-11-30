import { describe, expect, it } from 'vitest'

import { NEW_MENU, planCategoryMenus, planTableMenus } from './plan'

const LUNCH = 1
const DINNER = 2

describe('planCategoryMenus', () => {
     it('ticking adds the menu; unticking removes it', () => {
          const result = planCategoryMenus(
               [
                    { id: 10, menus: [DINNER] },
                    { id: 11, menus: [LUNCH, DINNER] },
               ],
               LUNCH,
               [DINNER],
               [10],
          )
          expect(result).toEqual({
               updates: [
                    { id: 10, menus: [DINNER, LUNCH] },
                    { id: 11, menus: [DINNER] },
               ],
               orphans: [],
          })
     })

     it('an "every menu" category: ticked = no change; unticked = every other menu', () => {
          const everyMenu = [{ id: 20, menus: [] }]
          expect(planCategoryMenus(everyMenu, LUNCH, [DINNER], [20]).updates).toEqual([])
          expect(planCategoryMenus(everyMenu, LUNCH, [DINNER], []).updates).toEqual([
               { id: 20, menus: [DINNER] },
          ])
     })

     it('a category is never left in no menu', () => {
          expect(planCategoryMenus([{ id: 30, menus: [LUNCH] }], LUNCH, [DINNER], [])).toEqual({
               updates: [],
               orphans: [30],
          })
          // The only menu, and an "every menu" category unticked
          expect(planCategoryMenus([{ id: 31, menus: [] }], LUNCH, [], []).orphans).toEqual([31])
     })

     it('a new menu: ticked categories get it added', () => {
          expect(
               planCategoryMenus([{ id: 40, menus: [LUNCH] }], NEW_MENU, [LUNCH], [40]).updates,
          ).toEqual([{ id: 40, menus: [LUNCH, NEW_MENU] }])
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
