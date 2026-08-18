/**
 * deepseek-harness plugin: LazyCat client notification bridge.
 *
 * Host-side plugin that:
 * - watches `approval/request` and `session/event` (turn/end) for events
 * - sends system notifications to LazyCat clients through the bundled Go
 *   helper (`bin/lzc-notify`) built on the official lzc-sdk Go SDK
 * - persists settings and push history in `$DSH_HOME/lzc-notify.json`
 * - mounts a web management page at `/lzc-notify/settings` with toggles,
 *   target-device selection, and a history log with retry/resend/delete.
 */

import z from '@deepseek-ai/schemastery'
import { Store } from './store.js'
import { registerSettingsServer } from './server.js'
import { resolveKindFields, sendPush } from './notify.js'

export const name = 'dsh-lazycat-notification'

export const Config = z.object({
  /** Override the JSON state file path. Empty uses `$DSH_HOME/lzc-notify.json`. */
  statePath: z.string().default(''),
  /** Mount the web management page at `/lzc-notify/settings`. */
  settingsPage: z.boolean().default(true),
})

export function apply(ctx, config) {
  const logger = ctx.logger(name)
  const store = new Store(config.statePath || undefined)
  const lastSent = new Map()

  logger.info('lazycat notification plugin loaded; state file: %s', store.filePath)

  if (config.settingsPage) {
    // Mount when/if the web server exists. `ctx.inject` runs the callback in
    // a child fiber that activates once `webServer` is provided; headless
    // profiles without a webServer simply never run it.
    ctx.inject(['webServer'], (webCtx) => {
      registerSettingsServer(webCtx, store, logger)
    })
  }

  function throttled(kind) {
    const now = Date.now()
    const previous = lastSent.get(kind) ?? 0
    const minInterval = store.settings?.minIntervalMs ?? 3000
    if (now - previous < minInterval) return true
    lastSent.set(kind, now)
    return false
  }

  /** Read the latest session title from the log (fallback to a readable label). */
  function sessionTitle(session) {
    try {
      if (!session || !Array.isArray(session.events)) return '未命名会话'
      for (let index = session.events.length - 1; index >= 0; index -= 1) {
        const event = session.events[index]
        if (event?.type === 'session/title' && event.data?.title) return String(event.data.title)
      }
    } catch {}
    return '未命名会话'
  }

  /** Fire-and-forget notification dispatch; never throws into the caller. */
  function dispatch(kind, fields) {
    try {
      const settings = store.settings
      if (!settings?.enabled || !settings.pushKinds?.[kind]) return
      if (throttled(kind)) return
      const { title, body } = resolveKindFields(settings, kind, fields)
      void sendPush(store, settings, { kind, title, body })
        .catch(error => logger.warn('failed to send lazycat notification: %o', error))
    } catch (error) {
      logger.warn('failed to dispatch lazycat notification: %o', error)
    }
  }

  // `approval/request` is a waterfall. We only observe it: always call
  // `next()` so the real answerers decide the permission. The notification
  // is fire-and-forget and must never delay or veto the approval flow.
  ctx.on('approval/request', (request, next) => {
    queueMicrotask(() => {
      try {
        const session = request?.agent?.session
        dispatch('permission', {
          sessionId: session?.id ?? request?.agent?.id ?? '',
          toolName: request?.toolName ?? '',
          reason: request?.reason ?? '未提供原因',
          message: request?.reason ?? '',
        })
      } catch (error) {
        logger.warn('failed to prepare permission notification: %o', error)
      }
    })
    return typeof next === 'function' ? next() : undefined
  })

  ctx.on('session/event', (_session, event) => {
    if (event?.type !== 'turn/end') return
    queueMicrotask(() => {
      try {
        const reason = event.data?.reason
        const sessionId = _session?.id ?? ''
        const title = sessionTitle(_session)
        if (reason?.kind === 'completed') {
          dispatch('completed', { sessionId, sessionTitle: title, reason: 'completed', message: 'completed' })
        } else if (reason?.kind === 'error') {
          const message = reason.error?.message ?? reason.error?.code ?? 'unknown error'
          dispatch('error', { sessionId, sessionTitle: title, reason: 'error', message })
        } else if (reason?.kind === 'aborted') {
          const message = reason.reason?.kind ?? 'aborted'
          dispatch('aborted', { sessionId, sessionTitle: title, reason: 'aborted', message })
        }
      } catch (error) {
        logger.warn('failed to prepare turn notification: %o', error)
      }
    })
  })
}
