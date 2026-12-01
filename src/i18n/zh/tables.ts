/** Chinese — the floor plan (/tables). */
import type { TablesContent } from '../en/tables'

export const tables: TablesContent = {
     meta: { title: '餐桌' },
     floor: {
          zones: '区域',
          hint: '拖动餐桌来调整平面图 · 双击编辑',
          hintReadOnly: '只有老板或管理员可以移动和编辑餐桌。',
          canvasLabel: '{zone}的平面图',
          listLabel: '{zone}的餐桌',
          seats: { other: '{count} 个座位' },
          moveFailed: '无法保存新位置，请重试。',
          empty: '还没有餐桌，请在下方添加。',
          printAll: '打印全部二维码',
          manage: '餐桌数量',
     },
     form: {
          title: '餐桌 {label}',
          zone: '区域',
          zonePlaceholder: '室内、露台、VIP…',
          seats: '座位',
          fewer: '减少座位',
          more: '增加座位',
          shape: '形状',
          shapes: { square: '方形', round: '圆形', long: '长形' },
          qr: '餐桌二维码',
          qrHint: '顾客扫描此码即可打开这张餐桌的菜单。',
          save: '保存餐桌',
          saving: '保存中…',
          saved: '餐桌已保存',
     },
     status: {
          available: '空闲',
          occupied: '有客',
          ordering: '点餐中',
          awaiting: '待付款',
     },
     errors: {
          required: '请选择一项。',
          tooLong: '内容太长。',
          seatsInvalid: '座位数必须是 1 到 40 的整数。',
          generic: '出了点问题，请重试。',
     },
}
