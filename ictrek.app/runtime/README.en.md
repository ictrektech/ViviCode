# zcode on VOS

Open zcode from the VOS App Drawer. It uses the active VOS account.
From **Model connections**, choose **Choose a V-Scheduler model** to open the
workspace model picker, or **Add a third-party provider** to open the provider
settings and select a preset or enter a custom endpoint and model. V-Scheduler
only lists models available to your VOS account. Open **VOS Guide and API**
from the same menu to read this guide inside zcode.

Choose **Follow VOS** or a fixed language in **Settings → General → Language**.
Projects use the VOS storage selected when the app was installed. The project
menu lets you remove project data. Review the selected scope before confirming.

If the startup screen says loading is taking longer than expected, choose
**Reload** or reopen zcode from the VOS App Drawer. On a remote connection, leave
the zcode tab open while the browser loads the workspace. The session and
workspace APIs below use the same routes and request fields.

### Model thinking controls

Choose a V-Scheduler model and check the controls in its model menu. Ollama models with a switch offer only On and Off. Models without a declared thinking control have no adjustable depth. vLLM and online model settings follow the endpoint and model declaration. Chat Completions uses reasoning_effort and Responses uses reasoning.effort.

## Plugins and VOS apps

Open **Plugin Marketplace** from the workspace sidebar. PDF, Word, spreadsheets,
and presentations use the bundled document plugins. Excalidraw and the Craft
editors install through the marketplace and run inside zcode. PhotoCraft's
marketplace editor and the separate VOS PhotoCraft storage integration have
independent configuration.

Jupyter requires a reachable Jupyter Server and a Python kernel to run cells.
Typst Workbench needs the Typst executable in its runtime. The published KiCad
plugin targets macOS KiCad 10. Zotero expects a local Zotero application.
GitHub and GitLab skills require their respective CLI and service authorization.
Publishing through the ZCode Sites plugin uses the ZCode Sites service.

Type `@` in the conversation input and choose a name under **HybRAG knowledge
bases**. Type a question after the reference and send. zcode searches the selected
bases under your VOS account before sending the question to the conversation
model. Use the cited document titles to check the answer. If the lookup fails,
the question stays in the draft. Check that HybRAG is available and that your
account can read the selected bases, then try again. **VOS apps** in the same
menu inserts a skill reference for V-Office, AI Album, Image Studio, PhotoCraft,
V-Voice, or Gitea/GARM. Enter what you want the app to do after the reference.

From a conversation, ask zcode to list My Documents in V-Office, search a named
HybRAG knowledge base, list Image Studio models, browse AI Album, or list
PhotoCraft storage volumes. These integrations use the current VOS account and
require the corresponding app to be installed and available to that account.
For MCP tools, open **Settings → MCP Servers**, then choose **User** in the scope
menu to find **vos-mcphub**. The entry connects
to the MCPHub installed on this VOS and uses the tools your account can access.

Choose **Manage bots** to pair a channel and select the workspaces a bot
may use. ZCode renews the account’s VOS authorization for V-Scheduler models
and OCR in the background, including after the web page closes. After an app
restart or authorization revocation, reopen ZCode in VOS with the bot owner’s
account. The paired chat can still be used after reauthorization.

## API

The VOS entry point is `/app/com.ictrek.zcode/`. The browser obtains an
application access token with the VOS iframe OAuth2 bridge and submits JSON to
`POST /_vos/session` relative to that entry. The body takes `access_token`
(required nonempty string), `refresh_token` (optional nonempty OAuth token for
background model access, held in gateway memory), and `expires_in` (optional seconds, clamped to
1–900, default 900). Success returns `same` (whether the browser kept the same
session) and `expires_in`, and sets an HttpOnly session cookie. Requests
require a same-origin Origin. HTTP 400 indicates an invalid request, 401 failed
authentication, 403 an invalid Origin or content type, 413 a request larger
than 16 KiB, and 503 a temporarily unavailable VOS or application runtime.
Errors return `{"error":"error_identifier"}`. Reopen the app from VOS to
restore authentication.

`GET /api/server-info` and `WebSocket /ws` are used by the ZCode Web client,
relative to the app entry. Both require the session cookie. WebSocket also
requires a same-origin Origin. `GET /_vos/health` returns `{"status":"ok"}`
without authentication. The V-Scheduler model proxy and V-Office skill use an
internal account runtime credential. The gateway applies the active VOS
account's permissions. Third-party providers use the existing ZCode settings.


`DELETE /_vos/session` at the same base ends the current browser session, closes its WebSockets and clears the cookie. Send a same-origin `Origin` and the cookie when present. The endpoint takes no body. It returns HTTP 204 even when the session has already expired, or HTTP 403 with `{"error":"invalid_origin_or_content_type"}` for a foreign or missing Origin. Changing accounts or signing out in VOS triggers this operation. Projects, provider configuration and bot data belong to the VOS account that created them.

## VOS operations console

From **Model connections → VOS operations**, a VOS system administrator chooses **Authorize diagnostics**. Review app status, logs, port ownership, compute-node diagnostics and deployment issues. Preview a repair, review the target and confirm within 60 seconds. Select **End diagnostics** or close the panel to revoke access.

The browser API is relative to `/app/com.ictrek.zcode/_vos/ops`. Requests require the zcode VOS session cookie and `X-VH-Ops: 1`. After authorization send `X-VH-Ops-Grant` with each request. POST requires a matching Origin and `Content-Type: application/json`.

| Method and path | Input and output |
|---|---|
| POST /authorize | Body `{}`. Returns opaque string `grant` and `expiresIn: 900` seconds. Replaces the previous grant for the same session. |
| POST /close | Body `{}`. Revokes the grant and its pending preview. Returns `closed: true`. |
| GET /inventory | No parameters. Returns arrays `apps`, `containers`, `publishedPorts`, `unusedImages` and `unreferencedTaggedImages`. Arrays can be empty. |
| GET /status | Required query `id` is the app ID, at most 128 characters, starting with a letter or number and optionally containing dots, underscores and hyphens thereafter. Returns `appId`, `version`, `state`, `lastError` and `workflow`. |
| GET /logs | Required query `id` is the full 64-character lowercase hexadecimal container ID. Optional `since` and `until` (RFC 3339 timestamps or relative spans such as `30m`), `after` (an RFC 3339 cursor: pass the previous response's `next` to receive only later records when polling; mutually exclusive with `since`), `pattern` (a case-insensitive regular expression of at most 200 characters) and `context` (0–50 records returned around each match). The time window and cursor are passed to Docker as `since`/`until` unix epoch seconds with one second of slack (this deployment's daemon rejects RFC 3339 there); `pattern` and `context` are filtered by the gateway per record. A record starts with a timestamp, and multi-line output such as stack traces folds into one record. Returns `id`, the reassembled `text`, plus `scanned`, `returned`, `first`, `last`, `next` (the cursor for the next poll; it stays put when no later record exists) and boolean `truncated`; beyond 300 records the earliest batch is returned with `truncated` set. With any filter or cursor the Docker-side scan window widens from 150 to 1000 lines. |
| GET /app-logs | Required query `appId` is the application ID; other parameters follow /logs. Returns one timeline merging every container in that application's compose stack, interleaved by timestamp, with each record prefixed by its container name. Returns `appId`, `containers` (container names), the merged `text`, plus `scanned`, `returned`, `first`, `last`, `next` and boolean `truncated` with the /logs semantics. An application outside the inventory or a stack without visible containers returns 404. |
| GET /diagnose | Required query `id` is the full container ID. Returns `id`, `name`, `image`, `stack`, `state` and `logs`. `state` carries `status`, `running`, `restarting`, `oomKilled`, `exitCode`, `error`, `startedAt`, `finishedAt`, `restartCount` and `health` (`status`, `failingStreak` and at most three `recent` entries with `start`, `end`, `exitCode`, `output`); `health` is null when the container has no health check. `logs` carries `scanned`, `first`, `last` and collapsed `errors` (each with `count`, `first`, `last`, `sample`, at most 40 entries). An invisible container returns 404; missing Docker metadata returns 409 `target-changed`. |
| POST /preview | Required strings `action` and `id`. Actions are `restart` (app ID), `remove-container` (full container ID) , `stop-container` (full container ID), and `remove-image` (`sha256:` followed by 64 lowercase hex characters). Returns opaque `confirmation`, `expiresIn: 60` seconds, `action`, `targetId` and the matching inventory record as `target`. A new preview replaces the previous one. |
| POST /execute | Required strings `confirmation` and `targetId`. After checking the preview, send its confirmation and the complete target ID. Returns `action`, `id` and `taskId` (the VOS restart task ID, or null for cleanup). Check application status for restart progress. Confirmation is single-use. Check status and preview again after a failed attempt. |

Node and deployment diagnostics use `GET /nodes`, `/nodes/apps`, `/nodes/diagnose`, `/backends`, `/backend-diagnose`, `/backend-logs`, `/deployments`, and `/issues`. In `/preview`, node, backend and deployment operations use their corresponding inventory IDs. Actions also include `node-rescan`, `node-drain`, `node-undrain`, `node-revoke`, `backend-start`, `backend-stop`, `deployment-start`, and `deployment-stop`. The browser verifies the VOS administrator role on each call and checks the target again on execution. HTTP 401 indicates sign-in is required, 403 indicates the role or grant does not permit the request, and 409 indicates a stale target or confirmation.

### Connect AI Album

Open **Model connections → Connect AI Album**. If automatic authorization is
unavailable or has upload-only access, create a key in your AI Album account
settings and choose **Verify and save** in zcode. Use `user.read`, `album.read`
and `asset.read` for account verification, albums and search. Add
`asset.download` only if the task needs original files. Remove the saved key
from the same dialog to resume automatic authorization. This removes the zcode
copy. Revoke the key in AI Album to invalidate it there.

At `/app/com.ictrek.zcode/_vos/album-connection`, send the active VOS session
cookie and `X-ZCode-VOS: 1`. GET reports `{"manual":false}` or
`{"manual":true}` for your account. POST requires the same-origin `Origin`,
`Content-Type: application/json` and `{"apiKey":"<your-album-api-key>"}`. The
trimmed key must be 16–256 letters, digits, underscores or hyphens. zcode
verifies it using `GET /users/me` and returns `{"manual":true}`. DELETE takes
no body, requires the same-origin `Origin`, and returns `{"manual":false}`
even if no key was stored. Responses never contain the key. Errors are JSON
`{"error":"<code>"}`. This connection reports 400 `invalid_album_key` for an
invalid field or body, 401 `vos_session_required` for an expired or absent
session, 403 `invalid_origin_or_content_type` for missing browser headers or
403 `album_key_rejected` if AI Album denies verification, 405
`method_not_allowed` for other methods and 502 `album_unavailable` if the
album service cannot validate the key. If the automatic exchange cannot reach
the route on an older installation, the skill returns 503
`album_exchange_unavailable`. 401 `album_identity_unavailable` indicates no
usable authorization and 409 `album_account_conflict` indicates an account
link conflict in AI Album.

### Diagnose or propose a repair in a conversation

Open an existing conversation. In the composer permission menu choose
**VOS operations → Authorize this conversation** as a VOS system administrator.
**Model connections → VOS operations** also provides the conversation panel.
For a new draft, send the first message to start the conversation before
authorizing diagnostics. Both entries use the same conversation operations API.
Ask the agent to diagnose an application or machine. To review a repair, reopen the
same panel, check its operation and target, then choose **Confirm repair** or
**Reject**. Conversation access lasts 15 minutes, is tied to the current
browser sign-in and can be ended from this panel. Administrators can also
choose **Authorize local application containers** inside that grant. This
adds local VOS application container inventory, logs, and diagnosis. The
agent can propose `host-start`, `host-stop`, `host-restart`, and `host-remove`
using the full 64-character container ID, subject to eligibility. The panel
uses GET and POST `host-mode` with the same `sessionId` and browser headers.
GET reports `available` and `enabled`; POST takes boolean `enabled` and
returns both flags. Access ends with the conversation grant. Container changes
use the same proposal and confirmation process.

The browser uses `/app/com.ictrek.zcode/_vos/ops/`, its VOS session cookie,
and `X-VH-Ops: 1`. All conversation actions require `sessionId` (the current
zcode task ID, 1–128 letters, digits, underscores or hyphens). For POST, also
send a same-origin `Origin` and `Content-Type: application/json`.
`GET conversation` returns `{"enabled":true}` or `{"enabled":false}`.
`POST conversation` takes the required boolean `enabled` and returns its
new value. `GET proposal` returns `{"proposal":null}` or an object with
`action`, `confirmation`, and either `targetId` plus its target record or
`targetIds` plus the corresponding target records. Confirm with
`POST confirm-proposal`, sending `confirmation`, `approved` (boolean) and
the matching target ID or ordered target IDs when approving. Repairs expire
after two minutes and each confirmation is single-use. A rejected proposal
returns `{"cancelled":true}`. An accepted repair returns the action and ID,
with a task ID or state if provided by the service. The agent can read
diagnostics and propose supported repairs. Only the browser can confirm one.

On 401 `sign-in-required`, reopen zcode from VOS. On 403 `forbidden`, check
the VOS administrator role, task and grant. On 409 `another-browser-authorized`
return to the originating browser. On 409 `confirmation-unavailable` or
`target-changed`, refresh diagnostics and request a fresh proposal.
400 `invalid-body`, `invalid-target` or `confirmation-mismatch` indicates
an invalid payload or changed target selection. 429 `too-many-grants` means
the grant or proposal limit has been reached. 502 `upstream-unavailable`
indicates a service failure. VOS or V-Scheduler can also reject the requested
repair after rechecking eligibility.

### Gitea Actions and GARM

Open **Model connections → Gitea and GARM**. Choose a Gitea repository to see
its latest 20 Actions runs. The repository picker shows 50 entries per page.
Switch GARM between **Runner pools**, **Instances**, and **Jobs**. Compare
queued jobs with runner status and the labels configured in Gitea and GARM.
GARM diagnostics require a VOS system administrator. For repository work,
enable **vos-gitea** in **Settings → MCP Servers** under **User**. In an open
conversation, ask zcode to read a repository or diagnose an Actions run.
An explicitly requested workflow dispatch or retry uses the current Gitea
account and the permissions of that repository. Use the GARM app to manage
runner pool settings.

The panel uses GET requests under `/app/com.ictrek.zcode/_vos/ci/`. Send the
current zcode VOS cookie and `X-ZCode-VOS: 1` from the same origin. The
prefix `gitea/api/v1/` accepts `user`, `user/repos` and
`repos/<owner>/<repo>` followed by no suffix or one of
`/actions/workflows`, `/actions/workflows/<workflow>`, `/actions/runs`,
`/actions/runs/<run-id>`, `/actions/runs/<run-id>/jobs`, and
`/actions/runners`. IDs are decimal for runs. Repo, owner and workflow
names are 1–128 letters, digits, hyphens, underscores and dots and cannot
start with a dot. The VOS gateway supplies Gitea authorization. Lists and
queries use the corresponding Gitea API schema. For example,
`gitea/api/v1/user/repos?page=1&limit=50` returns the repositories visible
to this account and `.../actions/runs?limit=20` returns `workflow_runs`.
The Gitea MCP endpoint supports Streamable HTTP and inherits permissions
for repository, file, branch, pull request and issue tools from Gitea.

The prefix `garm/api/v1/` accepts `controller`, `pools`,
`pools/<id>`, `pools/<id>/instances`, `instances`, `instances/<name>`,
`jobs`, and `repositories`. It exchanges the current VOS access token
for an app-scoped JWT, and only returns diagnostic fields. Lists return
`items` and `truncated`; at most the first 100 results are returned. Pool
fields cover ID, names, provider, enabled state, image, architecture,
minimum idle and maximum runners, and tags. Instances include name, pool,
provider and runner states, architecture and timestamps. Jobs include
run ID, job name, status, conclusion, repository and runner. Controller and
repository endpoints return non-credential configuration and identity
fields. Unknown input routes or a prohibited method return 404 or 405.
401 `vos_session_required` means the zcode session expired, 403
`invalid_origin_or_content_type` means the browser scope check failed,
and 502 `ci_unavailable` means the service cannot be reached. Upstream
role failures and missing resources keep their HTTP status with
`garm_identity_unavailable`, `garm_diagnostics_failed`, or
`gitea_diagnostics_failed`.

### Reimbursement and V-Lens

Open ZCode and select the project that should hold the report. Type `@reimbursement` in the composer and select the reimbursement skill. Attach invoices and supporting documents and enter the applicant, department, and category. Enter an advance if applicable. The default is zero. In a bound Weixin private chat, start with `/reimburse`, send the originals in that chat, then say “All files sent.” Review the counts, amounts, expense subjects, and unresolved information. Reply “Confirm export” to generate the company XLSX and a ZIP with this report's originals. Download from the web conversation or project file tree, or from the file cards in Weixin. The template supports 20 expense rows and retains blank approval fields. For online editing, ask ZCode to upload a copy to V-Office.

The current conversation model reads invoices by default. For a PDF, ZCode tries the text layer and embedded railway-ticket XML. Image invoices and scans require a model that can read images. You can explicitly request local OCR with access to V-Lens 0.1.19 or later. Supporting documents are kept as supplied. Correct fields flagged as missing, and continue in the existing report if the file is already there.

#### Reimbursement command interface

From the project root, run `python3 /usr/local/lib/zcode/vos-skills/reimbursement/scripts/reimbursement.py <command>`. Commands include `status`, `config`, `init`, `text`, `extract`, `add`, `subjects`, `update`, `list`, `show`, `fill`, and `discard`. Run `<command> --help` for arguments. Save the report ID returned by `init` and use `--app <ID>` in later calls. For example, `fill --app <ID> --review <review>` returns `ok: true`, the report ID, file path, and validation results. Workflow errors return `ok: false`, `code`, and `errors` with exit code 2. Commands run inside the current VOS account's isolated project. The `discard` command archives the report and preserves its source files.

| Command | Input and result |
| --- | --- |
| `status` | Takes no arguments. Returns account recognition settings as `config`, its `config_path`, the effective `recognition` mode and project reports as `apps`. Each report includes its ID, state, applicant, category, counts of materials and rows, pending fields and update time. States are `collecting`, `needs_review` and `filled`. |
| `text <PDF>` | Returns the `file` name, total character count `chars` and first 4,000 characters of `text`. For empty text, try `extract`. |
| `extract <PDF>` | Returns `fields`. If the railway XML is unavailable, returns `no-embedded-xml`. Render the PDF or supply fields manually. |
| `add <file> --fields '<JSON>'` | Also accepts `--fields-file <path>`. Required are `invoice_number` (8 or 20 digits), `issue_date` (for example, `2026-12-01`) and `total_with_tax` (decimal yuan). Optional fields are `invoice_type`, `seller_name`, `item_name`, `amount`, `tax_amount` and `is_red` (boolean). Returns the report ID `app`, material ID `material` and row count `rows`. A repeat in the same report returns `duplicate: true`. A file in another report returns `duplicate-in-other-app`. Correct missing, invalid or inconsistent fields as indicated. Use `--kind attachment` to store a supporting document. |
| `subjects` | Returns `subjects`, an array of expense categories allowed by the template. |
| `fill --app <ID> --review <review> [--package]` | Run after confirmation. The default writes the XLSX only. Use `--package` to include it with this report’s originals in a ZIP and return `path` and `zip_path`. Missing originals produce `package-material-missing`. Storage failures produce `package-failed`. Correct the issue and retry in the same report. |
| `discard --app <ID>` | Run after confirming that the report should be voided. Returns `discarded` (the report ID) and `archive` (the archive path). |

V-Scheduler uses the candidates configured under **Auto routing → Inference capability → OCR** when a request uses `model=auto`. Select multiple concrete OCR models, or select only `v-lens-auto` to let V-Lens choose a model and escalate when OCR quality requires it. V-Scheduler 0.0.177 and V-Lens 0.1.21 or later support automatic registration of `v-lens-auto`. Requesting that ID directly uses the V-Lens cascade without editing the Scheduler Auto candidates. In V-Lens invoice details, **Auto (local) → Reprocess** runs V-Lens Auto from the app. Set the conversation model independently.

`config --recognition scheduler --scheduler-model auto` saves the account preference. `ocr <file> [--page N] [--model <ID>]` also works for a one-off call. It accepts PNG, JPEG and WebP, and renders page 1 of a PDF by default. The result contains `ok`, the selected `model`, a nullable `decision_id` and recognized `text`. Review the fields and use `add --fields`. Prefill clear expense subjects and consolidate questions for ambiguous rows. Different copies of the same 20-digit electronic invoice create one row per report. Check received files, invoice rows and attachments separately before delivery.

Scheduler OCR uses the internal account capability on `POST /v1/ocr` and forwards current VOS permissions. The multipart input is `model` and a single `image`. Images may be up to 10 MiB, with a 12 MiB request cap. Missing sessions return 401, unavailable routes 404, missing lengths 411, oversized requests 413, and incompatible content types 415. Upstream failures retain their HTTP status. Use the CLI error to check the source file, account access, or configured OCR candidates.

The commands use the existing VOS browser HTTP and WebSocket contracts. Local OCR calls V-Lens invoice extraction via the account gateway. The multipart request contains a `file` and optional `model` (default `auto`). The file limit is 10 MiB, and the request requires a length of at most 12 MiB including the multipart envelope. Extraction returns fields without creating a V-Lens invoice record.

When a reimbursement turn completes in a bound Weixin direct chat, ZCode can send the linked XLSX and ZIP from the same report’s `out/` directory as file messages. Up to two files can be sent, each up to 10 MiB. Open the cards in Weixin to download. If delivery fails, open the files in the same ZCode project. The transfer uses the existing chat authorization and adds no public download API.

Review the policy notices for expense subjects and limits before confirming. Lodging, travel meals, overtime transportation and overtime meals use the confirmed number of person-days or meals. Split bills for the same period can be checked together. The workflow flags amounts requiring review and preserves the actual amounts. V-Office can preview workbook totals, settlement and subject summaries. Spare worksheet tabs are hidden.

Keep the current report ID throughout the conversation. After sending “All files sent,” check the preview and send “Confirm export” as a separate message. Review again after changing the amount, subject or source files. The same 20-digit electronic invoice is accepted only once across registered projects, including when its image or PDF changes. Ask the assistant to list the current account’s reimbursement ledger. To include an older project, open it and run reimbursement `status` once. If a WeChat file exceeds 10 MiB, open the app with the original VOS account and download it from the conversation or project files.

`preview --app <ID>` validates the report and returns `app`, `review` and a `receipt` with `totals` and `warnings`. After confirmation, run `fill --app <ID> --review <review> [--package]`. A missing report ID returns `app-required`. A missing or stale preview returns `review-required`. If the PDF page count cannot be read, the command returns `pdf-page-count-unavailable`. Verify the count and run `update --app <ID> --header pages=<total>`. The `ledger` command returns `items` with report ID, project path, state, update time and export records for registered projects under the current VOS account. An unreadable ledger returns `ledger-unavailable`. The existing browser HTTP and WebSocket contracts remain compatible.

### Additional bot channels

In **Manage bots**, choose a channel, save its credentials or scan its
device QR code, and follow the message binding prompt. The nine platforms
are WeChat, Feishu/Lark, Telegram, Discord, Slack, DingTalk, QQ, WeCom, and
WhatsApp. Feishu and Lark appear as separate choices because they use
different service regions.

| Channel | Setup |
| --- | --- |
| Discord | Paste the bot token, enable Message Content Intent and invite the bot to the desired server. |
| Slack | Turn on Socket Mode, subscribe to `message.im` and `app_mention`, and grant the bot `chat:write`. Paste the `xoxb-` bot token and `xapp-` app token separated by a space. |
| DingTalk | Enable bot Stream Mode. Paste the Client ID and Client Secret separated by a space. |
| QQ | Enable WebSocket events. Paste the App ID and App Secret separated by a space. |
| WeCom | Enable the smart bot's long-connection mode. Paste the Bot ID and Secret separated by a space. |
| WhatsApp | Scan the QR code from **Linked Devices** and pair in a private chat. To revoke the device on WhatsApp, remove it from **Linked Devices**. |

The channels use outgoing connections. Bot secrets and WhatsApp device state
belong to the VOS account that created them. The new transports handle text;
media, cards and delivery conventions vary by channel. Bot settings expose
connection status and, when applicable, the current device-link QR code. Bot
configuration and binding use existing authenticated host RPCs; the new
transports expose no inbound public webhook.

### Dictation and audio transcription through V-Scheduler

Open zcode inside VOS over HTTPS and allow the browser to use the microphone.
Use **Speech recognition model** beside the composer microphone to choose an
authorized transcription model from V-Scheduler. V-Voice, third-party and
offline ASR upstreams can all appear if they expose `audio/transcriptions`.
**Automatic** prefers SenseVoice if present, otherwise the first available
model. Click the microphone to record and click again to stop. The result
appears in the draft. If a selected model is no longer available, choose
another model and make a new recording. If microphone access is unavailable,
attach an audio file and ask zcode to transcribe it. For a particular V-Voice
compute placement, specify that placement when asking zcode to transcribe a file.

Dictation reuses authenticated host RPC channel `voice-input`. VOS
`listModels()` takes no arguments and returns an array of objects with string
`id` and `name`. An empty array means no authorized transcription models.
The menu shows a loading failure if the catalog request fails. `start`
takes `attemptId` (identifier), `language` (`zh-CN` or `en-US`), and optional
`modelId` (an exact catalog ID). Omit `modelId` for automatic selection.
An unknown or revoked ID returns `unavailable` when transcription starts.
A new
attempt releases the previous recording. `sendAudio` takes the same ID
and `chunk` (binary, 16 kHz, mono PCM16 little-endian, at most 120 seconds
of cumulative recording). Empty and odd-length chunks are ignored.
`finish` takes the same ID and queues transcription. `cancel` takes the
same ID and aborts pending transcription. Unknown or obsolete IDs do not
affect another attempt. Events `started`, `completed` (string `text`),
and `error` include `attemptId`. Error codes are `network`, `unauthorized`,
`rate_limited`, `unavailable`, `upstream_timeout`,
`audio_limit_exceeded`, `audio_too_short` and `failed`.
The VOS implementation returns one final result, without partial events.

The account runtime exposes GET `/v1/audio/models`, returning
`data` records with `id` and `name`, and GET `/v1/audio/placements`,
returning `items` with `deployment_id`, `executor_id`, `node_id`, and
`model_id`. Empty arrays mean there is no available model or placement.
POST `/v1/audio/transcriptions` accepts multipart `file`, `model`,
optional `language` and `response_format=json`, and returns `text`.
POST `/v1/audio/compute/transcriptions` accepts multipart `file`,
`deployment_id`, and `executor_id`. Its response includes the execution
placement and `transcription.text`. The bundled skill checks the exact
placement before requesting inference and again after receiving the
response. These endpoints are internal and require a tenant runtime
credential and an active VOS session. Multipart is required (415
`voice_multipart_required`), with a positive request length (411
`content_length_required`) no greater than 12 MiB (413
`voice_audio_too_large`). The skill accepts files up to 10 MiB. Check
V-Scheduler and the selected upstream on discovery and inference failures.


### HybRAG composer API

Both endpoints are under `/app/com.ictrek.zcode/_vos/hybrag/`. Send the
same-origin VOS session cookie and `X-ZCode-VOS: 1`. `GET knowledge-bases`
takes no parameters and returns JSON `{"data":[{"id":"…","name":"…"}]}` for the
current account. The list may be empty. `POST search` also requires the same-origin
`Origin` header and `Content-Type: application/json`. Send
`{"ids":["<knowledge-base-id>"],"query":"<question>"}`. Supply one to five IDs
from the list. IDs allow 1–128 ASCII letters, digits, underscores or hyphens.
Duplicate IDs count toward the request limit and are searched once. The
trimmed query must contain 1–4,000 UTF-16 code units. The body limit is 16 KiB.
The JSON response is `{"data":[{"title":"…","content":"…"}]}` with up to six
matches. A title may be empty. Titles and excerpts are capped at 200 and 1,000
UTF-16 code units. No matches returns an empty array. Retrieval is read-only.
The VOS app shortcuts use their existing skill APIs.

On error, JSON contains a string `error`. HTTP 400 `invalid_hybrag_query`
covers invalid search input or an oversized body. HTTP 401
`vos_session_required` or `hybrag_identity_unavailable` means reopen zcode
from VOS. HTTP 403 `invalid_origin_or_content_type` means check request
headers. HTTP 405 `method_not_allowed` means check the method.
`hybrag_request_failed` may return 401, 403, 404 or 429 from HybRAG. Check sign-in,
access or service availability, or retry later for 429. HTTP 502
`hybrag_request_failed` or `hybrag_unavailable` indicates an unexpected response
or unavailable upstream. The gateway allows up to 30 seconds for the
knowledge-base list and 60 seconds for a search, plus up to 25 seconds to
exchange the VOS identity. The composer waits up to 90 seconds for a search.
Responses include `Cache-Control: no-store`.

## Mail

Sign in to VOS and click Mail in the left sidebar. Add your full address to read, search, compose and manage accounts. An ictrek.com address selects Alibaba enterprise IMAP at imap.qiye.aliyun.com:993 and SMTP at smtp.qiye.aliyun.com:465 over TLS. Check client access and your app password if sign-in fails. Enter credentials only in Mail. The window follows the host language in Chinese and English. Return to chat and ask “Find today’s quotes and draft a reply without sending.” Open Mail when prompted and review the revisions, recipients and body before approval. Each VOS user has isolated mail storage. Desktop accounts are not copied to VOS.

### Mail interface

See Appearance in Mail settings. The web client posts application/json to POST /app/com.ictrek.zcode/_vos/mail/rpc under this app with the active session cookie and same-origin Origin. Limit the body to 1 MiB. Supply a name string and an optional positional args array (default []). For example {"name":"accounts:list"} returns {"value":[]} or the current accounts. GET /app/com.ictrek.zcode/_vos/mail/status returns phase (null when inactive, otherwise writing, review, approval, credentials, sending, sent, cancelled or failed). These routes are internal. The chat skill calls protected internal POST /openmail using action instead of name. Use help to list operations. draft:update replaces the full preview and returns draftId. draft:send needs the current ID and approval in Mail. Pending approvals expire after 180 seconds. Errors carry error. For 400 check arguments or draft ID, 401 sign in again, 403 check origin, 405 check the method, 413 reduce the body and 502 check connectivity. Check Sent before retrying an uncertain delivery.
