# ZCode on VOS

The VOS entry point is `/app/com.ictrek.zcode/`. VOS signs the browser in via the
iframe OAuth2 bridge. The gateway verifies the token with VOS and uses the verified
subject to select the workspace process. Each account has a separate OS identity,
workspace, settings and plugin state under `VOS_APP_STORAGE_PATH`. Restart and
upgrade reuse that storage. Project removal is explicit and applies only to the
signed-in user's project.

```mermaid
sequenceDiagram
    participant Browser
    participant VOS
    participant Gateway
    participant ZCode
    participant Scheduler as V-Scheduler
    Browser->>Gateway: Load the web page and precompressed scripts and styles
    VOS-->>Browser: Install the OAuth bridge after iframe load
    Browser->>VOS: Authorize with PKCE
    VOS-->>Browser: Application access token
    Browser->>Gateway: Exchange for browser session
    Gateway->>VOS: Verify identity
    Gateway->>ZCode: Start or reuse isolated account runtime
    ZCode->>Gateway: Discover models or run inference
    Gateway->>Scheduler: Forward with the same user's VOS token
```

The browser owns startup status. The initial HTML shows the loading state before
the web bundle runs. If the VOS bridge is not already available, the browser starts
its bounded bridge wait after the document load event, when VOS can inject it. A
slow first load exposes a reload action while startup can still complete. A sign-in
failure remains recoverable using the existing reload action. The gateway serves
precompressed scripts and styles when the browser accepts gzip and serves the
original files otherwise. Session and workspace APIs keep their existing contract.

Verify the VOS iframe with an uncached asset delayed for at least six seconds.
The loading status must remain visible and authorization must start after VOS
injects the bridge. Also exercise an absent bridge, reload, and gzip and identity
requests for the same asset on both release profiles.

The gateway owns the browser session and VOS credential. The ZCode runtime owns
projects, tasks and providers. It receives an inference-only local capability;
the VOS token stays out of settings, plugin environments and tools. Scheduler model
IDs are the qualified IDs from the account's catalog. Existing custom providers
remain available. Official login remains optional for features that use official
services.

The Scheduler catalog owns the thinking controls of imported Ollama models.
The VOS gateway forwards the declared OpenAI-style levels, and provider
synchronization refreshes the model's existing option spec without changing
its other settings. A boolean declaration shows only On and Off. An Ollama
model without a supported declaration has no configurable thinking depth.
For other backends, models without a compatible declaration keep their existing
provider defaults. Both Chat Completions and Responses use the declared wire
values, in their respective request fields.


The language setting defaults to Follow VOS, using the initial bridge locale and
subsequent locale events. Users can choose a fixed ZCode language. Explicit
language choices are saved by ZCode's settings service.

Release acceptance covers both Linux architectures, two VOS accounts with
different model access, actual conversation using the selected model, adding a
custom provider, live locale switching and fixed language, project persistence and
cleanup, bundled plugin readiness, an Office plugin installation and operation,
and a VOS app skill call. Release tags follow `4.2.0-vos.01`, increment through
`.99`, and reset to `.01` for a different upstream version. GitHub Actions packages
the two images selected from the canonical Feishu release table.

The VOS account menu opens the existing ZCode IM configuration. Feishu, Lark,
Telegram and Weixin use their upstream outbound transports and existing bind
and workspace permissions. They do not need an inbound webhook on VOS.
Provider credentials and bot state remain in the tenant data directory.
VOS authorizes Scheduler models as the account that owns the bot. After the
owner opens ZCode, the account gateway can renew that OAuth authorization
on demand for Scheduler model listing, inference and OCR when the page is
closed. Renewals for the same account share one exchange. The gateway verifies
the renewed identity, keeps rotating credentials in memory and drops them
on sign-out or account change. Reopen ZCode after a restart or revoked grant.
Browser cookies, operations grants and other VOS app routes retain their
existing session rules. Third-party models use their configured credentials.

## Plugin and service integration

Open the VOS guide and model-connection actions from the account menu inside
zcode. Plugins from the marketplace use the normal zcode plugin installation
path. VOS service skills use the account gateway for V-Office, HybRAG, Image
Studio, AI Album and PhotoCraft. The app creates one MCPHub Streamable HTTP
entry per account. Its capability credential and any downstream credential
exchange stay within the account runtime. The HTTP session and WebSocket
contracts remain the same.

### Reimbursement

The bundled `reimbursement` skill runs in the current ZCode project. Its CLI
owns the reports under `reimbursements/` and reuses existing report manifests
and account recognition settings. In the composer, typing `@报销` or
`@reimbursement` offers the enabled reimbursement skill. Selecting it
inserts the existing canonical skill mention. In a bound VOS Weixin private
chat, `/报销` (also `/reimburse`) opens or resumes the same workflow in
the current task and accepts the key information after the command.

Users provide the applicant, department, category, and source files. An
explicit advance is optional and defaults to zero. When the upload is
complete, show the intake count, invoice rows, supporting documents,
suggested expense subjects, total, and unresolved questions together.
Only export after the user reviews the summary and confirms. Use
`fill --package` to produce the company XLSX and a ZIP of that workbook and
the current report's source files. The CLI keeps the report lock through
packaging and only publishes the export record after both artifacts exist.
Existing callers of `fill` still get the workbook alone. Keep approvals and
signatures blank. V-Office editing is available on request.

```text
@ report skill or Weixin /报销 → current project report → review → XLSX + originals ZIP
                                       └── account gateway → configured OCR
```

The model reads invoices by default. For PDF invoices, try the text layer and
then the embedded railway XML before rendering. The user's local OCR choice
uses the same V-Lens account gateway. Reject missing or inconsistent invoice
fields and duplicate files in active reports in the same project. Archive a
report only on the user's request. The reimbursement CLI is the automation
entry point. The existing VOS HTTP and WebSocket contracts stay unchanged.

The project account can also choose Scheduler OCR. Route single-page image
requests through the authenticated account gateway to V-Scheduler
`POST /v1/ocr`. The CLI returns the recognized text and actual model, then
the agent supplies reviewed invoice fields to the existing `add` command.
The account's Scheduler OCR model defaults to `auto` independently of the
V-Lens OCR model and conversation model. Route decisions follow the
administrator's V-Scheduler OCR candidates. Keep the browser gateway
and report storage contracts unchanged.

Acceptance covers a synthetic invoice plus an attachment, rejection of
inconsistent fields and cross-report duplicates, archive and re-add, and
export with the form sheet active and the original formulas preserved apart
from the static uppercase amount. Also cover the `@报销` mention, the Weixin
short command with user details and attachments, confirmation before export,
and byte-for-byte preservation of the source files in the ZIP.

In a VOS Weixin private chat, a completed reimbursement turn can deliver up
to two linked XLSX or ZIP files, each at most 10 MiB, as native file messages.
Only outputs from the completed report in the authorized local workspace are
eligible. Delivery reuses the bound Weixin recipient and conversation token.
Workspace links still work from ZCode. No public download API is added.

## VOS references in the composer

The VOS composer adds **HybRAG knowledge bases** and **VOS apps** to the
existing `@` picker. The picker owns its transient list. It gets knowledge
base names and IDs from the current browser session and reloads them when
reopened. Typing filters the list locally. The editor stores the selected ID
with the display label. The other app entries insert explicit bundled skill
references for V-Office, AI Album, Image Studio, PhotoCraft, V-Voice, and
Gitea/GARM. Those entries use the corresponding app's existing access rules
and require that app to be available on VOS.

```mermaid
sequenceDiagram
    participant Editor
    participant Gateway as VOS gateway
    participant HybRAG
    participant Conversation
    Editor->>Gateway: Open picker using session cookie
    Gateway->>HybRAG: List with current VOS identity
    HybRAG-->>Editor: Visible IDs and labels via gateway
    Editor->>Editor: Save selected ID in draft
    Editor->>Gateway: Submit question and selected IDs
    Gateway->>HybRAG: Retrieve under same identity
    HybRAG-->>Editor: Bounded evidence via gateway
    Editor->>Conversation: Send draft with evidence using existing admission
```

Retrieval runs only when sending an explicitly referenced knowledge base.
A failed lookup keeps the draft available for retry. A lookup finishing after
a change of draft scope is discarded. An empty result can be
sent and must be identified as empty. Evidence is delimited data and existing
model/provider selection still applies. The gateway gives HybRAG up to 60 seconds for retrieval. The composer allows
up to 90 seconds to cover the request and VOS identity exchange. Gateway
identity is authoritative for both calls. The frontend never stores an upstream credential. The browser
acceptance covers filtering by name, two accounts with different catalogs,
keyboard selection, citations, permission revocation, missing HybRAG, and an
ordinary message with no knowledge-base reference. Other VOS entries keep
the existing skill flow and tool permissions.

## Desktop host certificate renewal

Electron Main can enroll a device-specific VOS TLS root only from a chain
verified against the saved leaf fingerprint. For the same account, a renewed
server certificate must be signed directly by that root, valid now and cover
the target address, including after LAN relocation. Never learn trust from
discovery. A different root requires manual verification and a fresh password
in the host editor. Cancellation or failed login preserves the saved record.
Exercise renewal, wrong address, unrelated root and failed enrollment before release.

### Desktop sidebar account

The desktop host editor verifies a replacement username and password before changing the saved record. Each sidebar page uses a temporary session scoped to that opening. The main process signs in to the verified host. Only its web session tokens go to the same-origin VOS login page. Check the returned identity before showing the dashboard. On account change, discard the old page and API session and reopen the same host. Failed validation leaves the saved account intact. The gateway and public API are unchanged.
