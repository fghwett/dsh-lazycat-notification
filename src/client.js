/**
 * Client-side integration for dsh-lazycat-notification.
 *
 * Integrates LazyCat notification settings into DeepSeek Harness system settings:
 * 1. Supports Cordis SlotMap registration (settings.plugins.tab)
 * 2. Directly integrates into the Settings dialog navigation menu
 */

(function () {
  if (typeof window === "undefined") return;

  const CSS = `
.lzc-settings-nav-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary, #101828);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease, color 0.15s ease;
}
.lzc-settings-nav-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgb(0 0 0 / 4%));
}
.lzc-settings-nav-btn.active {
  background: var(--dsw-alias-interactive-bg-selected, rgba(47, 111, 237, 0.08));
  color: var(--dsw-alias-interactive-primary, #2f6fed);
  font-weight: 600;
}
.lzc-settings-nav-btn svg {
  flex: none;
  opacity: 0.85;
}
.lzc-settings-nav-btn.active svg {
  opacity: 1;
  color: var(--dsw-alias-interactive-primary, #2f6fed);
}
.lzc-panel-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0 24px 0;
  font-size: 13px;
  color: var(--dsw-alias-label-primary, #101828);
}
.lzc-card {
  border: 1px solid var(--dsw-alias-border-l2, #e5e6eb);
  border-radius: 8px;
  background: var(--dsw-alias-bg-base, #ffffff);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.lzc-card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #101828);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.lzc-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.lzc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}
.lzc-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.lzc-field label {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, #667085);
  font-weight: 500;
}
.lzc-input {
  padding: 6px 10px;
  border: 1px solid var(--dsw-alias-border-l1, #d0d5dd);
  border-radius: 6px;
  font-size: 13px;
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #101828);
  outline: none;
  transition: border-color 0.15s ease;
}
.lzc-input:focus {
  border-color: var(--dsw-alias-border-focus, #4d6bfe);
}
.lzc-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
  user-select: none;
}
.lzc-checkbox-label input[type="checkbox"] {
  cursor: pointer;
  accent-color: var(--dsw-alias-interactive-primary, #2f6fed);
  width: 15px;
  height: 15px;
}
.lzc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 5px 12px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1, #d0d5dd);
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #101828);
  cursor: pointer;
  transition: all 0.15s ease;
}
.lzc-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgb(0 0 0 / 4%));
}
.lzc-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.lzc-btn-primary {
  background: var(--dsw-alias-interactive-primary, #2f6fed);
  border-color: var(--dsw-alias-interactive-primary, #2f6fed);
  color: #ffffff;
}
.lzc-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-primary-hover, #2358c5);
}
.lzc-btn-danger {
  color: #d92d20;
  border-color: #fda29b;
}
.lzc-btn-danger:hover:not(:disabled) {
  background: #fef3f2;
}
.lzc-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
}
.lzc-badge-success { background: #ecfdf3; color: #027a48; }
.lzc-badge-failed { background: #fef3f2; color: #b42318; }
.lzc-badge-info { background: #eff8ff; color: #175cd3; }
.lzc-badge-warn { background: #fffaeb; color: #b54708; }
.lzc-device-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px;
}
.lzc-device-item {
  border: 1px solid var(--dsw-alias-border-l2, #e5e6eb);
  border-radius: 6px;
  padding: 8px 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--dsw-alias-bg-elevated, #fafafa);
}
.lzc-device-item.offline { opacity: 0.6; }
.lzc-device-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}
.lzc-device-name {
  font-weight: 600;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lzc-device-meta {
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, #667085);
}
.lzc-history-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.lzc-history-table th, .lzc-history-table td {
  padding: 7px 6px;
  text-align: left;
  border-bottom: 1px solid var(--dsw-alias-border-l2, #e5e6eb);
  vertical-align: top;
}
.lzc-history-table th {
  color: var(--dsw-alias-label-secondary, #667085);
  font-weight: 600;
}
.lzc-toast {
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}
`

  // Inject Styles
  if (!document.querySelector('style[data-plugin="dsh-lazycat-notification"]')) {
    const tag = document.createElement("style");
    tag.dataset.plugin = "dsh-lazycat-notification";
    tag.textContent = CSS;
    document.head.append(tag);
  }

  // Bell icon SVG
  const BELL_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>';

  // Render settings DOM directly into a container
  function renderSettingsPanel(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center; color: #667085;">正在加载懒猫通知配置...</div>';

    let localState = null;
    let localSettings = null;
    let isDirty = false;
    let expandedHistory = false;
    let toastTimeout = null;

    function showToast(msg, type) {
      const toastEl = container.querySelector("#lzc-toast-msg");
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.className = "lzc-toast " + (type === "success" ? "lzc-badge-success" : type === "warn" ? "lzc-badge-failed" : "lzc-badge-info");
      toastEl.style.display = "inline-flex";
      if (toastTimeout) clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => {
        if (toastEl) toastEl.style.display = "none";
      }, 3500);
    }

    async function load() {
      try {
        const res = await fetch("/lzc-notify/api/state");
        if (!res.ok) throw new Error("HTTP " + res.status);
        localState = await res.json();
        localSettings = JSON.parse(JSON.stringify(localState.settings));
        isDirty = false;
        render();
      } catch (err) {
        container.innerHTML = '<div style="padding: 20px; color: #d92d20;">加载配置失败: ' + err.message + '</div>';
      }
    }

    function render() {
      if (!localSettings) return;

      const devices = localState.devices || [];
      const history = localState.history || [];
      const targets = (localSettings.targets && Array.isArray(localSettings.targets.deviceIds)) ? localSettings.targets.deviceIds : [];
      const isEnabled = !!localSettings.enabled;
      const pushKinds = localSettings.pushKinds || {};
      const deeplink = localSettings.deeplink || { type: 'app', appId: '', customUrl: '' };
      const deeplinkType = deeplink.type || 'app';
      let currentDeeplinkPreview = '';
      if (deeplinkType === 'app' && deeplink.appId && deeplink.appId.trim()) {
        currentDeeplinkPreview = 'lzc://client/app/open?appId=' + encodeURIComponent(deeplink.appId.trim()) + '&path=/';
      } else if (deeplinkType === 'url' && deeplink.customUrl && deeplink.customUrl.trim()) {
        currentDeeplinkPreview = deeplink.customUrl.trim();
      }

      let devicesHtml = '';
      if (devices.length === 0) {
        devicesHtml = '<div style="color: #667085; font-size: 12px; padding: 6px 0;">当前未扫描到客户端设备。点击右上角“刷新设备列表”重新检测。</div>';
      } else {
        devicesHtml = '<div class="lzc-device-list">' + devices.map(dev => {
          const devId = dev.deviceId || dev.uniqueDeivceId || dev.id;
          const isChecked = targets.includes(devId);
          const isOnline = dev.isOnline !== false && dev.online !== false;
          return `
            <label class="lzc-device-item ${isOnline ? '' : 'offline'}">
              <input type="checkbox" data-dev-id="${devId}" ${isChecked ? 'checked' : ''} />
              <div class="lzc-device-info">
                <div class="lzc-device-name">${dev.name || '未命名设备'}</div>
                <div class="lzc-device-meta">${dev.platform || 'lzc'} (${isOnline ? '在线' : '离线'})</div>
              </div>
            </label>
          `;
        }).join('') + '</div>';
      }

      let historyTableHtml = '';
      if (expandedHistory) {
        if (history.length === 0) {
          historyTableHtml = '<div style="color: #667085; font-size: 12px; padding: 6px 0;">暂无推送历史记录。</div>';
        } else {
          historyTableHtml = `
            <div style="overflow-x: auto; margin-top: 8px;">
              <table class="lzc-history-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>类型</th>
                    <th>标题 / 内容</th>
                    <th>目标客户端</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  ${history.slice(0, 30).map(item => {
                    const isSuccess = item.status === 'sent' || item.status === 'success' || item.status === 'partial';
                    const timeStr = item.time ? new Date(item.time).toLocaleTimeString() : '-';
                    const targetSummary = Array.isArray(item.targets) && item.targets.length > 0
                      ? item.targets.map(t => t.name || t.deviceId).join(', ')
                      : '广播';
                    return `
                      <tr>
                        <td style="white-space: nowrap; color: #667085;">${timeStr}</td>
                        <td style="white-space: nowrap;">${item.kind || 'manual'}</td>
                        <td>
                          <div style="font-weight: 500;">${item.title || ''}</div>
                          <div style="color: #667085; font-size: 11px; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${item.body || ''}</div>
                        </td>
                        <td style="font-size: 11px; color: #667085;">${targetSummary}</td>
                        <td>
                          <span class="lzc-badge ${isSuccess ? 'lzc-badge-success' : 'lzc-badge-failed'}">${item.status || 'sent'}</span>
                        </td>
                        <td style="white-space: nowrap;">
                          <button class="lzc-btn" data-resend-id="${item.id}" style="padding: 2px 6px; font-size: 11px; margin-right: 4px;">重发</button>
                          <button class="lzc-btn lzc-btn-danger" data-del-id="${item.id}" style="padding: 2px 6px; font-size: 11px;">删除</button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `;
        }
      }

      container.innerHTML = `
        <div class="lzc-panel-container">
          <div class="lzc-row" style="justify-content: space-between;">
            <div class="lzc-row">
              <span style="font-size: 15px; font-weight: 600;">懒猫客户端微服通知</span>
              ${isEnabled ? '<span class="lzc-badge lzc-badge-success">已启用</span>' : '<span class="lzc-badge lzc-badge-warn">已停用</span>'}
              ${isDirty ? '<span class="lzc-badge lzc-badge-failed">有未保存更改</span>' : ''}
              <span id="lzc-toast-msg" style="display: none;"></span>
            </div>
            <div class="lzc-row">
              <button class="lzc-btn" id="lzc-test-btn">🔔 发送测试通知</button>
              <button class="lzc-btn lzc-btn-primary" id="lzc-save-btn" ${!isDirty ? 'disabled' : ''}>保存设置</button>
            </div>
          </div>

          <div class="lzc-card">
            <div class="lzc-card-title">推送触发事件</div>
            <label class="lzc-checkbox-label" style="font-weight: 600;">
              <input type="checkbox" id="lzc-enabled-chk" ${isEnabled ? 'checked' : ''} />
              启用懒猫客户端推送通知
            </label>
            <div class="lzc-row" style="margin-top: 4px; gap: 16px;">
              <label class="lzc-checkbox-label">
                <input type="checkbox" data-kind="permission" ${pushKinds.permission ? 'checked' : ''} ${!isEnabled ? 'disabled' : ''} />
                需要授权时 (approval/request)
              </label>
              <label class="lzc-checkbox-label">
                <input type="checkbox" data-kind="completed" ${pushKinds.completed ? 'checked' : ''} ${!isEnabled ? 'disabled' : ''} />
                任务完成时 (completed)
              </label>
              <label class="lzc-checkbox-label">
                <input type="checkbox" data-kind="error" ${pushKinds.error ? 'checked' : ''} ${!isEnabled ? 'disabled' : ''} />
                遇到问题时 (error)
              </label>
              <label class="lzc-checkbox-label">
                <input type="checkbox" data-kind="aborted" ${pushKinds.aborted ? 'checked' : ''} ${!isEnabled ? 'disabled' : ''} />
                工作中止时 (aborted)
              </label>
            </div>
          </div>

          <div class="lzc-card">
            <div class="lzc-card-title">基础参数配置</div>
            <div class="lzc-grid">
              <div class="lzc-field">
                <label>懒猫用户 UID (ListEndDevices)</label>
                <input class="lzc-input" type="text" id="lzc-uid-input" value="${localSettings.uid || ''}" placeholder="留空自动读取 LAZYCAT_UID" />
              </div>
              <div class="lzc-field">
                <label>最小发送间隔 (毫秒)</label>
                <input class="lzc-input" type="number" id="lzc-interval-input" value="${localSettings.minIntervalMs ?? 3000}" />
              </div>
              <div class="lzc-field">
                <label>请求超时时间 (毫秒)</label>
                <input class="lzc-input" type="number" id="lzc-timeout-input" value="${localSettings.timeoutMs ?? 5000}" />
              </div>
            </div>
          </div>

          <div class="lzc-card">
            <div class="lzc-card-title">点击通知跳转动作 (Deeplink URL)</div>
            <div class="lzc-row" style="gap: 16px;">
              <label class="lzc-checkbox-label">
                <input type="radio" name="lzc-deeplink-type" value="app" ${deeplinkType === 'app' ? 'checked' : ''} />
                懒猫轻应用 (App ID)
              </label>
              <label class="lzc-checkbox-label">
                <input type="radio" name="lzc-deeplink-type" value="url" ${deeplinkType === 'url' ? 'checked' : ''} />
                自定义网页链接 (Web URL)
              </label>
            </div>
            ${deeplinkType === 'app' ? `
              <div class="lzc-field" style="margin-top: 6px;">
                <label>懒猫轻应用 App ID</label>
                <input class="lzc-input" type="text" id="lzc-app-id-input" value="${deeplink.appId || ''}" placeholder="例如 cloud.lazycat.app.deepseek-harness" />
                <div style="font-size: 11px; color: var(--dsw-alias-label-secondary, #667085);">
                  点击通知后将通过 <code>lzc://client/app/open</code> 协议直接在前台唤起该轻应用。留空则仅发送通知不跳转。
                </div>
              </div>
            ` : `
              <div class="lzc-field" style="margin-top: 6px;">
                <label>自定义跳转 Web URL</label>
                <input class="lzc-input" type="text" id="lzc-custom-url-input" value="${deeplink.customUrl || ''}" placeholder="例如 http://192.168.1.100:3080 或 https://xxx.lzcx" />
                <div style="font-size: 11px; color: var(--dsw-alias-label-secondary, #667085);">
                  点击通知后将在浏览器中打开该 URL。支持占位符 <code>{sessionId}</code>。留空则仅发送通知不跳转。
                </div>
              </div>
            `}
            ${currentDeeplinkPreview ? `
              <div style="font-size: 12px; color: var(--dsw-alias-interactive-primary, #2f6fed); background: var(--dsw-alias-interactive-bg-selected, rgba(47,111,237,0.06)); padding: 6px 10px; border-radius: 6px; word-break: break-all;">
                🔗 当前生效跳转: <code>${currentDeeplinkPreview}</code>
              </div>
            ` : `
              <div style="font-size: 11px; color: var(--dsw-alias-label-secondary, #667085);">
                ℹ️ 未配置有效跳转目标（通知将仅作为系统提示，点击不进行应用跳转）。
              </div>
            `}
          </div>

          <div class="lzc-card">
            <div class="lzc-card-title">
              <span>推送目标客户端</span>
              <button class="lzc-btn" id="lzc-refresh-dev-btn" style="padding: 3px 8px; font-size: 12px;">🔄 刷新设备列表</button>
            </div>
            <div style="font-size: 12px; color: var(--dsw-alias-label-secondary, #667085);">
              ${targets.length === 0 ? '未指定特定设备（默认广播推送到所有在线懒猫设备）。如需定向推送，请在下方勾选：' : '已选定 ' + targets.length + ' 台设备定向推送：'}
            </div>
            ${devicesHtml}
          </div>

          <div class="lzc-card">
            <div class="lzc-card-title">
              <span>推送历史记录 (${history.length})</span>
              <div class="lzc-row">
                <button class="lzc-btn" id="lzc-toggle-hist-btn" style="padding: 3px 8px; font-size: 12px;">${expandedHistory ? '收起历史' : '展开历史'}</button>
                ${expandedHistory ? '<button class="lzc-btn lzc-btn-danger" id="lzc-clear-failed-btn" style="padding: 3px 8px; font-size: 12px;">清除失败记录</button>' : ''}
              </div>
            </div>
            ${historyTableHtml}
            <div style="display: flex; justify-content: flex-end; margin-top: 8px;">
              <a href="/lzc-notify/settings" target="_blank" rel="noopener noreferrer" style="color: var(--dsw-alias-interactive-primary, #2f6fed); text-decoration: none; font-size: 12px;">在新标签页中打开独立管理页 ↗</a>
            </div>
          </div>
        </div>
      `;

      // Bind events
      const chkEnabled = container.querySelector("#lzc-enabled-chk");
      if (chkEnabled) {
        chkEnabled.onchange = (e) => {
          localSettings.enabled = e.target.checked;
          isDirty = true;
          render();
        };
      }

      container.querySelectorAll('input[data-kind]').forEach(chk => {
        chk.onchange = (e) => {
          const kind = e.target.dataset.kind;
          if (!localSettings.pushKinds) localSettings.pushKinds = {};
          localSettings.pushKinds[kind] = e.target.checked;
          isDirty = true;
          render();
        };
      });

      const uidInput = container.querySelector("#lzc-uid-input");
      if (uidInput) {
        uidInput.oninput = (e) => {
          localSettings.uid = e.target.value;
          isDirty = true;
          const saveBtn = container.querySelector("#lzc-save-btn");
          if (saveBtn) saveBtn.disabled = false;
        };
      }

      const intervalInput = container.querySelector("#lzc-interval-input");
      if (intervalInput) {
        intervalInput.oninput = (e) => {
          localSettings.minIntervalMs = Number(e.target.value);
          isDirty = true;
          const saveBtn = container.querySelector("#lzc-save-btn");
          if (saveBtn) saveBtn.disabled = false;
        };
      }

      const timeoutInput = container.querySelector("#lzc-timeout-input");
      if (timeoutInput) {
        timeoutInput.oninput = (e) => {
          localSettings.timeoutMs = Number(e.target.value);
          isDirty = true;
          const saveBtn = container.querySelector("#lzc-save-btn");
          if (saveBtn) saveBtn.disabled = false;
        };
      }

      container.querySelectorAll('input[name="lzc-deeplink-type"]').forEach(radio => {
        radio.onchange = (e) => {
          if (!localSettings.deeplink) localSettings.deeplink = { type: 'app', appId: '', customUrl: '' };
          localSettings.deeplink.type = e.target.value;
          isDirty = true;
          render();
        };
      });

      const appIdInput = container.querySelector("#lzc-app-id-input");
      if (appIdInput) {
        appIdInput.oninput = (e) => {
          if (!localSettings.deeplink) localSettings.deeplink = { type: 'app', appId: '', customUrl: '' };
          localSettings.deeplink.appId = e.target.value;
          isDirty = true;
          const saveBtn = container.querySelector("#lzc-save-btn");
          if (saveBtn) saveBtn.disabled = false;
        };
      }

      const customUrlInput = container.querySelector("#lzc-custom-url-input");
      if (customUrlInput) {
        customUrlInput.oninput = (e) => {
          if (!localSettings.deeplink) localSettings.deeplink = { type: 'url', appId: '', customUrl: '' };
          localSettings.deeplink.customUrl = e.target.value;
          isDirty = true;
          const saveBtn = container.querySelector("#lzc-save-btn");
          if (saveBtn) saveBtn.disabled = false;
        };
      }

      container.querySelectorAll('input[data-dev-id]').forEach(chk => {
        chk.onchange = (e) => {
          const devId = e.target.dataset.devId;
          if (!localSettings.targets) localSettings.targets = { mode: 'specific', deviceIds: [] };
          let list = Array.isArray(localSettings.targets.deviceIds) ? [...localSettings.targets.deviceIds] : [];
          if (e.target.checked) {
            if (!list.includes(devId)) list.push(devId);
          } else {
            list = list.filter(id => id !== devId);
          }
          localSettings.targets.deviceIds = list;
          localSettings.targets.mode = list.length > 0 ? 'specific' : 'all-online';
          isDirty = true;
          render();
        };
      });

      const saveBtn = container.querySelector("#lzc-save-btn");
      if (saveBtn) {
        saveBtn.onclick = async () => {
          saveBtn.disabled = true;
          saveBtn.textContent = "保存中...";
          try {
            const res = await fetch("/lzc-notify/api/settings", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(localSettings),
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            localState = await res.json();
            localSettings = JSON.parse(JSON.stringify(localState.settings));
            isDirty = false;
            render();
            showToast("设置已保存", "success");
          } catch (err) {
            showToast("保存失败: " + err.message, "warn");
            render();
          }
        };
      }

      const testBtn = container.querySelector("#lzc-test-btn");
      if (testBtn) {
        testBtn.onclick = async () => {
          testBtn.disabled = true;
          testBtn.textContent = "正在发送...";
          try {
            const res = await fetch("/lzc-notify/api/test", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(localSettings),
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            const data = await res.json();
            localState = data;
            if (data.settings) localSettings = JSON.parse(JSON.stringify(data.settings));
            isDirty = false;
            render();
            if (data.testResult?.ok) {
              showToast("测试通知发送成功！", "success");
            } else {
              showToast("测试通知失败: " + (data.testResult?.error || "未知错误"), "warn");
            }
          } catch (err) {
            showToast("请求失败: " + err.message, "warn");
            render();
          }
        };
      }

      const refreshDevBtn = container.querySelector("#lzc-refresh-dev-btn");
      if (refreshDevBtn) {
        refreshDevBtn.onclick = async () => {
          refreshDevBtn.disabled = true;
          refreshDevBtn.textContent = "正在扫描...";
          try {
            const res = await fetch("/lzc-notify/api/devices/refresh", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(localSettings),
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            const data = await res.json();
            localState.devices = data.devices || [];
            localState.devicesError = data.devicesError;
            render();
            showToast("设备列表已刷新", "info");
          } catch (err) {
            showToast("刷新失败: " + err.message, "warn");
            render();
          }
        };
      }

      const toggleHistBtn = container.querySelector("#lzc-toggle-hist-btn");
      if (toggleHistBtn) {
        toggleHistBtn.onclick = () => {
          expandedHistory = !expandedHistory;
          render();
        };
      }

      const clearFailedBtn = container.querySelector("#lzc-clear-failed-btn");
      if (clearFailedBtn) {
        clearFailedBtn.onclick = async () => {
          try {
            const res = await fetch("/lzc-notify/api/history/clear", { method: "POST" });
            if (!res.ok) throw new Error("HTTP " + res.status);
            const data = await res.json();
            localState.history = data.history || [];
            render();
            showToast("已清除失败记录", "info");
          } catch (err) {
            showToast("清除失败: " + err.message, "warn");
          }
        };
      }

      container.querySelectorAll('button[data-resend-id]').forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.resendId;
          try {
            const res = await fetch("/lzc-notify/api/history/" + encodeURIComponent(id) + "/resend", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(localSettings),
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            localState = await res.json();
            render();
            showToast("重发请求已发送", "info");
          } catch (err) {
            showToast("重发失败: " + err.message, "warn");
          }
        };
      });

      container.querySelectorAll('button[data-del-id]').forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.delId;
          try {
            const res = await fetch("/lzc-notify/api/history/" + encodeURIComponent(id), {
              method: "DELETE",
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            const data = await res.json();
            localState.history = data.history || [];
            render();
            showToast("已删除记录", "info");
          } catch (err) {
            showToast("删除失败: " + err.message, "warn");
          }
        };
      });
    }

    load();
  }

  // Hook into DSH Settings Dialog
  function setupSettingsHook() {
    let currentPanelEl = null;

    function checkDialog() {
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (!dialog) {
        currentPanelEl = null;
        return;
      }

      const nav = dialog.querySelector("nav");
      if (!nav) return;

      const navList = nav.querySelector("div:has(> button)") || nav;
      if (navList.querySelector(".lzc-settings-nav-btn")) return;

      // Create nav button
      const navBtn = document.createElement("button");
      navBtn.type = "button";
      navBtn.className = "lzc-settings-nav-btn";
      navBtn.innerHTML = BELL_SVG + '<span>懒猫通知</span>';

      const contentCol = dialog.querySelector("nav + div") || dialog.querySelector(":scope > div:last-child");
      const optionsContainer = contentCol?.querySelector(":scope > div:last-child") || contentCol;

      function deactivateLzc() {
        navBtn.classList.remove("active");
        if (currentPanelEl && currentPanelEl.parentElement) {
          currentPanelEl.remove();
          currentPanelEl = null;
        }
        if (optionsContainer) {
          Array.from(optionsContainer.children).forEach(child => {
            if (child !== currentPanelEl) child.style.display = "";
          });
        }
      }

      function activateLzc() {
        navBtn.classList.add("active");
        // Deselect other nav buttons
        navList.querySelectorAll("button").forEach(b => {
          if (b !== navBtn) {
            b.classList.remove("active");
            b.removeAttribute("aria-current");
            b.setAttribute("data-active", "false");
          }
        });

        // Hide other options
        if (optionsContainer) {
          Array.from(optionsContainer.children).forEach(child => {
            child.style.display = "none";
          });

          if (!currentPanelEl || !currentPanelEl.parentElement) {
            currentPanelEl = document.createElement("div");
            currentPanelEl.style.width = "100%";
            currentPanelEl.style.minWidth = "0";
            optionsContainer.append(currentPanelEl);
            renderSettingsPanel(currentPanelEl);
          } else {
            currentPanelEl.style.display = "";
          }
        }
      }

      navBtn.onclick = (e) => {
        e.stopPropagation();
        activateLzc();
      };

      // Watch native buttons
      navList.querySelectorAll("button").forEach(b => {
        if (b !== navBtn) {
          b.addEventListener("click", () => {
            deactivateLzc();
          });
        }
      });

      navList.appendChild(navBtn);
    }

    const observer = new MutationObserver(checkDialog);
    observer.observe(document.body, { childList: true, subtree: true });
    checkDialog();
  }

  setupSettingsHook();

  // If ModuleLoader exists, also register factory
  if (typeof window !== "undefined" && window.__ModuleLoader__) {
    try {
      window.__ModuleLoader__.load({
        id: "dsh-lazycat-notification",
        factory: (require) => {
          return {
            apply: (ctx) => {},
            inject: [],
          };
        },
      });
    } catch (e) {}
  }
})();
