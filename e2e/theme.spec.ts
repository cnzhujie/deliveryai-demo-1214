import { test, expect, type Locator, type Page } from '@playwright/test'

const DARK_LABEL = '切换到黑夜模式'
const LIGHT_LABEL = '当前为黑夜模式，切换到浅色模式'
const EN_DARK_LABEL = 'Switch to dark mode'
const EN_LIGHT_LABEL = 'Dark mode active, switch to light mode'
const CLASS_DARK = /(^|\s)dark(\s|$)/
const DIALOG_SURFACE = 'rgb(52, 49, 45)' // charcoal-700 #34312d
const BODY_SURFACE = 'rgb(33, 31, 28)' // charcoal-900 #211f1c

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

/**
 * 收集深色模式下“大面积不透明浅色表面”：alpha ≥ 0.9、相对亮度 ≥ 0.78、面积 ≥ 2500px²。
 * 用于验收“无突兀白底区域”，只判断关键表面，不做逐像素快照。
 */
async function lightSurfaceOffenders(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const channel = (value: number) => {
      const normalized = value / 255
      return normalized <= 0.04045 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4)
    }
    const offenders: string[] = []
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      const style = getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
      const match = style.backgroundColor.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/)
      if (!match) continue
      const [r, g, b] = match.slice(1, 4).map(Number)
      const alpha = match[4] === undefined ? 1 : Number(match[4])
      const luminance = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
      const rect = element.getBoundingClientRect()
      if (alpha >= 0.9 && luminance >= 0.78 && rect.width * rect.height >= 2500) {
        offenders.push(`${element.tagName.toLowerCase()} ${Math.round(rect.width)}x${Math.round(rect.height)} bg=${style.backgroundColor}`)
      }
    }
    return offenders
  })
}

async function expectNoLightSurfaces(page: Page) {
  await waitThemeTransition(page)
  expect(await lightSurfaceOffenders(page), '深色模式下不应存在大面积不透明浅色表面').toEqual([])
}

test.describe('黑夜模式 - 主题切换与持久化', () => {
  test.use({ colorScheme: 'light' })

  test('THEME-001: 首次进入跟随系统深色偏好', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')

    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    const toggle = page.getByRole('button', { name: LIGHT_LABEL })
    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(toggle.locator('svg')).toHaveClass(/lucide-sun/)
    // 首屏内联脚本同步 color-scheme 与浏览器 chrome 色，减少深色下的亮色区域
    expect(await page.locator('html').evaluate((element) => element.style.colorScheme)).toBe('dark')
    expect(await page.locator('meta[name="theme-color"]').getAttribute('content')).toBe('#211f1c')
  })

  test('THEME-002: 首页入口切换主题，图标与可访问名称同步', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
    const lightToggle = page.getByRole('button', { name: DARK_LABEL })
    await expect(lightToggle.locator('svg')).toHaveClass(/lucide-moon/)
    await expect(lightToggle).toHaveAttribute('aria-pressed', 'false')

    await lightToggle.click()
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    const darkToggle = page.getByRole('button', { name: LIGHT_LABEL })
    await expect(darkToggle.locator('svg')).toHaveClass(/lucide-sun/)
    await expect(darkToggle).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('true')
    expect(await page.locator('html').evaluate((element) => element.style.colorScheme)).toBe('dark')
    expect(await page.locator('meta[name="theme-color"]').getAttribute('content')).toBe('#211f1c')

    await darkToggle.click()
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
    const restoredToggle = page.getByRole('button', { name: DARK_LABEL })
    await expect(restoredToggle).toBeVisible()
    await expect(restoredToggle).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('false')
    expect(await page.locator('meta[name="theme-color"]').getAttribute('content')).toBe('#fbf5ea')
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
    await expect(page.getByRole('button', { name: EN_LIGHT_LABEL })).toBeVisible()
    await page.getByRole('button', { name: 'Switch to elderly mode' }).click()

    const html = page.locator('html')
    await expect(html).toHaveClass(/dark/)
    await expect(html).toHaveClass(/elderly/)
    await expect(html).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { name: 'What shall we order together?' })).toBeVisible()
    // 中英文入口名称同步，不能残留中文
    await expect(page.getByRole('button', { name: EN_DARK_LABEL })).toHaveCount(0)

    await waitThemeTransition(page)
    expect(await html.evaluate((element) => getComputedStyle(element).fontSize)).toBe('20px')
    expect(await backgroundColor(page.locator('body'))).toBe(BODY_SURFACE)

    // 老人模式触控规则在深色下继续生效：2.2rem × 20px = 44px
    const languageButton = page.getByRole('button', { name: 'Switch language' })
    const box = await languageButton.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)

    // 深色 + 老人模式下主要卡片不得退回白色表面
    const firstCard = page.locator('article').first()
    expect(await backgroundColor(firstCard)).not.toBe('rgb(255, 255, 255)')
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

  test('THEME-010: 欢迎页悬浮入口可切换，进入菜单后主题保持', async ({ page }) => {
    await page.goto('/#/welcome')
    await expect(page.getByRole('heading', { name: '欢迎光临沸点！' })).toBeVisible()
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)

    await toggleTheme(page)
    await expectNoLightSurfaces(page)

    await page.getByRole('button', { name: '进入点餐' }).click()
    await expect(page.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    // 顶栏入口接力显示当前状态，可继续切回浅色
    await expect(page.getByRole('button', { name: LIGHT_LABEL })).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('true')
  })

  test('THEME-011: 深色模式下各视图与弹窗无大面积浅色表面', async ({ page }) => {
    await page.goto('/')
    await toggleTheme(page)
    await expectNoLightSurfaces(page) // 首页

    await page.getByRole('button', { name: /A08/ }).first().click()
    await expect(page.getByRole('heading', { name: '欢迎光临沸点！' })).toBeVisible()
    await expectNoLightSurfaces(page) // 欢迎页

    await page.getByRole('button', { name: '进入点餐' }).click()
    await expect(page.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()
    await expectNoLightSurfaces(page) // 菜单 + 顶栏 + 桌面购物车侧栏

    await page.getByRole('button', { name: '呼叫服务' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoLightSurfaces(page) // 桌边服务 Dialog
    await page.getByRole('button', { name: '关闭' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('button', { name: '会员与排号' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoLightSurfaces(page) // 会员 Dialog
    await page.getByRole('button', { name: '关闭' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('button', { name: '订单' }).first().click()
    await expect(page.getByRole('heading', { name: '还没有已提交订单' })).toBeVisible()
    await expectNoLightSurfaces(page) // 订单空态

    await page.goto('/#/checkout')
    await expect(page.getByRole('heading', { name: '核对本桌账单' })).toBeVisible()
    await expectNoLightSurfaces(page) // 结账

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/menu')
    await expect(page.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()
    await expectNoLightSurfaces(page) // 移动端菜单 + 底栏

    await page.locator('article').first().locator('button').last().click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()
    await page.getByRole('button', { name: /查看购物车/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoLightSurfaces(page) // 移动端购物车 Dialog
  })

  test('THEME-012: matchMedia 不可用时回退浅色且手动切换可用', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    await page.addInitScript(() => {
      Object.defineProperty(window, 'matchMedia', { configurable: true, value: undefined })
    })

    await page.goto('/')
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)

    await toggleTheme(page)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dark-mode'))).toBe('true')
    expect(pageErrors).toEqual([])

    await page.reload()
    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    expect(pageErrors).toEqual([])
  })

  test('THEME-013: 非法存储值按无记录处理，首次进入跟随系统', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem('dark-mode', 'unknown')
      } catch {
        // 忽略存储不可用，本用例只验证非法值解析
      }
    })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')

    await expect(page.locator('html')).toHaveClass(CLASS_DARK)
    await expect(page.getByRole('button', { name: LIGHT_LABEL })).toBeVisible()

    // 仍处于“未手动选择”状态：系统切回浅色后实时跟随
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).not.toHaveClass(CLASS_DARK)
  })
})
