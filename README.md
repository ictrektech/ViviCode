# ZCode

<div align="center">
  <img src="public/logo/icons/1024x1024.png" alt="ZCode" width="128" height="128" />
</div>
<p align="center">
  <a href="https://applink.feishu.cn/client/chat/chatter/add_by_link?link_token=47ag983c-8fcb-4d6d-814b-5395193a712c&amp;qr_code=true">飞书社群</a> ·
  <a href="https://discord.gg/z9aBcQXZQ3">Discord</a>
</p>
<p align="center">
  简体中文 | <a href="README.en.md">English</a>
</p>

ZCode 是 AI 编程工作台，提供桌面应用、浏览器界面和终端 Agent。本仓库包含客户端、后端服务、共享 UI，以及 Agent CLI 与运行时源码。

## 在 VOS 上运行

从 VOS 应用商店安装 **zcode**，安装时选择对应的 AMD64 或 ARM64 Profile。
从 VOS 应用抽屉启动后，可在工作区选择当前账户可用的 V-Scheduler 模型，
也可在设置中添加第三方供应商。账户菜单包含「VOS 使用与 API 文档」与
「管理机器人」。项目和设置保存在所选的 VOS 应用存储中。

从 V-Scheduler 导入的 Ollama 模型按后端声明显示思考选项。只支持开关时提供「开启」和「关闭」。不声明思考控制的 Ollama 模型无法选择思考深度。

VOS 系统管理员可从输入框的「权限 → VOS 运维」或「模型连接 → VOS 运维」为当前会话授权，由 Agent 诊断并提交提议，在面板中确认修复。AI 相册自动授权不可用时，可通过「模型连接 → 连接 AI 相册」保存当前账户的相册 API Key。

在「模型连接 → Gitea 与 GARM」查看当前账户可访问的 Actions 和 runner 状态。使用 `vos-gitea` MCP 或在会话中调用本地应用；在输入框用 `@报销` 选择技能，提交信息和票据，核对后回复「确认出单」，会生成公司模板 XLSX 和原件 ZIP，也可选择 V-Lens 本地识别。可在会话中指定 V-Scheduler Auto OCR，使用管理员配置的 OCR 候选。参见[报销使用与命令接口](ictrek.app/runtime/README.zh-CN.md#报销单与-v-lens)。机器人渠道配置在「管理机器人」。使用 V-Scheduler 的机器人可在关闭网页后续期模型授权。微信私聊可直接接收报销 XLSX 和 ZIP 文件消息。

在 VOS 的 HTTPS 界面可使用会话输入框的麦克风，通过麦克风旁的「语音识别模型」菜单选择当前账户在 V-Scheduler 已授权的语音转写模型。也可用内置技能转写音频文件。

构建和发版流程见 [VOS 发布说明](ictrek.app/README.md)。

## 更新

- **2026-12-07**：更新至 ZCode v4.2.0 版本。
- 2026-12-07：更新至 ZCode v4.1.2 版本。
- 2026-11-23：更新至 ZCode v4.0.0 版本。
- 2026-11-12：更新至 ZCode v3.18.2 版本。
- 2026-11-12：更新至 ZCode v3.18.1 版本。
- 2026-11-11：更新至 ZCode v3.18.0 版本。
- 2026-11-03：更新至 ZCode v3.17.2 版本。
- 2026-10-30：更新至 ZCode v3.17.1 版本。
- 2026-10-29：更新至 ZCode v3.17.0 版本。
- 2026-10-19：更新至 ZCode v3.16.2 版本。
- 2026-10-16：更新至 ZCode v3.16.1 版本。
- 2026-10-16：更新至 ZCode v3.15.4 版本。
- 2026-10-10：更新至 ZCode v3.15.1 版本。
- 2026-9-23：更新至 ZCode v3.14.3 版本。

## 初始化

准备 Git、Node.js **24.14.0** 和 pnpm **10.33.2**，版本以 [mise.toml](mise.toml) 为准。以下开发和打包命令均在仓库根目录执行。

```bash
pnpm bootstrap
```

`pnpm bootstrap` 安装 workspace 依赖、准备桌面本地运行资源，再执行 `build:bootstrap`。

Agent CLI 与运行时源码位于 [apps/zcode-cli/](apps/zcode-cli/)，作为普通目录随本仓库一起克隆，无需单独拉取或初始化 Git submodule。

根据需要选择其他初始化或构建入口：

| 命令                           | 用途                                                              |
| ------------------------------ | ----------------------------------------------------------------- |
| `pnpm install`                 | 安装依赖                                                          |
| `pnpm prepare:desktop-runtime` | 准备桌面运行资源，默认包含远程资源准备                            |
| `pnpm prepare:remote-assets`   | 单独准备远程运行资源                                              |
| `pnpm bootstrap:with-remote`   | 初始化依赖、本地与远程资源，并串行构建相关包；跳过桌面应用 bundle |
| `pnpm build`                   | 递归执行各 workspace 包的构建脚本，包括包内的资源准备步骤         |

默认 `bootstrap` 跳过远程资源准备，适合本地桌面开发。使用远程工作区或验证远程发行资源时，再运行对应准备命令。

## 开发与运行

### 桌面版

```bash
pnpm dev:desktop

# 使用测试环境
pnpm dev:desktop:test
```

`pnpm dev:desktop` 默认等同于 `pnpm dev:desktop:prod`，使用生产服务配置。启动脚本会准备本地运行资源、构建桌面 Agent，再启动 Electron 和源码监听。

需要独立开发数据目录时，可设置 `ZCODE_DATA_BASE_DIR`。例如在 macOS / Linux 中：

```bash
ZCODE_DATA_BASE_DIR="$HOME/.zcode-dev-home" pnpm dev:desktop:test
```

### 远程功能（SSH/WSL）

先执行 `pnpm bootstrap:with-remote` 准备远程资源（mock-cdn），再 `pnpm dev:desktop`；连接远程项目时资源选择「本地下载后上传」。开发态资源取自本地 `packages/desktop/mock-cdn` 和本地构建产物，经 SFTP 上传到远程，不访问 CDN。

### Web 开发

修改 Web 或后端源码时，使用开发模式：

```bash
pnpm dev:web

# 指定后端工作区（macOS / Linux）
ZCODE_SERVER_WORKSPACE=/path/to/project pnpm dev:web
```

该命令同时启动 Web 开发服务器（默认 `http://localhost:5173`）和后端（默认 `http://localhost:3030`）；浏览器访问前者。`/ws` 和一般 `/api` 请求代理到本地后端，`/api/v1/oauth/token` 单独代理到当前配置的产品服务。

Agent 源码修改后，执行 `pnpm --filter @zcode/cli... build` 并重启服务。需要验证完整发行包时，按下方“ZCode 命令行版”打包章节解压运行。

### ZCode 命令行版

命令行发行包包含 TUI、Web 和 Agent，统一使用 `zcode` 启动：无参数进入 TUI；第一个参数为 `--web` 时启动 Web；其他参数交给现有 Agent CLI 处理。两种模式都在本机运行，无需 Electron。

```bash
# 默认进入终端交互界面
zcode

# 启动 Web 界面
zcode --web

# 指定项目和端口，不自动打开浏览器
zcode --web --workspace /path/to/project --port 3030 --no-open

# 查看 CLI 或 Web 参数
zcode --help
zcode --web --help
```

Web 模式默认工作目录为当前目录，监听 `127.0.0.1`，默认不启用访问令牌，自动选择空闲端口并打开浏览器。访问终端输出的地址，按 `Ctrl+C` 停止服务。局域网访问可使用 `--host 0.0.0.0`；监听非本机地址时默认生成访问令牌，使用终端输出的带令牌链接。可通过 `--token` 指定令牌或 `--no-token` 关闭令牌认证。

直接启动通用 Web 服务的 HTTP 入口时，通过 `ZCODE_SERVER_AUTH_TOKEN` 配置 API／WebSocket 认证；通过程序接口创建服务时，使用 `authToken` 选项。

构建方式见下方打包章节。`pnpm build:zcode` 只生成发行包，不会替换 `PATH` 中已有的 `zcode`。如果命令仍指向旧安装或其他源码目录，macOS / Linux 可用 `command -v zcode` 检查，Windows 可用 `where.exe zcode` 检查。

### CLI 源码开发

CLI 的模型配置、非交互调用、工具与扩展、批量评测和轨迹记录见 [CLI 使用指南](apps/zcode-cli/docs/usage/README.md)。

直接开发 TUI 或 Agent 时，运行源码入口：

```bash
pnpm --filter @zcode/cli dev --help
pnpm --filter @zcode/cli dev

# 构建 CLI 及其 workspace 依赖
pnpm --filter @zcode/cli... build
node apps/zcode-cli/packages/cli/dist/zcode.cjs --help
```

这个入口直接运行 Agent CLI，不经过发行包的 `--web` 分流。开发 Web 用 `pnpm dev:web`；验证统一的 `zcode` 命令，用下方解压后的 `bin/zcode.mjs`。

### UI Plugin 开发

参见 [UI Plugin：能力、API 与调试](UI_PLUGIN.md)，从 Excalidraw 的画布协作示例开始，了解插件安装更新、页面 API 和宿主联调入口。

**向 `zcode-plugins` 提交插件 PR 时，必须在 PR 模板中声明是否为 UI Plugin，并填写插件名称。** 判断标准见[提交 PR 时声明插件类型](UI_PLUGIN.md#提交-pr-时声明插件类型)。

## 配置

根目录 [.env.example](.env.example) 提供服务地址与构建配置示例，可按需复制到 `.env`，本地覆盖放入 `.env.local`。Desktop 的开发环境通过 `dev:desktop:test` / `dev:desktop:prod` 选择。

| 配置                                 | 用途                                             |
| ------------------------------------ | ------------------------------------------------ |
| `ZCODE_DATA_BASE_DIR`                | 应用数据基目录，数据写入其下的 `.zcode/`         |
| `ZCODE_SERVER_WORKSPACE`             | Web 后端的工作区路径                             |
| `ZCODE_BUILTIN_PROVIDER_CONFIG_FILE` | 本地 Provider 配置文件路径；未设置时使用内置配置 |
| `ZCODE_DIST_BASE_URL`                | 命令行安装脚本使用的下载根地址                   |

运行时变量可在启动命令的环境中显式设置。随客户端发布的默认配置见 [config/README.md](config/README.md)。

## 打包

第三方声明生成、发行校验流程及声明在发行物中的位置见 [third-party/README.md](third-party/README.md)。

### 桌面版

```bash
pnpm bundle:desktop

# 指定目标平台与 CPU 架构
pnpm bundle:desktop -- --os win --arch x64

pnpm bundle:desktop -- --help
```

默认目标为 macOS arm64，默认输出目录为 `packages/desktop/dist/`。`--os` 支持 `mac`、`win`、`linux`，`--arch` 支持 `x64`、`arm64`；实际打包与签名需要目标平台对应的工具和配置。

安装：双击打开产物 DMG，将 ZCode 拖入"应用程序"。本地构建未签名，首次打开若被 macOS 拦截，执行：

```bash
sudo xattr -rd com.apple.quarantine /Applications/ZCode.app
```

### ZCode 命令行版

构建入口为 `pnpm build:zcode`。脚本会依次构建 CLI/TUI、后端和 Web，收集 TUI 的原生库、worker 与运行时依赖，再组装发行包；运行发行包仍需要 Node.js，版本以 `mise.toml` 为准。

打包前必须设置下载根地址 `ZCODE_DIST_BASE_URL`（可放在 `.env`、`.env.local` 或环境变量中），也可以通过 `--base-url` 传入。以下地址是占位示例，发布时替换为实际托管地址：

```bash
pnpm build:zcode --base-url https://downloads.example.com/zcode/

# 已配置 ZCODE_DIST_BASE_URL 时
pnpm build:zcode

# 仅重新组包，复用已有的 Agent、后端和 Web 构建产物
pnpm build:zcode --skip-build

# 查看版本、输出目录等可选参数
pnpm build:zcode --help
```

默认版本取根目录 `package.json`，输出目录为 `dist/zcode/`：

- `releases/<version>/zcode-<version>.tar.gz`：运行包。
- `releases/<version>/sha256.txt`：校验摘要。
- `latest.json`、`install.sh`：版本索引和安装脚本。

完整目录可上传到配置的下载根地址。安装脚本从该地址下载运行包，默认安装到 `~/.zcode/runtime`，并在 `~/.local/bin` 创建 `zcode` 命令。安装目录可通过 `ZCODE_DIST_HOME` 修改，命令目录可通过 `ZCODE_DIST_BIN_DIR` 修改。

旧 Lite 用户需要改用上述构建命令、环境变量和新的安装脚本。新安装不会删除旧 Lite 目录，也不会迁移或删除已有会话数据。

本地调试打包产物时，可直接解压运行，无需上传或安装：

```bash
zcode_version=$(node -p "require('./dist/zcode/latest.json').version")
mkdir -p dist/zcode/debug
tar -xzf "dist/zcode/releases/$zcode_version/zcode-$zcode_version.tar.gz" \
  -C dist/zcode/debug
# 默认启动 TUI
node dist/zcode/debug/zcode/bin/zcode.mjs

# 启动 Web
node dist/zcode/debug/zcode/bin/zcode.mjs --web \
  --workspace "$PWD" --port 3030 --no-open
```

浏览器打开 `http://127.0.0.1:3030`，即可验证同一后端服务托管 Web 页面和 Agent 的完整链路。该端口需要空闲；如正在运行 `pnpm dev:web`，可改用其他 `--port`。

## 仓库结构

| 目录                                                 | 职责                                       |
| ---------------------------------------------------- | ------------------------------------------ |
| `packages/desktop`                                   | Electron Main、Host、Renderer 与桌面打包   |
| `packages/web`                                       | Web 客户端                                 |
| `packages/server`                                    | HTTP / WebSocket 服务与远程连接            |
| `packages/zcode-server-cli`                          | 独立 Server 启动与进程管理                 |
| `packages/ui`                                        | 共享 React 组件、hooks 与 Zustand 状态     |
| `packages/services`                                  | 业务服务与持久化                           |
| `packages/shared`、`packages/rpc`、`packages/client` | 共享协议和类型、RPC 框架、Agent 客户端 SDK |
| `packages/provider`、`packages/provider-node`        | Provider 公共能力与 Node 实现              |
| `apps/zcode-cli`                                     | Agent CLI、TUI、运行时与工具               |
| `scripts`、`config`、`third-party`                   | 构建维护脚本、内置配置与第三方声明材料     |

## 项目声明

功能与优惠范围、维护规则、执行与数据风险，以及许可和第三方版权说明，详见 [NOTICE.md](NOTICE.md)。

### ViviCode desktop

CI validates the native Computer Use driver immediately after dependency installation. If npm skips the target package, CI retries at lower concurrency before building. See [desktop release checks](docs/desktop/vivicode-vos.md).

Run `ictrek.app/scripts/update_version.sh` to release. Only a release tag on main
can access the `macos-release` GitHub environment. A dedicated macOS job imports
the Vivibit Inc. Developer ID into a temporary keychain, signs the Apple silicon build,
checks Apple notarization and signs the update manifest with an independent key.
The publishing job verifies the signed downloads before publishing the paired
desktop and VOS release. Windows installers are unsigned. No local Mac is needed.
When renewing the certificate, update its SHA-256 pin in the signing and verification scripts.

旧版桌面用户需从 GitHub Releases 手动下载安装一次。此后可正常检查更新。
Existing desktop users must install once from GitHub Releases to switch update keys.
VOS updates and public APIs are unchanged.

The fork’s desktop packages run on macOS and Windows. ViviCode and the VOS
edition of ZCode ship together from the same tag and source revision.
See the [ViviCode guide](docs/desktop/vivicode-vos.md) for LAN hosts,
V-Scheduler transcription, app management and local Computer Use.

ViviCode 首次启动可直接进入本机工作区，无需 Z.AI 账号、API Key 或 VOS 主机。按 Esc 可跳过首次偏好设置。可在模型供应商设置中连接第三方模型。

ViviCode opens the local workspace without a Z.AI account, API key or VOS host. Press Escape to skip first-run preferences. Use model provider settings to connect a third-party model.

在 ViviCode 的「设置 → 常规」中打开「VOS 主机与运维」或「机器人管理」。
首次连接使用自签名证书的主机时，先向管理员核对弹窗里的 SHA-256 指纹，再点「信任并连接」。
设备根证书变化时会阻止连接。编辑主机，重新输入密码并保存，核实新指纹后再确认。
本机机器人无需添加 VOS 主机。输入 @ 可在当前对话中选择本机技能，连接主机后还可以按主机名和账号查找应用。

聊天、机器人和语音识别模型按主机名和 VOS 用户名区分。移除主机保留手动配置的供应商。输入 @VOS诊断与修复 选择主机查看资源和应用，重启应用、修复共享路径及重启 P2P 会话需逐次确认。

Chat, bot and speech recognition models show both the host and VOS username. Removing a host preserves manual providers. Use @Host diagnostics to inspect resources and apps. Restarting apps or P2P sessions and repairing exposed paths require separate approval. Manage local bots without a VOS host. Type @ in the current chat to select local skills or search for apps by connected host and account.

保存、移除或手动刷新主机时，聊天会立即请求更新 V-Scheduler 模型列表。无需重启或手动添加这些模型。后台仍定期同步，已有第三方供应商保持不变。

Saving, removing or refreshing a host triggers chat model discovery immediately. No restart or manual import is needed. Periodic refresh continues and other providers are preserved.

在 Mac 本机工作区，打开「设置 → 电脑控制」。点击「打开辅助功能设置」或「打开屏幕录制设置」，在 macOS 中自行授权 ViviCode。返回应用会重新读取系统状态。如果 macOS 提示重启，请退出并重新打开 ViviCode。打开设置不会自动授权，也不会改变 VOS API 或主机权限。

In a local Mac workspace, open **Settings → Computer Use**. Choose **Open Accessibility Settings** or **Open Screen Recording** and review ViviCode in System Settings. Status refreshes when you return. Quit and reopen ViviCode if macOS requests it. Opening the pane grants no permission and does not change VOS APIs or host access.

在本地会话选择「完全访问」后，电脑控制可连续操作。切回「变更前确认」后重新按会话规则询问。系统授权仍然有效。官方套餐用户点击左下角「连接使用」→「连接使用」→「浏览器授权登录」，返回应用核对账户后再点「升级」。取消可返回工作区，本机模型和 VOS 主机无需官方账号。此操作不改变 VOS API。

In a local session, Full access allows consecutive Computer Use calls. Switching back restores session prompts. OS permissions still apply. Select Connect → Connect → Login with Browser at bottom left, authorize in the browser, then reopen Upgrade. Cancel returns to the workspace. Local models and VOS hosts do not require an official account. The VOS API is unchanged.

### ViviCode 更新 / Desktop updates

在桌面应用菜单或帮助菜单选择「检查更新」。ViviCode 从 GitHub 正式版读取签名清单，直连失败时经 ghfast.top、gh-proxy.com 依次重试。Mac 版可选择「更新并重启」，校验成功后自动安装并重开。也可手动安装。已有旧版没有此入口时，请先从 [GitHub Releases](https://github.com/ictrektech/ViviCode/releases/latest) 安装新版。VOS 应用仍通过应用商店更新。

Choose **Check for updates** in the app or Help menu. ViviCode checks signed GitHub releases, retries via ghfast.top then gh-proxy.com if needed, then offers Update and restart on macOS or manual installation. For older builds without this entry, install from GitHub Releases first. VOS updates stay in the App Store. See [desktop instructions](docs/desktop/vivicode-vos.md).

### ViviCode 可选连接 / Optional connections

「设置 → 常规 → VOS 主机与运维」中的网页端口默认为 1180。远程填写映射到 1180 的外部 HTTPS 端口，聊天、IM、语音和应用均走该入口。SSH 默认 22，内部 HTTP 默认 1182，均可单独修改或不开放。添加主机时必须验证 VOS 用户名和密码。SSH 账号和端口可留空。填写 SSH 系统账号后选择密码或私钥。点击「选择私钥文件…」，选择本机私钥（如 ~/.ssh/id_ed25519），核对文件名。仅当私钥已加密时填写私钥口令。不要粘贴私钥内容或选择 .pub 公钥。默认不保存 SSH 凭据。勾选记住后，系统加密保存密码或私钥路径及口令，可在「检查端口」中清除。需要运维时连接 SSH，在对话中输入 @SSH，选择主机。查看系统负载、重启服务或调整容器 CPU 和内存限额前，请核对并逐次确认命令。可随时断开，15 分钟后自动断开。通过「检查端口」选择 SSH 密码或私钥，核对指纹后验证登录。HTTP 检查只访问 /ping。模型仍可通过原有供应商预设或自定义地址添加。

In Settings → General → VOS hosts and operations, use HTTPS port 1180 or its external mapping for chat, IM models, voice and app access. SSH (22) and internal HTTP (1182) are optional and configurable separately. A verified VOS account is required to add a host. SSH user and port are optional. Enter the SSH system username and choose Password or Private key. Click **Choose private key file…** and select a local private key such as `~/.ssh/id_ed25519`. Check the filename. Enter a passphrase only for an encrypted key. Never paste the private key or select a .pub file. Remembering SSH access is optional and encrypts the password or key path and passphrase using OS storage. Clear it in Check ports. Connect SSH and choose @SSH in chat to inspect load, restart a service or adjust container CPU and memory limits. Review each command before approving. Disconnect manually or wait for expiry after 15 minutes. Use Check ports to verify an SSH password or private key after checking the fingerprint. HTTP only checks /ping without credentials. Presets and custom providers remain available independently.

## MiniSkydive / Freefall

桌面控制打开时，侧栏选中「MiniSkydive / Freefall」。点「返回」回到之前的设置项，或直接选择其他设置。VOS 主机位于「常规」下。此操作仅涉及桌面导航，公开 API 不变。

Desktop control highlights MiniSkydive / Freefall. Use Back to restore the previous section or select another setting directly. VOS hosts is under General. Desktop navigation only, with no public API changes.

桌面版在「设置 → MiniSkydive / Freefall」分别选择引擎、视觉模型和语音识别，点击保存。可选主应用已连接的兼容视觉模型、VOS 主机的 V-Scheduler 模型（含 auto），也可手动填写各自的接口、模型和密钥。截图会发往选定模型。账号失效或主机离线时请重新登录或连接，再重新加载列表。已关联模型不会改用手动备用地址。启动时主窗口保持可见。此设置不增加公共控制 API。

On desktop, open Settings → MiniSkydive / Freefall, select each engine, choose vision and speech models, then save. Use compatible connected app models, V-Scheduler models from a VOS host (including auto), or a separate manual endpoint, model and key per engine. Screenshots go to the selected model. Sign in or reconnect and reload if unavailable. Linked models never switch to a manual fallback. The main window stays visible. This setting adds no public control API.

Mac 版首次从仅支持 DMG 的旧版升级仍需手动安装。之后请从「应用程序」运行，选择「检查更新 → 更新并重启」。请先保存工作。签名清单和 ZIP 校验通过后应用会退出并重新打开。更新失败时会提示重试。Windows 继续使用安装程序。

Install once from the DMG if your old build only opens installers. On subsequent macOS updates, run from Applications, save your work, choose Check for updates and select Update and restart. After signature and ZIP verification the app quits and reopens. Retry if the update fails. Windows keeps the installer flow.



桌面版进入「设置 → MiniSkydive / Freefall」，原配置默认使用 MiniSkydive。选择引擎和直连或已登录 VOS 主机上的 V-Scheduler 视觉模型，也可以手动输入接口地址、模型与密钥。两者都要求支持图片输入的 `POST <base_url>/chat/completions`，Freefall 还需要流式输出。语音可选本地识别或 V-Scheduler 转录模型。启动前请确认接收屏幕画面的模型。提交任务将实际操作设备。切换引擎前先停止会话。

macOS 需要屏幕录制、辅助功能和输入监控。语音需要麦克风，授权后重启。Windows 需允许桌面应用使用麦克风，目标程序应以同等权限运行。点击停止或关闭控制台可结束运行。模型缺失时请检查图片输入和 Chat Completions 支持情况，重新连接后刷新列表。

Freefall 使用独立的规划、安全检查和系统输入模块，只操作本机桌面，需要额外确认时请按提示核对；无法确认时拒绝操作。远程 WebSocket、Android、备用视觉接口和长期记忆仅供 MiniSkydive 使用。主要控件跟随应用语言，高级说明采用中英文。模型接口保持不变，不开放公共桌面控制 API。

「运行服务连接」留空时使用内置服务。连接受信任的外部 MiniSkydive 服务时，填写 `wss://example.org/v1/session` 并点击「重新连接」。明文 WebSocket 仅限本机回环地址。外部服务接收指令和语音，使用自己的模型和受控设备。停止会话并清空地址即可切回内置服务。

The paired GitHub release for `vos-zcode-v4.2.0-vos.32` defers VOS App Store publication during maintenance. Use the exact published `_pull.tar` and verify its GitHub asset digest before later store submission. Packaging resolves V-Scheduler from its latest published GitHub Release.

## 桌面邮箱

从侧栏打开邮箱后，邮件显示在主窗口右侧。点击「返回聊天」或选择会话即可切回，未发送的内容会保留在当前邮箱页面。阿里企业邮按进入文件夹的顺序从新到旧分批加载，每批 16 封。桌面端在设置中打开 VOS 主机和 MiniSkydive / Freefall。以上调整不改变 API。

邮箱使用 CitrusMail。首次使用请重新登录，旧客户端的本地账户和草稿不会自动迁移。在邮箱账户设置中填写服务商提供的 CalDAV 和 CardDAV 地址，即可在聊天中管理日程和联系人。没有对应服务时，不能同步服务商的日历或通讯录。

在「邮箱 → 统一收件箱 · 日历与联系人 → 账户与来源」中选择「连接 Outlook 邮箱」收发邮件，再选择「连接微软日历与联系人」并使用同一账号授权。每次只在微软页面输入当前窗口生成的代码。企业策略可能限制设备登录或 SMTP。Google 登录仅限桌面版，需预先配置 OAuth 客户端，测试期间仅限受邀账号。使用 iCloud 或其他 DAV 服务时，分别填写服务商的 HTTPS 地址和应用专用密码。断开独立来源会移除本地连接，远端记录会保留。

统一收件箱按时间合并已连接账号。搜索只查已缓存的摘要和打开过的正文，离线结果可能过期。切换到「联系人」可导出当前来源的 vCard，导入仅写入本地通讯录。查看日历时，重叠提示只比较当前来源和时间段。AI 提取会在确认后把所选邮件交给邮箱中配置的模型，保存前请检查建议。可在对话中要求助手「列出今天的日程和未完成待办，找出与会议邮件冲突的时段」。操作前核对来源，版本过期时刷新后重新检查。

打开已启用的计划任务，选择「导入邮箱日历」，核对邮箱、日历和时间后确认。仅写入任务名称和下次执行时间，时长 30 分钟。同一任务再次导入同一日历会更新该日程。改动及停用任务后不会自动同步或删除日程。

报销时可以提供自己的 XLSX 表格，未指定时使用 ictrek 模板。不同版式先核对工作表和填入位置。打包后没有收件人时会询问一次，之后沿用本账户保存的报销邮箱。说「这次发给…」仅覆盖本次，说「以后报销改发给…」更新默认地址。发送前仍须确认发件账户和邮件内容。

Supply an XLSX expense form or use the bundled ictrek template. Review cell locations for custom layouts. After packaging, the first recipient is remembered for this account. A one-off address leaves the saved recipient unchanged. Ask to change the default explicitly. Confirm the sender and message before sending.

打开邮箱时，侧栏只选中「邮箱」。返回后恢复原页面，也可以直接选择其他页面。此导航操作不改变公开 API。

点击左侧「邮箱」打开 Vivi Mail，添加账户后即可收信、搜索、撰写和管理文件夹。界面跟随主应用语言（中文或英文）。切换语言时，自建文件夹保留原名。使用 ictrek.com 完整邮箱地址时自动选择阿里企业邮，IMAP 用 imap.qiye.aliyun.com 的 993 端口，SMTP 用 smtp.qiye.aliyun.com 的 465 端口，均启用 TLS。登录失败时检查客户端访问权限与授权码。只在邮箱窗口输入密码或授权码。

准备发信时若提示配置，请点击「添加邮箱账户」或「检查账户」，在邮箱中补齐地址、登录名和授权码，再回到聊天继续。每次发送都需要手动选择发件邮箱，即使只配置了一个账户。

在聊天里说「找今天的报价邮件并起草回复，先别发送」。邮箱显示逐段更新的草稿，发送前请核对发件人、收件人、抄送和正文。桌面 openmail 技能使用本机带令牌的 POST /openmail 接口。提交 JSON，例如 `{"action":"help"}` 列出操作，`{"action":"accounts:list"}` 列出账户。args 是按顺序传递的参数数组。draft:update 返回临时 draftId，draft:send 和 draft:discard 需要最新编号。预览不会自动保存到服务器。发送结果不明时请先检查已发送邮件。

## Desktop mail

Mail opens to the right of the sidebar. Select Back to chat or a conversation to return without unloading the mail page. Alibaba Mail loads 16 messages at a time in descending folder arrival order. On desktop, open VOS hosts and MiniSkydive / Freefall within Settings. The API is unchanged.

Mail uses CitrusMail. Custom folder names stay unchanged when you switch languages. Sign in again after switching clients. Local accounts and drafts from the old client are not migrated. Configure the provider’s CalDAV and CardDAV addresses in account settings to manage events and contacts from chat. These features require provider support.

Open Mail → Unified inbox · Calendar & contacts → Accounts & sources. Connect Outlook mailbox for mail, then connect Microsoft calendars and contacts with the same account. Enter only codes generated by this window on Microsoft's sign-in page. Organization policies may block device sign-in or SMTP. Google sign-in is desktop only, requires an OAuth client and is limited to invited testers during testing. For iCloud and other DAV services, enter the provider's HTTPS endpoints and app password. Disconnecting an independent source keeps remote records.

The unified inbox sorts connected mailboxes by date. Search covers cached summaries and previously opened bodies. Offline results can be stale. Contacts exports the current source as vCard and imports into local contacts only. Calendar highlights overlaps within the selected source and date range. Confirm before sending the selected message to the AI provider in Mail settings and review suggestions before saving. Ask the agent to compare today's meetings and unfinished tasks with invitations. Verify the source before approving. Reload stale records before editing.

On an enabled scheduled task, choose Add to mail calendar and confirm the mailbox, calendar and time. Only the title and next run are imported as a 30-minute event. Repeating the import into the same calendar updates that event. Editing or disabling a task does not automatically update or delete calendar entries.

While Mail is open, only Mail is selected in primary navigation. Go back to restore the previous page or select another destination. Public APIs are unchanged.

Open Mail in the left sidebar to add accounts, read, search, compose and organize messages in Vivi Mail. The interface follows the host language (Chinese or English). Full ictrek.com addresses select Alibaba enterprise mail over TLS using imap.qiye.aliyun.com on 993 and smtp.qiye.aliyun.com on 465. If sign-in fails, check client access and your app password. Enter credentials only in Mail.

If prompted, choose Add account or Check account, complete the email, login and app password in Mail and resume in chat. Explicitly select a sender at every send confirmation, even with one account.

Ask in chat, “Find today’s quotes and draft a reply without sending.” Watch the preview update paragraph by paragraph. Check the sender, recipients, Cc and body before approving delivery. The desktop openmail skill uses bearer-authenticated loopback POST /openmail with JSON. Use `{"action":"help"}` for operations or `{"action":"accounts:list"}` for accounts. Supply ordered arguments in args. Use the latest temporary draftId from draft:update for draft:send or draft:discard. Previews do not sync to server drafts. Check Sent before retrying an uncertain delivery.

### 桌面控制与报销邮件

在「设置 → VOS 主机」中搜索主机，展开查看应用或模型，通过更多菜单编辑连接。添加主机时填写 HTTPS 地址和 VOS 登录信息，SSH 和自定义证书可选。在 MiniSkydive / Freefall 中选择引擎和模型，检查权限后启动。手动配置可在高级设置中调整。桌面布局调整不改变控制接口。

在聊天中要求起草报销邮件。核对报销单并确认连同原件出单后，助手会根据最近一次核验的 ZIP（不超过 16 MiB）起草主题和正文并附上压缩包。在邮箱展开表格或单据核对信息，不支持预览的格式可下载原件。修改明细后须重新出单。先在邮箱配置账户，核对收件人，单独选择发件账户并确认发送。可用 contacts:search 搜索联系人，settings:get 读取偏好。

将 reimbursement.py mail --app ID --to finance@example.com --lang zh --payload 的输出通过管道交给 openmail 技能的认证命令。省略 --payload 可查看摘要。draft:update 接收 archive {name, base64} 并返回 draftId，修改正文时携带该编号即可保留附件。草稿失效或压缩包不可读时分别返回 invalid_draft 或 invalid_archive。发送草稿需调用 draft:send 并由用户确认。

## VOS hosts in the desktop sidebar

Expand **VOS hosts → Manage hosts**. On a network that allows LocalSend multicast (UDP 53317), choose **Add** beside the device you want. Verify the address and certificate, enter your VOS credentials and save. Configure SSH separately with your account and a password or private key if needed. Hosts you skip stay unconfigured. If multicast is blocked, enter the address manually.

Select a saved host to sign in automatically. To switch accounts, choose **Manage hosts → Edit**, enter the new username and password and save. After verification, open sidebar pages for that host reload under the new account. Failed verification keeps the previous account. If you see the login page, check your saved credentials and reopen the host. Use **Back to chat** to return. After a LAN address change, the client checks the saved HTTPS certificate before reconnecting. On a private IPv4 network, the client accepts renewed certificates signed by the verified VOS device root for the target address. If the root changes, edit the saved host, re-enter the password, save and verify the new SHA-256 fingerprint with your administrator before connecting. Cancel if it differs. These desktop controls do not change the public API.

## 从桌面端侧边栏访问 VOS

展开「VOS 主机」，进入「管理主机」。在允许 LocalSend 组播（UDP 53317）的局域网中，点击目标设备旁的「添加」，核对地址和证书，填写 VOS 登录信息后保存。需要 SSH 时可以另行指定账号和密码或私钥。未选中的设备不会添加。网络不支持组播时，可手动输入地址。

点击已保存的主机即可自动登录。要切换账号，请进入「管理主机」，点击「编辑」，填写新用户名和密码并保存。验证成功后，该主机已打开的侧栏网页会切换到新账号。验证失败时保留原账号。若出现登录页，请检查保存的凭据并重新打开主机。点击「返回聊天」回到会话。局域网地址变化后，客户端会核对已保存的 HTTPS 证书再重连。在 IPv4 局域网内，客户端自动接受由已验证的 VOS 设备根证书签发且地址匹配的新证书。若根证书变更，请编辑已保存的主机，重新输入密码并保存，向管理员核对新 SHA-256 指纹后再信任并连接。指纹不符请取消。此功能仅适用于桌面端，公开 API 保持不变。

### VAI build notifications

GitHub Actions reports new VAI product builds to the VAI Feishu group using repository secrets `FEISHU_APP_ID`, `FEISHU_APP_SECRET` and `VAI_FEISHU_CHAT_ID`. Failures include job and step details when available, plus a link to the run. VOS store publication is reported separately by vos-publisher.

For image builds, sync `.github/vai_notify.py` with the source and install Python 3. The build host uses `~/.feishu.json` and resolves the unique VAI group unless `VAI_FEISHU_CHAT_ID` is set. Notification failures preserve the build exit code. Covered scripts: `build_image.sh`.

### Vivi 桌面控制条 · Vivi desktop toolbar

在「设置 → MiniSkydive / Freefall」为各引擎选择模型并启动。首次使用按系统提示授权。账号、接口、模型和密钥在主应用修改，停止后再启动生效。点麦克风切换语音，输入文字按回车发送。控制条和设置里的停止键都结束控制，等待显示「未启动」后再启动。Esc 用于中断当前任务。

- Mac 上，MiniSkydive 的画笔打开标注工具，更多菜单提供任务历史和设置。从历史中可重新执行任务。Freefall 的工具按钮打开命令与共享面板，可按住指定快捷键说话，在设置中选择共享应用和控制模式。授予实控权限前请核对目标。
- Windows 上，点画笔展开标注，点预览查看画面和记录。MiniSkydive 的设备设置可调整虚拟光标与画质。Freefall 支持实控、演练、引导和后台操作。后台操作须指定运行中的应用名（如 notepad），确认共享范围后执行。仅限桌面端，公开 API 不变。

Choose models per engine under Settings → MiniSkydive / Freefall and start. Grant permissions when prompted. Change accounts, endpoints, models and keys in the host settings, then stop and restart control. Toggle the microphone for speech or type and press Enter. Stop in either view ends control. Wait for Stopped before restarting. Esc interrupts the current task.

- On Mac, MiniSkydive opens drawing tools from the pen and provides task history, replay and settings through More. Freefall opens its command and sharing panel from Controls. Hold the configured talk shortcut for speech. Review the target app and control mode before granting live access.
- On Windows, open the pen for annotations or Preview for the screen and activity. MiniSkydive device settings include virtual cursor and image quality. Freefall supports Live control, Dry run, Guide and Background. For Background, enter the name of a running app such as notepad and confirm the sharing scope. Desktop only. The public API is unchanged.

VOS Mail embeds the login icon and caches fingerprinted scripts and styles in the browser. This cache excludes accounts, messages and attachments. API and sign-in behavior are unchanged.

## ViviBot

从侧边栏选择 **ViviBot**，在右侧直接对话。选择当前桌面应用可使用本机 Agent，选择 OpenBot 可连接其服务。选择 Token Mesh 后进入设置，通过 Console 登录创建密钥或导入已有 API Key，加载并选择对话模型后保存。调用可能计费。也可配对 VOS 上的 ViviBot，复用 NAS 已配置的服务。引用当前对话会把已显示的消息插入草稿，请核对后再发送。此功能未增加宿主应用的公共 API。

### ViviBot · OpenBot

In ViviBot, open Connectors. Search for an app, connect it and verify consent after sign-in. Use Bots to pin or unpin a bot, Needs you to inspect a pending request, and Artifacts to preview content as text. Check the tool, account, target and scope before confirming. Always allow saves a rule. These actions require an authorized OpenBot connection. Local VOS chats do not.

在 ViviBot 中打开「连接器」，搜索应用并连接，登录后返回验证。进入「机器人」置顶或取消置顶，在「待审批」查看请求，在「成果」预览文本。确认前核对工具、账号、目标和授权范围。「始终允许」会保存规则。这些操作需要已授权的 OpenBot 连接，本地 VOS 对话无需绑定。

Without a NAS, choose OpenBot in ViviBot settings. Enter the service URL, organization ID and a key created under OpenBot Settings → API keys. Select **Load OpenBot conversations**, pick a conversation and save. Saving replaces local chat history. Console opens the separate list of linked devices. Messages are never automatically rerouted.

没有 NAS 时，在 ViviBot 中选择 OpenBot，填写服务地址、组织 ID 和 OpenBot 设置里创建的 API Key。点击「加载 OpenBot 对话」，选择对话后保存。保存会替换本地对话记录。Console 入口单独查看绑定设备，消息不会自动转发。

ViviBot 设置 → Console 可自愿登记本机、刷新同账号设备及退出解绑，依赖 Console 设备接口。OpenBot 可单独刷新本人在当前组织连接的服务，标记已撤销项，不导出邮箱凭据。

In ViviBot settings, use Console to register this computer, refresh devices or sign out and unregister. This requires the Console directory API. OpenBot independently lists personal service connections and revocations for the selected organization without exporting mailbox credentials.

从侧栏进入 ViviBot，先选「运行位置」，再选「模型」。选择侧栏已保存的 NAS 账号后可加载 V-Scheduler 对话模型与该账号配置的 ViviBot 服务。「管理主机」使用 VOS 用户名和密码。右上角「连接器」管理当前桌面 OpenBot 组织的个人授权，完成授权后返回验证。本机可选「跟随主应用」或指定主应用提供的模型。

### ViviBot · OpenBot

In the ViviBot sidebar, select OpenBot and open connection settings. Load conversations, search loaded names, or load more pages. Pinned conversations appear first. Leave the key blank to reuse the saved credential for the same server and organization only. The sidebar helpers come from CopilotKit/OpenBot via [ViviBot](https://github.com/ictrektech/ViviBot/tree/main/upstream/openbot).

在侧栏进入 ViviBot，选择 OpenBot 并打开连接设置。加载对话后可按名称搜索，置顶优先，还可以继续加载。仅同一服务器和组织可留空复用已保存的密钥。

### Desktop control safeguards

Open MiniSkydive / Freefall settings, select an engine, check the model and speech destinations, and confirm launch. On Mac, open the floating bar’s More menu. Read Selection adds focused accessibility text to the draft. Recognize Window Text uses local OCR on macOS 14 or later and requires one visible normal window of the front app. Review the first 4,000 characters before sending. These commands need Accessibility, OCR also needs Screen Recording. They are disabled while listening. Use only on non-sensitive windows. The engine's ordinary screen sharing is independent.

Stop on App Switch and Stop on Manual Input are optional for this control session. The former stops the helper on an application change. The latter requires Input Monitoring and reacts to detected physical key presses, mouse clicks and scrolling outside the helper. They cannot undo an action already dispatched and do not restrict capture to one app. Session Activity shows recent safeguard and import notices without captured content. The square Stop button ends control. The Freefall live voice command uses the engine’s existing provider consent and availability checks. No new desktop control endpoint is exposed.

### ViviBot workspace · 工作区

在 ViviBot 左侧切换对话、服务、应用、云电脑和设备。可独立建立会话的连接支持新建、搜索和恢复对话。未发送的草稿按会话分开。固定绑定的 NAS 对话沿用远端历史。回答支持 Markdown 排版。

Use the ViviBot sidebar to switch between chats, services, apps, cloud computers and devices. Search and resume chats where separate sessions are supported. Each chat has its own draft. Fixed NAS conversations follow remote history. Answers render Markdown.

## ViviBot connectors

On desktop, use + Gmail or + Outlook to sign in. Successful sign-in adds the mailbox to sidebar Mail. Gmail requires the Google desktop OAuth client in ~/.config/viviagent/google-desktop.json or an app password through Mail. VOS has no Mail sidebar.

Open ViviBot → Apps → Connectors. For a direct connection select a service, enter an account label and a service access token with read permission, then verify and add. Preview shows recent repository or file names, mail labels or folders, calendar names, channels, teams, page links, assigned issues or companies. Choose Insert into draft to review what will be sent. For remote tools, search MCP Registry or enter a trusted HTTPS Streamable HTTP URL. Only enter a Bearer token for the intended server. Preview lists tools. Review the schema, enter a JSON object and confirm the exact server, tool and arguments. A call can change data or incur fees. Check the service before retrying a timeout.

Sync connection to Console shares the label, provider and MCP address where applicable. Never include secrets in labels or URLs. Other devices need a working Console connections service and a short-lived grant or fresh authorization. Disconnect separately on the device and in Console. Revoke provider access at the provider. Direct connections work independently of OpenBot. In OpenBot, open All connectors to search the organization’s available directory and add an app with permission. An API key option there still uses the organization's integration provider.

在桌面版 ViviBot → 应用 → 连接器 → 免登录工具，选择 Microsoft Learn、DeepWiki、Context7、Cloudflare Docs 或 grep.app。核对 HTTPS 地址并验证，预览工具后确认要发送的查询。无需 OpenBot 账户或令牌。仅这五个固定地址在不带令牌时允许使用代理合成的地址。自定义服务器仍需公网地址。断开本机连接后无法再通过该连接调用。公共 API 不变。

### ViviBot · Streaming replies / 流式回复

ViviBot displays incoming answer text while a supported chat model is generating. Tool calls and reasoning can delay the first words. When a service provides only finished messages, ViviBot shows the final answer when available. Check the original conversation before resending interrupted work.

支持流式输出的模型会在 ViviBot 对话中逐段显示正文。思考或调用工具期间可能暂时没有正文。仅提供完整消息的服务会在生成结束后显示结果。连接中断时请先检查原会话，避免重复发送。

### ViviBot · Direct chat / 仅模型对话

On desktop, choose **Run on → Direct chat only**, select Token Mesh or OpenCode Zen under **Provider**, then open settings to load models with your API key. These providers also appear in the local model picker. Selecting one switches to a separate chat without local agent tools. Return to the local agent to resume its draft. The public API is unchanged.

在桌面版选择「运行位置 → 仅模型对话」，在「模型服务」中选择 Token Mesh 或 OpenCode Zen，然后打开设置，用自己的 API 密钥加载模型。也可从本机模型列表选择这两项。直连会打开独立对话，无法调用本机工具。切回本机助手可恢复原草稿。公开 API 没有变化。


### ViviBot · VOS

在桌面端选择「运行位置」中的具体 VOS 主机，或在 VOS 和 VAI 空间的 ViviBot 中选择 OpenChamber 或 V-Scheduler，点击「主机应用」。当前账号可直接查已安装应用、算力节点、调度任务、V-Office 文件、Image Studio 任务和结果、HybRAG 知识库。也可以在已连接的对话中输入「查看算力节点」或「这台 VOS 上安装了什么」。列表不交给模型整理。普通模型对话仍会附带主机信息。写入时选「新建文档」，核对主机、文件名和正文后点「确认创建」。仅新建 .md 或 .txt 文件，不覆盖同名文件。没有权限请检查当前主机账号。未确认保存时，请先查询文件，避免重复提交。 沿用各应用现有 VOS Bearer 接口，配对令牌不可用。列表显示最多 100 条，任务按服务默认页返回。正文最多 64000 字符，UTF-8 二进制传输，校验返回的名称和字节数。

On desktop, select a saved VOS host under Run on. In ViviBot on VOS or in VAI Space, choose OpenChamber or V-Scheduler. Open Host apps to check installed apps, compute nodes, scheduled tasks, V-Office files, Image Studio jobs and outputs, or HybRAG knowledge bases as the current user. In a connected chat, try “List compute nodes” or “What is installed on this VOS?”. Direct lists bypass model processing. Ordinary model conversations still include host context. Choose New document, review the host, filename and body, then Confirm creation. Only new .md or .txt files are allowed. Check the host account if access is denied. If the outcome is unknown, check Office files before retrying. Uses existing app APIs with the VOS user bearer, without paired device access. Up to 100 rows are shown. Tasks use the service default page. The UTF-8 binary body is limited to 64,000 characters. Name and byte count are checked against the response.

GET /v1000/app/list?page=0&page_size=100 · GET /api/com.ictrek.v-scheduler/scheduler/api/v1/{nodes,tasks} · GET /api/com.ictrek.v-office/api/v1/files · GET /api/com.ictrek.image-studio/api/v1/{jobs,outputs} · GET /app/com.ictrek.hybrag/api/v1/knowledge-bases · PUT /api/com.ictrek.v-office/api/v1/files/{name}?if-match-token=new


### Desktop and VOS navigation / 桌面端与 VOS 导航

On desktop, select ViviBot, choose a signed-in VOS host and open Host apps → Discover actions. Choose an app to inspect its published operations. In VOS, use Mail directly in the agent sidebar. Open ViviBot separately in the app drawer or from the seal in VAI Space. The mail worker can now open its private database on a restricted data volume. Mail API routes are unchanged.

桌面端从 ViviBot 选择已登录的 VOS 主机，打开「主机应用 → 发现应用操作」，选择应用查看公开的操作。VOS 版侧栏直接打开邮箱，ViviBot 从应用抽屉或 VAI 空间海豹打开。修复了受限数据卷上邮箱无法打开独立数据库的问题，邮箱 API 路径不变。
