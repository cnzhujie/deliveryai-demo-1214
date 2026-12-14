import { test, expect, type Locator, type Page } from '@playwright/test'

const DARK_LABEL = '切换到黑夜模式'
const LIGHT_LABEL = '当前为黑夜模式，切换到浅色模式'
const CLASS_DARK = /(^|\s)dark(\s|$)/
const DIALOG_SURFACE = 'rgb(52, 49, 45)' // charcoal-700 #34312d

/** 等待全局 250ms 过渡结束后再断言 computed style（见 docs/agent-testing.md）。 */
async function waitThemeTransition(page: Page) {
  await page.waitForTimeout(400)
}

async function backgroundColor(locator: Locator) {
  return locator.evaluate((element) => getComputedStyle(element).backgroundColor)
}

/** 深链接进入菜单：createInitialState 会自动绑定示例桌台。 */
async function openMenu(page: Page) {
  await page.goto('/#/menu')
  await expect(page.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()
}

async function toggleTheme(page: Page) {
  await page.getByRole('button', { name: DARK_LABEL }).click()
  await expect(page.locator('html')).toHaveClass(CLASS_DARK)
}

test.describe('黑夜模式 - 主题切换与持久化', () => {
  test.use({ colorScheme: 'light' })

  test('THEME-001: 首次进入跟随系统深色偏好', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')

    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    const toggle = page.getByRole('button', { name: LIGHT_LABEL })
    await expect(toggle).toBeVisible()
    await expect(toggle.locator('svg')).toHaveClass(/lucide-sun/)
  })

  test('THEME-002: 首页入口切换主题，图标与可访问名称同步', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
    const lightToggle = page.getByRole('button', { name: DARK_LABEL })
    await expect(lightToggle.locator('svg')).toHaveClass(/lucide-moon/)

    await lightToggle.click()
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    const darkToggle = page.getByRole('button', { name: LIGHT_LABEL })
    await expect(darkToggle.locator('svg')).toHaveClass(/lucide-sun/)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('true')

    await darkToggle.click()
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
    await expect(page.getByRole('button', { name: DARK_LABEL })).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('false')
  })

  test('THEME-003: 刷新与 hash 深链接进入后主题保持', async ({ page }) => {
    await page.goto('/')
    await toggleTheme(page)

    await page.reload()
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)

    // 新页面共享同一 context 的 localStorage，等价于从 hash 深链接重新进入
    const deepLinkPage = await page.context().newPage()
    await deepLinkPage.goto('/#/menu')
    await expect(deepLinkPage.locator('html')).toHaveClass(CLASS_DARK)
    await expect(deepLinkPage.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()

    await deepLinkPage.goto('/#/order')
    await expect(deepLinkPage.locator('html')).toHaveClass(CLASS_DARK)
    await expect(deepLinkPage.getByRole('heading', { name: '还没有已提交订单' })).toBeVisible()
    await deepLinkPage.close()
  })

  test('THEME-004: 未手动选择时实时跟随系统偏好且不写入存储', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)

    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)

    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBeNull()
  })

  test('THEME-005: 手动选择优先于后续系统偏好变化', async ({ page }) => {
    await page.goto('/')
    await toggleTheme(page)

    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)

    await page.reload()
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('true')
  })

  test('THEME-006: localStorage 不可用时本次会话仍可切换', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    await page.addInitScript(() => {
      const deny = () => {
        throw new DOMException('storage disabled', 'SecurityError')
      }
      Storage.prototype.getItem = deny
      Storage.prototype.setItem = deny
    })

    await page.goto('/')
    await toggleTheme(page)

    const stored = await page.evaluate(() => {
      try {
        return localStorage.getItem('dark-mode')
      } catch {
        return 'blocked'
      }
    })
    expect(stored).toBe('blocked')
    expect(pageErrors).toEqual([])

    await page.reload()
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
    expect(pageErrors).toEqual([])
  })

  test('THEME-007: 黑夜 + 老人模式 + 英文组合生效', async ({ page }) => {
    await openMenu(page)
    await toggleTheme(page)

    await page.getByRole('button', { name: '切换语言' }).click()
    await expect(page.getByRole('button', { name: 'Dark mode active, switch to light mode' })).toBeVisible()
    await page.getByRole('button', { name: 'Switch to elderly mode' }).click()

    const html = page.locator('html')
    await expect(html).toHaveClass(/dark/)
    await expect(html).toHaveClass(/elderly/)
    await expect(html).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { name: 'What shall we order together?' })).toBeVisible()

    await waitThemeTransition(page)
    expect(await html.evaluate((element) => getComputedStyle(element).fontSize)).toBe('20px')
    expect(await backgroundColor(page.locator('body'))).toBe('rgb(33, 31, 28)')
  })

  test('THEME-008: Dialog 与风险提示在深色下保持可辨识', async ({ page }) => {
    await openMenu(page)
    await toggleTheme(page)

    await page.getByRole('button', { name: '呼叫服务' }).click()
    const serviceDialog = page.getByRole('dialog')
    await expect(serviceDialog).toBeVisible()
    await waitThemeTransition(page)
    expect(await backgroundColor(serviceDialog)).toBe(DIALOG_SURFACE)

    await page.getByRole('button', { name: '关闭' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.locator('article').first().locator('button').last().click()
    await page.getByRole('button', { name: '超级辣' }).click()
    await expect(page.getByText('风险提示')).toBeVisible()
    await expect(page.getByText(/您选择的「超级辣」辣度极高/)).toBeVisible()

    const riskDialog = page.getByRole('dialog').last()
    await waitThemeTransition(page)
    expect(await backgroundColor(riskDialog)).toBe(DIALOG_SURFACE)
    const overlay = page.locator('[data-state="open"][aria-hidden="true"]').last()
    expect(await backgroundColor(overlay)).not.toBe('rgb(255, 255, 255)')
  })

  test('THEME-009: 移动端购物车与订单/结账表面无浅色白底', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await toggleTheme(page)

    const mobilePage = await page.context().newPage()
    await mobilePage.setViewportSize({ width: 390, height: 844 })
    await mobilePage.goto('/#/menu')
    await expect(mobilePage.locator('html')).toHaveClass(CLASS_DARK)
    await expect(mobilePage.getByRole('button', { name: LIGHT_LABEL })).toBeVisible()

    await waitThemeTransition(mobilePage)
    const article = mobilePage.locator('article').first()
    expect(await backgroundColor(article)).toBe(DIALOG_SURFACE)

    await article.locator('button').last().click()
    await mobilePage.getByRole('button', { name: '加入本桌购物车' }).click()
    await mobilePage.getByRole('button', { name: /查看购物车/ }).click()
    const cartDialog = mobilePage.getByRole('dialog')
    await expect(cartDialog).toBeVisible()
    await waitThemeTransition(mobilePage)
    expect(await backgroundColor(cartDialog)).toBe(DIALOG_SURFACE)
    await mobilePage.getByRole('button', { name: '关闭' }).click()

    await mobilePage.goto('/#/order')
    await waitThemeTransition(mobilePage)
    expect(await backgroundColor(mobilePage.locator('main > span').first())).toBe(DIALOG_SURFACE)

    await mobilePage.goto('/#/checkout')
    await waitThemeTransition(mobilePage)
    expect(await backgroundColor(mobilePage.locator('main section').first())).toBe(DIALOG_SURFACE)
    await mobilePage.close()
  })
})
