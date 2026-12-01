/** Chinese — Privacy Policy and Terms (machine-assisted: have a native speaker check before launch). */
import type { LegalContent } from '../en/legal'

export const legal: LegalContent = {
     updated: '最后更新：{date}',
     contactLabel: '有疑问？请通过 Telegram 联系我们：',
     privacy: {
          metaTitle: '隐私政策',
          metaDescription: 'tok-scan 如何收集、使用和保护餐厅、员工及顾客的数据。',
          title: '隐私政策',
          intro: '本页用简单的语言说明 tok-scan 保存哪些数据、为什么保存，以及您可以做什么。',
          sections: {
               who: {
                    title: '我们是谁',
                    body: [
                         'tok-scan（tok-scan.store）是为柬埔寨餐厅提供的二维码菜单、点餐和结账服务，由 {owner} 运营。',
                         '有关您的数据的任何问题，请通过 Telegram 联系我们：{telegram}。',
                    ],
               },
               collect: {
                    title: '我们收集什么',
                    body: [
                         '餐厅老板和员工：您的姓名、电子邮箱、电话号码和密码（仅以安全哈希形式保存），以及餐厅信息——名称、地址、营业时间、税费和货币设置、菜单、照片和餐桌。',
                         '顾客：您在餐桌上点的菜品和桌号。顾客无需注册账户。',
                         '技术数据：服务器日志中的 IP 地址和浏览器信息，以及注册和登录时用于阻止机器人的安全验证。',
                    ],
               },
               use: {
                    title: '我们如何使用',
                    body: [
                         '用于提供服务：显示菜单、将订单发送到厨房、生成账单并让您登录。',
                         '用于发送账户邮件，例如重置密码和有关您账户的重要通知。',
                         '用于保障 tok-scan 的安全、防止滥用并改进产品。',
                         '我们不出售个人数据。',
                    ],
               },
               payments: {
                    title: '付款',
                    body: [
                         '顾客通过 KHQR 或 ABA 付款时，款项直接进入餐厅自己的银行或商户账户。银行卡和银行信息由银行或支付服务商处理；tok-scan 从不保存卡号。',
                    ],
               },
               cookies: {
                    title: 'Cookie',
                    body: [
                         '我们只使用必要的 Cookie：用于保持您的登录状态、记住您的语言和 Cookie 选择、进行安全验证以及完成 Google 登录。',
                         '只有在您允许的情况下，我们才会使用分析 Cookie。目前我们没有使用。',
                    ],
               },
               providers: {
                    title: '我们使用的服务',
                    body: [
                         '我们使用可信的服务商来运行 tok-scan：Vercel（托管和文件存储）、我们的数据库服务商、Resend（邮件）、Cloudflare Turnstile（防机器人）以及 Google（仅当您选择用 Google 登录时）。',
                         '他们仅为向我们提供服务而处理数据。',
                    ],
               },
               keep: {
                    title: '我们保存多久',
                    body: [
                         '在您的账户有效期间，我们会保存您的数据。餐厅关闭账户后，我们只保留法律要求的内容（例如发票），其余全部删除。',
                    ],
               },
               rights: {
                    title: '您的选择',
                    body: [
                         '您可以要求我们查看、更正或删除您的个人数据，也可以随时更改您的 Cookie 选择。',
                         '如需申请，请通过 Telegram 联系我们：{telegram}。',
                    ],
               },
               changes: {
                    title: '本政策的变更',
                    body: [
                         '本政策变更时，我们会更新顶部的日期。如有重要变更，我们还会通过电子邮件通知餐厅老板。',
                    ],
               },
          },
     },
     terms: {
          metaTitle: '服务条款',
          metaDescription: '使用 tok-scan（为柬埔寨餐厅提供的二维码菜单、点餐和结账服务）的条款。',
          title: '服务条款',
          intro: '这些条款说明了使用 tok-scan 的规则。请在注册前阅读。',
          sections: {
               agreement: {
                    title: '协议',
                    body: [
                         '使用 tok-scan 即表示您接受这些条款。如果您代表企业注册，即表示您确认有权代表该企业。',
                    ],
               },
               service: {
                    title: '服务',
                    body: [
                         'tok-scan 为餐厅提供二维码菜单、点餐、厨房显示和结账工具。随着产品改进，功能可能会有所变化。',
                    ],
               },
               account: {
                    title: '您的账户',
                    body: [
                         '请妥善保管您的登录信息，并保持资料准确。您需对账户中发生的一切负责，包括您的员工所做的操作。',
                    ],
               },
               plans: {
                    title: '免费试用和套餐',
                    body: [
                         '新餐厅可享受 14 天免费试用，无需银行卡。试用结束后，您可选择套餐继续使用 tok-scan。',
                         '价格以美元按月计算，以我们网站上显示的为准。价格变动前我们会提前通知您。',
                    ],
               },
               content: {
                    title: '您的内容',
                    body: [
                         '您拥有自己的菜单、照片和餐厅数据。您允许我们保存这些内容并向您的顾客展示，以便服务正常运行。',
                         '您需确保价格、菜品描述、过敏信息和税费准确无误。',
                    ],
               },
               payments: {
                    title: '顾客付款',
                    body: [
                         '顾客付款通过银行和支付服务商直接进入您自己的商户账户。tok-scan 不是银行，也不持有您的资金。我们审核您的餐厅后才会开启在线付款。',
                    ],
               },
               fairUse: {
                    title: '合理使用',
                    body: [
                         '请勿将 tok-scan 用于任何违法、垃圾信息或滥用行为，也不要试图破坏、复制服务或使其过载。',
                    ],
               },
               availability: {
                    title: '可用性',
                    body: [
                         '我们努力保持 tok-scan 稳定运行，但无法保证服务永不中断，例如在维护期间。',
                    ],
               },
               liability: {
                    title: '责任',
                    body: [
                         'tok-scan 按现状提供。在法律允许的范围内，我们不对间接损失（例如利润损失）负责，我们的总责任以您在过去三个月内支付给我们的费用为限。',
                    ],
               },
               ending: {
                    title: '终止',
                    body: [
                         '您可以随时停止使用 tok-scan。对于违反这些条款的账户，我们可能会暂停其使用。之后，您的数据将按照我们的隐私政策处理。',
                    ],
               },
               law: {
                    title: '法律',
                    body: [
                         '这些条款适用柬埔寨王国法律。有疑问？请通过 Telegram 联系我们：{telegram}。',
                    ],
               },
          },
     },
}
