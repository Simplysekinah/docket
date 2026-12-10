import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ApiError, apiRequest } from './client'
import { toQueryString } from './endpoints'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const Schema = z.object({ ok: z.literal(true) })

describe('apiRequest', () => {
  it('returns parsed data on success', async () => {
    server.use(http.get('*/api/ping', () => HttpResponse.json({ ok: true })))
    await expect(apiRequest('/ping', Schema)).resolves.toEqual({ ok: true })
  })

  it('throws server_error when the response has the wrong shape', async () => {
    server.use(http.get('*/api/ping', () => HttpResponse.json({ ok: 'yes' })))
    await expect(apiRequest('/ping', Schema)).rejects.toMatchObject({ code: 'server_error' })
  })

  it('passes through the error code and message from the server', async () => {
    server.use(
      http.get('*/api/ping', () =>
        HttpResponse.json({ error: { code: 'not_found', message: 'Gone' } }, { status: 404 }),
      ),
    )
    await expect(apiRequest('/ping', Schema)).rejects.toMatchObject({
      code: 'not_found',
      message: 'Gone',
      status: 404,
    })
  })

  it('turns a non-JSON error into server_error', async () => {
    server.use(http.get('*/api/ping', () => new HttpResponse('boom', { status: 502 })))
    await expect(apiRequest('/ping', Schema)).rejects.toMatchObject({
      code: 'server_error',
      status: 502,
    })
  })

  it('turns a dropped connection into network_failure', async () => {
    server.use(http.get('*/api/ping', () => HttpResponse.error()))
    const error = await apiRequest('/ping', Schema).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'network_failure', status: 0 })
  })
})

describe('toQueryString', () => {
  it('joins arrays with commas and skips empty values', () => {
    expect(
      toQueryString({ status: ['new', 'done'], category: [], q: '', assignee: 'unassigned' }),
    ).toBe('?status=new%2Cdone&assignee=unassigned')
  })

  it('returns an empty string when there is nothing to send', () => {
    expect(toQueryString({})).toBe('')
  })
})
