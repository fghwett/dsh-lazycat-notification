/**
 * dsh-lazycat-notification — Host half.
 *
 * Watches DeepSeek Harness turn and approval seams and pushes the outcome to
 * the user's LazyCat (懒猫微服) / LightOS clients:
 *
 * - `session/event` `approval/asked`: a decision was requested. The push is
 *   held for a short grace period because the answer may arrive without the
 *   user being asked at all (the `never` approval policy rejects
 *   deterministically); `approval/decided` within that window cancels the push.
 * - `approval/request` (waterfall, observe only): the request really reached
 *   the answerers. The listener always calls `next()` synchronously and
 *   dispatches in a microtask, so it can never delay or veto the decision.
 * - `session/event` `turn/end`: the turn finished, failed, was aborted, or was
 *   blocked. Step-level and repair closers (`max-tokens`, `interrupted`,
 *   `forked`) stay quiet.
 *
 * Delivery lives in ./lzc.js (LightOS skill-hub MCP over the broker socket,
 * the bundled Go helper, then a desktop notify-send fallback); the Settings
 * page talks to ./server.js over `/lzc-notify/api`.
 */

import z from '@deepseek-ai/schemastery'
import { Store } from './store.js'
import { registerSettingsApi } from './server.js'
import { resolveKindFields, sendPush } from './notify.js'

export const name = 'dsh-lazycat-notification'

export const Config = z.object({
  /** Override the JSON state file path. Empty uses `$DSH_HOME/lzc-notify.json`. */
  statePath: z.string().default(''),
  /** Mount the `/lzc-notify/api` routes the client settings page uses. */
  settingsPage: z.boolean().default(true),
})

/** How long an `approval/asked` push waits for a `decided` that needs no user. */
const APPROVAL_GRACE_MS = 1200

/** Newest `session/title` text of a session, or a readable fallback. */
function sessionTitle(ctx, session) {
  try {
    const titles = ctx.get('sessionTitle')
    const snapshot = titles?.get?.(session)
    if (snapshot?.title) return String(snapshot.title)
  } catch {
    // A deployment without the title service falls back to the log fold.
  }
  try {
    const events = typeof session?.snapshotEvents === 'function' ? session.snapshotEvents() : undefined
    if (Array.isArray(events)) {
      for (let index = events.length - 1; index >= 0; index -= 1) {
        const event = events[index]
        if (event?.type === 'session/title' && event.data?.title) return String(event.data.title)
      }
    }
  } catch {
    // A partially restored session may not expose its log yet.
  }
  return '未命名会话'
}

/**
 * Map one `turn/end` reason onto a push kind and its template fields.
 * @param reason - `TurnEndReason` of the finished turn.
 * @returns the push kind with template fields, or undefined to stay quiet.
 */
function turnEndPush(reason) {
  switch (reason?.kind) {
    case 'completed':
      return { kind: 'completed', fields: { reason: 'completed', message: 'completed' } }
    case 'error': {
      const message = reason.error?.message ?? reason.error?.code ?? 'unknown error'
      return { kind: 'error', fields: { reason: 'error', message: String(message) } }
    }
    case 'aborted':
      return {
        kind: 'aborted',
        fields: { reason: 'aborted', message: String(reason.reason?.kind ?? 'aborted') },
      }
    case 'blocked':
      return {
        kind: 'error',
        fields: { reason: 'blocked', message: '本轮被策略阻止，需要人工处理' },
      }
    default:
      // max-tokens / interrupted / forked: step-level or repair closers that
      // are not a user-facing turn outcome.
      return undefined
  }
}

/**
 * Activate the plugin on one Host context.
 * @param ctx - plugin context of the bundle row.
 * @param config - validated row configuration.
 */
export function apply(ctx, config) {
  const logger = ctx.logger(name)
  const store = new Store(config.statePath || undefined)
  const lastSent = new Map()
  /** Held approval pushes keyed by `callId` (or the approval id). */
  const pendingApprovals = new Map()

  logger.info('lazycat notification plugin loaded; state file: %s', store.filePath)

  if (config.settingsPage !== false) {
    // The Web profile provides `webServer`; headless profiles never mount the
    // settings routes. `inject` keeps the rest of the plugin loaded either way.
    ctx.inject(['webServer'], (webCtx) => {
      webCtx.effect(
        () => registerSettingsApi(webCtx, store, logger),
        'dsh-lazycat-notification: settings API',
      )
    })
  }

  ctx.effect(() => () => {
    for (const entry of pendingApprovals.values()) clearTimeout(entry.timer)
    pendingApprovals.clear()
  }, 'dsh-lazycat-notification: pending approvals')

  /** Drop one held approval push without notifying. */
  function cancelPending(key) {
    const entry = pendingApprovals.get(key)
    if (entry === undefined) return
    clearTimeout(entry.timer)
    pendingApprovals.delete(key)
  }

  /** True when this kind was pushed too recently. */
  function throttled(kind) {
    const now = Date.now()
    const previous = lastSent.get(kind) ?? 0
    const minInterval = store.settings?.minIntervalMs ?? 3000
    if (now - previous < minInterval) return true
    lastSent.set(kind, now)
    return false
  }

  /** Fire-and-forget dispatch; never throws into the caller. */
  function dispatch(kind, fields) {
    try {
      const settings = store.settings
      if (!settings?.enabled || !settings.pushKinds?.[kind]) return
      if (throttled(kind)) return
      const { title, body, deeplinkUrl } = resolveKindFields(settings, kind, fields)
      void sendPush(store, settings, { kind, title, body, deeplinkUrl })
        .catch(error => logger.warn('failed to send lazycat notification: %o', error))
    } catch (error) {
      logger.warn('failed to dispatch lazycat notification: %o', error)
    }
  }

  /** Template fields for one approval question. */
  function approvalFields(session, data, reason) {
    return {
      sessionId: session?.id ?? '',
      sessionTitle: sessionTitle(ctx, session),
      toolName: data?.toolName ?? '',
      reason,
      message: reason,
    }
  }

  // `approval/request` is a scoped waterfall. Observing it must not change the
  // answer, so `next()` is called synchronously and the push happens later.
  // It only runs when an answerer is actually asked: the `never` policy
  // rejects before dispatch, and `approval/asked`/`decided` cover that case.
  ctx.on('approval/request', (request, next) => {
    const agent = request?.agent
    const session = agent?.session
    const sessionId = session?.id ?? agent?.id ?? ''
    const toolName = request?.toolName ?? ''
    const reason = request?.reason ?? request?.displayReason?.en ?? '未提供原因'
    if (request?.callId !== undefined) cancelPending(request.callId)
    queueMicrotask(() => {
      try {
        dispatch('permission', { sessionId, sessionTitle: sessionTitle(ctx, session), toolName, reason, message: reason })
      } catch (error) {
        logger.warn('failed to prepare permission notification: %o', error)
      }
    })
    return next()
  })

  ctx.on('session/event', (session, event) => {
    if (event?.type === 'approval/asked') {
      const data = event.data
      const key = data?.callId ?? data?.id
      if (key === undefined) return
      const fields = approvalFields(session, data, data?.reason ?? '未提供原因')
      const timer = setTimeout(() => {
        pendingApprovals.delete(key)
        dispatch('permission', fields)
      }, APPROVAL_GRACE_MS)
      // The held push may outlive the turn; keep it from pinning the process.
      if (typeof timer.unref === 'function') timer.unref()
      pendingApprovals.set(key, { timer, requestId: data?.id })
      return
    }

    if (event?.type === 'approval/decided') {
      const decided = event.data
      for (const [key, entry] of pendingApprovals) {
        if (entry.requestId !== decided?.id) continue
        clearTimeout(entry.timer)
        pendingApprovals.delete(key)
      }
      if (decided?.outcome === 'unavailable') {
        dispatch('error', {
          sessionId: session?.id ?? '',
          sessionTitle: sessionTitle(ctx, session),
          reason: 'approval-unavailable',
          message: '审批请求没有可用的应答者',
        })
      }
      return
    }

    if (event?.type !== 'turn/end') return
    const push = turnEndPush(event.data?.reason)
    if (push === undefined) return
    const sessionId = session?.id ?? ''
    // Resolve the title now: a later title belongs to another turn.
    const title = sessionTitle(ctx, session)
    queueMicrotask(() => {
      try {
        dispatch(push.kind, { sessionId, sessionTitle: title, ...push.fields })
      } catch (error) {
        logger.warn('failed to prepare turn notification: %o', error)
      }
    })
  })
}
