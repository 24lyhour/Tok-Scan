/** Chinese texts of stock locations (inventory module) — same keys as en. */
import type { InventoryStockLocationsContent } from '../en/inventory-stock-locations'

export const inventoryStockLocations: InventoryStockLocationsContent = {
     meta: { title: '库存位置' },
     intro: '{branch}存放库存的地方：仓库、厨房、吧台。库存按位置分别计算。',
     list: {
          add: '添加位置',
          empty: '此分店还没有库存位置。',
          edit: '编辑',
          archive: '归档',
          archiveTitle: '归档“{name}”？',
          archiveBody: '它将从清单中移除，但保留历史记录。',
          archived: '已归档',
          salesDefault: '售出的菜品从这里扣库存',
          status: { active: '使用中', archived: '已归档' },
     },
     columns: {
          name: '名称',
          kind: '类型',
          sales: '销售',
          actions: '操作',
     },
     usual: {
          button: '添加仓库和厨房',
          store: '仓库',
          kitchen: '厨房',
     },
     kinds: { store: '仓库', kitchen: '厨房', bar: '吧台' },
     form: {
          addTitle: '添加库存位置',
          editTitle: '编辑库存位置',
          name: '名称',
          namePlaceholder: '例如 仓库、冷库、吧台',
          kind: '类型',
          salesDefault: '售出的菜品从这里扣库存',
          salesDefaultHint: '设置配方后，每售出一道菜都会从此位置扣除所用原料。每个分店一个。',
          save: '保存',
          saving: '保存中…',
     },
     errors: {
          required: '请填写此项。',
          tooLong: '内容过长。',
          tooMany: '此分店的位置数量已达上限。',
          generic: '出了点问题，请重试。',
     },
}
