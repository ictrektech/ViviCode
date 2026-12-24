# ViviCode desktop and ZCode for VOS

ViviCode is the desktop distribution of this fork for macOS and Windows. It has its own application ID, data root and release channel. Its installer version is the full VOS package version, including the `-vos.NN` suffix. A GitHub Actions candidate run can build and check desktop installers from main without publishing.

Each production release starts with the existing VOS trigger tag. GitHub Actions builds the ARM and AMD VOS pull package from the registered service images and packages the Apple silicon Mac and Windows x64 desktop installers from the tagged source. All artifacts must pass validation before publication. The single GitHub release contains the pull package, desktop installers and SHA-256 checksums. Once the complete release is public, the appstore job immediately requests stable delivery and waits for a verified download.

During dependency installation, CI checks the target platform’s Computer Use driver and native runtime files. Missing packages trigger a retry with lower download concurrency before desktop compilation. If all attempts fail, check npm connectivity and rerun the failed job.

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

The desktop release uses a separate build identity and cannot receive the upstream ZCode automatic updater or forced upgrade gate. The existing ZCode OAuth callback scheme remains available for official providers. Native association follows the operating system’s selected handler if multiple editions are installed. ViviCode uses the selected VOS workspace for account-bound platform capabilities.

## VOS connection behavior

A saved host is scoped to its VOS origin and account. The desktop Main process owns the connection and OS-encrypted credentials. Selecting a different saved host creates a distinct browser partition. Closing the manager does not delete the saved hosts or change remote data.

Open the local workspace without signing in. In the composer type @ and select a local skill, or search by saved host, account and app. An app skill can check installation status. Selected services also support resource lists and HybRAG supports search. Confirm the displayed origin and account before allowing an app read. After changing the installed apps, refresh the host and start a new chat if the current session has cached its catalog.

```text
Host setup → desktop Main verifies HTTPS and account → saved host
Local chat → selected app skill → desktop Main → saved VOS account
Release tag → desktop and VOS builds → draft with complete assets → stable VOS store → public release
```

Acceptance checks include matching installer and package version, original desktop update isolation, side-by-side app identity, and reopening a host without another password prompt. Test host discovery and access with two accounts to verify their sessions are isolated. Test a catalog ASR model with audio through the shared composer and verify the transcript returns to the original draft.

## Day-to-day controls

**Help → Create Plugin** prepares a prompt for ZCode’s built-in Plugin Creator.
Describe the plugin’s behavior in a workspace. Review the generated source and
install it from the generated local test marketplace through plugin settings.

Open **Help → VOS Hosts** and enter a LAN IP address or HTTPS origin. HTTPS defaults to 1180. Set the mapped web port when forwarding 1180. No SSH or internal HTTP access is required for models. Optional diagnostics accepts a separate SSH user, SSH port (22), and internal HTTP port (1182). Check ports verifies SSH using a password or private key after fingerprint confirmation and checks HTTP /ping without credentials. A verified VOS account is required to add a host. SSH user and port are optional. Enter the SSH system username and choose Password or Private key. Click **Choose private key file…** and select a local private key such as `~/.ssh/id_ed25519`. Check the filename. Enter a passphrase only for an encrypted key. Never paste the private key or select a .pub file. Remembering SSH access is optional and encrypts the password or key path and passphrase using OS storage. Clear it in Check ports. Connect SSH and choose @SSH in chat to inspect load, restart a service or adjust container CPU and memory limits. Review each command before approving. Disconnect manually or wait for expiry after 15 minutes. You can also open **Settings → General → VOS hosts and operations**. Enter the VOS username and password. If the certificate is privately issued, check the displayed SHA-256 fingerprint with the administrator before choosing **Trust and connect**. Cancel sends no credentials and saves no changes. The desktop remembers the fingerprint for this host and account. If the certificate changes, verify its replacement independently, edit the saved fingerprint and enter the password again. Choose **Open workspace** for the host’s ZCode session. The main application keeps its existing local and third-party model configuration.

Use **Settings → General → Manage bots** for local robots. No host is required. Local bots use this computer’s tasks and configured providers. When V-Scheduler advertises the virtual chat model `auto`, it remains available even if the same route advertises OCR. V-Scheduler chooses the backend.

The microphone’s model picker lists authorized V-Scheduler ASR models with their host name. Select one to use the host’s LAN inference API from your local composer. Choose **Automatic** to use the existing desktop voice service. The audio goes only to the chosen host. A deleted host or unavailable model returns an error.

The hosts panel’s **Inspect** action reads the app lifecycle and workflow state. Use the selected host’s **Model connections → VOS operations** for account-scoped diagnostic logs and repair proposals. **App Store** searches the host’s default catalog and can submit installation or upgrade with user confirmation. Uninstall preserves data. All write operations use the current VOS permissions and async task status.

保存、移除或手动刷新主机时，聊天会立即请求更新 V-Scheduler 模型列表。无需重启或手动添加这些模型。后台仍定期同步，已有第三方供应商保持不变。

Saving, removing or refreshing a host triggers chat model discovery immediately. No restart or manual import is needed. Periodic refresh continues and other providers are preserved.

在 Mac 本机工作区，打开「设置 → 电脑控制」。点击「打开辅助功能设置」或「打开屏幕录制设置」，在 macOS 中自行授权 ViviCode。返回应用会重新读取系统状态。如果 macOS 提示重启，请退出并重新打开 ViviCode。打开设置不会自动授权，也不会改变 VOS API 或主机权限。

In a local Mac workspace, open **Settings → Computer Use**. Choose **Open Accessibility Settings** or **Open Screen Recording** and review ViviCode in System Settings. Status refreshes when you return. Quit and reopen ViviCode if macOS requests it. Opening the pane grants no permission and does not change VOS APIs or host access.

The local Computer Use adapter uses the pinned MIT-licensed `@trycua/cua-driver` through the existing `node_repl` permission and call ledger. Enable the Computer Use plugin in a local workspace and grant the relevant OS permissions. The packaged driver supports observing windows and supported UI actions. The open-source driver does not implement semantic text selection, generic accessibility actions or clipboard paste. The adapter and native dependency staging are based on [ZCode-CE source](https://github.com/Zcode-CE/Zcode-CE/tree/ad1540e5b606f2371731a9f30b75599cc63a2e29/packages/zcode-cua), under Apache-2.0.

The local model picker shows a V-Scheduler provider for each reachable,
authenticated LAN host and each supported wire protocol. The desktop refreshes
the catalog without removing personal providers. OpenAI Chat Completions,
OpenAI Responses and Anthropic Messages requests are forwarded through the
matching host’s gateway. The host reconciles the model ID before sending a
request. ASR remains a separate microphone selection.

The desktop manager retries a read once after a network change, connection reset or timeout. It does not automatically repeat login submissions, app operations or certificate failures. Refresh after connectivity returns.

For `auto`, ViviCode maps the agent’s `X-Session-ID` to an opaque, host-specific `X-VScheduler-Session-ID` on the first request and all subsequent tool replies. V-Scheduler can then route a tool result back to the model that requested it. Separate hosts and conversations use different identifiers.

### ViviCode 更新 / Desktop updates

在桌面应用菜单或帮助菜单选择「检查更新」。ViviCode 从 GitHub 正式版读取签名清单，直连失败时经 ghfast.top、gh-proxy.com 依次重试。Mac 版可选择「更新并重启」，校验成功后自动安装并重开。也可手动安装。已有旧版没有此入口时，请先从 [GitHub Releases](https://github.com/ictrektech/ViviCode/releases/latest) 安装新版。VOS 应用仍通过应用商店更新。

Choose **Check for updates** in the app or Help menu. ViviCode checks signed GitHub releases, retries via ghfast.top then gh-proxy.com if needed, then offers Update and restart on macOS or manual installation. For older builds without this entry, install from GitHub Releases first. VOS updates stay in the App Store. See [ViviCode releases](https://github.com/ictrektech/ViviCode/releases/latest).

## Desktop agent boundary

The local Bots service owns desktop IM bindings, tasks and model selection without a VOS host. The hosts manager never launches a second ZCode workspace. Host-specific mentions must resolve using the selected host's identity in the current conversation, and fail closed when that host is removed.

### 可选登录与电脑控制

启动时直接进入工作区。点击左下角「连接使用」→「连接使用」→「浏览器授权登录」可使用官方账号。未登录时点击升级套餐，先登录再重新打开套餐页。取消登录可回到工作区。电脑控制在完全访问模式下沿用会话权限，系统授权仍由操作系统管理。仅影响桌面端，VOS API 不变。

### 本机桌面控制 / Local desktop control

本机任务使用置顶悬浮条、透明标注和字幕。默认演练不操作设备。实控需用户确认。系统权限说明先于设置跳转，外部服务和 Android 保留预览。桌面控制和更新都不增加公共 API。
Local tasks use a floating bar, transparent annotations and captions. Dry runs never act. Live control requires consent. Permission instructions precede settings navigation. External and Android sessions retain the preview. No new public APIs.
