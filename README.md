# dsh-lazycat-notification

**DeepSeek Harness (DSH)** 懒猫微服 / LightOS 客户端通知插件。

当一轮 AI 会话需要审批、正常完成、失败或被中止时，向用户的懒猫客户端（iOS、Android、macOS、Windows、Linux）推送系统级通知；点击通知可以直接唤起懒猫轻应用或指定网页。

> 适用于 **DeepSeek Harness 0.3.0（rc.3 及以上）**。插件按 0.3 的 Bundle 规范发布：包根导出 Host 插件、`./client` 导出浏览器半侧，通过 `settings.section` 注册设置页。旧版 0.1.x 的 DOM 注入方案（`dsh-client-ui-settings-plugins` + `tapIndex` 注入脚本）在新版本已移除，详见文末「从 0.1 升级」。

---

## 功能

- **四类事件推送**
  - **需要审批**（`approval/request`）：工具等待授权时立即推送。监听器只旁路观察并同步调用 `next()`，通知在微任务中异步发送，不会延迟或改变审批结果。
  - **一轮完成**（`turn/end` → `completed`）
  - **遇到问题**（`turn/end` → `error`，含错误信息）
  - **工作中止**（`turn/end` → `aborted`）
  - 此外 `blocked`（本轮被策略阻止）按“遇到问题”推送；`max-tokens`、`interrupted`、`forked` 属于步骤级或修复型收尾，不推送。
- **防刷屏**：同类事件按「最小发送间隔」节流。
- **点击通知跳转（Deeplink）**：
  - 懒猫轻应用：`lzc://client/app/open?appId=...&path=/`；
  - 自定义网页链接：支持 `{sessionId}`、`{sessionTitle}` 占位符。
- **目标设备**：可广播到所有在线设备，或只推送到勾选的设备。
- **推送历史**：记录每条推送的时间、类型、标题/内容、目标与结果，支持重发与删除。
- **多传输通道自适应**（设置页「传输通道」会实时显示每个通道可用性与原因）：
  1. **LightOS 技能中心 MCP**（默认优先）：通过 `/run/lightos-skill-hub/broker.sock` 访问 `lazycat-notify-skill`；
  2. **Go Helper**（`bin/lzc-notify`，基于官方 `lzc-sdk`）：需要懒猫 UID 与 `/lzcapp/run/certs` 应用证书，即只能在懒猫应用容器内运行；
  3. **桌面通知**（`notify-send`）：需在设置中显式选择，`auto` 不会静默改用桌面通知，避免「显示已发送、客户端却没收到」。

  UID 可填在设置里，也可用环境变量 `LAZYCAT_UID` 提供；技能中心通道不需要 UID。
- **原生集成**：设置页注册为 DSH 设置中的独立分区「懒猫通知」（中英双语，随系统语言切换），并提供导航图标。

---

## 安装

### 方式一：仓库直装（推荐）

```bash
# 从 GitHub 安装
dsh plugin --profile web add git+https://github.com/fghwett/dsh-lazycat-notification.git

# 或本地源码目录（开发调试）
dsh plugin --profile web add /path/to/dsh-lazycat-notification
```

也可以在 Web 界面的 **插件** 页通过「添加插件」安装本地目录，或让 Agent 调用 `plugin_manager` 的 `install_bundle`。

> **若本机 pnpm 为 12.x**：该版本不再接受 `pnpm add <本地目录>`（报 `Package name ... is invalid, it should have a @scope`）。此时请改用 Git 直装（上面的第一种），或在 profile 的 `package.json` 中写 `"dsh-lazycat-notification": "link:/绝对路径"` 后 `pnpm install`（同时把包名加入 `dsh.profile.bundles`）。

安装后刷新页面，打开 **设置 → 懒猫通知** 即可配置（插件页里边栏的同一个页面也会出现在该 Bundle 行上）。

> 以绝对路径 patch 行（`name: /path/to/src/index.js`）挂载的旧方式在 0.3.0 下依然可用：loader 会按最近的 `package.json` 解析出 `./client`，设置页照常出现；只是 Plugins 页不会有该 Bundle 的标题/图标/详情元数据。

### 方式二：手动挂载 patch（不推荐）

在 `~/.dsh/profiles/web/cordis.patch.yml` 追加：

```yaml
- insert:
    - id: lazycat-notification
      name: /path/to/dsh-lazycat-notification
      config:
        statePath: ''
        settingsPage: true
```

`name` 指向包目录即可（loader 会读取包根 `package.json` 的 `dsh.bundle` / `dsh.client`）。

---

## 配置

设置页字段会写入 `$DSH_HOME/lzc-notify.json`（`settings` 与 `history` 两个部分）。Host 插件行支持：

| 配置项 | 默认 | 说明 |
| --- | --- | --- |
| `statePath` | `''` | 状态文件路径；留空使用 `$DSH_HOME/lzc-notify.json` |
| `settingsPage` | `true` | 是否挂载设置页使用的 `/lzc-notify/api` 路由 |

设置页（DSH 设置 → 懒猫通知）中可配置：

- **推送事件**：启用总开关与四类事件勾选；
- **基础参数**：懒猫用户 UID（留空自动读取）、最小发送间隔、请求超时；
- **点击跳转**：轻应用 App ID 或自定义 Web URL，并显示当前生效的 Deeplink；
- **推送目标**：广播所有在线设备 / 仅选定设备（可刷新设备列表）；
- **推送历史**：展开查看、重发、删除、清除失败记录；
- **发送测试通知**：保存当前修改后立即发送一条。

---

## 架构

```
├── index.js              # 包根 Host 入口（转出 src/index.js）
├── client.js             # 浏览器半侧：注册“懒猫通知”设置分区 + 图标
├── src/
│   ├── index.js          # Host 插件：approval/request 与 session/event 监听、节流、分发
│   ├── server.js         # /lzc-notify/api：state / settings / devices / test / history
│   ├── store.js          # $DSH_HOME/lzc-notify.json 持久化与历史记录
│   ├── notify.js         # 模板渲染、Deeplink 解析、聚合发送结果
│   ├── lzc.js            # 通道选择：MCP / Go helper / 桌面回退
│   └── mcp-notify.js     # LightOS 技能中心 MCP（Unix Socket）客户端
├── locale/{zh,en}.json   # 插件标题、描述与详情页声明
├── docs/                 # 插件详情页（DETAIL*.md + preview.svg）
├── icon.svg              # 插件/设置导航图标
├── cordis.patch.yml      # Bundle patch：插入 lazycat-notification 行
├── bin/lzc-notify        # 预构建 Go Helper（Linux amd64）
└── go/lzc-notify/        # Go Helper 源码（lzc-sdk）
```

浏览器设置页与 Host 之间只使用同源 HTTP：`webServer.register` 注册的路由默认 `auth: 'required'`，由页面已有的签名会话 Cookie 鉴权，插件不接触任何令牌。

---

## 本地检查与构建

```bash
# 语法检查（Host + Client 全部文件）
npm run check

# 重新编译 Go Helper（修改 go/ 后）
npm run build:helper
```

---

## 排障：推送失败

设置页「传输通道」卡片会列出当前生效的通道和每个通道不可用的原因，常见情况：

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `未发现技能中心 socket（/run/lightos-skill-hub/broker.sock）` | DSH 所在的 shell 会话里该挂载已过期（`mountinfo` 里源路径以 `//deleted` 结尾），或技能中心未运行 | 重启 LightOS 的 Web Shell 会话 / 入口应用，让 socket 重新挂载；或用 `ls -l /run/lightos-skill-hub` 确认 |
| `未配置懒猫 UID` | 设置里 UID 为空且没有 `LAZYCAT_UID` | 在设置页填写 UID，或给 DSH 进程加环境变量 |
| `缺少 /lzcapp/run/certs 应用证书` | DSH 没有运行在懒猫应用容器内（例如开发机），Go helper 无法直连网关 | 改走技能中心 MCP；或在懒猫应用内运行 DSH |
| `桌面通知` 也不可用 | 系统没有 `/usr/bin/notify-send` | 安装 libnotify，或忽略（客户端推送本就不依赖它） |

---

## 从 0.1.x 升级

0.1.x 依赖的机制在 DSH 0.3 已不存在，0.2.0 做了如下迁移：

| 0.1.x | 0.2.0 |
| --- | --- |
| `dsh.client.inject` 指向已删除的 `@deepseek-ai/dsh-client-ui-settings-plugins` | 移除该字段，改用 `settings.section` 注册设置页 |
| 以绝对路径挂载 `src/index.js`，客户端从未真正加载 | 作为 Bundle 安装，包根 `index.js` + `./client` |
| `server.js` 中 `tapIndex` 注入 `/lzc-notify/client.js`，并用 MutationObserver 改写设置弹窗 DOM | 删除；设置页由 Slot 渲染，不再触碰宿主 DOM |
| 独立管理页 `/lzc-notify/settings`（`src/settings.html`） | 删除；仅保留 `/lzc-notify/api` 供设置页使用 |
| API 路径 `/lzc-notify/api/...` | 不变 |
| 状态文件 `$DSH_HOME/lzc-notify.json` | 不变（含旧历史迁移逻辑） |
| `peerDependencies` 声明 cordis/schemastery | 改为 `engines.dsh: ^0.3.0-rc.3`，依赖由 DSH 安装提供 |
| 无插件元数据 | 增加 `locale/{zh,en}.json`、`icon.svg`、`docs/DETAIL*.md` |

升级步骤：

1. 若旧版是手动写进 `~/.dsh/profiles/web/cordis.patch.yml` 的 `lzc-notify` 行，先删除该行；
2. 用上面的安装命令安装新版本；
3. 打开 **设置 → 懒猫通知**，确认配置仍在（同一个 `lzc-notify.json`）；
4. 发一条测试通知验证通道可用。

同时修复：0.1.x 设置页只写 `targets.deviceIds` 却从不切换 `targets.mode`，导致“定向推送”实际仍为广播；0.2.0 设置页显式提供「广播 / 仅选定设备」模式。

---

## 已知限制

- 通知到达依赖客户端已注册 `NotificationService`；不支持的客户端会在历史中标记“不支持”。
- Go Helper 目前只提交了 Linux amd64 预编译二进制，其他平台请自行 `npm run build:helper`。
- 设置页 UI 未经真实浏览器交互验证时，不应视为已经通过视觉验收。

---

## License

[MIT](LICENSE)
