# ViviBot desktop chat

A local ViviCode sidebar action opens or focuses an embedded chat in the main pane.
Opening, closing or changing the selected bot must not change workspace, active
task, sidebar selection or composer. The main process owns provider credentials,
polling and conversation identifiers. The sandboxed chat receives no saved key.
Only the current chat main frame can configure and send. Separate drafts, replies
and remote IDs per provider, reset on target replacement and never resend after
a timeout. Verify each provider, blocked redirects, close/reopen, concurrent
switches, IME input and disabled remote entry. No public ViviCode API change.

### ViviBot workspace · 工作区

在 ViviBot 左侧切换对话、服务、应用、云电脑和设备。可独立建立会话的连接支持新建、搜索和恢复对话。未发送的草稿按会话分开。固定绑定的 NAS 对话沿用远端历史。回答支持 Markdown 排版。

Use the ViviBot sidebar to switch between chats, services, apps, cloud computers and devices. Search and resume chats where separate sessions are supported. Each chat has its own draft. Fixed NAS conversations follow remote history. Answers render Markdown.

## ViviBot connectors

On desktop, use + Gmail or + Outlook to sign in. Successful sign-in adds the mailbox to sidebar Mail. Gmail requires the Google desktop OAuth client in ~/.config/viviagent/google-desktop.json or an app password through Mail. VOS has no Mail sidebar.

Open ViviBot → Apps → Connectors. For a direct connection select a service, enter an account label and a service access token with read permission, then verify and add. Preview shows recent repository or file names, mail labels or folders, calendar names, channels, teams, page links, assigned issues or companies. Choose Insert into draft to review what will be sent. For remote tools, search MCP Registry or enter a trusted HTTPS Streamable HTTP URL. Only enter a Bearer token for the intended server. Preview lists tools. Review the schema, enter a JSON object and confirm the exact server, tool and arguments. A call can change data or incur fees. Check the service before retrying a timeout.

Sync connection to Console shares the label, provider and MCP address where applicable. Never include secrets in labels or URLs. Other devices need a working Console connections service and a short-lived grant or fresh authorization. Disconnect separately on the device and in Console. Revoke provider access at the provider. Direct connections work independently of OpenBot. In OpenBot, open All connectors to search the organization’s available directory and add an app with permission. An API key option there still uses the organization's integration provider.

On desktop a system proxy can resolve a public tool to a synthetic 198.18.0.0/15 address. The HTTPS transport permits this only for the five built-in public endpoints without credentials, using normal TLS certificate verification and no redirects. Arbitrary hosts, alternate paths and private destinations remain blocked. Verify with a real tool query and removal, then check that the old connection ID no longer works.

### Saved VOS host actions

Use the selected account for fixed VOS operations. A host action panel works
without a model. Read lists locally, never carry their contents into a later
model turn automatically. Create a new V-Office note only after explicit review,
with no overwrite or automatic retry. Test account changes, denied requests,
duplicate filenames, and chat with a missing scheduler.
