/** 中文 — 库存分组 (inventory module) */
import type { InventoryStockGroupsContent } from '../en/inventory-stock-groups'

export const inventoryStockGroups: InventoryStockGroupsContent = {
     meta: { title: '库存分组' },
     intro: '库存物品的自定义分组——肉类和鱼、干货、酒吧……所有门店共用一个列表。',
     columns: { name: '分组', items: '物品', order: '顺序', actions: '操作' },
     list: {
          add: '添加分组',
          empty: '还没有分组。添加自己的分组，或从常用分组开始。',
          edit: '重命名',
          delete: '删除',
          deleteTitle: '删除“{name}”？',
          deleteBody: '该分组将被删除。已归档的物品保留其历史记录。',
          deleted: '分组已删除',
          items: { other: '{count} 个物品' },
     },
     usual: {
          button: '添加常用分组',
          names: {
               meatFish: '肉类和鱼',
               vegetables: '蔬菜和水果',
               dryGoods: '干货',
               dairy: '乳制品和蛋',
               drinks: '饮料',
               packaging: '包装',
               other: '其他',
          },
     },
     form: {
          addTitle: '添加分组',
          editTitle: '重命名分组',
          nameEn: '名称（英文）',
          namePlaceholder: '例如：酱料和香料',
          nameKm: '名称（高棉文）',
          nameZh: '名称（中文）',
          sortOrder: '顺序',
          sortOrderHint: '数字越小，在标签和列表中越靠前。',
          save: '保存',
          saving: '正在保存…',
     },
     errors: {
          required: '请填写此项。',
          tooLong: '太长了。',
          numberInvalid: '请输入 0 到 999 之间的数字。',
          tooMany: '分组数量已达上限（50）。',
          inUse: '此分组中仍有物品。请先将它们移到其他分组。',
          generic: '出错了，请重试。',
     },
}
