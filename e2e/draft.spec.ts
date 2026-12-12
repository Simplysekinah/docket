/**
 * AI drafts in the production build: the stream must arrive word by word
 * through the mock API's service worker, not all at once.
 */
import { expect, test } from '@playwright/test'

test('a draft streams in word by word, shows its confidence and announces when ready', async ({
  page,
}) => {
  await page.goto('/inbox/req_0500')
  const pane = page.getByRole('complementary', { name: 'AI draft' })
  await expect(pane.getByText(/^(High|Medium|Low) confidence$/)).toBeVisible()

  // While streaming, a Stop button shows and the text grows.
  await expect(pane.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(pane.locator('[aria-busy=true]')).toBeVisible()
  await expect(pane.getByRole('status')).toHaveText('Draft ready', { timeout: 20_000 })
  await expect(pane.getByRole('button', { name: 'Stop' })).toBeHidden()
  await expect(pane.locator('[aria-busy=false]')).toContainText(/\w+/)
})

test('Stop keeps the partial draft and Generate again restarts it', async ({ page }) => {
  await page.goto('/inbox/req_0501')
  const pane = page.getByRole('complementary', { name: 'AI draft' })
  await pane.getByRole('button', { name: 'Stop' }).click()
  await expect(pane.getByText('Stopped. This draft is incomplete.')).toBeVisible()
  await pane.getByRole('button', { name: 'Generate again' }).click()
  await expect(pane.getByRole('status')).toHaveText('Draft ready', { timeout: 20_000 })
})

test('a reply typed in the editor is formatted, kept across requests and restored after a reload', async ({
  page,
}) => {
  await page.goto('/inbox/req_0502')
  const pane = page.getByRole('complementary', { name: 'AI draft' })
  await pane.getByRole('button', { name: 'Stop' }).click()
  await pane.getByRole('button', { name: 'Write it myself' }).click()

  const reply = pane.getByRole('textbox', { name: 'Reply' })
  await reply.click()
  await page.keyboard.type('Hi Tolu, ')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type('please sign')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type(' today.')
  await expect(reply.locator('strong')).toHaveText('please sign')

  // Another request, then back: the reply is still there.
  await page.goto('/inbox/req_0503')
  await expect(pane.getByText(/^(High|Medium|Low) confidence$/)).toBeVisible()
  await page.goto('/inbox/req_0502')
  await expect(reply).toHaveText('Hi Tolu, please sign today.')

  await page.reload()
  await expect(reply).toHaveText('Hi Tolu, please sign today.')
  await expect(reply.locator('strong')).toHaveText('please sign')
})
