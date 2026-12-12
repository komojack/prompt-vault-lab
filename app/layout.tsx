import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '提示词收藏夹',
  description: '保存好用的提示词，整理属于自己的工作方法。',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body>{children}</body></html>
}
