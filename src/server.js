/**
 * Settings API for the dsh-lazycat-notification client page.
 *
 * The Web client page fetches these same-origin routes. `webServer.register`
 * defaults to `auth: 'required'`, so the browser session cookie the page was
 * served with is the only credential: no token handling lives here.
 */

import { describeTransports, listDevices } from './lzc.js'
import { resolveDeeplinkUrl, sendPush } from './notify.js'

const PREFIX = '/lzc-notify/api'

/** Read a bounded JSON body; an absent body is `{}`. */
async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1024 * 1024) throw new Error('request body too large')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

/** Settings, push history, and (optionally) the device list the page renders. */
async function collectState(store, settings, { includeDevices = true } = {}) {
  let devices = []
  let devicesError
  if (includeDevices) {
    const result = await listDevices(settings, settings.timeoutMs)
    if (result.ok) devices = result.devices
    else devicesError = result.error
  }
  return {
    settings,
    history: store.history,
    devices,
    transport: describeTransports(settings),
    ...(devicesError !== undefined ? { devicesError } : {}),
  }
}

/**
 * Mount `/lzc-notify/api` on the Host web server.
 * @param ctx - context that has the `webServer` service.
 * @param store - notification settings and history store.
 * @param logger - plugin logger.
 * @returns disposer that removes the routes.
 */
export function registerSettingsApi(ctx, store, logger) {
  const webServer = ctx.get('webServer')
  if (!webServer) {
    logger.warn('webServer service is not available; the settings API is not mounted')
    return () => {}
  }

  const settings = () => store.settings

  const handle = async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x')
    const path = url.pathname

    try {
      if (path === `${PREFIX}/state` && req.method === 'GET') {
        sendJson(res, 200, await collectState(store, settings()))
        return
      }

      if (path === `${PREFIX}/settings` && req.method === 'POST') {
        const patch = await readJsonBody(req)
        const next = store.updateSettings(patch)
        sendJson(res, 200, await collectState(store, next))
        return
      }

      if (path === `${PREFIX}/devices` && req.method === 'GET') {
        const current = settings()
        const result = await listDevices(current, current.timeoutMs)
        sendJson(res, 200, result.ok
          ? { devices: result.devices }
          : { devices: [], devicesError: result.error })
        return
      }

      if (path === `${PREFIX}/devices/refresh` && req.method === 'POST') {
        const current = settings()
        const result = await listDevices(current, current.timeoutMs)
        sendJson(res, 200, result.ok
          ? { devices: result.devices }
          : { devices: [], devicesError: result.error })
        return
      }

      if (path === `${PREFIX}/test` && req.method === 'POST') {
        const current = settings()
        const deeplinkUrl = resolveDeeplinkUrl(current, { sessionId: 'test-session', sessionTitle: '测试通知' })
        const result = await sendPush(store, current, {
          kind: 'test',
          title: 'DeepSeek Harness 测试通知',
          body: '这是一条来自 DeepSeek Harness 的懒猫通知测试',
          deeplinkUrl,
        })
        const state = await collectState(store, current, { includeDevices: false })
        sendJson(res, 200, { ...state, testResult: { ok: result.ok, error: result.error } })
        return
      }

      if (path === `${PREFIX}/history/clear` && req.method === 'POST') {
        store.data.history = store.data.history.filter(item => item.status !== 'failed')
        store.save()
        sendJson(res, 200, { settings: settings(), history: store.history })
        return
      }

      const historyMatch = new RegExp(`^${PREFIX}/history/([^/]+)(?:/(retry|resend))?$`).exec(path)
      if (historyMatch !== null) {
        const id = decodeURIComponent(historyMatch[1])
        const action = historyMatch[2]

        if (req.method === 'DELETE' && action === undefined) {
          store.deleteHistory(id)
          sendJson(res, 200, { settings: settings(), history: store.history })
          return
        }

        if (req.method === 'POST' && (action === 'retry' || action === 'resend')) {
          const current = settings()
          const original = store.history.find(item => item.id === id)
          if (!original) {
            sendJson(res, 404, { error: 'history entry not found' })
            return
          }
          // `retry` reuses the original targets; `resend` uses the current ones.
          const targetsOverride = action === 'retry'
            ? (original.targets ?? []).map(item => ({ deviceId: item.deviceId, name: item.name }))
            : undefined
          const result = await sendPush(store, current, {
            kind: original.kind ?? 'manual',
            title: original.title ?? '',
            body: original.body ?? '',
            deeplinkUrl: original.deeplinkUrl ?? '',
          }, { targetsOverride })
          const state = await collectState(store, current, { includeDevices: false })
          sendJson(res, 200, { ...state, actionResult: { ok: result.ok, error: result.error } })
          return
        }

        sendJson(res, 405, { error: 'method not allowed' })
        return
      }

      sendJson(res, 404, { error: 'not found' })
    } catch (error) {
      logger.warn('lzc-notify settings API error: %o', error)
      sendJson(res, 500, { error: error.message ?? String(error) })
    }
  }

  const dispose = webServer.register({ kind: 'prefix', path: PREFIX, handler: handle })
  logger.info('lazycat notification settings API mounted at %s', PREFIX)
  return () => dispose()
}