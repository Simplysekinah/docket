/**
 * The Week 2 milestone, end to end: browse, filter and open any of the
 * 1,000 seeded requests by URL, in a real browser against the production build.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'

/** The list's "N requests" count, read from the header. */
async function listTotal(page: Page): Promise<number> {
  const text = await page
    .locator('#request-list header')
    .getByText(/^\d+ requests?$/)
    .textContent()
  return Number(text?.split(' ')[0])
}

function listbox(page: Page, name: string): Locator {
  return page.getByRole('listbox', { name: `${name} requests` })
}

test.describe('opening requests by URL', () => {
  for (const id of ['req_0001', 'req_0500', 'req_1000']) {
    test(`deep link to ${id} opens it and names the tab`, async ({ page }) => {
      await page.goto(`/inbox/${id}`)
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toBeVisible()
      await expect(page).toHaveTitle(/· Docket$/)
      expect(await page.title()).toBe(`${await heading.textContent()} · Docket`)
    })
  }

  test('a deep link survives a reload and Back returns to the list', async ({ page }) => {
    await page.goto('/inbox')
    await expect(listbox(page, 'Inbox')).toBeVisible()
    await page.goto('/inbox/req_0999')
    const subject = await page.getByRole('heading', { level: 1 }).textContent()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(subject ?? '')
    await page.goBack()
    await expect(page).toHaveURL(/\/inbox$/)
    await expect(page.getByText('Select a request from the list to read it.')).toBeVisible()
  })

  test('an unknown id says so and links back to the list', async ({ page }) => {
    await page.goto('/inbox/req_9999')
    await expect(page.getByText('This request doesn’t exist.')).toBeVisible()
    await page.getByRole('link', { name: 'Back to the list' }).click()
    await expect(page).toHaveURL(/\/inbox$/)
  })
})

test.describe('browsing the list', () => {
  test('the Done view keeps few rows in the page and End reaches the last one', async ({
    page,
  }) => {
    await page.goto('/done')
    const list = listbox(page, 'Done')
    await expect(list.getByRole('option').first()).toBeVisible()
    const total = await listTotal(page)
    expect(total).toBeGreaterThan(900)
    expect(await list.getByRole('option').count()).toBeLessThan(30)

    await list.focus()
    await page.keyboard.press('End')
    const last = list.locator(`[role=option][aria-posinset="${total}"]`)
    await expect(last).toBeVisible()
    await expect(last).toHaveAttribute('data-active', /.*/)
    expect(await list.getByRole('option').count()).toBeLessThan(30)
  })

  test('the keyboard opens requests and j moves to the next one', async ({ page }) => {
    await page.goto('/inbox')
    const list = listbox(page, 'Inbox')
    await expect(list.getByRole('option').first()).toBeVisible()
    await list.focus()

    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/inbox\/req_\d{4}$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    const first = page.url()

    await list.focus()
    await page.keyboard.press('j')
    await expect(page).not.toHaveURL(first)
    await expect(list).toBeFocused()
  })
})

test.describe('filtering and sorting', () => {
  test('a filter picked from a menu narrows the list, lives in the URL and survives a reload', async ({
    page,
  }) => {
    await page.goto('/inbox')
    await expect(listbox(page, 'Inbox').getByRole('option').first()).toBeVisible()
    const unfiltered = await listTotal(page)

    await page.getByRole('button', { name: 'Category' }).click()
    await page.getByRole('menuitemcheckbox', { name: 'NDA' }).click()
    await page.keyboard.press('Escape')

    await expect(page).toHaveURL(/\/inbox\?category=nda$/)
    await expect(page.getByRole('button', { name: 'Category: NDA' })).toBeVisible()
    await expect.poll(() => listTotal(page)).toBeLessThan(unfiltered)
    const filtered = await listTotal(page)

    // Every row on screen is an NDA.
    const rows = listbox(page, 'Inbox').getByRole('option')
    for (const row of await rows.all()) await expect(row).toContainText('NDA')

    await page.reload()
    await expect.poll(() => listTotal(page)).toBe(filtered)

    // Opening a request keeps the filter.
    await rows.first().click()
    await expect(page).toHaveURL(/\/inbox\/req_\d{4}\?category=nda$/)
  })

  test('a shared link with filters and sort opens exactly as sent', async ({ page }) => {
    await page.goto('/done?urgency=urgent&sort=oldest')
    await expect(page.getByRole('button', { name: 'Urgency: Urgent' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sort: Oldest first' })).toBeVisible()
    const rows = listbox(page, 'Done').getByRole('option')
    await expect(rows.first()).toContainText('Urgent')
  })

  test('filters that match nothing show No results, and Clear filters restores the list', async ({
    page,
  }) => {
    await page.goto('/waiting?category=nda&urgency=low&assignee=per_ibrahim')
    await expect(page.getByText('No results')).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).last().click()
    await expect(page).toHaveURL(/\/waiting$/)
    await expect(page.getByText('No results')).toBeHidden()
  })
})

test.describe('editing a request', () => {
  test('marking a request Done removes it from the Inbox and keeps it after a reload', async ({
    page,
  }) => {
    await page.goto('/inbox')
    const list = listbox(page, 'Inbox')
    await expect(list.getByRole('option').first()).toBeVisible()
    const before = await listTotal(page)

    await list.getByRole('option').first().click()
    await page.getByRole('button', { name: /^Change status, now/ }).click()
    // The change shows at once (optimistic), but the save takes a moment:
    // wait for it before reloading, or the reload would cancel it.
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        response.request().postData()?.includes('"status":"done"') === true,
    )
    await page.getByRole('menuitemradio', { name: 'Done' }).click()

    await expect(page.getByRole('button', { name: 'Change status, now Done' })).toBeVisible()
    await expect.poll(() => listTotal(page)).toBe(before - 1)
    expect((await saved).ok()).toBe(true)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Change status, now Done' })).toBeVisible()
    await expect.poll(() => listTotal(page)).toBe(before - 1)
  })
})
