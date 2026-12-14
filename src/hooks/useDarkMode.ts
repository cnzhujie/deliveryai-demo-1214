import { useCallback, useEffect, useState } from 'react'
import { DARK_MODE_STORAGE_KEY, THEME_COLOR, parseStoredTheme, resolveInitialTheme, type ThemeSnapshot } from '@/lib/theme'

/**
 * 黑夜模式状态管理 hook。
 * 优先级：localStorage['dark-mode'] > 系统 prefers-color-scheme > 浅色。
 * 未手动选择前实时跟随系统；手动选择后持久化并忽略系统变化。
 * localStorage / matchMedia 不可用时降级，不报错不阻塞。
 */
export function useDarkMode() {
  const [state, setState] = useState<ThemeSnapshot>(() => resolveInitialTheme(readStoredTheme(), systemPrefersDark()))

  useEffect(() => {
    applyTheme(state.dark)
  }, [state.dark])

  useEffect(() => {
    if (state.manual || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      setState((prev) => (prev.manual ? prev : { ...prev, dark: event.matches }))
    }
    if (mql.addEventListener) mql.addEventListener('change', onChange)
    else mql.addListener?.(onChange)
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange)
      else mql.removeListener?.(onChange)
    }
  }, [state.manual])

  const toggle = useCallback(() => {
    setState((prev) => {
      const next = { dark: !prev.dark, manual: true }
      try {
        localStorage.setItem(DARK_MODE_STORAGE_KEY, next.dark ? 'true' : 'false')
      } catch {
        // localStorage 不可用时本次会话仍生效，仅不持久化
      }
      return next
    })
  }, [])

  return { dark: state.dark, toggle }
}

function readStoredTheme(): boolean | null {
  try {
    return parseStoredTheme(localStorage.getItem(DARK_MODE_STORAGE_KEY))
  } catch {
    // localStorage 不可用：按系统偏好
    return null
  }
}

function systemPrefersDark(): boolean {
  try {
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
    }
  } catch {
    // matchMedia 不可用：回退浅色
  }
  return false
}

function applyTheme(dark: boolean) {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light)
}
