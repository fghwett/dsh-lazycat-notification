import { listDevices, resolveTransport, sendFallbackNotification, sendLzcNotification, transportProblem } from './lzc.js'

/** Expand `{name}` placeholders in a template string. */
export function renderTemplate(template, fields) {
  return String(template ?? '').replace(/\{([A-Za-z][A-Za-z0-9]*)\}/g, (token, key) => {
    if (Object.hasOwn(fields, key)) return String(fields[key] ?? '')
    return token
  })
}

/** Build a notification record target list from device info objects. */
function targetList(devices) {
  return devices.map(device => ({
    deviceId: device.deviceId ?? device.uniqueDeivceId ?? '',
    name: device.name ?? device.deviceId ?? '',
  }))
}

/**
 * Resolve the deeplink URL for a notification according to user settings.
 * Returns an empty string if no valid deeplink is configured.
 */
export function resolveDeeplinkUrl(settings, fields = {}) {
  const deeplink = settings?.deeplink
  if (!deeplink) return ''

  const type = deeplink.type ?? 'app'

  if (type === 'app') {
    const appId = (deeplink.appId || '').trim()
    if (!appId) return ''
    const path = fields.path || '/'
    return `lzc://client/app/open?appId=${encodeURIComponent(appId)}&path=${path}`
  }

  if (type === 'url') {
    const customUrl = (deeplink.customUrl || '').trim()
    if (!customUrl) return ''
    return renderTemplate(customUrl, fields)
  }

  return ''
}

/**
 * Send one notification and append a history record.
 * @returns { ok, history, error? }
 */
export async function sendPush(store, settings, { kind, title, body, deeplinkUrl = '' }, options = {}) {
  const targetOverride = options.targetsOverride
  const transport = resolveTransport(settings)

  if (transport === 'unavailable') {
    const problem = transportProblem(settings) ?? 'no notification transport available'
    const history = store.addHistory({
      kind,
      title,
      body,
      deeplinkUrl: deeplinkUrl || undefined,
      targets: [],
      status: 'failed',
      error: problem,
    })
    return { ok: false, history, error: problem, results: [] }
  }

  let deviceInfos = []
  let devicesResult = null

  // Resolve targets. When MCP or the Go helper is available, prefer listing
  // devices so the history can show human-readable device names and online state.
  if (transport !== 'fallback') {
    devicesResult = await listDevices(settings, settings.timeoutMs)
    if (devicesResult.ok && Array.isArray(devicesResult.devices)) {
      const online = devicesResult.devices.filter(device => device.isOnline)
      if (targetOverride && targetOverride.length > 0) {
        const wanted = new Set(targetOverride.map(item => item.deviceId ?? item.uniqueDeivceId ?? item))
        deviceInfos = devicesResult.devices.filter(device => wanted.has(device.deviceId ?? device.uniqueDeivceId ?? device))
      } else if (settings.targets.mode === 'all-online') {
        deviceInfos = online
      } else {
        const wanted = new Set(settings.targets.deviceIds)
        if (settings.autoPushNewClients) {
          deviceInfos = devicesResult.devices.filter(device => device.isOnline || wanted.has(device.deviceId ?? device.uniqueDeivceId ?? device))
        } else {
          deviceInfos = devicesResult.devices.filter(device => wanted.has(device.deviceId ?? device.uniqueDeivceId ?? device))
        }
      }
    }
  }

  let result
  let historyTargets

  if (transport !== 'fallback') {
    if (deviceInfos.length > 0) {
      result = await sendLzcNotification(settings, { title, body, deeplinkUrl }, deviceInfos)
      const hasPerDeviceResults = Array.isArray(result.results) && result.results.length > 0
      historyTargets = hasPerDeviceResults
        ? result.results.map(item => ({
          deviceId: item.deviceId,
          name: deviceInfos.find(device => (device.deviceId ?? device.uniqueDeivceId ?? device) === item.deviceId)?.name ?? item.deviceId,
          status: item.status,
          error: item.error,
        }))
        : targetList(deviceInfos).map(item => ({ ...item, status: 'failed', error: result.error }))
    } else {
      // No resolved devices: let the helper decide (all-online), or report failure.
      if (targetOverride && targetOverride.length > 0) {
        result = await sendLzcNotification(settings, { title, body, deeplinkUrl }, targetOverride)
        historyTargets = targetOverride.map(item => {
          const normalized = targetStatus('failed', result.error)
          return { ...item, ...normalized }
        })
      } else if (settings.targets.mode === 'all-online' || settings.autoPushNewClients) {
        result = await sendLzcNotification(settings, { title, body, deeplinkUrl }, null)
        historyTargets = (result.results ?? []).map(item => {
          const normalized = targetStatus(item.status, item.error)
          return {
            deviceId: item.deviceId,
            name: item.name ?? item.deviceId,
            ...normalized,
          }
        })
      } else if (settings.targets.deviceIds.length > 0) {
        result = await sendLzcNotification(settings, { title, body, deeplinkUrl }, settings.targets.deviceIds.map(deviceId => ({ deviceId, name: deviceId })))
        historyTargets = (result.results ?? []).map(item => {
          const normalized = targetStatus(item.status, item.error)
          return {
            deviceId: item.deviceId,
            name: item.name ?? item.deviceId,
            ...normalized,
          }
        })
      } else {
        result = { ok: false, error: 'no target devices configured' }
        historyTargets = []
      }
    }
  } else {
    result = await sendFallbackNotification(settings, { title, body })
    historyTargets = [{ deviceId: 'fallback', name: 'notify-send', status: result.ok ? 'sent' : 'failed', error: result.error }]
  }

  const sentCount = historyTargets.filter(item => item.status === 'sent').length
  const failedCount = historyTargets.filter(item => item.status === 'failed').length
  const unsupportedCount = historyTargets.filter(item => item.status === 'unsupported').length
  const firstError = result.error
    ?? historyTargets.find(item => item.status === 'failed')?.error
    ?? (failedCount > 0 ? '部分或全部目标发送失败' : undefined)
  const status = result.ok
    ? 'sent'
    : (sentCount > 0 && (failedCount > 0 || unsupportedCount > 0)) ? 'partial'
      : unsupportedCount > 0 ? 'unsupported'
        : 'failed'
  const history = store.addHistory({
    kind,
    title,
    body,
    deeplinkUrl: deeplinkUrl || undefined,
    targets: historyTargets,
    status,
    error: status === 'failed' || status === 'partial' ? firstError : undefined,
  })
  return { ok: result.ok, history, error: firstError, results: result.results }
}

export function resolveKindFields(settings, kind, fields) {
  const titleTpl = settings?.titleTemplates?.[kind] ?? kind
  const bodyTpl = settings?.bodyTemplates?.[kind] ?? ''
  const title = renderTemplate(titleTpl, fields)
  const body = renderTemplate(bodyTpl, fields)
  const deeplinkUrl = resolveDeeplinkUrl(settings, fields)
  return { title, body, deeplinkUrl }
}
