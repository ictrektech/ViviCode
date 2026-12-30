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
