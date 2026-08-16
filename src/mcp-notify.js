import http from 'node:http'

/**
 * Minimal MCP streamable-http client over a Unix socket.
 * The LightOS skill hub exposes MCP providers on
 * `/run/lightos-skill-hub/broker.sock`; each provider is addressed by the
 * virtual Host header (e.g. `app.cloud.lazycat.app.lazycat-notify-skill.lzcx`).
 */

function mcpHttpRequest({ url, socketPath, body, sessionId }) {
  const target = new URL(url)
  const payload = JSON.stringify(body)
  const headers = {
    host: target.host,
    'content-type': 'application/json',
    'accept': 'application/json, text/event-stream',
    'content-length': Buffer.byteLength(payload),
  }
  if (sessionId) headers['mcp-session-id'] = sessionId
  return new Promise((resolve, reject) => {
    const req = http.request({
      socketPath,
      path: target.pathname + target.search,
      method: 'POST',
      headers,
    }, (res) => {
      const chunks = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve({ status: res.statusCode, headers: res.headers, raw })
      })
    })
    req.on('error', reject)
    req.end(payload)
  })
}

export class McpNotifyClient {
  constructor({ url, socketPath, timeoutMs = 20000 }) {
    this.url = url
    this.socketPath = socketPath
    this.timeoutMs = timeoutMs
    this.sessionId = undefined
    this.initialized = false
    this.nextId = 1
  }

  async initialize() {
    if (this.initialized && this.sessionId) return
    const response = await mcpHttpRequest({
      url: this.url,
      socketPath: this.socketPath,
      body: {
        jsonrpc: '2.0',
        id: this.nextId++,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'dsh-lazycat-notification', version: '0.1.0' },
        },
      },
    })
    if (response.status !== 200) throw new Error(`MCP initialize failed: HTTP ${response.status}`)
    const sessionId = response.headers['mcp-session-id']
    const data = parseJson(response.raw)
    if (data.error) throw new Error(`MCP initialize failed: ${data.error.message}`)
    this.sessionId = sessionId
    this.initialized = true

    // The streamable-http MCP handshake expects notifications/initialized.
    await mcpHttpRequest({
      url: this.url,
      socketPath: this.socketPath,
      sessionId: this.sessionId,
      body: { jsonrpc: '2.0', method: 'notifications/initialized', params: {} },
    })
  }

  async request(method, params) {
    await this.initialize()
    const response = await mcpHttpRequest({
      url: this.url,
      socketPath: this.socketPath,
      sessionId: this.sessionId,
      body: {
        jsonrpc: '2.0',
        id: this.nextId++,
        method,
        params: params ?? {},
      },
    })
    if (response.status !== 200) throw new Error(`MCP ${method} failed: HTTP ${response.status}`)
    const data = parseJson(response.raw)
    if (data.error && /invalid during session initialization/i.test(data.error.message)) {
      // The broker may have restarted or the session expired; retry once with
      // a fresh handshake.
      this.initialized = false
      this.sessionId = undefined
      await this.initialize()
      return this.request(method, params)
    }
    if (data.error) throw new Error(`MCP ${method} failed: ${data.error.message}`)
    return data.result
  }

  async callTool(name, arguments_) {
    return this.request('tools/call', { name, arguments: arguments_ ?? {} })
  }
}

function parseJson(raw) {
  // The broker may wrap the JSON in an SSE frame; be liberal.
  const text = raw.trim()
  if (text.startsWith('{')) return JSON.parse(text)
  const match = /^data:\s*(\{.*\})\s*$/m.exec(text)
  if (match) return JSON.parse(match[1])
  throw new Error(`unparseable MCP response: ${text.slice(0, 200)}`)
}

/** Normalize a list_online_clients tool result to our device list shape. */
export function normalizeMcpDevices(result) {
  const payload = extractStructured(result)
  const devices = Array.isArray(payload?.devices) ? payload.devices : []
  return devices.map(device => ({
    deviceId: device.device_id ?? device.uid,
    name: device.display_name ?? device.name ?? device.remark_name ?? device.device_id ?? '',
    model: device.model ?? '',
    isOnline: device.is_online === true,
  }))
}

/** Normalize a send_client_notification tool result to our result shape. */
export function normalizeMcpSendResult(result) {
  const payload = extractStructured(result)
  const results = Array.isArray(payload?.results) ? payload.results : []
  const normalized = results.map(item => {
    const error = item.error
    // The device API returns Unimplemented when the client has not registered
    // `cloud.lazycat.apis.localdevice.NotificationService`; mark these as
    // unsupported rather than ordinary failures.
    const unsupported = typeof error === 'string' && /Unimplemented|is not registered|Unknown method/i.test(error)
    return {
      deviceId: item.device_id,
      name: item.display_name ?? item.device_id,
      status: item.ok ? 'sent' : (unsupported ? 'unsupported' : 'failed'),
      error: unsupported ? `该客户端不支持系统通知推送（${error}）` : error,
      unsupported,
    }
  })
  const sent = normalized.filter(item => item.status === 'sent').length
  const failed = normalized.filter(item => item.status === 'failed').length
  const unsupported = normalized.filter(item => item.status === 'unsupported').length
  return {
    ok: failed === 0 && unsupported === 0 && sent > 0,
    results: normalized,
    sent,
    failed,
    unsupported,
  }
}

function extractStructured(result) {
  if (result && typeof result === 'object' && result.structuredContent !== undefined) return result.structuredContent
  if (result && typeof result === 'object' && Array.isArray(result.content)) {
    const text = result.content.find(item => item.type === 'text')
    if (text && typeof text.text === 'string') {
      try { return JSON.parse(text.text) } catch {}
    }
  }
  return result
}
