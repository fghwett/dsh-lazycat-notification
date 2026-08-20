# dsh-lazycat-notification

**DeepSeek Harness (DSH)** 懒猫微服与 LightOS 客户端通知推送插件。

在 AI 会话执行过程中，当发生需要授权、任务完成、遇到异常或中止等关键事件时，实时向用户的懒猫客户端（iOS、Android、macOS、Windows、Linux）发送系统级推送通知。

---

## 🌟 核心特性

- **多事件精准触发**：
  - **需要授权**（`approval/request`）：工具执行（如 Bash、文件读写等）触发沙箱授权请求时即刻推送，支持一键知悉；
  - **工作完成**（`completed`）：AI 会话一轮任务顺利执行完毕时推送；
  - **遇到问题**（`error`）：执行过程中发生错误或模型异常时推送；
  - **工作中止**（`aborted`）：会话主动或被动中止时推送。
- **无感与非阻塞**：
  - 通知调度完全在微任务（`queueMicrotask`）中异步分发，零延迟、零卡顿，不阻塞 DSH 核心执行流水线；
  - `approval/request` 仅作为旁路事件监听，绝不阻断或篡改 DSH 内部原生审批流。
- **点击通知直达（Deeplink URL）**：
  - 支持配置 **懒猫轻应用 (App ID)**：自动生成 `lzc://client/app/open?appId=${appId}&path=/` 协议，点击通知唤起对应微服应用；
  - 支持配置 **自定义网页链接 (Web URL)**：点击通知后调用浏览器打开指定链接（支持 `{sessionId}` 等占位符）。
- **全平台多通道自适应**：
  1. **LightOS MCP 技能中心**（默认推荐）：通过 Unix Socket 访问 `lazycat-notify-skill`，纯 Node.js 实现，开箱即用；
  2. **Go Helper (lzc-sdk)**：预编译二进制，基于官方 `lzc-sdk` gRPC 协议直连本地微服网关；
  3. **系统桌面通知**：无懒猫环境时自动回退为 `notify-send` 桌面通知。
- **深度融入系统设置**：
  - 完美集成进 DSH 系统的 **设置（Settings）** 导航面板，原生效能、无任何全局悬浮按钮遮挡；
  - 亦提供独立的 Web 管理后台（`/lzc-notify/settings`）。

---

## 📦 线上安装指南

### 步骤 1：安装 npm 包

在 DeepSeek Harness 运行环境或 profiles 目录下安装本插件：

```bash
# 全局安装或在 DSH profile 依赖目录中安装
npm install -g dsh-lazycat-notification

# 或者在 ~/.dsh/profiles/web/ 目录下安装：
cd ~/.dsh/profiles/web
npm install dsh-lazycat-notification
```

> **从 GitHub 克隆源码安装/调试**（可选）：
> ```bash
> git clone https://github.com/fghwett/dsh-lazycat-notification.git
> ```
> 克隆后可以直接在 `cordis.patch.yml` 中使用源码绝对路径挂载，无需编译发布。

---

### 步骤 2：在 DSH 配置中启用插件

编辑 DeepSeek Harness 的 Web profile 配置文件（通常位于 `~/.dsh/profiles/web/cordis.patch.yml`）：

```yaml
- insert:
    - id: lzc-notify
      name: 'dsh-lazycat-notification'
      config:
        statePath: ''          # 状态持久化文件路径，留空默认使用 $DSH_HOME/lzc-notify.json
        settingsPage: true     # 是否挂载独立的 /lzc-notify/settings 路由（默认 true）
```

> **如果使用本地源码挂载**：将 `name` 设置为插件入口的绝对路径，例如：  
> `name: '/path/to/dsh-lazycat-notification/src/index.js'`

---

### 步骤 3：重启 DeepSeek Harness

```bash
dsh web
```

启动后，刷新浏览器页面即可生效。

---

## ⚙️ 配置与管理

### 1. DSH 系统设置面板（推荐）
点击 Web 界面左下角的 **设置（齿轮图标）**，在左侧导航栏中点击 **“懒猫通知”**：
- **推送事件开关**：自由勾选需要接收通知的事件类型；
- **基础参数**：配置最小发送间隔（防刷屏防抖）与超时时间；
- **点击通知动作 (Deeplink)**：
  - 🔘 **懒猫轻应用 (App ID)**：填入 App ID（如 `cloud.lazycat.app.deepseek-harness`）；
  - 🔘 **自定义网页链接 (Web URL)**：填入外部访问地址（如 `http://192.168.1.100:3080` 或私网域名）；
- **推送目标选择**：可广播至所有在线设备，或精确勾选指定的手机/电脑设备定向推送；
- **一键测试与日志**：支持发送测试通知，并可展开查看每条推送的历史状态、重试与删除。

### 2. 独立管理页面
也可以直接在浏览器中打开独立管理页进行查看和配置：
```
http://<your-dsh-ip-or-domain>:3080/lzc-notify/settings
```

---

## 🏗️ 架构与目录结构

```
├── src/
│   ├── index.js          # DSH 插件入口（生命周期管理、事件监听与异步分发）
│   ├── store.js          # 配置持久化与推送历史存储（$DSH_HOME/lzc-notify.json）
│   ├── notify.js         # 消息模板渲染、Deeplink 解析与推送聚合
│   ├── lzc.js            # 通道自适应调度（MCP / Go Helper / Desktop）
│   ├── mcp-notify.js     # LightOS MCP Unix Socket 客户端实现
│   ├── server.js         # 独立 Web 管理后台服务与 JSON API
│   ├── client.js         # 注入 DSH 系统设置界面的前端交互脚本
│   └── settings.html     # 独立管理页面模板
├── bin/
│   └── lzc-notify        # 预构建的 Go Helper 二进制（Linux amd64）
├── go/
│   └── lzc-notify/       # 基于 lzc-sdk Go SDK 的底层推送工具源码
├── cordis.patch.snippet.yml  # DSH cordis.patch.yml 配置示例片段
├── package.json
└── README.md
```

---

## 🛠️ 本地编译与检查

```bash
# 语法与规范检查
npm run check

# 重新编译 Go Helper（如修改了 Go 源码）
npm run build:helper
```

---

## 📄 开源许可证

本项目基于 [MIT License](LICENSE) 开源。
