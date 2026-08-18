# dsh-lazycat-notification

deepseek-harness 插件：在以下事件发生时，通过 **lzc-sdk Go SDK** 向懒猫客户端发送系统通知：

- **需要权限**：`approval/request` 触发（例如 bash / 文件工具请求沙箱授权）
- **工作完成**：会话 `turn/end` 且原因是 `completed`
- **遇到问题**：会话 `turn/end` 且原因是 `error`
- 可选：会话中止 `aborted`

插件只发通知，**不参与权限决定**：`approval/request` 监听器永远调用 `next()`，真正的允许/拒绝仍由 dsh 自带的审批通道决定。

同时提供一个独立的网页管理界面 `/lzc-notify/settings`，可以在浏览器里直接设置推送开关、推送内容、目标客户端，并查看/重试/重新推送/删除历史记录。

当前 LightOS 环境已发现懒猫技能中心提供的 MCP 通知服务，插件默认会走该通道发送懒猫微服通知。

## 组件

```
src/index.js        dsh 插件入口（事件监听、调度）
src/store.js        设置与推送历史的 JSON 持久化（$DSH_HOME/lzc-notify.json）
src/mcp-notify.js   懒猫技能中心 MCP 通知客户端（LightOS 默认通道）
src/lzc.js          通知通道选择：MCP / Go helper / 桌面通知
src/notify.js       发送流程 + 历史记录
src/server.js       网页管理界面 + JSON API
src/settings.html   管理界面
bin/lzc-notify      已构建的 Go helper（linux amd64，供 lzcapp 后端使用）
go/lzc-notify/      Go helper 源码（基于 lzc-sdk Go SDK）
```

## 安装

### 1. 构建 Go helper

如果 `bin/lzc-notify` 已存在且可执行，可跳过。否则：

```bash
cd /home/fghwett/work/projects/dsh-lazycat-notification
npm run build:helper
# 等价于：
cd go/lzc-notify && go build -o ../../bin/lzc-notify .
```

构建依赖 `gitee.com/linakesi/lzc-sdk`，`go.mod` 已通过 `replace` 指向 `/home/fghwett/source/lzc-sdk`。

### 2. 挂载插件

本项目已经带有一个 `node_modules` 软链接，指向 dsh 的扁平模块回退目录
`~/.dsh/profiles/node_modules`，因此可以直接以绝对路径挂载源码：

```bash
cd /home/fghwett/work/projects/dsh-lazycat-notification
ln -sfn ~/.dsh/profiles/node_modules node_modules   # 若软链接不存在
```

编辑 `~/.dsh/profiles/web/cordis.patch.yml`，在 `[]` 中加入：

```yaml
- insert:
    - id: lzc-notify
      name: '/home/fghwett/work/projects/dsh-lazycat-notification/src/index.js'
      config:
        statePath: ''
        settingsPage: true
```

重启 `dsh web` 后生效。

### 3. 打开管理界面

本插件已原生接入 DeepSeek Harness 系统设置：
- 打开 Web 界面左下角 **系统设置**（Settings 图标）-> **插件** -> **懒猫通知** 标签页，即可在系统设置中直接进行配置、设备管理、测试推送及查看历史记录。
- 移除了原先注入在主界面右下角的全局悬浮按钮，彻底消除对主界面的视觉干扰。

也可以直接访问独立管理页：

```
http://127.0.0.1:3080/lzc-notify/settings
```

## 网页管理界面功能

- **推送开关**：启用/关闭懒猫推送；分别控制 权限/完成/错误/中止 四类通知。
- **推送目标**：
  - 推送到所有在线客户端；或
  - 仅推送到指定客户端；可勾选“自动推送到新客户端”，新上线的客户端会自动包含在目标里。
  - 可刷新客户端列表（通过 Go helper 的 `list-devices`）。
- **通知标题/正文模板**：支持 `{kind}` `{sessionTitle}` `{sessionId}` `{toolName}` `{reason}` `{message}` 占位符。
- **测试通知**：按当前设置向目标发送一条测试通知。
- **推送历史日志**：
  - 每条通知一条记录，展示时间、类型、标题、正文和整体状态。
  - 点击记录或“客户端日志”按钮弹出该条通知的**客户端推送明细**，逐条展示每个客户端的发送状态和失败原因。
  - 弹窗内也可直接重试、重新推送或删除该记录。
  - 删除历史记录时会同步删除其客户端推送明细。
  - 支持清空失败记录。

## 插件配置（cordis.patch.yml）

| 键 | 默认值 | 说明 |
| --- | --- | --- |
| `statePath` | `''` | 状态文件路径；留空使用 `$DSH_HOME/lzc-notify.json` |
| `settingsPage` | `true` | 是否挂载 `/lzc-notify/settings` 管理页 |

> 网页里的设置保存在 `$DSH_HOME/lzc-notify.json` 中，优先于本插件 config 之外，可通过界面直接修改，无需重启 dsh。

## Go helper 用法

```bash
# 列出用户的所有设备
./bin/lzc-notify list-devices --uid <uid>
./bin/lzc-notify list-devices --uid <uid> --online-only

# 发送通知
./bin/lzc-notify send --uid <uid> --title "任务完成" --body "构建已完成" --all-online
./bin/lzc-notify send --uid <uid> --title "任务完成" --body "构建已完成" --device-id dev1,dev2
```

`uid` 也可通过环境变量 `LAZYCAT_UID` 提供。

## 通知通道优先级

1. **懒猫 MCP 通知服务**（LightOS 默认）：通过 `/run/lightos-skill-hub/broker.sock` 访问
   `http://app.cloud.lazycat.app.lazycat-notify-skill.lzcx/mcp`，调用现有的
   `list_online_clients` / `send_client_notification` 工具。这是 LightOS 里最直接的方式，
   不需要 Go helper，也不需要 `/lzcapp/run/certs`。
2. **Go helper**（lzcapp 后端）：`bin/lzc-notify` 基于 lzc-sdk Go SDK，
   后端 TLS 证书 + device API token + `NotificationService.Notify`。
3. `/lzcinit/notify-send`（lzcapp 内声明 `user.notify` 权限时平台注入的二进制）。
4. `notify-send`（LightOS / Linux 桌面通知守护进程）。
5. 都没有时只写 dsh 日志。

网页设置中可以选择通知通道：`自动` / `懒猫 MCP` / `Go helper` / `仅桌面通知`。

## 注意

- LightOS 环境下建议保持 `transport: auto`：插件会优先使用懒猫 MCP 通知服务。
- Go helper 依赖 lzcapp 运行时的证书和 API socket（`/lzcapp/run/certs/*`、`/lzcapp/run/sys/lzc-apis.socket`）。如果 dsh 不是以 lzcapp 方式运行，Go helper 会返回错误，插件会自动回退到 MCP、桌面通知或仅记录日志。
- 如果 dsh 部署为 lzcapp，请确保应用已声明 `user.notify` 权限；Go helper 走的是 lzc-sdk Go SDK 的 `NotificationService.Notify`，不依赖 `/lzcinit/notify-send`，但需要 `/lzcapp/run/certs` 和 `/lzcapp/run/sys/lzc-apis.socket`。
- `approval/request` 通知是“尽力而为”，不会阻塞审批瀑布流。
- 多个并行权限请求在 `minIntervalMs` 窗口内只发第一条。
- 历史记录最多保留 200 条。
