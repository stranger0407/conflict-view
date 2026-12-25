import { test, expect } from '@playwright/test'

test('case detail, saved filter and refresh survive navigation', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Search conflicts').fill('Sudan')
  await page.getByRole('button', { name: 'Open Sudan Civil War' }).click()
  await expect(page.getByRole('dialog')).toContainText('Sudan Civil War')
  await page.getByRole('button', { name: 'Save case' }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Show saved only' }).click()
  await expect(page.locator('.entry')).toHaveCount(1)
  await page.getByLabel('Region', { exact: true }).selectOption('Europe')
  await expect(page.getByText('No saved conflicts match.', { exact: false })).toBeVisible()
  await page.getByText('Clear filters').click()
  await expect(page.locator('.entry')).toHaveCount(24)
  await page.getByTitle('Zoom in').click()
  await expect(page.locator('.viewport svg')).toHaveClass('zoomed')
  await page.getByTitle('Reset map').click()
  await page.getByRole('button', { name: 'Analytics' }).click()
  await expect(page.getByText('Cases by region')).toBeVisible()
  await page.getByRole('button', { name: 'Briefing', exact: true }).click()
  await expect(page.getByText('Report timeline')).toBeVisible()
})

test('reference catalog remains available offline', async ({ page }) => {
  await page.route('**/api/v1/snapshot', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await expect(page.locator('.entry')).toHaveCount(24)
  await expect(page.getByText('No matching headlines in this snapshot.')).toBeVisible()
})

test('dashboard fits desktop and phone widths', async ({ page }, info) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1120, 980, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 960 })
    await expect(page.locator('.entry')).toHaveCount(24)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    const map = await page.locator('.viewport').boundingBox()
    expect(map.y + map.height).toBeLessThan(960)
    expect(map.height).toBeGreaterThan(125)
    const bounds = await page.locator('.legend').boundingBox()
    const zoom = await page.locator('.zoom').boundingBox()
    expect(bounds.x + bounds.width).toBeLessThan(zoom.x)
    await page.screenshot({ path: info.outputPath(width + '.png') })
  }
})

test('annual data is dated, scoped by origin and independent of news', async ({ page }) => {
  const lastSuccess = '2026-07-02T00:00:00Z'
  await page.route('**/api/v1/refugees', (route) =>
    route.fulfill({
      json: {
        lastSuccess,
        checkedAt: '2026-07-03T00:00:00Z',
        observations: [
          { country: 'SD', year: 2023, refugees: 10 },
          { country: 'SD', year: 2025, refugees: 4123 },
          { country: 'UA', year: 2025, refugees: 5310 },
        ],
      },
    }),
  )
  await page.goto('/')
  await page.setViewportSize({ width: 320, height: 720 })
  await page.getByRole('button', { name: 'Open Sudan Civil War' }).click()
  const panel = page.getByRole('region', { name: 'Refugees by origin' })
  await expect(panel).toContainText('4,123 in 2025')
  await expect(panel).toContainText('10 in 2023')
  await expect(panel).not.toContainText('5,310')
  await expect(panel).toContainText('Refresh failed')
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await page.route('**/api/v1/refugees', (route) => route.abort())
  await page.getByRole('button', { name: 'Open Sudan Civil War' }).click()
  await expect(panel).toContainText('Annual figures unavailable')
  await expect(page.getByText('Related coverage', { exact: false })).toBeVisible()
})

test('research compares the same year and preserves gaps, zeroes and small rates', async ({ page }) => {
  const stamp = '2026-01-04T01:00:00Z'
  const series = (observations) => ({ lastSuccess: stamp, checkedAt: stamp, observations })
  await page.route('**/api/v1/indicators', (route) =>
    route.fulfill({
      json: {
        mortality: series([
          { country: 'SD', metric: 'MORTALITY', year: 2025, value: 0.003 },
          { country: 'UA', metric: 'MORTALITY', year: 2025, value: 0 },
          { country: 'SD', metric: 'MORTALITY', year: 2024, value: 1.5 },
        ]),
        economy: series([
          { country: 'SD', metric: 'GDP', year: 2024, value: -8.2 },
          { country: 'SD', metric: 'INFLATION', year: 2025, value: 21.2 },
        ]),
      },
    }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Analytics' }).click()
  const panel = page.getByRole('region', { name: 'Conflict & economy' })
  const row = panel.getByRole('row', { name: /Sudan/ })
  await expect(row.getByRole('cell').nth(0)).toHaveText('<0.01')
  await expect(row.getByRole('cell').nth(1)).toHaveText('—')
  await expect(row.getByRole('cell').nth(2)).toHaveText('21.2%')
  await panel.getByRole('button', { name: 'Deaths / 100k' }).click()
  await expect(panel.getByRole('row').nth(1)).toContainText('Ukraine')
  await panel.getByLabel('Indicator year').selectOption('2024')
  await expect(row.getByRole('cell').nth(1)).toHaveText('-8.2%')
  await panel.getByRole('button', { name: /Show all/ }).click()
  await expect(panel.locator('tbody tr')).toHaveCount(31)
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('a guide can be shared, navigated and read offline', async ({ page }, info) => {
  await page.route('**/api/v1/snapshot', (route) => route.abort())
  await page.goto('/#/conflict/sudan')
  const guide = page.getByRole('dialog')
  await expect(guide.getByRole('heading', { name: 'Sudan Civil War' })).toBeVisible()
  await expect(guide.getByText('Rapid Support Forces (RSF)', { exact: true })).toBeVisible()
  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 920 })
    await page.evaluate(() => document.fonts.ready)
    await guide.getByRole('button', { name: 'Overview', exact: true }).click()
    expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.screenshot({ path: info.outputPath('guide-' + width + '.png') })
    for (const name of ['Parties', 'Timeline', 'Data', 'News', 'Sources']) {
      await guide.getByRole('button', { name, exact: true }).click()
      await expect(guide.locator('[data-part="' + name + '"]')).toBeInViewport()
    }
  }
  await expect(guide.locator('.case-sources a')).toHaveCount(2)
  await guide.getByRole('button', { name: 'Close case' }).click()
  await expect(guide).not.toBeVisible()
  await page.getByLabel('Search conflicts').fill('M23')
  await page.getByRole('button', { name: 'Open DRC Eastern Conflict' }).click()
  await expect(page).toHaveURL(/#\/conflict\/dr-congo$/)
  await page.goBack()
  await expect(guide).not.toBeVisible()
  await page.goForward()
  await expect(guide).toBeVisible()
})
