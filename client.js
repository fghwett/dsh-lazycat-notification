/**
 * dsh-lazycat-notification — Client half (browser bundle).
 *
 * Loaded by the Web boot loader from the package's "./client" export. It
 * registers one Settings page (the "settings.section" slot) plus its
 * navigation icon, and talks to the Host half through the same-origin
 * "/lzc-notify/api" routes, which the browser session cookie already admits.
 *
 * No build step: this file is served as-is and only requires "react" from the
 * page module table.
 */

window.__ModuleLoader__.load({
  id: 'dsh-lazycat-notification',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useMemo, useState } = React
    const h = React.createElement

    const NS = 'lzc-notify'
    const SECTION_ID = 'lazycat-notification'
    const API = '/lzc-notify/api'

    const zh = {
      title: '懒猫通知',
      description: '在一轮对话需要审批、完成、失败或中止时，向懒猫微服 / LightOS 客户端推送系统通知。',
      enabled: '启用懒猫客户端通知',
      events: '推送触发事件',
      eventPermission: '需要审批时',
      eventPermissionHint: 'approval/request：工具请求授权',
      eventCompleted: '一轮完成时',
      eventError: '遇到问题时',
      eventAborted: '工作中止时',
      params: '基础参数',
      uid: '懒猫用户 UID',
      uidHint: '留空时由传输通道自动读取。',
      interval: '最小发送间隔（毫秒）',
      timeout: '请求超时时间（毫秒）',
      deeplink: '点击通知跳转',
      modeApp: '懒猫轻应用（App ID）',
      modeUrl: '自定义网页链接',
      appId: '轻应用 App ID',
      appIdHint: '点击通知后以 lzc://client/app/open 唤起到前台；留空则点击不跳转。',
      customUrl: '跳转地址',
      customUrlHint: 'URL 中可使用 {sessionId} 与 {sessionTitle} 占位符；留空则点击不跳转。',
      preview: '当前生效跳转',
      noPreview: '未配置有效跳转目标（通知仅作为系统提示）。',
      targets: '推送目标客户端',
      modeAllOnline: '广播到所有在线设备',
      modeSpecific: '只推送到选定设备',
      refresh: '刷新设备列表',
      noDevices: '当前未发现客户端设备，可点击“刷新设备列表”重试。',
      online: '在线',
      offline: '离线',
      history: '推送历史',
      showHistory: '展开历史',
      hideHistory: '收起历史',
      clearFailed: '清除失败记录',
      noHistory: '暂无推送记录。',
      colTime: '时间',
      colKind: '类型',
      colContent: '标题 / 内容',
      colTargets: '目标',
      colStatus: '状态',
      colActions: '操作',
      resend: '重发',
      remove: '删除',
      test: '发送测试通知',
      save: '保存设置',
      saved: '设置已保存',
      unsaved: '有未保存更改',
      enabledBadge: '已启用',
      disabledBadge: '已停用',
      loading: '正在加载懒猫通知配置…',
      loadFailed: '加载配置失败',
      testOk: '测试通知已发送',
      testFailed: '测试通知发送失败：',
      devicesRefreshed: '设备列表已更新',
      requestFailed: '请求失败：',
      broadcast: '广播',
      kindPermission: '审批',
      kindCompleted: '完成',
      kindError: '问题',
      kindAborted: '中止',
      kindTest: '测试',
      kindManual: '手动',
      statusSent: '已发送',
      statusPartial: '部分成功',
      statusFailed: '失败',
      statusUnsupported: '不支持',
      working: '处理中…',
      transport: '传输通道',
      transportResolved: '当前生效',
      transportUnavailable: '不可用',
      transportMcp: 'MCP 技能中心',
      transportHelper: 'Go helper',
      transportFallback: '桌面通知',
      transportOk: '可用',
      transportNo: '不可用',
      transportUidFromSettings: 'UID 来自设置',
      transportUidFromEnv: 'UID 来自环境变量 LAZYCAT_UID',
      transportUidMissing: '未配置 UID',
      transportSocketMissing: '技能中心 socket 不存在',
      transportCertsMissing: '缺少 /lzcapp/run/certs 应用证书',
      transportMode: '通道选择',
      transportAuto: '自动（MCP → Go helper）',
      transportSavedHint: '修改后点“保存设置”生效',
    }

    const en = {
      title: 'LazyCat notifications',
      description: 'Push a system notification to LazyCat / LightOS clients when a turn needs approval, completes, fails, or is aborted.',
      enabled: 'Enable LazyCat client notifications',
      events: 'Notification events',
      eventPermission: 'Approval requested',
      eventPermissionHint: 'approval/request: a tool is waiting for a decision',
      eventCompleted: 'Turn completed',
      eventError: 'Turn failed',
      eventAborted: 'Turn aborted',
      params: 'Basic parameters',
      uid: 'LazyCat user UID',
      uidHint: 'Leave empty to let the transport read it.',
      interval: 'Minimum interval (ms)',
      timeout: 'Request timeout (ms)',
      deeplink: 'Notification click target',
      modeApp: 'LazyCat mini app (App ID)',
      modeUrl: 'Custom web URL',
      appId: 'Mini app App ID',
      appIdHint: 'Clicking opens lzc://client/app/open; empty means no navigation.',
      customUrl: 'Web URL',
      customUrlHint: 'Supports the {sessionId} and {sessionTitle} placeholders; empty means no navigation.',
      preview: 'Effective click target',
      noPreview: 'No click target configured (the notification is informational only).',
      targets: 'Target clients',
      modeAllOnline: 'Broadcast to every online device',
      modeSpecific: 'Only the selected devices',
      refresh: 'Refresh devices',
      noDevices: 'No client devices found yet; try refreshing.',
      online: 'online',
      offline: 'offline',
      history: 'Push history',
      showHistory: 'Show history',
      hideHistory: 'Hide history',
      clearFailed: 'Clear failed',
      noHistory: 'No pushes yet.',
      colTime: 'Time',
      colKind: 'Kind',
      colContent: 'Title / body',
      colTargets: 'Targets',
      colStatus: 'Status',
      colActions: 'Actions',
      resend: 'Resend',
      remove: 'Delete',
      test: 'Send test notification',
      save: 'Save settings',
      saved: 'Settings saved',
      unsaved: 'Unsaved changes',
      enabledBadge: 'Enabled',
      disabledBadge: 'Disabled',
      loading: 'Loading LazyCat notification settings…',
      loadFailed: 'Failed to load settings: ',
      testOk: 'Test notification sent',
      testFailed: 'Test notification failed: ',
      devicesRefreshed: 'Device list refreshed',
      requestFailed: 'Request failed: ',
      broadcast: 'broadcast',
      kindPermission: 'approval',
      kindCompleted: 'completed',
      kindError: 'error',
      kindAborted: 'aborted',
      kindTest: 'test',
      kindManual: 'manual',
      statusSent: 'sent',
      statusPartial: 'partial',
      statusFailed: 'failed',
      statusUnsupported: 'unsupported',
      working: 'Working…',
      transport: 'Transport',
      transportResolved: 'Active',
      transportUnavailable: 'Unavailable',
      transportMcp: 'MCP skill hub',
      transportHelper: 'Go helper',
      transportFallback: 'Desktop notification',
      transportOk: 'Ready',
      transportNo: 'Unavailable',
      transportUidFromSettings: 'UID from settings',
      transportUidFromEnv: 'UID from LAZYCAT_UID',
      transportUidMissing: 'No UID configured',
      transportSocketMissing: 'Skill-hub socket missing',
      transportCertsMissing: 'Missing /lzcapp/run/certs app certificates',
      transportMode: 'Channel',
      transportAuto: 'Automatic (MCP → Go helper)',
      transportSavedHint: 'Saved with “Save settings”',
    }

    const DICTIONARIES = { zh: zh, en: en }

    // ------------------------------------------------------------------ styles

    const BORDER = '1px solid var(--dsw-alias-border-l2, #e5e6eb)'
    const MUTED = 'var(--dsw-alias-label-secondary, #667085)'
    const ACCENT = 'var(--dsw-alias-interactive-primary, #2f6fed)'

    const S = {
      page: {
        display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 0 24px',
        fontSize: 13, color: 'var(--dsw-alias-label-primary, #101828)',
      },
      header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
      headerLeft: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 220 },
      headerTitle: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      title: { fontSize: 15, fontWeight: 600 },
      description: { fontSize: 12, color: MUTED, lineHeight: 1.6, maxWidth: 520 },
      headerRight: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      badge: {
        display: 'inline-flex', alignItems: 'center', gap: 4, padding: '1px 8px',
        borderRadius: 999, fontSize: 11, lineHeight: '18px', border: BORDER, color: MUTED,
      },
      badgeOn: { borderColor: 'rgba(18,183,106,0.35)', background: 'rgba(18,183,106,0.1)', color: '#12b76a' },
      badgeWarn: { borderColor: 'rgba(247,144,9,0.35)', background: 'rgba(247,144,9,0.12)', color: '#f79009' },
      badgeOff: { borderColor: 'rgba(240,68,56,0.35)', background: 'rgba(240,68,56,0.1)', color: '#f04438' },
      card: { border: BORDER, borderRadius: 8, background: 'var(--dsw-alias-bg-base, #ffffff)', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 },
      cardHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
      cardTitle: { fontSize: 13, fontWeight: 600 },
      row: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
      checkLabel: { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' },
      checkLabelDisabled: { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'not-allowed', opacity: 0.5 },
      hint: { fontSize: 11, color: MUTED, lineHeight: 1.6 },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 },
      field: { display: 'flex', flexDirection: 'column', gap: 4 },
      label: { fontSize: 12, color: MUTED },
      input: {
        padding: '5px 8px', borderRadius: 6, border: BORDER, fontSize: 13, minWidth: 0,
        background: 'var(--dsw-alias-bg-base, #ffffff)', color: 'inherit',
      },
      button: {
        display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6,
        border: BORDER, background: 'transparent', color: 'inherit', fontSize: 12, cursor: 'pointer',
      },
      buttonPrimary: { borderColor: 'transparent', background: ACCENT, color: '#ffffff', fontWeight: 600 },
      buttonDanger: { borderColor: 'rgba(240,68,56,0.35)', color: '#f04438' },
      buttonDisabled: { opacity: 0.5, cursor: 'not-allowed' },
      preview: {
        fontSize: 12, padding: '6px 10px', borderRadius: 6, wordBreak: 'break-all',
        background: 'var(--dsw-alias-interactive-bg-selected, rgba(47,111,237,0.08))', color: ACCENT,
      },
      code: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11 },
      devices: { display: 'flex', flexDirection: 'column', gap: 6 },
      device: { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' },
      deviceMeta: { fontSize: 11, color: MUTED },
      table: { width: '100%', borderCollapse: 'collapse', fontSize: 12 },
      th: { textAlign: 'left', fontWeight: 500, color: MUTED, padding: '4px 8px 6px', whiteSpace: 'nowrap' },
      td: { padding: '5px 8px', borderTop: BORDER, verticalAlign: 'top' },
      bodyCell: { color: MUTED, fontSize: 11, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      error: {
        padding: '8px 12px', borderRadius: 8, fontSize: 12, color: '#f04438',
        border: '1px solid rgba(240,68,56,0.35)', background: 'rgba(240,68,56,0.06)',
      },
      empty: { fontSize: 12, color: MUTED, padding: '4px 0' },
      toast: { fontSize: 12, color: ACCENT },
    }

    // -------------------------------------------------------------- components

    function Card(title, actions, children) {
      const hasHeader = title !== undefined || actions !== undefined
      return h('section', { style: S.card },
        hasHeader ? h('div', { style: S.cardHeader }, h('div', { style: S.cardTitle }, title), actions) : null,
        children)
    }

    function Field(label, hint, control) {
      return h('label', { style: S.field },
        h('span', { style: S.label }, label),
        control,
        hint === undefined ? null : h('span', { style: S.hint }, hint))
    }

    function Check(label, checked, onChange, disabled) {
      return h('label', { style: disabled ? S.checkLabelDisabled : S.checkLabel },
        h('input', { type: 'checkbox', checked: checked === true, disabled: disabled === true, onChange: event => onChange(event.target.checked) }),
        h('span', null, label))
    }

    function BellIcon(props) {
      const size = props.size === undefined ? 16 : props.size
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        style: { display: 'block', opacity: props.active ? 1 : 0.85 },
      },
      h('path', { d: 'M6.8 16.5V10a5.2 5.2 0 0 1 10.4 0v6.5' }),
      h('path', { d: 'M4.6 16.5h14.8' }),
      h('path', { d: 'M10.1 19.4a2 2 0 0 0 3.8 0' }),
      h('path', { d: 'M8.6 5.6 7 4.2M15.4 5.6 17 4.2' }))
    }

    /** Coerce a possibly-empty number input to a bounded integer. */
    function boundedInt(value, fallback, min, max) {
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) return fallback
      return Math.min(max, Math.max(min, Math.round(parsed)))
    }

    function cloneSettings(settings) {
      return JSON.parse(JSON.stringify(settings === undefined || settings === null ? {} : settings))
    }

    function kindLabel(t, kind) {
      switch (kind) {
        case 'permission': return t('kindPermission')
        case 'completed': return t('kindCompleted')
        case 'error': return t('kindError')
        case 'aborted': return t('kindAborted')
        case 'test': return t('kindTest')
        default: return t('kindManual')
      }
    }

    function statusLabel(t, status) {
      switch (status) {
        case 'sent': case 'success': return t('statusSent')
        case 'partial': return t('statusPartial')
        case 'unsupported': return t('statusUnsupported')
        default: return t('statusFailed')
      }
    }

    function statusStyle(status) {
      if (status === 'sent' || status === 'success') return S.badgeOn
      if (status === 'partial') return S.badgeWarn
      if (status === 'unsupported') return S.badge
      return S.badgeOff
    }

    function targetsLabel(t, item) {
      const targets = Array.isArray(item.targets) ? item.targets : []
      if (targets.length === 0) return t('broadcast')
      return targets.map(target => target.name || target.deviceId || '').filter(Boolean).join(', ')
    }

    function formatTime(value) {
      if (!value) return '-'
      try { return new Date(value).toLocaleString() } catch (error) { return '-' }
    }

    function Section(props) {
      const t = typeof props.t === 'function' ? props.t : function (key) { return key }
      const [state, setState] = useState(null)
      const [draft, setDraft] = useState(null)
      const [error, setError] = useState('')
      const [busy, setBusy] = useState('')
      const [toast, setToast] = useState('')
      const [showHistory, setShowHistory] = useState(false)

      const request = useCallback(function (path, init) {
        const options = { credentials: 'same-origin', ...(init === undefined ? {} : init) }
        if (options.body !== undefined) {
          options.headers = { 'content-type': 'application/json' }
        }
        return fetch(API + path, options).then(function (response) {
          return response.text().then(function (text) {
            let payload = {}
            if (text) {
              try { payload = JSON.parse(text) } catch (parseError) { payload = { error: text } }
            }
            if (!response.ok) throw new Error(payload.error === undefined ? 'HTTP ' + response.status : payload.error)
            return payload
          })
        })
      }, [])

      const adopt = useCallback(function (next, resetDraft) {
        setState(next)
        if (resetDraft === true) setDraft(cloneSettings(next.settings))
        else setDraft(function (previous) { return previous === null ? cloneSettings(next.settings) : previous })
      }, [])

      useEffect(function () {
        let alive = true
        request('/state').then(function (next) {
          if (alive) adopt(next, true)
        }).catch(function (failure) {
          if (alive) setError(t('loadFailed') + String(failure.message === undefined ? failure : failure.message))
        })
        return function () { alive = false }
      }, [request, adopt, t])

      useEffect(function () {
        if (!toast) return undefined
        const timer = setTimeout(function () { setToast('') }, 3200)
        return function () { clearTimeout(timer) }
      }, [toast])

      const dirty = useMemo(function () {
        if (draft === null || state === null) return false
        return JSON.stringify(draft) !== JSON.stringify(state.settings)
      }, [draft, state])

      const run = useCallback(function (label, action) {
        setBusy(label)
        setError('')
        return Promise.resolve().then(action).catch(function (failure) {
          setError(t('requestFailed') + String(failure.message === undefined ? failure : failure.message))
        }).then(function () { setBusy('') })
      }, [t])

      const patchDraft = useCallback(function (updater) {
        setDraft(function (previous) { return previous === null ? previous : updater(previous) })
      }, [])

      const normalized = useCallback(function (value) {
        if (value === null) return value
        const next = cloneSettings(value)
        next.uid = String(next.uid === undefined || next.uid === null ? '' : next.uid).trim()
        next.minIntervalMs = boundedInt(next.minIntervalMs, 5000, 0, 600000)
        next.timeoutMs = boundedInt(next.timeoutMs, 20000, 500, 120000)
        return next
      }, [])

      const save = useCallback(function () {
        return run('save', function () {
          return request('/settings', { method: 'POST', body: JSON.stringify(normalized(draft)) }).then(function (next) {
            adopt(next, true)
            setToast(t('saved'))
          })
        })
      }, [run, request, normalized, draft, adopt, t])

      const test = useCallback(function () {
        return run('test', function () {
          const pending = dirty
            ? request('/settings', { method: 'POST', body: JSON.stringify(normalized(draft)) }).then(function (next) {
              adopt(next, true)
            })
            : Promise.resolve()
          return pending.then(function () {
            return request('/test', { method: 'POST', body: '{}' })
          }).then(function (payload) {
            setState(function (previous) {
              return previous === null ? previous : { ...previous, history: payload.history, settings: payload.settings }
            })
            setShowHistory(true)
            const ok = payload.testResult !== undefined && payload.testResult.ok === true
            if (ok) setToast(t('testOk'))
            else setError(t('testFailed') + String(payload.testResult === undefined ? '' : payload.testResult.error || ''))
          })
        })
      }, [run, dirty, request, normalized, draft, adopt, t])

      const refreshDevices = useCallback(function () {
        return run('devices', function () {
          return request('/devices/refresh', { method: 'POST', body: '{}' }).then(function (payload) {
            setState(function (previous) {
              if (previous === null) return previous
              const next = { ...previous, devices: payload.devices }
              if (payload.devicesError === undefined) delete next.devicesError
              else next.devicesError = payload.devicesError
              return next
            })
            setToast(t('devicesRefreshed'))
          })
        })
      }, [run, request, t])

      const resend = useCallback(function (id) {
        return run('resend', function () {
          return request('/history/' + encodeURIComponent(id) + '/resend', { method: 'POST', body: '{}' }).then(function (payload) {
            setState(function (previous) {
              if (previous === null) return previous
              return { ...previous, history: payload.history, settings: payload.settings }
            })
            const ok = payload.actionResult !== undefined && payload.actionResult.ok === true
            if (ok) setToast(t('testOk'))
            else setError(t('testFailed') + String(payload.actionResult === undefined ? '' : payload.actionResult.error || ''))
          })
        })
      }, [run, request, t])

      const removeEntry = useCallback(function (id) {
        return run('remove', function () {
          return request('/history/' + encodeURIComponent(id), { method: 'DELETE' }).then(function (payload) {
            setState(function (previous) {
              if (previous === null) return previous
              return { ...previous, history: payload.history, settings: payload.settings }
            })
          })
        })
      }, [run, request])

      const clearFailed = useCallback(function () {
        return run('clear', function () {
          return request('/history/clear', { method: 'POST', body: '{}' }).then(function (payload) {
            setState(function (previous) {
              if (previous === null) return previous
              return { ...previous, history: payload.history, settings: payload.settings }
            })
          })
        })
      }, [run, request])

      if (error && (state === null || draft === null)) {
        return h('div', { style: S.page }, h('div', { style: S.error }, error))
      }
      if (state === null || draft === null) {
        return h('div', { style: S.page }, h('div', { style: S.empty }, t('loading')))
      }

      const settings = draft
      const devices = Array.isArray(state.devices) ? state.devices : []
      const history = Array.isArray(state.history) ? state.history : []
      const pushKinds = settings.pushKinds === undefined ? {} : settings.pushKinds
      const deeplink = settings.deeplink === undefined ? {} : settings.deeplink
      const targets = settings.targets === undefined ? {} : settings.targets
      const targetIds = Array.isArray(targets.deviceIds) ? targets.deviceIds : []
      const mode = targets.mode === 'specific' ? 'specific' : 'all-online'
      const deeplinkType = deeplink.type === 'url' ? 'url' : 'app'
      const enabled = settings.enabled === true
      const transport = state.transport
      const transportName = transport === undefined
        ? t('transportUnavailable')
        : (transport.resolved === 'mcp' ? t('transportMcp')
          : transport.resolved === 'go-helper' ? t('transportHelper')
            : transport.resolved === 'fallback' ? t('transportFallback')
              : t('transportUnavailable'))
      const uidSourceText = transport === undefined
        ? ''
        : transport.uidSource === 'env' ? t('transportUidFromEnv')
          : transport.uidSource === 'settings' ? t('transportUidFromSettings')
            : t('transportUidMissing')

      let preview = ''
      if (deeplinkType === 'app' && String(deeplink.appId === undefined ? '' : deeplink.appId).trim() !== '') {
        preview = 'lzc://client/app/open?appId=' + encodeURIComponent(String(deeplink.appId).trim()) + '&path=/'
      } else if (deeplinkType === 'url' && String(deeplink.customUrl === undefined ? '' : deeplink.customUrl).trim() !== '') {
        preview = String(deeplink.customUrl).trim()
      }

      const deviceIds = new Set(devices.map(function (device) { return device.deviceId === undefined ? device.uniqueDeivceId : device.deviceId }))
      const extraTargets = targetIds.filter(function (id) { return !deviceIds.has(id) })

      const header = h('div', { style: S.header },
        h('div', { style: S.headerLeft },
          h('div', { style: S.headerTitle },
            h('span', { style: S.title }, t('title')),
            h('span', { style: { ...S.badge, ...(enabled ? S.badgeOn : S.badgeWarn) } }, enabled ? t('enabledBadge') : t('disabledBadge')),
            dirty ? h('span', { style: { ...S.badge, ...S.badgeWarn } }, t('unsaved')) : null),
          h('div', { style: S.description },
            t('description'),
            toast ? h('span', { style: S.toast }, ' · ' + toast) : null)),
        h('div', { style: S.headerRight },
          h('button', {
            type: 'button', style: { ...S.button, ...(busy === 'test' ? S.buttonDisabled : {}) },
            disabled: busy !== '', onClick: test,
          }, t('test')),
          h('button', {
            type: 'button',
            style: { ...S.button, ...S.buttonPrimary, ...(dirty ? {} : S.buttonDisabled), ...(busy === 'save' ? S.buttonDisabled : {}) },
            disabled: busy !== '' || !dirty, onClick: save,
          }, t('save'))))

      const errorBanner = error ? h('div', { style: S.error }, error) : null

      const eventsCard = Card(t('events'), null, [
        Check(t('enabled'), enabled, function (checked) {
          patchDraft(function (previous) { return { ...previous, enabled: checked } })
        }),
        h('div', { style: S.row },
          Check(t('eventPermission'), pushKinds.permission === true, function (checked) {
            patchDraft(function (previous) { return { ...previous, pushKinds: { ...previous.pushKinds, permission: checked } } })
          }, !enabled),
          Check(t('eventCompleted'), pushKinds.completed === true, function (checked) {
            patchDraft(function (previous) { return { ...previous, pushKinds: { ...previous.pushKinds, completed: checked } } })
          }, !enabled),
          Check(t('eventError'), pushKinds.error === true, function (checked) {
            patchDraft(function (previous) { return { ...previous, pushKinds: { ...previous.pushKinds, error: checked } } })
          }, !enabled),
          Check(t('eventAborted'), pushKinds.aborted === true, function (checked) {
            patchDraft(function (previous) { return { ...previous, pushKinds: { ...previous.pushKinds, aborted: checked } } })
          }, !enabled)),
        h('span', { style: S.hint }, t('eventPermissionHint'))])

      const paramsCard = Card(t('params'), null,
        h('div', { style: S.grid },
          Field(t('uid'), t('uidHint') + (uidSourceText === '' ? '' : ' · ' + uidSourceText), h('input', {
            type: 'text', style: S.input, value: settings.uid === undefined ? '' : settings.uid,
            placeholder: 'LAZYCAT_UID',
            onChange: function (event) {
              const value = event.target.value
              patchDraft(function (previous) { return { ...previous, uid: value } })
            },
          })),
          Field(t('interval'), null, h('input', {
            type: 'number', min: 0, step: 100, style: S.input, value: settings.minIntervalMs === undefined ? 5000 : settings.minIntervalMs,
            onChange: function (event) {
              const value = event.target.value
              patchDraft(function (previous) { return { ...previous, minIntervalMs: value } })
            },
          })),
          Field(t('timeout'), null, h('input', {
            type: 'number', min: 500, step: 500, style: S.input, value: settings.timeoutMs === undefined ? 20000 : settings.timeoutMs,
            onChange: function (event) {
              const value = event.target.value
              patchDraft(function (previous) { return { ...previous, timeoutMs: value } })
            },
        }))))

      const transportRow = function (label, info) {
        const available = info !== undefined && info.available === true
        const detail = info === undefined
          ? ''
          : (info.reason !== undefined ? info.reason
            : info.available === true
              ? (info.socketPath !== undefined ? info.socketPath
                : info.command !== undefined ? info.command
                  : info.bin !== undefined ? info.bin
                    : '')
              : '')
        return h('div', { key: label, style: S.row },
          h('span', { style: { minWidth: 120, fontSize: 12 } }, label),
          h('span', { style: { ...S.badge, ...(available ? S.badgeOn : S.badgeOff) } },
            available ? t('transportOk') : t('transportNo')),
          h('span', { style: S.hint }, detail))
      }

      const transportProblems = transport === undefined ? [] : (transport.problems || [])
      const transportCard = Card(t('transport'),
        h('span', { style: { ...S.badge, ...(transport !== undefined && transport.resolved !== 'unavailable' ? S.badgeOn : S.badgeOff) } },
          t('transportResolved') + '：' + transportName),
        [
          h('label', { style: S.row },
            h('span', { style: S.label }, t('transportMode')),
            h('select', {
              style: S.input,
              value: settings.transport === undefined ? 'auto' : settings.transport,
              onChange: function (event) {
                const value = event.target.value
                patchDraft(function (previous) { return { ...previous, transport: value } })
              },
            },
            h('option', { value: 'auto' }, t('transportAuto')),
            h('option', { value: 'mcp' }, t('transportMcp')),
            h('option', { value: 'go-helper' }, t('transportHelper')),
            h('option', { value: 'fallback' }, t('transportFallback'))),
            h('span', { style: S.hint }, t('transportSavedHint'))),
          h('div', { style: S.devices },
            transportRow(t('transportMcp'), transport === undefined ? undefined : transport.mcp),
            transportRow(t('transportHelper'), transport === undefined ? undefined : transport.goHelper),
            transportRow(t('transportFallback'), transport === undefined ? undefined : transport.fallback)),
          transportProblems.length === 0
            ? null
            : h('div', { style: S.error }, transportProblems.join('；')),
        ])

      const deeplinkCard = Card(t('deeplink'), null, [
        h('div', { style: S.row },
          h('label', { style: S.checkLabel },
            h('input', {
              type: 'radio', name: 'lzc-deeplink-type', checked: deeplinkType === 'app',
              onChange: function () {
                patchDraft(function (previous) { return { ...previous, deeplink: { ...previous.deeplink, type: 'app' } } })
              },
            }),
            h('span', null, t('modeApp'))),
          h('label', { style: S.checkLabel },
            h('input', {
              type: 'radio', name: 'lzc-deeplink-type', checked: deeplinkType === 'url',
              onChange: function () {
                patchDraft(function (previous) { return { ...previous, deeplink: { ...previous.deeplink, type: 'url' } } })
              },
            }),
            h('span', null, t('modeUrl')))),
        deeplinkType === 'app'
          ? Field(t('appId'), t('appIdHint'), h('input', {
            type: 'text', style: S.input, value: deeplink.appId === undefined ? '' : deeplink.appId,
            placeholder: 'cloud.lazycat.app.deepseek-harness',
            onChange: function (event) {
              const value = event.target.value
              patchDraft(function (previous) { return { ...previous, deeplink: { ...previous.deeplink, appId: value } } })
            },
          }))
          : Field(t('customUrl'), t('customUrlHint'), h('input', {
            type: 'text', style: S.input, value: deeplink.customUrl === undefined ? '' : deeplink.customUrl,
            placeholder: 'http://192.168.1.100:3080/?session={sessionId}',
            onChange: function (event) {
              const value = event.target.value
              patchDraft(function (previous) { return { ...previous, deeplink: { ...previous.deeplink, customUrl: value } } })
            },
          })),
        h('div', { style: S.hint }, t('preview')),
        preview === ''
          ? h('div', { style: S.hint }, t('noPreview'))
          : h('div', { style: S.preview }, preview)])

      const deviceRows = devices.map(function (device) {
        const id = device.deviceId === undefined ? device.uniqueDeivceId : device.deviceId
        const status = device.isOnline === false || device.online === false ? t('offline') : t('online')
        const meta = [device.model, status].filter(Boolean).join(' · ')
        return h('div', { key: id, style: S.device },
          Check(device.name || id || '', targetIds.indexOf(id) !== -1, function (checked) {
            patchDraft(function (previous) {
              const current = Array.isArray(previous.targets.deviceIds) ? previous.targets.deviceIds : []
              const next = checked ? current.concat([id]) : current.filter(function (item) { return item !== id })
              return { ...previous, targets: { ...previous.targets, deviceIds: next } }
            })
          }, mode !== 'specific'),
          h('span', { style: S.deviceMeta }, meta))
      })

      const extraRows = extraTargets.map(function (id) {
        return h('div', { key: id, style: S.device },
          Check(String(id), true, function (checked) {
            patchDraft(function (previous) {
              const current = Array.isArray(previous.targets.deviceIds) ? previous.targets.deviceIds : []
              const next = checked ? current : current.filter(function (item) { return item !== id })
              return { ...previous, targets: { ...previous.targets, deviceIds: next } }
            })
          }, mode !== 'specific'),
          h('span', { style: S.deviceMeta }, t('offline')))
      })

      const targetsCard = Card(t('targets'),
        h('button', {
          type: 'button', style: { ...S.button, ...(busy === 'devices' ? S.buttonDisabled : {}) },
          disabled: busy !== '', onClick: refreshDevices,
        }, t('refresh')),
        [
          h('div', { style: S.row },
            h('label', { style: S.checkLabel },
              h('input', {
                type: 'radio', name: 'lzc-target-mode', checked: mode === 'all-online',
                onChange: function () {
                  patchDraft(function (previous) { return { ...previous, targets: { ...previous.targets, mode: 'all-online' } } })
                },
              }),
              h('span', null, t('modeAllOnline'))),
            h('label', { style: S.checkLabel },
              h('input', {
                type: 'radio', name: 'lzc-target-mode', checked: mode === 'specific',
                onChange: function () {
                  patchDraft(function (previous) { return { ...previous, targets: { ...previous.targets, mode: 'specific' } } })
                },
              }),
              h('span', null, t('modeSpecific')))),
          state.devicesError === undefined
            ? null
            : h('div', { style: S.error }, String(state.devicesError)),
          h('div', { style: S.devices },
            deviceRows.concat(extraRows),
            devices.length === 0 && extraTargets.length === 0 ? h('div', { style: S.empty }, t('noDevices')) : null)])

      const historyRows = history.slice(0, 30).map(function (item) {
        return h('tr', { key: item.id },
          h('td', { style: S.td }, formatTime(item.time)),
          h('td', { style: S.td }, kindLabel(t, item.kind)),
          h('td', { style: S.td },
            h('div', null, item.title || ''),
            h('div', { style: S.bodyCell }, item.body || '')),
          h('td', { style: S.td }, targetsLabel(t, item)),
          h('td', { style: S.td }, h('span', { style: { ...S.badge, ...statusStyle(item.status) } }, statusLabel(t, item.status))),
          h('td', { style: S.td },
            h('div', { style: S.row },
              h('button', {
                type: 'button', style: S.button, disabled: busy !== '',
                onClick: function () { resend(item.id) },
              }, t('resend')),
              h('button', {
                type: 'button', style: { ...S.button, ...S.buttonDanger }, disabled: busy !== '',
                onClick: function () { removeEntry(item.id) },
              }, t('remove')))))
      })

      const historyCard = Card(
        t('history') + ' (' + history.length + ')',
        h('div', { style: S.row },
          h('button', {
            type: 'button', style: S.button,
            onClick: function () { setShowHistory(function (previous) { return !previous }) },
          }, showHistory ? t('hideHistory') : t('showHistory')),
          showHistory
            ? h('button', {
              type: 'button', style: { ...S.button, ...S.buttonDanger }, disabled: busy !== '',
              onClick: clearFailed,
            }, t('clearFailed'))
            : null),
        showHistory
          ? (history.length === 0
            ? h('div', { style: S.empty }, t('noHistory'))
            : h('div', { style: { overflowX: 'auto' } },
              h('table', { style: S.table },
                h('thead', null, h('tr', null,
                  h('th', { style: S.th }, t('colTime')),
                  h('th', { style: S.th }, t('colKind')),
                  h('th', { style: S.th }, t('colContent')),
                  h('th', { style: S.th }, t('colTargets')),
                  h('th', { style: S.th }, t('colStatus')),
                  h('th', { style: S.th }, t('colActions')))),
                h('tbody', null, historyRows))))
          : null)

      return h('div', { style: S.page },
        header,
        errorBanner,
        eventsCard,
        paramsCard,
        transportCard,
        deeplinkCard,
        targetsCard,
        historyCard)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(function () { return ctx.locale.register(NS, DICTIONARIES) }, 'lzc-notify: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('settings.section', function () {
          return ctx.slots.register({
            name: 'settings.section',
            id: SECTION_ID,
            order: 20,
            label: function () { return t('title') },
            locale: NS,
          }, Section)
        })
        ctx.slots.inject('settings.section.icon', function () {
          return ctx.slots.register({
            name: 'settings.section.icon',
            id: SECTION_ID,
            order: 20,
          }, BellIcon)
        })
      },
    }
  },
})
