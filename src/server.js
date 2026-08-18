import { readFileSync } from 'node:fs'
import { listDevices } from './lzc.js'
import { resolveDeeplinkUrl, sendPush } from './notify.js'

const HTML = readFileSync(new URL('./settings.html', import.meta.url), 'utf8')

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
  })
  res.end(body)
}

function sendHtml(res, html) {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html) })
  res.end(html)
}

function sendJs(res, js) {
  res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'content-length': Buffer.byteLength(js) })
  res.end(js)
}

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
    ...(devicesError !== undefined ? { devicesError } : {}),
  }
}

/** Register the standalone settings page and JSON API on `ctx.webServer`. */
export function registerSettingsServer(ctx, store, logger) {
  const webServer = ctx.get('webServer')
  if (!webServer) {
    logger.warn('webServer service is not available; the LazyCat notification settings page is not mounted')
    return
  }

  const settings = () => store.settings

  const handle = async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x')
    const path = url.pathname

    try {
      if (path === '/lzc-notify/settings' && req.method === 'GET') {
        sendHtml(res, HTML)
        return
      }

      if ((path === '/lzc-notify/client.js' || path === '/plugins/dsh-lazycat-notification/client.js') && req.method === 'GET') {
        const clientJs = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
        sendJs(res, clientJs)
        return
      }

      if (path === '/lzc-notify/api/state' && req.method === 'GET') {
        const state = await collectState(store, settings())
        sendJson(res, 200, state)
        return
      }

      if (path === '/lzc-notify/api/settings' && req.method === 'POST') {
        const patch = await readJsonBody(req)
        const next = store.updateSettings(patch)
        const state = await collectState(store, next)
        sendJson(res, 200, state)
        return
      }

      if (path === '/lzc-notify/api/devices/refresh' && req.method === 'POST') {
        const patch = await readJsonBody(req)
        if (Object.keys(patch).length > 0) store.updateSettings(patch)
        const current = settings()
        const result = await listDevices(current, current.timeoutMs)
        if (!result.ok) {
          sendJson(res, 200, { devices: [], devicesError: result.error })
        } else {
          sendJson(res, 200, { devices: result.devices })
        }
        return
      }

      if (path === '/lzc-notify/api/test' && req.method === 'POST') {
        const patch = await readJsonBody(req)
        if (Object.keys(patch).length > 0) store.updateSettings(patch)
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

      if (path === '/lzc-notify/api/history/clear' && req.method === 'POST') {
        store.data.history = store.data.history.filter(item => item.status !== 'failed')
        store.save()
        sendJson(res, 200, { settings: settings(), history: store.history })
        return
      }

      const historyMatch = /^\/lzc-notify\/api\/history\/([^/]+)(?:\/(retry|resend))?$/.exec(path)
      if (historyMatch !== null) {
        const id = decodeURIComponent(historyMatch[1])
        const action = historyMatch[2]

        if (req.method === 'DELETE' && action === undefined) {
          store.deleteHistory(id)
          sendJson(res, 200, { settings: settings(), history: store.history })
          return
        }

        if (req.method === 'POST' && (action === 'retry' || action === 'resend')) {
          const patch = await readJsonBody(req)
          if (Object.keys(patch).length > 0) store.updateSettings(patch)
          const current = settings()
          const original = store.history.find(item => item.id === id)
          if (!original) {
            sendJson(res, 404, { error: 'history entry not found' })
            return
          }
          const targetsOverride = action === 'retry'
            ? (original.targets ?? []).map(item => ({ deviceId: item.deviceId, name: item.name }))
            : undefined
          const result = await sendPush(store, current, {
            kind: original.kind ?? 'manual',
            title: original.title ?? '',
            body: original.body ?? '',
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
      logger.warn('lzc-notify settings api error: %o', error)
      sendJson(res, 500, { error: error.message ?? String(error) })
    }
  }

  const dispose = webServer.register({ kind: 'prefix', path: '/lzc-notify', handler: handle })
  const disposeTap = webServer.tapIndex((html) => {
    return html.replace('</head>', '<script defer src="/lzc-notify/client.js"></script></head>')
  })

  ctx.effect(() => () => {
    disposeTap()
    dispose()
  }, 'dsh-lazycat-notification: settings web routes')
}
