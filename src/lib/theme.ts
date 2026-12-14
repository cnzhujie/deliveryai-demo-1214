/**
 * 主题偏好的纯逻辑：可被 hook 与单元测试复用，不依赖 DOM。
 * 存储键 `dark-mode` 与 index.html 首屏内联脚本保持一致。
 */
export const DARK_MODE_STORAGE_KEY = 'dark-mode'

export const THEME_COLOR = { light: '#fbf5ea', dark: '#211f1c' } as const

/** localStorage 中记录的偏好：true=黑夜 / false=浅色 / null=无记录 */
export type ThemePreference = boolean | null

export interface ThemeSnapshot {
  dark: boolean
  manual: boolean
}

/** 只接受 'true'/'false'，其他值（含 null）视为无记录 */
export function parseStoredTheme(value: string | null | undefined): ThemePreference {
  if (value === 'true') return true
  if (value === 'false') return false
  return null
}

/** 手动选择优先于系统偏好；无记录时跟随系统且不视为手动 */
export function resolveInitialTheme(stored: ThemePreference, systemPrefersDark: boolean): ThemeSnapshot {
  if (stored !== null) return { dark: stored, manual: true }
  return { dark: systemPrefersDark, manual: false }
}
