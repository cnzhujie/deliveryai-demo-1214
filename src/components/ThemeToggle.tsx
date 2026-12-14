import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ThemeToggleProps {
  dark: boolean
  onToggle: () => void
  className?: string
}

/** 顶栏/首页悬浮共用的主题切换入口：图标与可访问名称随当前主题变化 */
export function ThemeToggle({ dark, onToggle, className }: ThemeToggleProps) {
  const { t } = useTranslation()
  const label = dark ? t('common.aria_theme_light') : t('common.aria_theme_dark')
  return (
    <Button
      variant="outline"
      size="icon"
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-pressed={dark}
      className={cn('rounded-full', className)}
    >
      {dark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
    </Button>
  )
}
