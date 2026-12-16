/** Chinese (Simplified) — have a native speaker review before launch. */
import type { LandingContent } from '../en/landing'

export const landing: LandingContent = {
     meta: {
          title: 'tok-scan：柬埔寨餐厅与咖啡店的二维码菜单、POS、实时库存与 ABA Pay',
          description:
               '为柬埔寨餐厅和咖啡店提供二维码菜单、POS、实时库存与 ABA PAY：顾客用 ABA Mobile 或 KHQR 付款，厨房与吧台显示屏、分店库存、分单付款、美元和瑞尔钱箱、Excel 报表。14 天免费试用。',
          imageTagline: '二维码菜单 · POS · 实时库存 · ABA PAY',
     },
     header: {
          nav: {
               features: '功能',
               how: '使用方式',
               pricing: '价格',
               devices: '安装应用',
               chains: '连锁门店',
               faq: '常见问题',
          },
          login: '登录',
          startTrial: '免费试用',
          freeTrial: '免费试用',
          openMenu: '打开菜单',
          closeMenu: '关闭菜单',
          menu: '菜单',
          mainNav: '主导航',
          premiumTeaser: '5 家门店 · 优先支持',
          perMonth: '/ 月',
          questions: '有疑问？Telegram',
     },
     hero: {
          eyebrow: '为柬埔寨餐厅与咖啡店打造的二维码菜单、POS 与结账',
          titleLine1: '扫码。点餐。支付。',
          titleLine2: '每一张桌。',
          body: '顾客用桌上的二维码菜单点餐，员工在 POS 录入外带订单和外带咖啡，厨房或吧台即时看到每一张订单。收取现金、KHQR 或银行卡，并按美元和瑞尔为每位收银员关闭钱箱——无论一家餐厅、一家咖啡店还是多家门店。',
          bodyShort:
               '二维码菜单、POS、厨房显示屏和结账，一个应用全搞定——餐厅、咖啡店，一家店或多家门店都适用。',
          includesLabel: '一站式',
          includes: ['二维码菜单', 'POS', '厨房显示屏', '钱箱', '员工与班次', '销售报表', '多门店'],
          primaryCta: '免费试用 14 天',
          secondaryCta: '预约演示',
          checks: ['无需信用卡', '15 分钟完成设置', '高棉语、英语和中文'],
          paymentsLabel: '支持的付款方式',
          payments: ['KHQR', 'Visa · Mastercard', '现金 · 美元和瑞尔'],
          visualLabel:
               '顾客手机上的 tok-scan：阿莫克鱼菜单卡、已支付的 KHQR 账单，以及 7 号桌的厨房小票',
          visual: {
               signature: '招牌',
               dish: '阿莫克鱼',
               dishDescription: '椰浆咖喱蒸鱼，香蕉叶盛装。',
               add: '添加',
               paid: '已支付',
               ticketItem: '2× 阿莫克鱼',
               ticketNote: '不要辣 · 加米饭',
               markReady: '标记完成',
          },
     },
     benefits: {
          eyebrow: '老板们为什么选择 tok-scan',
          title: '少丢现金，出餐更快，每晚数字一清二楚。',
          body: 'tok-scan 围绕让餐厅和咖啡店赚钱的关键来打造，而不只是接单。',
          items: {
               cash: {
                    title: '杜绝现金流失',
                    body: '每位收银员开启并清点自己的钱箱，美元和瑞尔分开计算。短款或长款立刻显示，每笔退款都写明操作人和批准人。',
                    proof: '每位收银员独立钱箱',
               },
               speed: {
                    title: '同样的人手，服务更多桌',
                    body: '顾客用桌上的二维码点餐和付款，厨房几秒内就能看到订单。服务员花在点单和送账单上的时间更少。',
                    proof: '扫码点餐 · 厨房显示屏',
               },
               numbers: {
                    title: '每晚掌握经营数字',
                    body: '净销售额、畅销菜品、每位收银员的收款以及现金短款或长款：在报表里、Excel 里，打烊后还会发到 Telegram。',
                    proof: '报表 · Excel · Telegram',
               },
               money: {
                    title: '钱直接到您手里',
                    body: '顾客通过 ABA KHQR、银行卡或现金付款，直接付给您。tok-scan 从不经手您的钱：您只需支付月费套餐。',
                    proof: 'ABA PAY · KHQR',
               },
          },
     },
     businesses: {
          eyebrow: '适用于',
          title: '餐厅、咖啡店及各类门店',
          body: '在设置中开启或关闭桌台、厨房屏幕和先付款，让 tok-scan 适应您的经营方式。',
          items: {
               restaurant: {
                    title: '餐厅',
                    body: '顾客扫描桌上的二维码点餐，厨房即时看到，账单自动累计。可分单、打折并关闭钱箱。',
                    tags: ['桌台二维码', '厨房显示屏', '分单付款'],
               },
               cafe: {
                    title: '咖啡店',
                    body: '在柜台点单并记下顾客名字，或让顾客扫码先付款。杯型、甜度和冰量作为规格，咖啡师看到每一杯。',
                    tags: ['柜台 POS', '先付款', '饮品规格'],
               },
               bakery: {
                    title: '面包店、茶饮与甜品店',
                    body: '柜台快速外带销售，无需桌台。一键标记售罄，每天查看畅销商品。',
                    tags: ['外带', '无需桌台', '畅销商品'],
               },
               bar: {
                    title: '酒吧与夜间场所',
                    body: '每桌账单保持开启，从 POS 或顾客手机加单，最后用现金、KHQR 或银行卡结账。',
                    tags: ['开放账单', '加单', '美元与瑞尔'],
               },
          },
     },
     beforeAfter: {
          eyebrow: '使用前后',
          title: '从纸笔和猜测，到清楚的实时数字',
          body: '使用 tok-scan 的第一天就会改变的事情。',
          without: '没有 tok-scan',
          with: '使用 tok-scan',
          rows: {
               orders: {
                    before: '纸质点单容易丢失或看错，菜品上错。',
                    after: '订单几秒内送到厨房屏幕，备注一条不漏。',
               },
               bills: {
                    before: '员工手工算账，每次算错都是您的损失。',
                    after: '账单自动合计：可拆单、打折，并打印 80 毫米小票。',
               },
               cash: {
                    before: '晚上才数现金，没人知道是谁短款。',
                    after: '每位收银员清点自己的钱箱，美元和瑞尔分开：短款或长款立刻显示。',
               },
               payments: {
                    before: '顾客等账单，您还要核对 KHQR 截图。',
                    after: '顾客用手机通过 ABA 或 KHQR 付款，账单自动标记为已付。',
               },
               reports: {
                    before: '您得打电话到店里问今天生意如何。',
                    after: '打烊后，当天销售额连同 Excel 文件发到 Telegram。',
               },
          },
     },
     showcase: {
          eyebrow: '真实界面',
          title: '看看您的团队每天用的是什么',
          body: '来自演示餐厅的真实界面，不是效果图。点选一个界面看清楚。',
          tabs: 'tok-scan 界面',
          guide: '阅读指南',
          demo: '真实截图 · Mekong Kitchen 为演示餐厅',
          items: {
               digitalMenu: {
                    label: '二维码菜单',
                    title: '客人在餐桌上打开的菜单',
                    body: '客人扫描二维码，用高棉语、英语或中文查看图片和价格，无需等服务员即可点餐。',
               },
               restaurantPos: {
                    label: 'POS',
                    title: '几秒钟完成堂食或外带下单',
                    body: '点选菜品，发送到厨房，账单自动算好服务费、增值税和瑞尔总额。',
               },
               kitchenDisplay: {
                    label: '厨房',
                    title: '厨房即时看到每一张订单',
                    body: '新订单、制作中、待上菜，附桌号和“不要辣”等备注，订单超时会变红提醒。',
               },
               cashDrawer: {
                    label: '钱箱',
                    title: '每一美元和瑞尔都清清楚楚',
                    body: '每位收银员开自己的钱箱，随时看到现在应有的金额：备用金、现金销售、存入和取出。',
               },
               khqrPayments: {
                    label: 'KHQR',
                    title: '客人用手机付账单',
                    body: '客人手机上显示 ABA KHQR 码：钱直接进入您的 ABA 账户，账单立即显示已付。',
               },
               salesReports: {
                    label: '报表',
                    title: '每晚都有清楚的数字',
                    body: '最近 7 天按日期和班次的销售、畅销菜品和每位收银员的收款，并可导出 Excel。',
               },
          },
     },
     how: {
          eyebrow: '使用方式',
          title: '从第一张订单到当天报表',
          body: '顾客无需安装应用，您也无需购买新设备。有手机、平板和电脑，今晚就能开始。',
          steps: {
               scan: {
                    title: '顾客扫码点餐',
                    body: '每张桌子都有专属二维码。菜单在浏览器中以高棉语、英语或中文打开，系统已知道桌号。',
               },
               counter: {
                    title: '或在柜台点单',
                    body: '员工在 POS 上录入外带或堂食订单，附上顾客名字和备注。有无桌台都可以。',
               },
               cook: {
                    title: '厨房或吧台制作',
                    body: '订单几秒内连同备注到达厨房或咖啡师屏幕。没有屏幕？柜台订单直接算作已上菜。',
               },
               pay: {
                    title: '随心付款',
                    body: '美元或瑞尔现金并显示找零、KHQR 或银行卡。可分单、打折，并打印 80 毫米小票。',
               },
               close: {
                    title: '交班',
                    body: '每位收银员清点自己的钱箱，按币种显示多出或短缺，或交接给下一位收银员。每个人都有交班报告。',
               },
               report: {
                    title: '掌握全天',
                    body: '按营业日和班次的销售、畅销菜品、每位员工的收款、钱箱和日记账，单店或全部门店都能看。可导出 Excel，或每晚在 Telegram 上收到。',
               },
          },
     },
     features: {
          eyebrow: '功能',
          title: '繁忙餐厅和咖啡店所需的一切',
          compare: '比较方案',
          learnMore: '了解更多',
          items: {
               menu: {
                    title: '扫码菜单与点餐',
                    body: '照片、杯型、甜度或冰量等规格、加料、售罄状态，以及拇指易触的购物车。菜单支持高棉语、英语和中文。',
               },
               pos: {
                    title: 'POS 与柜台销售',
                    body: '在柜台为外带或堂食点单，填写顾客名字并发送到厨房。有桌台或无桌台都能用。',
               },
               kitchen: {
                    title: '厨房与吧台显示屏',
                    body: '厨房或咖啡吧台的实时订单分三列（新订单、制作中、待上菜），超时计时器变红，每个新订单都有提示音。',
               },
               split: {
                    title: '收银与分单付款',
                    body: '账单可平均分摊，或用现金、KHQR 和银行卡分次付款。支持折扣、退款和 80 毫米小票。找零以美元和瑞尔显示。',
               },
               khqr: {
                    title: 'KHQR、银行卡与现金',
                    body: '顾客用 ABA Mobile 或任何 KHQR 银行 App 在手机上支付账单，款项直接进入您的 ABA 账户。柜台：POS 和顾客显示屏上的 KHQR，以及银行卡和现金。同一张账单不能重复付款。',
               },
               drawer: {
                    title: '美元与瑞尔钱箱',
                    body: '每位收银员开启自己的钱箱，关闭时按面额清点，按币种显示多出或短缺。一键交接给下一位收银员。',
               },
               staff: {
                    title: '员工、角色与班次',
                    body: '经理、收银员、服务员和厨房角色，在共用设备上用 4 位 PIN 登录。记录班次，并生成包含每笔收款的交班报告。',
               },
               outlets: {
                    title: '多门店',
                    body: '整个集团共用一份菜单。每家门店有自己的桌台、员工、钱箱和报表——在侧边栏切换门店。',
               },
               reports: {
                    title: '销售报表与 Excel',
                    body: '按营业日和班次的销售、畅销菜品、按员工销售、每位收银员的每笔收款、钱箱记录以及给会计的日记账。',
               },
          },
     },
     chains: {
          eyebrow: '连锁门店',
          title: '一份菜单。所有门店。一个账号。',
          body: '在一个组织中管理所有门店：一份共享菜单，员工在所属门店拥有各自角色，每位收银员一个钱箱，报表可看单店或整个集团。',
          points: [
               '在侧边栏中切换门店',
               '每家门店有自己的员工、PIN 和班次',
               '销售报表可看单店或全部门店',
               'Premium 和 Chain 方案支持自定义域名（即将推出）',
          ],
          diagramLabel: '包含三家门店的组织示例',
          platform: 'tok·scan 平台',
          platformSub: '方案 · 审核 · 支付合作伙伴',
          organization: '你的组织',
          organizationSub: '所有者和成员 · 共享菜单 · 标志和颜色',
          branch: {
               title: '每个门店',
               items: ['自己的桌台和二维码', '自己的员工、班次和钱箱', '自己的厨房和销售报表'],
          },
          note: '单店餐厅或咖啡店就是只有一家门店的组织——开第二家分店时无需迁移数据。',
     },
     trust: {
          eyebrow: '零风险开始',
          title: '先在最忙的晚上试用，再决定付费',
          body: '老板们换系统前最关心的问题，先在这里回答。',
          items: {
               trial: {
                    title: '免费 14 天，无需信用卡',
                    body: '设置菜单、餐桌和员工，接真实的订单和付款。选择套餐之前，您无需支付任何费用。',
               },
               setup: {
                    title: '15 分钟即可上手',
                    body: '添加菜品，打印餐桌二维码，给每位员工一个 PIN。无需技术人员，无需安装。',
               },
               data: {
                    title: '数据始终属于您',
                    body: '试用结束后不会删除任何数据。销售、付款和报表随时可导出为 Excel。',
               },
               contract: {
                    title: '没有长期合约',
                    body: '按所用套餐付费，随时可取消。开新分店时再添加即可。',
               },
          },
          help: {
               title: '有问题？直接联系 tok-scan 团队',
               body: '在 Telegram 上给我们发消息，预约演示或获取设置帮助。',
               cta: '在 Telegram 上联系我们',
          },
     },
     pricing: {
          eyebrow: '价格',
          title: '按组织计费的简单方案',
          body: '所有方案均可免费试用 14 天。随业务增长添加门店。',
          billingPeriod: '计费周期',
          monthly: '按月',
          yearly: '按年',
          yearlyNote: '免 2 个月',
          perMonth: '/ 月',
          billedYearly: '每年 {amount}',
          billedMonthly: '按月计费',
          volume: '按规模定价',
          custom: '定制',
          note: '价格以美元计。顾客直接付款给您——tok-scan 从不经手这笔钱，只收取订阅费用。',
          plans: {
               starter: {
                    limits: '{outlets} 家门店 · {tables} 张桌 · {staff} 名员工',
                    features: ['扫码菜单与点餐', '厨房与收银', 'KHQR 与现金'],
                    cta: '免费试用',
                    badge: '',
               },
               growth: {
                    limits: '{outlets} 家门店 · {tables} 张桌 · {staff} 名员工',
                    features: ['包含 Starter 全部功能', '分单与部分付款', '报表与导出'],
                    cta: '免费试用',
                    badge: '最受欢迎',
               },
               premium: {
                    limits: '{outlets} 家门店 · {tables} 张桌 · {staff} 名员工',
                    features: [
                         '包含 Growth 全部功能',
                         '优先支持',
                         '自定义域名 · 无 tok-scan 页脚（即将推出）',
                         '高级分析与会员积分（即将推出）',
                    ],
                    cta: '免费试用',
                    badge: '✦ Premium',
               },
               chain: {
                    limits: '门店数量不限 · API',
                    features: [
                         '包含 Premium 全部功能',
                         '专属客户经理与 SLA',
                         'API 与会计系统集成（即将推出）',
                    ],
                    cta: '联系销售',
                    badge: '',
               },
          },
     },
     alerts: {
          eyebrow: 'Telegram 通知',
          title: '随时随地掌握销售，不用打电话问店里',
          body: '每笔付款、退款和当天的营业总额，都会第一时间发到您的 Telegram 群组。即使不在店里，也能尽早发现现金短缺、异常退款和生意清淡的日子。',
          items: {
               receipt: {
                    title: '每一笔进账都看得见',
                    body: '来自 POS 或电子菜单的每笔付款都有收据：卖了什么、怎么付的、由哪位收银员收款。',
               },
               refund: {
                    title: '杜绝违规退款',
                    body: '每笔退款都会告诉您金额、原因、操作人和批准人，没有一笔会被忽略。',
               },
               summary: {
                    title: '打烊不用再对账',
                    body: '打烊后发送：净销售额与上周对比、现金短款或长款、畅销菜品，并附给会计的 Excel 文件。',
               },
               shifts: {
                    title: '谁在上班，一清二楚',
                    body: '谁准时或迟到打卡，以及每个班次结束时的销售额和钱箱。',
               },
          },
          setup: '在“设置 → 通知”中 2 分钟即可连接您的 Telegram 群组。',
          chat: {
               group: '我的餐厅 · 通知',
               bot: 'tok-scan bot',
               receipt: [
                    '🧾 已付款 $15.00 · KHQR + 现金',
                    '📱 电子菜单 · 桌号 T03',
                    '2× 鱼肉阿莫克 — $13.00',
                    '1× 冰咖啡 — $2.00',
                    '合计 $15.00',
                    '👤 收款人 Dara',
               ],
               summary: [
                    '📊 每日汇总',
                    '💰 净销售额 $1,199.80 ▲ 8% 对比上周二',
                    '订单 46 · 平均 $26.08',
                    '⚠️ 现金短款 −$3.50',
               ],
               file: '销售汇总.xlsx',
               clockIn: ['🟢 上班打卡 — Dara（收银员）', '准时 · 06:58'],
          },
     },
     devices: {
          eyebrow: '任何设备',
          title: '今天就能用，用您现有的手机和电脑',
          body: '无需新设备，也无需应用商店：直接从浏览器安装 tok-scan。员工手机、厨房平板和收银电脑看到的都是同样的实时订单。',
          install: '安装 tok-scan',
          yourDevice: '本设备',
          items: {
               android: {
                    title: 'Android 手机或平板',
                    steps: ['在 Chrome 中打开 tok-scan', '点按右上角的 ⋮', '点按“安装应用”'],
               },
               ios: {
                    title: 'iPhone 和 iPad',
                    steps: [
                         '在 Safari 中打开 tok-scan',
                         '点按“分享”（带箭头的方框）',
                         '点按“添加到主屏幕”',
                    ],
               },
               windows: {
                    title: 'Windows',
                    steps: [
                         '在 Edge 或 Chrome 中打开 tok-scan',
                         '点击地址栏右侧的安装图标',
                         '点击“安装”',
                    ],
               },
               mac: {
                    title: 'Mac',
                    steps: [
                         'Chrome 或 Edge：点击地址栏中的安装图标',
                         'Safari：文件 → 添加到程序坞',
                    ],
               },
          },
          googlePlay: '在 Google Play 下载',
          microsoftStore: '从 Microsoft Store 获取',
          points: {
               offline: {
                    title: '断网也不慌',
                    body: '员工会看到清楚的“您已离线”提示，而不是错误页面；网络恢复后，tok-scan 会自动回来。',
               },
               fast: {
                    title: '高峰时段也够快',
                    body: '应用文件保存在每台设备上，即使店里 Wi-Fi 较慢，页面也能快速打开。',
               },
               updates: {
                    title: '无需任何维护',
                    body: '新功能会自动更新到每台设备。无需手动安装更新，也不需要 IT 人员。',
               },
          },
     },
     qrMenu: {
          eyebrow: '柬埔寨餐厅与咖啡店的二维码菜单',
          title: '顾客扫码即可打开的电子菜单',
          body: 'tok-scan 把纸质菜单变成二维码电子菜单。顾客用手机相机扫描桌上的二维码，用高棉语、英语或中文浏览菜单并点餐——无需下载应用。',
          points: [
               '即时修改价格或标记售罄——无需重新印刷菜单',
               '早餐、午餐、晚餐菜单按时间自动切换',
               '订单即时送达厨房，账单自动计算',
               '在柜台用现金、KHQR 或银行卡付款',
          ],
          guideLink: '什么是电子菜单？阅读指南',
          citiesLabel: '适用于以下城市的餐厅、咖啡馆和酒吧：',
          cities: ['金边', '暹粒', '马德望', '西哈努克港', '贡布', '白马'],
     },
     faq: {
          eyebrow: '常见问题',
          title: '店主常问的问题',
          curious: '还有疑问？欢迎通过以下方式联系我们：',
          items: [
               {
                    q: 'tok-scan 是什么？',
                    a: 'tok-scan（也写作 tokscan 或 Tok Scan）是为柬埔寨餐厅、咖啡店和饮品店打造的应用：二维码菜单与点餐、柜台销售 POS、厨房显示屏、现金/KHQR/银行卡结账、美元和瑞尔钱箱、员工班次以及销售报表——支持高棉语、英语和中文，适用于一家店或多家门店。“Tok”在高棉语中是“桌子”的意思。',
               },
               {
                    q: '什么是二维码菜单？',
                    a: '二维码菜单是一种电子菜单，顾客用手机相机扫描桌上的二维码即可打开——无需应用。使用 tok-scan，顾客还可以在同一页面点餐，您几秒钟就能修改价格或售罄菜品。',
               },
               {
                    q: '在柬埔寨，二维码菜单要多少钱？',
                    a: 'tok-scan 套餐每月 {price} 起，包含二维码菜单、点餐、厨房显示屏和账单。所有套餐都可免费试用 14 天，无需绑卡。',
               },
               {
                    q: '二维码菜单可以有高棉语、英语和中文吗？',
                    a: '可以。每道菜都可以有高棉语、英语和中文的名称和描述；顾客可在菜单上切换语言，您也可以设置他们首先看到的语言。',
               },
               {
                    q: '顾客需要下载应用吗？',
                    a: '不需要。顾客扫描桌上的二维码，菜单就会在手机浏览器中打开。适用于任何智能手机，支持高棉语或英语。',
               },
               {
                    q: '顾客付款的钱什么时候到账？',
                    a: '立即到账。顾客在您的柜台用现金、KHQR 或银行卡直接付款给您——tok-scan 从不经手您的钱。我们只收取月度订阅费用。',
               },
               {
                    q: '我可以用一份菜单管理多家分店吗？',
                    a: '可以。一个组织可以有多家门店。菜单共享，每家门店有自己的桌台、员工、钱箱和销售报表。',
               },
               {
                    q: '我需要特殊的打印机或硬件吗？',
                    a: '不需要。厨房显示屏可在任何平板上运行，收银界面可在任何笔记本电脑上运行。发票和 80 毫米小票可直接从浏览器打印到您现有的打印机。',
               },
               {
                    q: '有适用于 Android、iPhone、Windows 或 Mac 的 tok-scan 应用吗？',
                    a: '有。在 Android、iPhone、iPad、Windows 或 Mac 上通过浏览器安装 tok-scan：它会像应用一样在独立窗口中打开，并自动更新。',
               },
               {
                    q: 'tok-scan 没有网络也能用吗？',
                    a: 'tok-scan 需要联网才能接单和收款，这样所有手机、平板和厨房都能看到同样的实时订单和金额。网络断开时，它会显示清楚的“您已离线”提示而不是错误，保留当前打开的页面，并在网络恢复后自动重新打开。',
               },
               {
                    q: '我可以在 Telegram 上收到销售额和收据吗？',
                    a: '可以。在“设置 → 通知”中连接您的 Telegram 群组。tok-scan 会发送每笔付款的收据、退款、员工上下班打卡，并在打烊后发送附带 Excel 文件的每日销售报告。',
               },
               {
                    q: '14 天试用结束后会怎样？',
                    a: '选择一个方案即可继续使用——不会删除任何数据。',
               },
               {
                    q: 'tok-scan 可以作为我餐厅或咖啡店的 POS 吗？',
                    a: '可以。除了二维码菜单，员工还可以在柜台为外带或堂食点单、发送到厨房，并以现金、KHQR 或银行卡收款，支持分次付款、折扣、退款和打印小票。',
               },
               {
                    q: 'tok-scan 适合咖啡店吗？',
                    a: '适合。关闭桌台后在柜台点单并记下顾客名字，或在桌上放二维码让顾客先付款。饮品可设杯型、甜度和冰量等规格，订单显示在咖啡师屏幕上（也可不用），顾客用现金、KHQR 或银行卡付款。',
               },
               {
                    q: '我能看到每位收银员卖了多少、手上有多少现金吗？',
                    a: '可以。每位员工用自己的 PIN 登录，并开启自己的美元和瑞尔钱箱。交班报告列出他们收到的每笔款项，销售报表按人显示，并可导出 Excel。',
               },
          ],
     },
     finalCta: {
          title: '本周就把菜单放上每一张桌子和柜台。',
          body: '免费试用 14 天 · 15 分钟完成设置 · 随时取消',
          primary: '免费试用',
          secondary: '联系销售',
     },
     footer: {
          blurb: '面向柬埔寨餐厅与咖啡店的扫码点餐、厨房显示屏和 KHQR 结账系统。“Tok” 在高棉语中意为“桌子”。',
          payments: 'KHQR · Visa · Mastercard · 现金',
          columns: { product: '产品', company: '公司', legal: '法律' },
          links: {
               features: '功能',
               pricing: '价格',
               chains: '连锁门店',
               about: '关于 tok-scan',
               contact: '联系我们',
               telegram: 'Telegram',
               terms: '服务条款',
               privacy: '隐私政策',
               digitalMenu: '电子菜单',
               restaurantPos: '餐厅 POS',
               cashDrawer: '钱箱',
               install: '安装应用',
               alerts: 'Telegram 通知',
          },
          rights: '© {year} tok-scan · {owner}。保留所有权利。',
          tagline: '扫码 · 点餐 · 支付',
     },
}
