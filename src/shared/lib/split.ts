/**
 * Splits an amount by weights, exact to the cent (largest remainder): a bill's discount, service
 * charge or VAT over its orders by their subtotals. No weight (all 0) → evenly.
 */
export function splitByShare(amount: number, weights: readonly number[]): number[] {
     if (weights.length === 0) return []
     const sum = weights.reduce((total, w) => total + w, 0)
     const shares = sum > 0 ? weights.map((w) => w / sum) : weights.map(() => 1 / weights.length)
     const totalCents = Math.round(amount * 100)
     const raw = shares.map((share) => share * totalCents)
     const parts = raw.map(Math.floor)
     let left = totalCents - parts.reduce((total, p) => total + p, 0)
     const order = raw
          .map((value, index) => ({ index, rest: value - Math.floor(value) }))
          .sort((a, b) => b.rest - a.rest || a.index - b.index)
     for (const { index } of order) {
          if (left <= 0) break
          parts[index]! += 1
          left -= 1
     }
     return parts.map((p) => p / 100)
}
