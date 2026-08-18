/**
 * Client-side settings plugin for dsh-lazycat-notification.
 *
 * Injects a dedicated "懒猫通知" tab into the DSH system settings under the
 * "插件" (settings.plugins.tab) section.
 */

window.__ModuleLoader__.load({
  id: "dsh-lazycat-notification",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;

    const React = require("react");
    const { useState, useEffect, useCallback, useRef } = React;
    const h = React.createElement;

    const CSS = `
.lzc-settings-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 0 24px 0;
  font-size: 13px;
  color: var(--dsw-alias-label-primary, #101828);
}
.lzc-card {
  border: 1px solid var(--dsw-alias-border-l2, #e5e6eb);
  border-radius: 8px;
  background: var(--dsw-alias-bg-base, #ffffff);
  padding: 16px;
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
  padding: 6px 12px;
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
.lzc-device-item.offline {
  opacity: 0.6;
}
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
  padding: 8px 6px;
  text-align: left;
  border-bottom: 1px solid var(--dsw-alias-border-l2, #e5e6eb);
  vertical-align: top;
}
.lzc-history-table th {
  color: var(--dsw-alias-label-secondary, #667085);
  font-weight: 600;
}
.lzc-toast {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}
`;

    function LazyCatNotifySettingsTab() {
      const [loading, setLoading] = useState(true);
      const [state, setState] = useState(null);
      const [settings, setSettings] = useState(null);
      const [dirty, setDirty] = useState(false);
      const [saving, setSaving] = useState(false);
      const [testing, setTesting] = useState(false);
      const [refreshingDevices, setRefreshingDevices] = useState(false);
      const [toast, setToast] = useState(null);
      const [expandedHistory, setExpandedHistory] = useState(false);

      const showToast = useCallback((msg, type = "info") => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
      }, []);

      const fetchState = useCallback(async () => {
        try {
          const res = await fetch("/lzc-notify/api/state");
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState(data);
          setSettings(data.settings);
          setDirty(false);
        } catch (err) {
          showToast("加载设置失败: " + err.message, "warn");
        } finally {
          setLoading(false);
        }
      }, [showToast]);

      useEffect(() => {
        fetchState();
      }, [fetchState]);

      const updateSetting = (key, value) => {
        setSettings((prev) => ({
          ...prev,
          [key]: value,
        }));
        setDirty(true);
      };

      const updatePushKind = (kind, value) => {
        setSettings((prev) => ({
          ...prev,
          pushKinds: {
            ...prev.pushKinds,
            [kind]: value,
          },
        }));
        setDirty(true);
      };

      const toggleTargetDevice = (device) => {
        setSettings((prev) => {
          const targets = Array.isArray(prev.targets) ? [...prev.targets] : [];
          const idx = targets.findIndex((t) => t.deviceId === device.deviceId);
          if (idx >= 0) {
            targets.splice(idx, 1);
          } else {
            targets.push({ deviceId: device.deviceId, name: device.name });
          }
          return { ...prev, targets };
        });
        setDirty(true);
      };

      const handleSave = async () => {
        if (!settings) return;
        setSaving(true);
        try {
          const res = await fetch("/lzc-notify/api/settings", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(settings),
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState(data);
          setSettings(data.settings);
          setDirty(false);
          showToast("设置已成功保存", "success");
        } catch (err) {
          showToast("保存失败: " + err.message, "warn");
        } finally {
          setSaving(false);
        }
      };

      const handleTest = async () => {
        setTesting(true);
        try {
          const res = await fetch("/lzc-notify/api/test", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(settings || {}),
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState(data);
          if (data.settings) setSettings(data.settings);
          setDirty(false);
          if (data.testResult?.ok) {
            showToast("测试通知发送成功！", "success");
          } else {
            showToast("测试通知发送失败: " + (data.testResult?.error || "未知错误"), "warn");
          }
        } catch (err) {
          showToast("测试请求失败: " + err.message, "warn");
        } finally {
          setTesting(false);
        }
      };

      const handleRefreshDevices = async () => {
        setRefreshingDevices(true);
        try {
          const res = await fetch("/lzc-notify/api/devices/refresh", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(settings || {}),
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState((prev) => ({
            ...prev,
            devices: data.devices || [],
            devicesError: data.devicesError,
          }));
          showToast("设备列表已刷新", "info");
        } catch (err) {
          showToast("刷新设备失败: " + err.message, "warn");
        } finally {
          setRefreshingDevices(false);
        }
      };

      const handleRetry = async (id, action = "retry") => {
        try {
          const res = await fetch("/lzc-notify/api/history/" + encodeURIComponent(id) + "/" + action, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(settings || {}),
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState(data);
          if (data.actionResult?.ok) {
            showToast("重试发送成功！", "success");
          } else {
            showToast("重试发送失败: " + (data.actionResult?.error || "未知错误"), "warn");
          }
        } catch (err) {
          showToast("重试失败: " + err.message, "warn");
        }
      };

      const handleDeleteHistory = async (id) => {
        try {
          const res = await fetch("/lzc-notify/api/history/" + encodeURIComponent(id), {
            method: "DELETE",
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState((prev) => ({ ...prev, history: data.history }));
          showToast("已删除记录", "info");
        } catch (err) {
          showToast("删除失败: " + err.message, "warn");
        }
      };

      const handleClearFailed = async () => {
        try {
          const res = await fetch("/lzc-notify/api/history/clear", { method: "POST" });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          setState((prev) => ({ ...prev, history: data.history }));
          showToast("已清除失败记录", "info");
        } catch (err) {
          showToast("清除失败: " + err.message, "warn");
        }
      };

      if (loading) {
        return h("div", { style: { padding: "20px", textAlign: "center", color: "#666" } }, "正在加载懒猫通知配置...");
      }

      if (!settings) {
        return h("div", { style: { padding: "20px", color: "#d92d20" } }, "未能连接到懒猫通知服务，请确认插件已正确加载。");
      }

      const devices = state?.devices || [];
      const history = state?.history || [];
      const targets = settings.targets || [];

      return h(
        "div",
        { className: "lzc-settings-container" },

        // Top Action Bar / Status Header
        h(
          "div",
          { className: "lzc-row", style: { justifyContent: "space-between", marginBottom: "4px" } },
          h(
            "div",
            { className: "lzc-row" },
            h("span", { style: { fontSize: "15px", fontWeight: 600 } }, "懒猫客户端微服通知"),
            settings.enabled
              ? h("span", { className: "lzc-badge lzc-badge-success" }, "已启用")
              : h("span", { className: "lzc-badge lzc-badge-warn" }, "已停用"),
            dirty && h("span", { className: "lzc-badge lzc-badge-failed" }, "有未保存更改"),
            toast &&
              h(
                "span",
                {
                  className:
                    "lzc-toast " +
                    (toast.type === "success"
                      ? "lzc-badge-success"
                      : toast.type === "warn"
                      ? "lzc-badge-failed"
                      : "lzc-badge-info"),
                },
                toast.msg
              )
          ),
          h(
            "div",
            { className: "lzc-row" },
            h(
              "button",
              {
                className: "lzc-btn",
                onClick: handleTest,
                disabled: testing,
              },
              testing ? "正在发送..." : "🔔 发送测试通知"
            ),
            h(
              "button",
              {
                className: "lzc-btn lzc-btn-primary",
                onClick: handleSave,
                disabled: saving || !dirty,
              },
              saving ? "保存中..." : "保存设置"
            )
          )
        ),

        // Section 1: Switch & Event Triggers
        h(
          "div",
          { className: "lzc-card" },
          h("div", { className: "lzc-card-title" }, "推送触发事件"),
          h(
            "label",
            { className: "lzc-checkbox-label", style: { fontWeight: 600, fontSize: "14px" } },
            h("input", {
              type: "checkbox",
              checked: !!settings.enabled,
              onChange: (e) => updateSetting("enabled", e.target.checked),
            }),
            "启用懒猫客户端推送通知"
          ),
          h(
            "div",
            { className: "lzc-row", style: { marginTop: "4px", gap: "16px" } },
            h(
              "label",
              { className: "lzc-checkbox-label" },
              h("input", {
                type: "checkbox",
                checked: !!settings.pushKinds?.permission,
                disabled: !settings.enabled,
                onChange: (e) => updatePushKind("permission", e.target.checked),
              }),
              "需要授权时 (approval/request)"
            ),
            h(
              "label",
              { className: "lzc-checkbox-label" },
              h("input", {
                type: "checkbox",
                checked: !!settings.pushKinds?.completed,
                disabled: !settings.enabled,
                onChange: (e) => updatePushKind("completed", e.target.checked),
              }),
              "任务完成时 (completed)"
            ),
            h(
              "label",
              { className: "lzc-checkbox-label" },
              h("input", {
                type: "checkbox",
                checked: !!settings.pushKinds?.error,
                disabled: !settings.enabled,
                onChange: (e) => updatePushKind("error", e.target.checked),
              }),
              "遇到问题时 (error)"
            ),
            h(
              "label",
              { className: "lzc-checkbox-label" },
              h("input", {
                type: "checkbox",
                checked: !!settings.pushKinds?.aborted,
                disabled: !settings.enabled,
                onChange: (e) => updatePushKind("aborted", e.target.checked),
              }),
              "工作中止时 (aborted)"
            )
          )
        ),

        // Section 2: Parameters
        h(
          "div",
          { className: "lzc-card" },
          h("div", { className: "lzc-card-title" }, "基础参数配置"),
          h(
            "div",
            { className: "lzc-grid" },
            h(
              "div",
              { className: "lzc-field" },
              h("label", null, "懒猫用户 UID (ListEndDevices)"),
              h("input", {
                className: "lzc-input",
                type: "text",
                value: settings.uid || "",
                placeholder: "留空则自动读取 LAZYCAT_UID",
                onChange: (e) => updateSetting("uid", e.target.value),
              })
            ),
            h(
              "div",
              { className: "lzc-field" },
              h("label", null, "最小发送间隔 (毫秒)"),
              h("input", {
                className: "lzc-input",
                type: "number",
                value: settings.minIntervalMs ?? 3000,
                onChange: (e) => updateSetting("minIntervalMs", Number(e.target.value)),
              })
            ),
            h(
              "div",
              { className: "lzc-field" },
              h("label", null, "请求超时时间 (毫秒)"),
              h("input", {
                className: "lzc-input",
                type: "number",
                value: settings.timeoutMs ?? 5000,
                onChange: (e) => updateSetting("timeoutMs", Number(e.target.value)),
              })
            )
          )
        ),

        // Section 3: Target Devices
        h(
          "div",
          { className: "lzc-card" },
          h(
            "div",
            { className: "lzc-card-title" },
            h("span", null, "推送目标客户端"),
            h(
              "button",
              {
                className: "lzc-btn",
                style: { padding: "3px 8px", fontSize: "12px" },
                onClick: handleRefreshDevices,
                disabled: refreshingDevices,
              },
              refreshingDevices ? "正在扫描..." : "🔄 刷新设备列表"
            )
          ),
          h(
            "div",
            { style: { fontSize: "12px", color: "var(--dsw-alias-label-secondary, #667085)" } },
            targets.length === 0
              ? "未指定目标客户端（将广播推送到所有在线懒猫设备）。如需定向推送，请在下方勾选目标设备："
              : "已选定 " + targets.length + " 台目标设备进行定向推送："
          ),
          state?.devicesError &&
            h(
              "div",
              { style: { color: "#b42318", fontSize: "12px", background: "#fef3f2", padding: "6px 10px", borderRadius: "6px" } },
              "设备发现提示: " + state.devicesError
            ),
          devices.length === 0
            ? h(
                "div",
                { style: { color: "#667085", fontSize: "12px", padding: "8px 0" } },
                "当前未扫描到客户端设备。点击右上角“刷新设备列表”可重新检测。"
              )
            : h(
                "div",
                { className: "lzc-device-list" },
                devices.map((dev) => {
                  const isChecked = targets.some((t) => t.deviceId === dev.deviceId);
                  return h(
                    "label",
                    {
                      key: dev.deviceId || dev.id,
                      className: "lzc-device-item" + (dev.online === false ? " offline" : ""),
                    },
                    h("input", {
                      type: "checkbox",
                      checked: isChecked,
                      onChange: () => toggleTargetDevice(dev),
                    }),
                    h(
                      "div",
                      { className: "lzc-device-info" },
                      h("div", { className: "lzc-device-name" }, dev.name || "未命名设备"),
                      h(
                        "div",
                        { className: "lzc-device-meta" },
                        (dev.platform || "lzc") + (dev.online === false ? " (离线)" : " (在线)")
                      )
                    )
                  );
                })
              )
        ),

        // Section 4: History & Logs
        h(
          "div",
          { className: "lzc-card" },
          h(
            "div",
            { className: "lzc-card-title" },
            h("span", null, "推送历史记录 (" + history.length + ")"),
            h(
              "div",
              { className: "lzc-row" },
              h(
                "button",
                {
                  className: "lzc-btn",
                  style: { padding: "3px 8px", fontSize: "12px" },
                  onClick: () => setExpandedHistory(!expandedHistory),
                },
                expandedHistory ? "收起历史" : "展开历史"
              ),
              expandedHistory &&
                h(
                  "button",
                  {
                    className: "lzc-btn lzc-btn-danger",
                    style: { padding: "3px 8px", fontSize: "12px" },
                    onClick: handleClearFailed,
                  },
                  "清除失败记录"
                )
            )
          ),
          expandedHistory &&
            (history.length === 0
              ? h("div", { style: { color: "#667085", fontSize: "12px" } }, "暂无推送历史记录。")
              : h(
                  "div",
                  { style: { overflowX: "auto" } },
                  h(
                    "table",
                    { className: "lzc-history-table" },
                    h(
                      "thead",
                      null,
                      h(
                        "tr",
                        null,
                        h("th", null, "时间"),
                        h("th", null, "类型"),
                        h("th", null, "标题 / 内容"),
                        h("th", null, "目标设备"),
                        h("th", null, "状态"),
                        h("th", null, "操作")
                      )
                    ),
                    h(
                      "tbody",
                      null,
                      history.slice(0, 30).map((item) => {
                        const isSuccess = item.status === "sent" || item.status === "success" || item.status === "partial";
                        const timeStr = item.timestamp
                          ? new Date(item.timestamp).toLocaleTimeString()
                          : "-";
                        return h(
                          "tr",
                          { key: item.id },
                          h("td", { style: { whiteSpace: "nowrap", color: "#667085" } }, timeStr),
                          h("td", { style: { whiteSpace: "nowrap" } }, item.kind || "manual"),
                          h(
                            "td",
                            null,
                            h("div", { style: { fontWeight: 500 } }, item.title || ""),
                            h(
                              "div",
                              { style: { color: "#667085", fontSize: "11px", maxWidth: "260px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
                              item.body || ""
                            )
                          ),
                          h(
                            "td",
                            { style: { fontSize: "11px", color: "#667085" } },
                            Array.isArray(item.targets) && item.targets.length > 0
                              ? item.targets.map((t) => t.name || t.deviceId).join(", ")
                              : "广播"
                          ),
                          h(
                            "td",
                            null,
                            h(
                              "span",
                              {
                                className:
                                  "lzc-badge " + (isSuccess ? "lzc-badge-success" : "lzc-badge-failed"),
                              },
                              item.status || "sent"
                            )
                          ),
                          h(
                            "td",
                            { style: { whiteSpace: "nowrap" } },
                            h(
                              "button",
                              {
                                className: "lzc-btn",
                                style: { padding: "2px 6px", fontSize: "11px", marginRight: "4px" },
                                onClick: () => handleRetry(item.id, "resend"),
                              },
                              "重发"
                            ),
                            h(
                              "button",
                              {
                                className: "lzc-btn lzc-btn-danger",
                                style: { padding: "2px 6px", fontSize: "11px" },
                                onClick: () => handleDeleteHistory(item.id),
                              },
                              "删除"
                            )
                          )
                        );
                      })
                    )
                  )
                )),

          // Link to standalone management page
          h(
            "div",
            { style: { display: "flex", justifyContent: "flex-end", marginTop: "8px" } },
            h(
              "a",
              {
                href: "/lzc-notify/settings",
                target: "_blank",
                rel: "noopener noreferrer",
                style: {
                  color: "var(--dsw-alias-interactive-primary, #2f6fed)",
                  textDecoration: "none",
                  fontSize: "12px",
                },
              },
              "在新标签页中打开完整独立管理界面 ↗"
            )
          )
        )
      );
    }

    function apply(ctx) {
      const tag = document.createElement("style");
      tag.dataset.plugin = "dsh-lazycat-notification";
      tag.textContent = CSS;
      document.head.append(tag);

      // Register the tab in DSH system settings -> Plugins section -> Tabs
      ctx.slots.inject("settings.plugins.tab", () =>
        ctx.slots.register(
          {
            name: "settings.plugins.tab",
            id: "lazycat-notify",
            order: 30,
            label: "懒猫通知",
          },
          LazyCatNotifySettingsTab
        )
      );
    }

    exports.apply = apply;
    exports.inject = ["slots", "locale", "connection"];

    return module.exports;
  },
});
