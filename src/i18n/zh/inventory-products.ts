/** Chinese texts of Inventory → Products (inventory module) — same keys as en. */
import type { InventoryProductsContent } from '../en/inventory-products'

export const inventoryProducts: InventoryProductsContent = {
     meta: { title: '产品' },
     intro: '根据配方，按 {location}（已上菜订单扣减库存的位置）的库存，计算 {branch} 每道菜还能做多少份。',
     noSalesLocation: '请先选择已上菜订单扣减库存的位置，才能查看剩余份数。',
     chooseSalesLocation: '选择销售位置',
     tabsLabel: '显示',
     tabs: { all: '全部', low: '偏低', out: '售罄', missing: '无配方' },
     searchPlaceholder: '搜索菜品',
     noMatch: '没有匹配的菜品。',
     noProducts: '菜单上还没有菜品。',
     tableCaption: '每道菜剩余份数',
     soldLabel: '售出时间',
     soldPeriods: { today: '今天', week: '最近 7 天' },
     totalDishes: '合计 · {count} 道菜品',
     columns: {
          product: '菜品',
          category: '分类',
          portions: '剩余份数',
          limit: '最先用完',
          sold: { today: '今日售出', week: '售出 · 7 天' },
     },
     low: '偏低',
     out: '售罄',
     onHand: '（剩 {quantity}）',
     setRecipe: '设置配方',
     draft: '草稿',
}
