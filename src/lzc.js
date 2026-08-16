import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { McpNotifyClient, normalizeMcpDevices, normalizeMcpSendResult } from './mcp-notify.js'

const SRC_DIR = dirname(fileURLToPath(import.meta.url))

export function resolveHelperBin(settings) {
  if (settings.helperBin && existsSync(settings.helperBin)) return settings.helperBin
  const local = join(SRC_DIR, '..', 'bin', 'lzc-notify')
  if (existsSync(local)) return local
  return undefined
}

/**
 * Resolve the active notification transport.
 * - 'mcp'       LightOS skill-hub MCP provider (existing lazycat-notify-skill)
 * - 'go-helper' lzc-sdk Go helper (lzcapp backend with /lzcapp/run/certs)
 * - 'fallback'  desktop notify-send only
 */
export function resolveTransport(settings) {
  const requested = settings.transport ?? 'auto'
  const mcpAvailable = !!(settings.mcpUrl && existsSync(settings.mcpBrokerSocket))
  const goHelperAvailable = resolveHelperBin(settings) !== undefined

  if (requested === 'mcp' && mcpAvailable) return 'mcp'
  if (requested === 'go-helper' && goHelperAvailable) return 'go-helper'
  if (requested === 'fallback') return 'fallback'

  if (requested === 'auto') {
    if (mcpAvailable) return 'mcp'
    if (goHelperAvailable) return 'go-helper'
  }

  // Requested transport unavailable; choose anything still usable.
  if (mcpAvailable) return 'mcp'
  if (goHelperAvailable) return 'go-helper'
  return 'fallback'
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
    if (!helperBin) return { ok: false, error: 'lzc-notify helper binary not found' }
    const result = await runCommand([helperBin, 'list-devices', ...(settings.uid ? ['--uid', settings.uid] : [])], timeoutMs)
    if (!result.ok && result.error) return result
    return { ok: true, devices: Array.isArray(result.devices) ? result.devices : [] }
  }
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
    if (!helperBin) return { ok: false, error: 'lzc-notify helper binary not found' }

    const args = [helperBin, 'send', '--title', title, '--body', body]
    if (settings.uid) args.push('--uid', settings.uid)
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
  const candidates = settings.command && settings.command.length > 0
    ? settings.command
    : ['/lzcinit/notify-send', '/usr/sbin/notify-send', '/usr/bin/notify-send']
  const executable = candidates.find(candidate => existsSync(candidate))
  if (!executable) return { ok: false, error: 'no fallback notification command available' }

  const result = await runRawCommand([executable, title, body], settings.timeoutMs)
  return result.ok
    ? { ok: true, results: [{ deviceId: 'fallback', name: executable, status: 'sent' }] }
    : result
}
