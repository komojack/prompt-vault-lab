import type { CSSProperties } from 'react'

type IconName = 'bookmark' | 'plus' | 'search' | 'arrow' | 'star' | 'edit' | 'trash' | 'close' | 'logout' | 'copy' | 'check' | 'lock' | 'refresh'
const paths: Record<IconName, string> = {
  bookmark: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4Z',
  plus: 'M12 5v14M5 12h14',
  search: 'M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  star: 'm12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z',
  edit: 'm15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15v5Z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  close: 'm6 6 12 12M18 6 6 18',
  logout: 'M9 4H4v16h5m5-4 4-4-4-4m-6 4h12',
  copy: 'M9 9h11v11H9V9ZM5 15H3V3h12v2',
  check: 'm5 12 4 4L19 6',
  lock: 'M5 10h14v11H5V10ZM8 10V6a4 4 0 0 1 8 0v4m-4 5v2',
  refresh: 'M20 7v5h-5M4 17v-5h5m-4-3a7 7 0 0 1 12-4l3 3M4 16l3 3a7 7 0 0 0 12-4',
}

export function Icon({ name, size = 20, filled = false, style }: { name: IconName; size?: number; filled?: boolean; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={paths[name]} /></svg>
}
