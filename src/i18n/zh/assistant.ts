import type { AssistantContent } from '../en/assistant'

export const assistant: AssistantContent = {
     launcher: {
          open: '与 TOKSCAN 聊天',
          close: '关闭聊天',
     },
     greeting: {
          visitor: { hello: '尊敬的客户，您好', question: 'tok-scan 能为您做些什么？' },
          owner: { hello: '{name}，您好', question: '需要帮忙完成设置吗？' },
          dismiss: '关闭消息',
     },
     panel: {
          title: 'TOKSCAN',
          subtitle: 'AI 助手 · 预览版',
          online: '在线',
          expand: '全屏',
          collapse: '退出全屏',
          welcome: {
               visitor: '您好！我是 TOKSCAN，tok-scan 的智能助手。您可以问我扫码点餐、KHQR 付款、价格或如何开始使用。',
               owner: '您好！我是 TOKSCAN。我可以帮您完成设置：菜单、付款、员工和餐桌二维码。',
          },
          suggestionsLabel: '推荐问题',
          placeholder: '向 TOKSCAN 提问…',
          send: '发送',
          typing: 'TOKSCAN 正在输入…',
          disclaimer: '预览版 —— TOKSCAN 目前只提供简短的预设回答，完整 AI 即将推出。',
     },
     topics: {
          how: '扫码点餐是怎么运作的？',
          khqr: '客人可以用 KHQR 付款吗？',
          pricing: '价格是多少？',
          trial: '开始免费试用',
          menu: '如何添加菜单？',
          payments: '如何连接 KHQR？',
          staff: '如何邀请员工？',
          qr: '什么时候可以打印二维码？',
     },
     answers: {
          how: '客人扫描餐桌上的二维码，即可用英文、高棉文或中文查看菜单并用手机下单。厨房会立即收到订单，账单可通过 KHQR 或在收银台支付。',
          khqr: '可以。连接您自己的 ABA PayWay 账户后，客人可以用 ABA Mobile 或任何 KHQR 银行 App 在手机上支付账单，款项直接进入您的账户。在收银台，员工可在 POS 上显示 KHQR，或收取银行卡或现金（美元或瑞尔），也支持分次付款。',
          pricing: '套餐每月 {price} 起，可免费试用 14 天，无需绑卡。',
          trial: '好选择！创建账户后，添加您的餐厅、第一家门店和餐桌，只需几分钟。',
          fallback:
               '感谢您的提问！我目前还是预览版，只能回答少数话题。请试试下面的问题，或通过 Telegram 联系我们的团队。',
          menu: '菜单管理即将推出：您可以添加带图片和价格的菜品，或通过 CSV 文件一次性导入。',
          payments:
               '在 设置 → 支付 中连接您的 ABA PayWay 账户：客人即可用手机通过 KHQR 付款，收银员也能在收银台显示同一个二维码。银行卡和现金在收银台记录，您可以选择客人和 POS 各自可用的付款方式。',
          staff: '邀请员工功能即将推出：每位员工可按门店分配角色——经理、收银、厨房或服务员。',
          qr: '添加菜单后，即可在菜单中的「二维码」页面打印餐桌二维码，这样客人扫码时不会看到空白页面。',
     },
     actions: {
          signup: '开始免费试用',
          pricing: '查看价格',
          contact: '联系我们的团队',
     },
}
