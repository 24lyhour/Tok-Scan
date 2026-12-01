/** Chinese (Simplified) — have a native speaker review before launch. */
import type { CommonMessages } from '../en/common'

export const common: CommonMessages = {
     meta: {
          title: 'tok-scan：柬埔寨餐厅二维码菜单与点餐系统',
          titleTemplate: '%s · tok-scan',
          description:
               '把菜单变成二维码菜单：顾客扫码，用手机点餐并通过 KHQR 付款。实时管理餐桌、订单和厨房。免费试用 14 天。',
     },
     language: '语言',
     home: 'tok-scan 首页',
     skipToContent: '跳到主要内容',
     poweredBy: '技术支持',
     actions: {
          continue: '继续',
          back: '返回',
          cancel: '取消',
          save: '保存',
          saveChanges: '保存更改',
          close: '关闭',
          edit: '编辑',
          delete: '删除',
          tryAgain: '重试',
          logIn: '登录',
          logOut: '退出登录',
     },
     logout: {
          title: '退出登录？',
          body: '退出后需要重新登录才能回到 tok-scan。',
          confirm: '退出登录',
          pending: '正在退出…',
     },
     security: {
          checking: '正在检查您的连接…',
          verified: '已验证 · 由 Cloudflare 保护',
          failed: '安全检查无法加载。请刷新页面后重试。',
     },
     mediaLibrary: {
          tile: '点击或将图片拖到这里。',
          tileLibrary: '点击从您的图片中选择，或上传新图片。',
          title: '媒体库',
          subtitle: '您上传过的图片。选择一张，或上传新图片。',
          search: '搜索图片',
          upload: '上传图片',
          uploading: '上传中…',
          drop: '将图片拖到此处即可上传。',
          empty: '还没有图片。上传您的第一张图片。',
          noResults: '没有匹配的图片。',
          loadMore: '加载更多',
          use: '使用此图片',
          hint: 'JPG、PNG 或 WebP · 最大 2 MB · 双击图片即可使用',
          errors: {
               photoType: '请使用 JPG、PNG 或 WebP 图片。',
               photoSize: '图片不能超过 2 MB。',
               generic: '出了点问题，请重试。',
          },
     },
     toast: {
          region: '通知',
          saved: '更改已保存',
          deleted: '已删除',
     },
     states: {
          loading: '加载中…',
          saving: '保存中…',
          saved: '已保存',
          empty: '暂无内容',
          error: '出现问题，请重试。',
          required: '必填',
          optional: '选填',
          soon: '即将推出',
          /** Under a disabled button — followed by a red * */
          fillRequired: '请填写所有标有星号的字段',
     },
}
