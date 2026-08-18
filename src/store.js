import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  uid: '',
  helperBin: '',
  transport: 'auto', // 'auto' | 'mcp' | 'go-helper' | 'fallback'
  mcpUrl: 'http://app.cloud.lazycat.app.lazycat-notify-skill.lzcx/mcp',
  mcpBrokerSocket: '/run/lightos-skill-hub/broker.sock',
  pushKinds: Object.freeze({
    permission: true,
    completed: true,
    error: true,
    aborted: false,
  }),
  targets: Object.freeze({
    mode: 'all-online', // 'all-online' | 'specific'
    deviceIds: Object.freeze([]),
  }),
  autoPushNewClients: true,
  titleTemplates: Object.freeze({
    permission: 'DeepSeek Harness 需要授权',
    completed: 'DeepSeek Harness 工作完成',
    error: 'DeepSeek Harness 遇到问题',
    aborted: 'DeepSeek Harness 已中止',
  }),
  bodyTemplates: Object.freeze({
    permission: '会话「{sessionTitle}」中的工具 {toolName} 请求授权：{reason}',
    completed: '会话「{sessionTitle}」的一轮工作已完成',
    error: '会话「{sessionTitle}」出错：{message}',
    aborted: '会话「{sessionTitle}」的一轮工作已中止',
  }),
  deeplink: Object.freeze({
    type: 'app', // 'app' | 'url'
    appId: '',
    customUrl: '',
  }),
  minIntervalMs: 5000,
  timeoutMs: 20000,
})

const LEGACY_BODY_TEMPLATES = Object.freeze({
  permission: '工具 {toolName} 请求授权：{reason}',
  completed: '会话 {sessionId} 的一轮工作已完成',
  error: '会话 {sessionId} 出错：{message}',
  aborted: '会话 {sessionId} 的一轮工作已中止',
})

/** Merge user settings over defaults, deep-merging plain objects. */
export function mergeSettings(settings) {
  const bodyTemplates = { ...DEFAULT_SETTINGS.bodyTemplates, ...(settings?.bodyTemplates ?? {}) }
  // Migrate old default templates to the new session-title-aware defaults.
  for (const key of Object.keys(LEGACY_BODY_TEMPLATES)) {
    if (bodyTemplates[key] === LEGACY_BODY_TEMPLATES[key]) bodyTemplates[key] = DEFAULT_SETTINGS.bodyTemplates[key]
  }
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(settings ?? {}),
    pushKinds: { ...DEFAULT_SETTINGS.pushKinds, ...(settings?.pushKinds ?? {}) },
    targets: {
      ...DEFAULT_SETTINGS.targets,
      ...(settings?.targets ?? {}),
      deviceIds: Array.isArray(settings?.targets?.deviceIds) ? [...settings.targets.deviceIds] : [],
    },
    titleTemplates: { ...DEFAULT_SETTINGS.titleTemplates, ...(settings?.titleTemplates ?? {}) },
    bodyTemplates,
    deeplink: { ...DEFAULT_SETTINGS.deeplink, ...(settings?.deeplink ?? {}) },
  }
  return merged
}

export function defaultStatePath() {
  const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh')
  return join(dshHome, 'lzc-notify.json')
}

export class Store {
  constructor(filePath = defaultStatePath()) {
    this.filePath = filePath
    this.data = this.load()
  }

  load() {
    if (!existsSync(this.filePath)) {
      return { settings: mergeSettings({}), history: [] }
    }
    try {
      const parsed = JSON.parse(readFileSync(this.filePath, 'utf8'))
      let history = Array.isArray(parsed.history) ? parsed.history : []
      let migrated = false

      // Remove records produced by an old bug that marked every target
      // failed whenever at least one target failed. Such records have all
      // targets failed without any per-target error.
      const before = history.length
      history = history.filter((entry) => {
        const targets = Array.isArray(entry.targets) ? entry.targets : []
        if (targets.length === 0) return true
        const allFailedWithoutReason = targets.every(target => target?.status === 'failed' && !target?.error)
        return !allFailedWithoutReason
      })
      if (history.length !== before) migrated = true

      const data = { settings: mergeSettings(parsed.settings), history }
      if (migrated) {
        try { this.saveData(data) } catch {}
      }
      return data
    } catch (error) {
      return { settings: mergeSettings({}), history: [] }
    }
  }

  saveData(data) {
    mkdirSync(dirname(this.filePath), { recursive: true })
    const temp = `${this.filePath}.tmp`
    writeFileSync(temp, JSON.stringify(data, null, 2))
    writeFileSync(this.filePath, JSON.stringify(data, null, 2))
    // Best-effort cleanup; no atomic rename to keep the code dependency-free.
    try { writeFileSync(temp, '') } catch {}
  }

  save() {
    this.saveData(this.data)
  }

  get settings() {
    return this.data.settings
  }

  get history() {
    return this.data.history
  }

  updateSettings(patch) {
    const current = this.data.settings
    const next = mergeSettings({
      ...current,
      ...patch,
      pushKinds: patch.pushKinds !== undefined ? { ...current.pushKinds, ...(patch.pushKinds ?? {}) } : current.pushKinds,
      targets: patch.targets !== undefined ? {
        ...current.targets,
        ...patch.targets,
        deviceIds: Array.isArray(patch.targets?.deviceIds) ? [...patch.targets.deviceIds] : current.targets.deviceIds,
      } : current.targets,
      titleTemplates: patch.titleTemplates !== undefined ? { ...current.titleTemplates, ...(patch.titleTemplates ?? {}) } : current.titleTemplates,
      bodyTemplates: patch.bodyTemplates !== undefined ? { ...current.bodyTemplates, ...(patch.bodyTemplates ?? {}) } : current.bodyTemplates,
      deeplink: patch.deeplink !== undefined ? { ...current.deeplink, ...(patch.deeplink ?? {}) } : current.deeplink,
    })
    this.data.settings = next
    this.save()
    return this.data.settings
  }

  addHistory(entry) {
    const record = {
      id: entry.id ?? `h-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      time: Date.now(),
      kind: entry.kind,
      title: entry.title,
      body: entry.body,
      targets: entry.targets ?? [],
      status: entry.status ?? 'pending',
      error: entry.error ?? undefined,
      retryCount: 0,
      ...entry,
    }
    this.data.history.unshift(record)
    if (this.data.history.length > 200) this.data.history = this.data.history.slice(0, 200)
    this.save()
    return record
  }

  updateHistory(id, patch) {
    const record = this.data.history.find(item => item.id === id)
    if (!record) return undefined
    Object.assign(record, patch)
    this.save()
    return record
  }

  deleteHistory(id) {
    const before = this.data.history.length
    this.data.history = this.data.history.filter(item => item.id !== id)
    if (this.data.history.length !== before) this.save()
    return this.data.history.length !== before
  }
}
