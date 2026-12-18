import { describe, expect, it } from 'vitest'

import {
     countDifferences,
     stocktakePrefix,
     portionsLeft,
     adjustmentLine,
     averageCostAfter,
     isSoldStatus,
     nextReceiptNumber,
     receiptPrefix,
     recipeCost,
     recipeMargin,
     roundQty,
     stockUsed,
} from './stock'

describe('recipe cost and margin', () => {
     it('adds each line × the average cost, to the cent', () => {
          // 180 g fish at $0.008/g + 100 ml coconut milk at $0.003/ml + 1 leaf at $0.05
          expect(
               recipeCost([
                    { quantity: 180, averageCost: 0.008 },
                    { quantity: 100, averageCost: 0.003 },
                    { quantity: 1, averageCost: 0.05 },
               ]),
          ).toBe(1.79)
          expect(recipeCost([])).toBe(0)
     })

     it('margin: what is left of the price, and its share', () => {
          expect(recipeMargin(6.5, 1.79)).toEqual({ amount: 4.71, percent: 72.5 })
          expect(recipeMargin(0, 1)).toEqual({ amount: -1, percent: null })
     })
})

describe('stock adjustment → ledger line', () => {
     it('add: opening stock the first time, then an adjustment', () => {
          expect(adjustmentLine('add', 5000, 0, true)).toEqual({ kind: 'opening', quantity: 5000 })
          expect(adjustmentLine('add', 250, 5000, false)).toEqual({ kind: 'adjust', quantity: 250 })
     })

     it('remove and waste take stock out (it may go below zero)', () => {
          expect(adjustmentLine('remove', 300, 100, false)).toEqual({
               kind: 'adjust',
               quantity: -300,
          })
          expect(adjustmentLine('waste', 2, 10, false)).toEqual({ kind: 'waste', quantity: -2 })
     })

     it('count: the difference with what is on hand; nothing when equal', () => {
          expect(adjustmentLine('count', 4200, 5000, false)).toEqual({
               kind: 'adjust',
               quantity: -800,
          })
          expect(adjustmentLine('count', 12, 10, false)).toEqual({ kind: 'adjust', quantity: 2 })
          expect(adjustmentLine('count', 10, 10, false)).toBeNull()
          expect(adjustmentLine('count', 3, 0, true)).toEqual({ kind: 'opening', quantity: 3 })
     })

     it('nothing for zero, and quantities keep 3 decimals', () => {
          expect(adjustmentLine('add', 0, 0, true)).toBeNull()
          expect(adjustmentLine('waste', 0, 5, false)).toBeNull()
          expect(roundQty(0.1 + 0.2)).toBe(0.3)
          expect(adjustmentLine('count', 0.3, 0.1 + 0.2, false)).toBeNull()
     })
})

describe('goods received: average cost and numbers', () => {
     it('weights the old cost by what is on hand', () => {
          // 10 kg at $0.0010/g on hand + 25 kg received at $0.0012/g → $0.001143/g
          expect(averageCostAfter(10_000, 0.001, 25_000, 0.0012)).toBe(0.001143)
     })

     it('nothing on hand (or below zero): the new cost', () => {
          expect(averageCostAfter(0, 0, 5000, 0.003)).toBe(0.003)
          expect(averageCostAfter(-200, 0.002, 1000, 0.003)).toBe(0.003)
     })

     it('nothing received keeps the cost', () => {
          expect(averageCostAfter(100, 0.5, 0, 9)).toBe(0.5)
     })

     it('numbers count up within the restaurant and month', () => {
          const prefix = receiptPrefix('mhb', '2612')
          expect(prefix).toBe('GRN-MHB-2612-')
          expect(nextReceiptNumber(undefined, prefix)).toBe('GRN-MHB-2612-00001')
          expect(nextReceiptNumber('GRN-MHB-2612-00041', prefix)).toBe('GRN-MHB-2612-00042')
          // Last month's number starts the month again
          expect(nextReceiptNumber('GRN-MHB-2611-00099', prefix)).toBe('GRN-MHB-2612-00001')
     })
})

describe('what an order uses from stock', () => {
     const recipes = new Map([
          [
               1,
               [
                    { item: 10, quantity: 180 },
                    { item: 11, quantity: 100 },
               ],
          ],
          [2, [{ item: 11, quantity: 50 }]],
     ])

     it('each line × its recipe, added up per stock item', () => {
          const used = stockUsed(
               [
                    { product: 1, quantity: 2 },
                    { product: 2, quantity: 1 },
               ],
               recipes,
          )
          expect(Object.fromEntries(used)).toEqual({ 10: 360, 11: 250 })
     })

     it('lines without a product or a recipe use nothing', () => {
          expect(
               stockUsed(
                    [
                         { product: null, quantity: 3 },
                         { product: 9, quantity: 1 },
                    ],
                    recipes,
               ).size,
          ).toBe(0)
     })

     it('sold = served or completed', () => {
          expect(isSoldStatus('served')).toBe(true)
          expect(isSoldStatus('completed')).toBe(true)
          expect(isSoldStatus('ready')).toBe(false)
          expect(isSoldStatus('cancelled')).toBe(false)
     })
})

describe('portions left from stock (Inventory → Products)', () => {
     const onHand = new Map([
          [1, 3_600], // chicken, g
          [2, 20_000], // rice, g
          [3, 0.3], // a fraction left
          [4, -50], // below zero
     ])

     it('is the smallest of on hand ÷ per portion, and names the item that limits it', () => {
          // Fried Rice: 200 g rice (100 portions), 80 g chicken (45 portions) → 45, chicken
          expect(
               portionsLeft(
                    [
                         { item: 2, quantity: 200 },
                         { item: 1, quantity: 80 },
                    ],
                    onHand,
               ),
          ).toEqual({ portions: 45, limit: 1 })
     })

     it('counts an item listed twice once, with both amounts', () => {
          expect(
               portionsLeft(
                    [
                         { item: 1, quantity: 100 },
                         { item: 1, quantity: 100 },
                    ],
                    onHand,
               ),
          ).toEqual({ portions: 18, limit: 1 })
     })

     it('keeps whole portions without floating-point slips; nothing or below zero = 0', () => {
          expect(portionsLeft([{ item: 3, quantity: 0.1 }], onHand)).toEqual({
               portions: 3,
               limit: 3,
          })
          expect(portionsLeft([{ item: 4, quantity: 10 }], onHand)).toEqual({
               portions: 0,
               limit: 4,
          })
          expect(portionsLeft([{ item: 9, quantity: 10 }], onHand)).toEqual({
               portions: 0,
               limit: 9,
          })
     })

     it('is null without a recipe', () => {
          expect(portionsLeft([], onHand)).toBeNull()
          expect(portionsLeft([{ item: 1, quantity: 0 }], onHand)).toBeNull()
     })
})

describe('stocktake differences (Inventory → Stocktakes)', () => {
     const onHand = new Map([
          [1, 10],
          [2, 4.5],
          [3, 0],
     ])
     const cost = new Map([
          [1, 0.5],
          [2, 2],
     ])

     it('compares each counted line with what is on hand now', () => {
          const result = countDifferences(
               [
                    { item: 1, counted: 8 },
                    { item: 2, counted: 4.5 },
                    { item: 3, counted: 2 },
               ],
               onHand,
               cost,
          )
          expect(result.lines).toEqual([
               { item: 1, expected: 10, counted: 8, difference: -2, value: -1 },
               { item: 2, expected: 4.5, counted: 4.5, difference: 0, value: 0 },
               { item: 3, expected: 0, counted: 2, difference: 2, value: 0 },
          ])
          expect(result.changed).toBe(2)
          expect(result.value).toBe(-1)
     })

     it('leaves lines that were not counted out', () => {
          const result = countDifferences([{ item: 1, counted: null }], onHand, cost)
          expect(result).toEqual({ lines: [], changed: 0, value: 0 })
     })

     it('treats an item never stocked here as 0 expected', () => {
          const result = countDifferences([{ item: 9, counted: 3 }], onHand, cost)
          expect(result.lines[0]).toMatchObject({ expected: 0, difference: 3 })
     })

     it('numbers stocktakes per restaurant and month', () => {
          expect(stocktakePrefix('mhb', '2612')).toBe('STK-MHB-2612-')
     })
})
