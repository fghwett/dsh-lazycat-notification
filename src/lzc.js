import { spawn } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { McpNotifyClient, normalizeMcpDevices, normalizeMcpSendResult } from './mcp-notify.js'

const SRC_DIR = dirname(fileURLToPath(import.meta.url))

/** Certificate files the official lzc-sdk reads from the app container. */
const CERT_DIR = '/lzcapp/run/certs'
const CERT_FILES = Object.freeze(['box.crt', 'app.crt', 'app.key'])

export function resolveHelperBin(settings) {
  if (settings.helperBin && existsSync(settings.helperBin)) return settings.helperBin
  const local = join(SRC_DIR, '..', 'bin', 'lzc-notify')
  if (existsSync(local)) return local
  return undefined
}

/** The UID the helper should use: the stored setting first, then `LAZYCAT_UID`. */
export function resolveUid(settings) {
  const stored = typeof settings?.uid === 'string' ? settings.uid.trim() : ''
  if (stored !== '') return { value: stored, source: 'settings' }
  const env = String(process.env.LAZYCAT_UID ?? '').trim()
  if (env !== '') return { value: env, source: 'env' }
  return { value: '', source: 'none' }
}

/** Whether an existing path is a Unix socket the MCP client can dial. */
export function isUnixSocket(path) {
  if (typeof path !== 'string' || path === '') return false
  try {
    return statSync(path).isSocket()
  } catch {
    return false
  }
}

/** Which lzc-sdk certificate files are present in the app container. */
export function certStatus() {
  const files = CERT_FILES.map(name => ({ name, path: join(CERT_DIR, name), present: existsSync(join(CERT_DIR, name)) }))
  return { dir: CERT_DIR, files, complete: files.every(file => file.present) }
}

/** The desktop fallback command the current settings would use. */
export function resolveFallbackCommand(settings) {
  const candidates = Array.isArray(settings?.command) && settings.command.length > 0
    ? settings.command
    : ['/lzcinit/notify-send', '/usr/sbin/notify-send', '/usr/bin/notify-send']
  return candidates.find(candidate => existsSync(candidate))
}

/**
 * Describe every transport before choosing one, so the Settings page and the
 * error messages can say exactly what is missing instead of surfacing a raw
 * helper exit code.
 * @param settings - plugin settings.
 * @returns resolved transport, requested transport, and per-channel facts.
 */
export function describeTransports(settings) {
  const requested = settings?.transport ?? 'auto'
  const socketPath = settings?.mcpBrokerSocket ?? ''
  const mcpUrl = settings?.mcpUrl ?? ''
  const uid = resolveUid(settings)
  const helperBin = resolveHelperBin(settings)
  const certs = certStatus()
  const fallbackCommand = resolveFallbackCommand(settings)

  const mcp = {
    available: mcpUrl !== '' && isUnixSocket(socketPath),
    url: mcpUrl,
    socketPath,
    socketPresent: isUnixSocket(socketPath),
    reason: mcpUrl === ''
      ? '未配置 MCP URL'
      : isUnixSocket(socketPath)
        ? undefined
        : `未发现技能中心 socket（${socketPath || '未配置'}）`,
  }

  const helperMissing = []
  if (helperBin === undefined) helperMissing.push('未找到 lzc-notify 可执行文件')
  if (uid.value === '') helperMissing.push('未配置懒猫 UID（设置页填写，或设置环境变量 LAZYCAT_UID）')
  if (!certs.complete) helperMissing.push(`缺少 LightOS 应用证书（${CERT_DIR}），Go helper 只能在懒猫应用容器内运行`)

  const goHelper = {
    available: helperMissing.length === 0,
    bin: helperBin,
    uid: uid.value,
    uidSource: uid.source,
    certs,
    reason: helperMissing.length === 0 ? undefined : helperMissing.join('；'),
  }

  const fallback = {
    available: fallbackCommand !== undefined,
    command: fallbackCommand,
    reason: fallbackCommand === undefined ? '未找到 notify-send' : undefined,
  }

  const channels = { mcp, 'go-helper': goHelper, fallback }
  let resolved = 'unavailable'
  // 'auto' means "the LazyCat channels in order"; a desktop notification is
  // never substituted silently, because it would report success while no
  // client received anything. Choose 'fallback' explicitly for that.
  const preferred = requested === 'auto' ? ['mcp', 'go-helper'] : [requested]
  for (const name of preferred) {
    if (channels[name]?.available) { resolved = name; break }
  }

  return {
    requested,
    resolved,
    uidSource: uid.source,
    mcp,
    goHelper,
    fallback,
    /** Reasons why the requested channel is not usable. */
    problems: resolved === 'unavailable'
      ? [mcp.reason, goHelper.reason, fallback.reason].filter(Boolean)
      : [],
  }
}

/** Resolve the active notification transport: mcp | go-helper | fallback | unavailable. */
export function resolveTransport(settings) {
  return describeTransports(settings).resolved
}

/** One actionable sentence for an unusable transport. */
export function transportProblem(settings) {
  const described = describeTransports(settings)
  if (described.resolved !== 'unavailable') return undefined
  return `没有可用的懒猫通知通道：${described.problems.join('；')}`
}

function mcpClient(settings) {
  return new McpNotifyClient({
    url: settings.mcpUrl,
    socketPath: settings.mcpBrokerSocket,
    timeoutMs: settings.timeoutMs,
  })
}

export async function mcpListDevices(settings, includeOffline = true) {
  const client = mcpClient(settings)
  const result = await client.callTool('list_online_clients', { include_offline: includeOffline })
  return { ok: true, devices: normalizeMcpDevices(result) }
}

export async function mcpSendNotification(settings, { title, body, deeplinkUrl = '' }, targets) {
  const client = mcpClient(settings)
  const args = { title, body }
  if (deeplinkUrl) args.deeplink_url = deeplinkUrl

  if (targets && Array.isArray(targets) && targets.length > 0) {
    args.device_ids = targets.map(device => device.deviceId ?? device.uniqueDeivceId ?? device)
    args.all_online = false
  } else if (settings.targets.mode === 'all-online' || settings.autoPushNewClients) {
    args.all_online = true
  } else if (settings.targets.deviceIds.length > 0) {
    args.device_ids = settings.targets.deviceIds
    args.all_online = false
  } else {
    return { ok: false, error: 'no target devices configured' }
  }

  const result = await client.callTool('send_client_notification', args)
  return normalizeMcpSendResult(result)
}

/** Spawn a command and capture stdout/stderr. Resolves with parsed JSON. */
export function runCommand(command, timeoutMs) {
  const [executable, ...args] = command
  return new Promise((resolve) => {
    let settled = false
    let stdout = ''
    let stderr = ''
    let child
    try {
      child = spawn(executable, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: process.env,
      })
    } catch (error) {
      resolve({ ok: false, error: `failed to launch ${executable}: ${error.message}` })
      return
    }

    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      setTimeout(() => child.kill('SIGKILL'), 1000).unref()
      settled = true
      resolve({ ok: false, error: `timeout after ${timeoutMs} ms: ${executable}` })
    }, timeoutMs)
    timer.unref()

    child.stdout?.on('data', chunk => { stdout += chunk })
    child.stderr?.on('data', chunk => { stderr += chunk })
    child.once('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ ok: false, error: `${executable}: ${error.message}` })
    })
    child.once('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (code === 0) {
        try {
          resolve(JSON.parse(stdout))
        } catch {
          resolve({ ok: false, error: `unparseable helper output: ${stdout.trim().slice(0, 300)}` })
        }
      } else {
        const message = (stderr || stdout).trim().slice(0, 500)
        resolve({ ok: false, error: `${executable} exited ${code}${message ? `: ${message}` : ''}` })
      }
    })
  })
}

/** List devices through the active transport. */
export async function listDevices(settings, timeoutMs) {
  const transport = resolveTransport(settings)
  if (transport === 'mcp') {
    return mcpListDevices(settings, true)
  }
  if (transport === 'go-helper') {
    const helperBin = resolveHelperBin(settings)
    if (!helperBin) return { ok: false, error: describeTransports(settings).goHelper.reason }
    const uid = resolveUid(settings).value
    const result = await runCommand([helperBin, 'list-devices', ...(uid ? ['--uid', uid] : [])], timeoutMs)
    if (!result.ok && result.error) return result
    return { ok: true, devices: Array.isArray(result.devices) ? result.devices : [] }
  }
  const problem = transportProblem(settings)
  if (problem !== undefined) return { ok: false, error: problem }
  return { ok: false, error: 'no notification transport available' }
}

/** Send one notification through the active transport (MCP or Go helper). */
export async function sendLzcNotification(settings, { title, body, deeplinkUrl = '' }, targets) {
  const transport = resolveTransport(settings)
  if (transport === 'mcp') {
    return mcpSendNotification(settings, { title, body, deeplinkUrl }, targets)
  }
  if (transport === 'go-helper') {
    const helperBin = resolveHelperBin(settings)
    if (!helperBin) return { ok: false, error: describeTransports(settings).goHelper.reason }
    const uid = resolveUid(settings).value

    const args = [helperBin, 'send', '--title', title, '--body', body]
    if (uid) args.push('--uid', uid)
    if (deeplinkUrl) args.push('--deeplink-url', deeplinkUrl)

    if (targets && Array.isArray(targets) && targets.length > 0) {
      args.push('--device-id', targets.map(device => device.deviceId ?? device.uniqueDeivceId ?? device).join(','))
    } else if (settings.targets.mode === 'all-online' || settings.autoPushNewClients) {
      args.push('--all-online')
    } else if (settings.targets.deviceIds.length > 0) {
      args.push('--device-id', settings.targets.deviceIds.join(','))
    } else {
      return { ok: false, error: 'no target devices configured' }
    }

    return runCommand(args, settings.timeoutMs)
  }
  const problem = transportProblem(settings)
  if (problem !== undefined) return { ok: false, error: problem }
  return { ok: false, error: 'no notification transport available' }
}

/** Spawn a non-JSON command and report success by exit code. */
function runRawCommand(command, timeoutMs) {
  const [executable, ...args] = command
  return new Promise((resolve) => {
    let settled = false
    let stderr = ''
    let child
    try {
      child = spawn(executable, args, { stdio: ['ignore', 'ignore', 'pipe'], env: process.env })
    } catch (error) {
      resolve({ ok: false, error: `failed to launch ${executable}: ${error.message}` })
      return
    }
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      setTimeout(() => child.kill('SIGKILL'), 1000).unref()
      settled = true
      resolve({ ok: false, error: `timeout after ${timeoutMs} ms: ${executable}` })
    }, timeoutMs)
    timer.unref()
    child.stderr?.on('data', chunk => { stderr += chunk })
    child.once('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ ok: false, error: `${executable}: ${error.message}` })
    })
    child.once('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (code === 0) {
        resolve({ ok: true })
      } else {
        const message = stderr.trim().slice(0, 500)
        resolve({ ok: false, error: `${executable} exited ${code}${message ? `: ${message}` : ''}` })
      }
    })
  })
}

/** Fallback desktop/lzcinit notify-send. */
export async function sendFallbackNotification(settings, { title, body }) {
  const executable = resolveFallbackCommand(settings)
  if (!executable) return { ok: false, error: 'no fallback notification command available' }

  const result = await runRawCommand([executable, title, body], settings.timeoutMs)
  return result.ok
    ? { ok: true, results: [{ deviceId: 'fallback', name: executable, status: 'sent' }] }
    : result
}
