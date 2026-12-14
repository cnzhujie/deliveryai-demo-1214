import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chili-500 disabled:pointer-events-none disabled:opacity-50 active:scale-95 dark:focus-visible:ring-chili-100',
  {
    variants: {
      variant: {
        default: 'bg-chili-500 text-white shadow-md hover:bg-chili-600 dark:bg-chili-600 dark:hover:bg-chili-500',
        secondary: 'bg-rice-200 text-charcoal-900 hover:bg-amber-100 dark:bg-charcoal-500/40 dark:text-rice-100 dark:hover:bg-charcoal-500/60',
        outline: 'border border-charcoal-900/10 bg-white text-charcoal-900 hover:border-chili-500/30 hover:bg-chili-50 dark:border-white/15 dark:bg-charcoal-700 dark:text-rice-100 dark:hover:border-chili-100/30 dark:hover:bg-chili-500/15',
        ghost: 'text-charcoal-700 hover:bg-rice-200 dark:text-rice-200 dark:hover:bg-white/10',
      },
      size: { default: 'h-11 px-5', sm: 'h-9 rounded-lg px-3', icon: 'h-11 w-11 p-0' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
))
Button.displayName = 'Button'
