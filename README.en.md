# ZCode

<div align="center">
  <img src="public/logo/icons/1024x1024.png" alt="ZCode" width="128" height="128" />
</div>
<p align="center">
  <a href="https://applink.feishu.cn/client/chat/chatter/add_by_link?link_token=47ag983c-8fcb-4d6d-814b-5395193a712c&amp;qr_code=true">Feishu community</a> ·
  <a href="https://discord.gg/z9aBcQXZQ3">Discord</a>
</p>
<p align="center">
  <a href="README.md">简体中文</a> | English
</p>

ZCode is an AI coding workspace with desktop, browser, and terminal interfaces. This repository contains the clients, backend services, shared UI, and Agent CLI and runtime source code.

## Running on VOS

Install **zcode** from the VOS App Store and select the AMD64 or ARM64 profile.
Open it from the App Drawer to use the current account's V-Scheduler models.

Imported Ollama models use the thinking controls declared by V-Scheduler. Models with a switch offer only On and Off. Models without reported thinking controls have no selectable depth.
You can also add third-party providers in Settings. The account menu includes
**VOS Guide and API** and **Manage Bots**. Projects and settings use the
application storage selected at installation.

VOS system administrators can authorize diagnostics and confirm repair proposals from **VOS operations** in the composer permission menu or **Model connections → VOS operations**. If automatic AI Album authorization is unavailable, use **Model connections → Connect AI Album** to save a key for the current account.

Open **Model connections → Gitea and GARM** for Actions and runner status. Use `vos-gitea` MCP or the bundled VOS skills from a conversation. Select the reimbursement skill with `@reimbursement`, attach the originals, and provide the report details. After confirmation, ZCode generates the company XLSX and a ZIP of its originals, with V-Lens available for local OCR.  Ask for V-Scheduler Auto OCR to use the configured OCR candidates. See the [reimbursement guide and command interface](ictrek.app/runtime/README.en.md#reimbursement-and-v-lens). Configure IM channels in **Manage Bots**. Bots using V-Scheduler can renew model authorization after the web page closes. Weixin direct chats can receive reimbursement XLSX and ZIP files as native file messages.

On VOS over HTTPS, use **Speech recognition model** next to the composer microphone to choose an authorized V-Scheduler transcription model. The bundled skill also transcribes audio files.

See the [VOS release instructions](ictrek.app/README.md) for building and releasing.

## Updates

- **2026-12-07**: Updated to ZCode v4.2.0.
- 2026-12-07: Updated to ZCode v4.1.2.
- 2026-11-23: Updated to ZCode v4.0.0.
- 2026-11-12: Updated to ZCode v3.18.2.
- 2026-11-12: Updated to ZCode v3.18.1.
- 2026-11-11: Updated to ZCode v3.18.0.
- 2026-11-03: Updated to ZCode v3.17.2.
- 2026-10-30: Updated to ZCode v3.17.1.
- 2026-10-29: Updated to ZCode v3.17.0.
- 2026-10-19: Updated to ZCode v3.16.2.
- 2026-10-16: Updated to ZCode v3.16.1.
- 2026-10-16: Updated to ZCode v3.15.4.
- 2026-10-10: Updated to ZCode v3.15.1.
- 2026-9-23: Updated to ZCode v3.14.3.

## Setup

Install Git, Node.js **24.14.0**, and pnpm **10.33.2**. [mise.toml](mise.toml) is the source of truth for tool versions. Run all development and packaging commands below from the repository root.

```bash
pnpm bootstrap
```

`pnpm bootstrap` installs workspace dependencies, prepares local desktop runtime assets, and runs `build:bootstrap`.

The Agent CLI and runtime source code lives in [apps/zcode-cli/](apps/zcode-cli/) as a regular directory included when you clone this repository. No separate checkout or Git submodule initialization is required.

Additional setup and build commands:

| Command                        | Purpose                                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                 | Install dependencies                                                                                                                |
| `pnpm prepare:desktop-runtime` | Prepare desktop runtime assets, including remote assets by default                                                                  |
| `pnpm prepare:remote-assets`   | Prepare remote runtime assets separately                                                                                            |
| `pnpm bootstrap:with-remote`   | Set up dependencies and local and remote assets, then build the relevant packages sequentially; skip the desktop application bundle |
| `pnpm build`                   | Recursively run each workspace package's build script, including its asset preparation steps                                        |

The default `bootstrap` skips remote asset preparation and is suitable for local desktop development. Run the corresponding preparation command when working with remote workspaces or validating remote distribution assets.

## Development and Usage

### Desktop

```bash
pnpm dev:desktop

# Use the test environment
pnpm dev:desktop:test
```

`pnpm dev:desktop` defaults to `pnpm dev:desktop:prod` and uses production service configuration. The startup script prepares local runtime assets, builds the desktop Agent, then starts Electron and source watchers.

Set `ZCODE_DATA_BASE_DIR` to use a separate development data directory. For example, on macOS / Linux:

```bash
ZCODE_DATA_BASE_DIR="$HOME/.zcode-dev-home" pnpm dev:desktop:test
```

### Web Development

Use development mode when editing Web or backend source code:

```bash
pnpm dev:web

# Set the backend workspace (macOS / Linux)
ZCODE_SERVER_WORKSPACE=/path/to/project pnpm dev:web
```

This starts both the Web development server (default: `http://localhost:5173`) and the backend (default: `http://localhost:3030`). Open the Web development server in your browser. `/ws` and general `/api` requests are proxied to the local backend; `/api/v1/oauth/token` is proxied separately to the configured product service.

After changing Agent source code, run `pnpm --filter @zcode/cli... build` and restart the service. To validate the complete distribution, extract and run it as described under Packaging → ZCode CLI distribution below.

### ZCode CLI distribution

The command-line distribution includes the TUI, Web client, and Agent behind one `zcode` command. With no arguments it starts the TUI; a leading `--web` starts Web mode; all other arguments go to the existing Agent CLI. Both modes run locally without Electron.

```bash
# Start the terminal UI by default
zcode

# Start the Web interface
zcode --web

# Set the project and port without opening a browser automatically
zcode --web --workspace /path/to/project --port 3030 --no-open

# Show CLI or Web options
zcode --help
zcode --web --help
```

In Web mode, it uses the current directory as the workspace, listens on `127.0.0.1` without token authentication by default, selects an available port, and opens a browser. Use the URL printed in the terminal and press `Ctrl+C` to stop the service. For LAN access, use `--host 0.0.0.0`; listening on a non-local address generates an access token by default. Use the token-bearing URL printed in the terminal. Set a token with `--token`, or disable token authentication with `--no-token`.

When starting the general Web service's HTTP entry directly, configure API/WebSocket authentication with `ZCODE_SERVER_AUTH_TOKEN`. When creating the service programmatically, use the `authToken` option.

See Packaging below for build instructions. `pnpm build:zcode` only creates the distribution; it does not replace an existing `zcode` on `PATH`. If the command still points to an older installation or another checkout, check it with `command -v zcode` on macOS / Linux or `where.exe zcode` on Windows.

### CLI Source Development

See the [CLI usage guide (Chinese)](apps/zcode-cli/docs/usage/README.md) for model configuration, non-interactive runs, tools and extensions, batch evaluation, and trajectory capture.

Use the source entry when developing the TUI or Agent:

```bash
pnpm --filter @zcode/cli dev --help
pnpm --filter @zcode/cli dev

# Build the CLI and its workspace dependencies
pnpm --filter @zcode/cli... build
node apps/zcode-cli/packages/cli/dist/zcode.cjs --help
```

This entry runs the Agent CLI directly and does not handle the distribution's `--web` switch. Use `pnpm dev:web` for Web development, or the extracted `bin/zcode.mjs` shown below to test the unified command.

### UI Plugin development

See the [UI Plugin guide](UI_PLUGIN.en.md) for the Excalidraw workflow, supported APIs, plugin installation and updates, and host debugging.

**Plugin PRs in `zcode-plugins` must declare whether they affect a UI Plugin and list the plugin names in the PR template.** See the [required plugin-type declaration](UI_PLUGIN.en.md#declare-the-plugin-type-in-pull-requests).

## Configuration

The root [.env.example](.env.example) provides sample service URLs and build configuration. Copy it to `.env` as needed and place local overrides in `.env.local`. Select the Desktop development environment with `dev:desktop:test` or `dev:desktop:prod`.

| Setting                              | Purpose                                                                                 |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| `ZCODE_DATA_BASE_DIR`                | Base directory for application data, stored under its `.zcode/` subdirectory            |
| `ZCODE_SERVER_WORKSPACE`             | Workspace path for the Web backend                                                      |
| `ZCODE_BUILTIN_PROVIDER_CONFIG_FILE` | Path to a local provider configuration file; uses the built-in configuration when unset |
| `ZCODE_DIST_BASE_URL`                | Download base URL used by the CLI distribution installer                                |

Runtime variables can be set explicitly in the environment of the startup command. See [config/README.md](config/README.md) for the default configuration shipped with the client.

## Packaging

See [third-party/README.md](third-party/README.md) for notice generation, distribution checks, and where the notices are included in each distribution.

### Desktop

```bash
pnpm bundle:desktop

# Set the target platform and CPU architecture
pnpm bundle:desktop -- --os win --arch x64

pnpm bundle:desktop -- --help
```

The default target is macOS arm64, and the default output directory is `packages/desktop/dist/`. `--os` accepts `mac`, `win`, or `linux`; `--arch` accepts `x64` or `arm64`. Packaging and signing require the tools and configuration for the target platform.

### ZCode CLI distribution

Run `pnpm build:zcode` to build the CLI/TUI, backend, and Web client, collect the TUI native libraries, workers, and runtime dependencies, then assemble the distribution. Running the distribution still requires Node.js; use the version specified in `mise.toml`.

Before packaging, set the download base URL with `ZCODE_DIST_BASE_URL` in `.env`, `.env.local`, or the process environment, or pass it through `--base-url`. The URL below is a placeholder; replace it with your hosting URL when publishing:

```bash
pnpm build:zcode --base-url https://downloads.example.com/zcode/

# When ZCODE_DIST_BASE_URL is already configured
pnpm build:zcode

# Repackage existing Agent, backend, and Web build outputs
pnpm build:zcode --skip-build

# Show options for the version, output directory, and more
pnpm build:zcode --help
```

The version defaults to the root `package.json` version. Output is written to `dist/zcode/`:

- `releases/<version>/zcode-<version>.tar.gz`: runtime package.
- `releases/<version>/sha256.txt`: checksum file.
- `latest.json` and `install.sh`: version index and installer.

Upload the entire directory to the configured download base URL. The installer downloads the runtime package from that URL, installs it to `~/.zcode/runtime` by default, and creates the `zcode` command in `~/.local/bin`. Override these directories with `ZCODE_DIST_HOME` and `ZCODE_DIST_BIN_DIR`, respectively.

Existing Lite users should switch to the new build command, environment variables, and installer. Installation does not remove old Lite directories or migrate/delete session data.

To test a packaged build locally, extract and run it directly without uploading or installing it:

```bash
zcode_version=$(node -p "require('./dist/zcode/latest.json').version")
mkdir -p dist/zcode/debug
tar -xzf "dist/zcode/releases/$zcode_version/zcode-$zcode_version.tar.gz" \
  -C dist/zcode/debug
# Start the TUI by default
node dist/zcode/debug/zcode/bin/zcode.mjs

# Start Web mode
node dist/zcode/debug/zcode/bin/zcode.mjs --web \
  --workspace "$PWD" --port 3030 --no-open
```

Open `http://127.0.0.1:3030` to validate the complete flow, with one backend serving the Web pages and running the Agent. The port must be available; if `pnpm dev:web` is already running, choose another `--port`.

## Repository Structure

| Directory                                            | Responsibility                                                                          |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `packages/desktop`                                   | Electron Main, Host, Renderer, and desktop packaging                                    |
| `packages/web`                                       | Web client                                                                              |
| `packages/server`                                    | HTTP / WebSocket services and remote connections                                        |
| `packages/zcode-server-cli`                          | Standalone server startup and process management                                        |
| `packages/ui`                                        | Shared React components, hooks, and Zustand state                                       |
| `packages/services`                                  | Business services and persistence                                                       |
| `packages/shared`, `packages/rpc`, `packages/client` | Shared protocols and types, RPC framework, and Agent client SDK                         |
| `packages/provider`, `packages/provider-node`        | Common provider capabilities and Node implementations                                   |
| `apps/zcode-cli`                                     | Agent CLI, TUI, runtime, and tools                                                      |
| `scripts`, `config`, `third-party`                   | Build and maintenance scripts, built-in configuration, and third-party notice materials |

## Project Notice

See [NOTICE.md](NOTICE.md) for feature and promotion scope, maintenance policy, execution and data risks, licensing, and third-party copyright information.

## MiniSkydive / Freefall

Open **Settings → MiniSkydive / Freefall** on the desktop. Existing profiles keep MiniSkydive.
Choose an engine and a vision model from a configured OpenAI-compatible provider or a signed-in
VOS host with a V-Scheduler vision deployment. For manual setup, enter a base URL, model and
key. Both use POST `<base_url>/chat/completions` with image input. Freefall requires streaming.
Select local speech recognition or a V-Scheduler transcription model. Confirm the model that receives screen images before starting live control.
Stop before switching engines. macOS requires Screen Recording and
Accessibility and Input Monitoring for control. Enable microphone access for
voice and restart after changing permissions. On Windows allow desktop microphone access and
keep target apps at the same privilege level. Use Stop or close the console to end control.

Freefall uses its own planner, safety gate and OS input backend on the current desktop.
It declines actions requiring additional confirmation. External WebSocket sessions, Android,
fallback vision endpoints and persistent memory are MiniSkydive options. Main controls follow
the app language. Technical descriptions use Chinese or English. Existing model APIs are unchanged.
No public desktop-control endpoint is exposed. If a model is missing, check its image input
and Chat Completions support, refresh the provider connection and reload the list.

Leave **Runtime connection** blank to use the bundled service. To connect to a trusted external MiniSkydive server, enter `wss://example.org/v1/session` and select **Reconnect**. Plain WebSocket is limited to loopback. External sessions use the server’s models and controlled device. They receive your instructions and voice input. Stop the session and clear the address to switch back.

## Desktop mail

Mail uses CitrusMail. Sign in again after switching clients. Local accounts and drafts from the old client are not migrated. Configure the provider’s CalDAV and CardDAV addresses in account settings to manage events and contacts from chat. These features require provider support.

On an enabled scheduled task, choose Add to mail calendar and confirm the mailbox, calendar and time. Only the title and next run are imported as a 30-minute event. Repeating the import into the same calendar updates that event. Editing or disabling a task does not automatically update or delete calendar entries.

Open Mail in the left sidebar to add accounts, read, search, compose and organize messages in Vivi Mail. The interface follows the host language (Chinese or English). Full ictrek.com addresses select Alibaba enterprise mail over TLS using imap.qiye.aliyun.com on 993 and smtp.qiye.aliyun.com on 465. If sign-in fails, check client access and your app password. Enter credentials only in Mail.

If prompted, choose Add account or Check account, complete the email, login and app password in Mail and resume in chat. Explicitly select a sender at every send confirmation, even with one account.

Ask in chat, “Find today’s quotes and draft a reply without sending.” Watch the preview update paragraph by paragraph. Check the sender, recipients, Cc and body before approving delivery. The desktop openmail skill uses bearer-authenticated loopback POST /openmail with JSON. Use `{"action":"help"}` for operations or `{"action":"accounts:list"}` for accounts. Supply ordered arguments in args. Use the latest temporary draftId from draft:update for draft:send or draft:discard. Previews do not sync to server drafts. Check Sent before retrying an uncertain delivery.

### Desktop controls and reimbursement mail

In Settings → VOS hosts, search for a host, expand its apps or models, or use the actions menu to edit the connection. Add a host with the HTTPS address and VOS login. SSH and custom certificates are optional. In MiniSkydive / Freefall, select the engine and model, check permissions and start. Advanced settings include manual endpoints. These desktop layout changes leave the control APIs unchanged.

Ask the agent to prepare a reimbursement email. After reviewing the report, confirm export with originals. The agent uses the latest verified ZIP (up to 16 MiB), drafts the subject and body and lists the enclosed files. In Mail, expand the workbook or receipt to check it. Download the original for unsupported formats. Changes require a new export. Configure the account in Mail, check the recipient and select and confirm the sender separately. Use contacts:search for recipients and settings:get for preferences. The current client has no provider address book or calendar API.

For the openmail skill, pipe reimbursement.py mail --app ID --to finance@example.com --lang en --payload into its authenticated command. Omit --payload to inspect the summary. The draft:update argument accepts archive {name, base64} and returns a draftId. Pass that ID with revised text to retain the archive. A stale draft or unreadable ZIP returns invalid_draft or invalid_archive. Only draft:send after explicit approval can deliver the prepared draft.

## ViviBot

Select **ViviBot** in the sidebar to chat in the main pane. Choose the host to use its configured agent, OpenBot for its service, or Token Mesh for direct chat. In Token Mesh settings sign in with Console to create a key or import an existing key, load chat models, select one and save. Calls may incur charges. For shared NAS access, pair the device with ViviBot on VOS and choose its configured connection. Quoting the current conversation inserts rendered text into the draft. Review it before sending. This integration adds no public host API.

Open ViviBot in the sidebar. Choose **Run on**, then **Model**. A saved NAS account lists its V-Scheduler chat models and configured ViviBot services. Use **Manage hosts** for VOS username and password sign-in. **Connectors** manages personal grants for the desktop OpenBot organization. Return after consent to verify access. For local tasks, select App default or a model offered by the host.

In desktop ViviBot → Apps → Connectors → Public tools, choose Microsoft Learn, DeepWiki, Context7, Cloudflare Docs or grep.app. Check the HTTPS address, verify, then preview tools and confirm your query. No OpenBot account or token is required. Only these exact public URLs can use synthetic proxy DNS without a token. Custom servers still require a public address. Removing a local connection stops further calls through it. The public API is unchanged.
