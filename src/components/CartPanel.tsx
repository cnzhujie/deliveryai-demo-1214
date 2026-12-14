import { useTranslation } from 'react-i18next'
import { Check, Minus, Plus, ShoppingBasket, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { money } from '@/lib/utils'
import type { CartItem } from '@/types'

interface CartPanelProps {
  items: CartItem[]
  compact?: boolean
  onQuantity: (uid: string, delta: number) => void
  onSubmit: () => void
}

export function CartPanel({ items, compact, onQuantity, onSubmit }: CartPanelProps) {
  const { t } = useTranslation()
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const people = [...new Set(items.map((item) => item.orderedBy))]

  if (!items.length) {
    return (
      <section className="rounded-3xl border border-charcoal-900/5 bg-white p-6 text-center shadow-card dark:border-white/10 dark:bg-charcoal-700">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rice-100 text-chili-500 dark:bg-charcoal-900/60 dark:text-chili-100"><ShoppingBasket size={26} /></span>
        <h3 className="mt-4 font-bold text-charcoal-900 dark:text-rice-100">{t('cart.empty_title')}</h3>
        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-charcoal-500 dark:text-rice-200/80">{t('cart.empty_desc')}</p>
      </section>
    )
  }

  return (
    <section className={`rounded-3xl border border-charcoal-900/5 bg-white shadow-card dark:border-white/10 dark:bg-charcoal-700 ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex items-center justify-between">
        <div><h3 className="text-lg font-extrabold text-charcoal-900 dark:text-rice-100">{t('cart.title')}</h3><p className="mt-1 text-xs text-charcoal-500 dark:text-rice-200/80">{t('cart.item_count', { count: items.reduce((sum, item) => sum + item.quantity, 0) })}</p></div>
        <span className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-charcoal-700 dark:bg-amber-400/15 dark:text-amber-400"><Users size={13} />{t('cart.people', { count: people.length })}</span>
      </div>
      <div className="mt-5 space-y-4">
        {items.map((item) => (
          <div key={item.uid} className="group flex gap-3 border-b border-charcoal-900/5 pb-4 last:border-0 dark:border-white/10">
            <img src={item.image} alt={item.name} className="h-16 w-16 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2"><p className="truncate font-bold text-charcoal-900 dark:text-rice-100">{item.name}</p><strong className="text-sm text-chili-500 dark:text-chili-100">{money(item.price * item.quantity)}</strong></div>
              <p className="mt-1 truncate text-xs text-charcoal-500 dark:text-rice-200/80">{item.spec}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-semibold text-charcoal-500 dark:text-rice-200/80"><span className="h-5 w-5 rounded-full bg-amber-100 text-center leading-5 text-amber-500 dark:bg-amber-400/20 dark:text-amber-400">{item.orderedBy.slice(0, 1)}</span>{t('cart.ordered_by', { name: item.orderedBy })}</span>
                <div className="flex items-center gap-2 rounded-lg bg-rice-100 p-1 dark:bg-charcoal-900/60">
                  <button onClick={() => onQuantity(item.uid, -1)} className="rounded-md bg-white p-1 text-charcoal-700 shadow-sm dark:bg-charcoal-500/40 dark:text-rice-200" aria-label={t('common.aria_reduce')}>{item.quantity === 1 ? <Trash2 size={13} /> : <Minus size={13} />}</button>
                  <span className="w-4 text-center text-xs font-bold text-charcoal-900 dark:text-rice-100">{item.quantity}</span>
                  <button onClick={() => onQuantity(item.uid, 1)} className="rounded-md bg-chili-500 p-1 text-white dark:bg-chili-600" aria-label={t('common.aria_increase')}><Plus size={13} /></button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-2xl bg-rice-100 p-4 dark:bg-charcoal-900/60">
        <div className="flex justify-between text-sm text-charcoal-500 dark:text-rice-200/80"><span>{t('cart.subtotal')}</span><span>{money(subtotal)}</span></div>
        <div className="mt-2 flex justify-between font-extrabold text-charcoal-900 dark:text-rice-100"><span>{t('cart.estimated')}</span><span className="text-xl text-chili-500 dark:text-chili-100">{money(subtotal)}</span></div>
      </div>
      <Button onClick={onSubmit} className="mt-4 w-full"><Check size={17} />{compact ? t('cart.submit_new') : t('cart.submit')}</Button>
      <p className="mt-3 text-center text-xs text-charcoal-500 dark:text-rice-200/80">{t('cart.submit_hint')}</p>
    </section>
  )
}
