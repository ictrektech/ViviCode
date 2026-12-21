# zcode on VOS

从 VOS 应用抽屉打开 zcode，应用使用当前 VOS 账户。在「模型连接」
菜单选择「选择 V-Scheduler 模型」打开工作区的模型选择器，或选择
「添加第三方模型供应商」，使用预设或填写自定义地址和模型。
V-Scheduler 只列出当前账户可用的模型。同一菜单中的「VOS 使用与 API 文档」
会在应用内打开本文档。

在「设置 → 通用 → 语言」中可选择「跟随 VOS」或固定语言。项目使用
安装时选择的 VOS 存储位置。可从项目菜单清理项目数据，确认前检查清理范围。

远程访问时，请在工作区加载期间保持 zcode 标签页打开。如果启动页提示加载
时间较长，可以选择「重新加载」，也可以从 VOS 应用抽屉重新打开 zcode。
下文的会话和工作区 API 继续使用相同的路径和请求字段。

### 模型思考选项

选择 V-Scheduler 模型后，在模型菜单查看后端声明的档位。仅提供开关的 Ollama 模型只显示「开启」「关闭」。没有声明思考控制的 Ollama 模型没有可调的思考深度。vLLM 和在线模型的选项由模型和端点声明决定。对话使用 Chat Completions 的 reasoning_effort 或 Responses 的 reasoning.effort。

## 插件与 VOS 应用

从工作区左侧打开「插件市场」。PDF、Word、电子表格和演示文档使用
自带的文档插件。Excalidraw 和 Craft 编辑器可从市场安装，在 zcode
中运行。市场中的 PhotoCraft 编辑器与 VOS PhotoCraft 应用的存储集成
分别配置。

Jupyter 运行单元格需要可访问的 Jupyter Server 和 Python 内核。
Typst 工作台需要其运行环境中的 Typst 可执行文件。当前发布的 KiCad
插件面向 macOS KiCad 10。Zotero 插件依赖本地 Zotero 应用。
GitHub 和 GitLab 技能需要各自的 CLI 和服务授权。ZCode Sites 通过官方
ZCode Sites 服务发布网站。

在对话输入框输入 `@`，从「HybRAG 知识库」选择所需的库，在引用标签后
输入问题并发送。zcode 以当前 VOS 账户检索所选知识库，再把命中片段交给
会话模型。可以按回答引用的文档标题核对原文。检索失败时草稿会保留。
确认 HybRAG 可用、账户有权读取所选知识库后重试。同一菜单的「VOS 应用」
可插入 V-Office、AI 相册、Image Studio、PhotoCraft、V-Voice 或
Gitea／GARM 技能引用，在引用标签后描述要执行的任务。

在对话中可请 zcode 列出 V-Office「我的文档」、搜索指定 HybRAG
知识库、查看 Image Studio 模型、浏览 AI Album 或列出 PhotoCraft
存储卷。对应 VOS 应用需要已安装，且当前账户有访问权限。打开「设置 → MCP 服务器」，在范围菜单中
选择「用户」，即可找到「vos-mcphub」，它连接本机 VOS 的 MCPHub，并使用当前账户可访问的工具。

在「机器人管理」中配对所选渠道，并设定机器人可用的工作区。关闭网页后，ZCode 会按需续期 V-Scheduler 模型和 OCR 的授权。应用重启或授权被撤销后，请用机器人所属账号重新打开 VOS 中的 ZCode，再回到原聊天重试。

## 接口

VOS 网关入口为 `/app/com.ictrek.zcode/`。浏览器通过 VOS iframe OAuth2
桥取得应用 access token，然后通过 `POST /_vos/session`（相对于此入口）
提交 JSON，字段为 `access_token`（必填非空字符串）、`refresh_token`（可选非空 OAuth 令牌，用于后台模型授权，保存在网关内存中）和 `expires_in`（可选
秒数，服务端将值限制在 1–900 秒，默认 900）。成功时返回 `same`
（当前浏览器是否仍是同一会话）和 `expires_in`，同时设置 HttpOnly
会话 Cookie。浏览器请求须发送同源 Origin。400 表示请求格式错误，
401 表示认证失败，403 表示 Origin 或内容类型不符合要求，413 表示请求
超过 16 KiB，503 表示 VOS 或应用运行时暂不可用。失败响应为
`{"error":"错误标识"}`。从 VOS 重新打开应用可恢复登录。

`GET /api/server-info` 和 `WebSocket /ws`（均相对于应用入口）供
ZCode Web 使用，要求同一 Cookie，且 WebSocket 要求同源 Origin。
`GET /_vos/health` 无需登录，返回 `{"status":"ok"}`。V-Scheduler
模型请求与 V-Office 技能使用账户运行时的内部凭据，由应用转交同一
VOS 账户的权限。第三方供应商仍通过 ZCode 的既有接口配置。


同一应用地址下的 `DELETE /_vos/session` 结束当前浏览器会话、关闭关联 WebSocket 并清除 Cookie。请求不带正文，须带同源 `Origin` 和已有 Cookie。会话已过期时也返回 HTTP 204；缺少 Origin 或 Origin 不匹配时返回 HTTP 403 和 `{"error":"invalid_origin_or_content_type"}`。VOS 切换账户或退出登录时会调用此接口。项目、模型供应商配置和机器人数据归创建它们的 VOS 账户。

## VOS 运维入口

从「模型连接 → VOS 运维」进入，VOS 系统管理员点击「授权诊断」，即可查看应用状态、日志、端口归属、计算节点和部署异常。修复操作先预览目标，再在 60 秒内确认。「结束诊断」或关闭面板可撤销授权。

浏览器接口基址为 `/app/com.ictrek.zcode/_vos/ops`。请求需要 zcode 的 VOS 会话 Cookie 和 `X-VH-Ops: 1`，授权后还需发送 `X-VH-Ops-Grant`。POST 须使用同源 Origin 和 `Content-Type: application/json`。

| 方法与路径 | 输入和输出 |
|---|---|
| POST /authorize | 请求 `{}`。返回 `grant`（不透明字符串）及 `expiresIn: 900`（秒），并替换同一会话的先前授权。 |
| POST /close | 请求 `{}`。撤销此授权及其待确认操作，返回 `closed: true`。 |
| GET /inventory | 无参数。返回 `apps`、`containers`、`publishedPorts`、`unusedImages`、`unreferencedTaggedImages` 五个数组，无结果时为空数组。 |
| GET /status | 必填查询参数 `id` 为应用 ID，最多 128 字符，字母或数字开头，其余还可用点、下划线和连字符。返回 `appId`、`version`、`state`、`lastError` 和 `workflow`。 |
| GET /logs | 必填查询参数 `id` 为 64 位小写十六进制完整容器 ID。可选 `since` 与 `until`（RFC 3339 时间或如 `30m` 的相对时长）、`after`（RFC 3339 游标：轮询时回传上次响应的 `next`，只返回更晚的记录，与 `since` 互斥）、`pattern`（不超过 200 字符的不区分大小写正则）与 `context`（0–50，每条命中记录前后附带的记录数）。时间窗与游标以 unix 秒（各留一秒余量）作为 `since`/`until` 传给 Docker（本部署的 daemon 拒绝 RFC 3339），`pattern` 与 `context` 由网关按记录过滤；记录以时间戳开头，多行输出（如栈追踪）并入同一条记录。返回 `id`、按记录重组的 `text`，以及 `scanned`、`returned`、`first`、`last`、`next`（下次轮询的游标；没有更晚记录时保持不变）和布尔 `truncated`；超过 300 条记录返回最早一批并置 `truncated`。带任一过滤参数或游标时扫描窗从 150 行放宽到 1000 行。 |
| GET /app-logs | 必填查询参数 `appId` 为应用 ID，其余参数同 /logs。返回该应用 compose 栈全部容器按时间戳交错合并的一条时间线，每条记录以容器名作前缀。返回 `appId`、`containers`（容器名数组）、合并后的 `text`，以及与 /logs 同语义的 `scanned`、`returned`、`first`、`last`、`next` 和布尔 `truncated`。应用不在清单或栈内无可见容器返回 404。 |
| GET /diagnose | 必填查询参数 `id` 为完整容器 ID。返回 `id`、`name`、`image`、`stack`、`state` 与 `logs`。`state` 含 `status`、`running`、`restarting`、`oomKilled`、`exitCode`、`error`、`startedAt`、`finishedAt`、`restartCount` 和 `health`（`status`、`failingStreak`、最近最多三次 `recent`，各含 `start`、`end`、`exitCode`、`output`）；无健康检查时 `health` 为 null。`logs` 含 `scanned`、`first`、`last` 与折叠后的 `errors`（每条含 `count`、`first`、`last`、`sample`，最多 40 条）。容器不可见返回 404；Docker 元数据缺失返回 409 `target-changed`。 |
| POST /preview | 必填字符串 `action` 和 `id`。支持 `restart`（应用 ID）、`remove-container`（完整容器 ID）、`stop-container`（完整容器 ID）、`remove-image`（`sha256:` 加 64 位小写十六进制）。返回 `confirmation`（不透明字符串）、`expiresIn: 60`、`action`、`targetId`、`target`（相应清单条目）。每个授权同时只有一个预览。 |
| POST /execute | 必填字符串 `confirmation` 和 `targetId`。核对具体对象后提交预览中的确认码和完整 ID。返回 `action`、`id` 和 `taskId`（重启任务 ID，清理时为 null）。受理重启后可重新查看应用状态。确认码单次使用，失败后应重新查看状态及预览。 |

节点和部署诊断使用 `GET /nodes`、`/nodes/apps`、`/nodes/diagnose`、`/backends`、`/backend-diagnose`、`/backend-logs`、`/deployments` 与 `/issues`。通过 `/preview` 向节点、后端或部署提交操作时，使用清单对应 ID。支持的操作还包括 `node-rescan`、`node-drain`、`node-undrain`、`node-revoke`、`backend-start`、`backend-stop`、`deployment-start`、`deployment-stop`。每次请求都会校验 VOS 管理员身份，执行前会再次校验目标。HTTP 401 表示需登录，403 表示权限不足或授权失效，409 表示目标或确认已过期。

### 连接 AI 相册

打开「模型连接 → 连接 AI 相册」。如果自动授权不可用，或只有上传权限，
可在 AI 相册的账户设置中创建 API Key，然后在 zcode 中点「验证并保存」。
账户验证、相册列表和搜索需要 `user.read`、`album.read`、`asset.read`。
需要下载原图时才增加 `asset.download`。在同一面板移除已保存的 Key
即可恢复自动授权。要在 AI 相册中撤销该 Key，请同时在 AI 相册中删除它。

访问 `/app/com.ictrek.zcode/_vos/album-connection` 时须带当前 VOS
会话 Cookie 和 `X-ZCode-VOS: 1`。GET 返回当前账户的
`{"manual":false}` 或 `{"manual":true}`。POST 要求同源
`Origin`、`Content-Type: application/json` 和
`{"apiKey":"<你的相册 API Key>"}`。去掉首尾空白后的 Key 只允许 16–256
个字母、数字、下划线或连字符。zcode 调用 `GET /users/me` 验证，
成功返回 `{"manual":true}`。DELETE 要求同源 `Origin`，无需正文，
未保存过 Key 也返回 `{"manual":false}`。响应不会回传 Key。
错误正文为 `{"error":"<code>"}`。400 `invalid_album_key` 表示字段
或正文无效，401 `vos_session_required` 表示缺少有效会话，403
`invalid_origin_or_content_type` 表示缺少必需的请求头或来源不符，
403 `album_key_rejected` 表示相册拒绝验证，405 `method_not_allowed`
表示方法不支持，502 `album_unavailable` 表示相册服务暂不可用。
技能使用自动授权时，503 `album_exchange_unavailable` 表示相册尚未
提供交换接口，401 `album_identity_unavailable` 表示无法获得授权，
409 `album_account_conflict` 表示相册账户关联冲突。

### 在会话中诊断或提议修复

VOS 系统管理员先打开一个现有会话，通过输入框的「权限 → VOS 运维」
选择「授权当前会话诊断」，然后请 Agent 诊断应用或计算节点。也可从「模型连接 → VOS 运维」打开同一会话的授权面板。新草稿发送首条消息后即可授权。两个入口使用相同的会话运维接口。要查看修复提议，
在同一会话重新打开面板，核对操作和目标后点「确认执行」或「拒绝」。
授权与当前浏览器登录绑定，有效期 15 分钟，也可在面板内主动结束。
会话授权后，管理员还可以选择「授权诊断本机应用容器」。Agent 可查看本机
VOS 应用容器的清单、日志和诊断，并按完整的 64 位容器 ID 提交
`host-start`、`host-stop`、`host-restart` 或 `host-remove` 提议。
面板使用同一 `sessionId` 和请求头读取 GET `host-mode` 的
`available`、`enabled` 布尔值，或通过 POST `host-mode` 提交
`enabled` 后获取相同状态。会话授权失效时容器授权随之失效，
变更仍经过提议和确认。

浏览器接口位于 `/app/com.ictrek.zcode/_vos/ops/`，要求 VOS
会话 Cookie 和 `X-VH-Ops: 1`。会话接口都要求 `sessionId`，即
当前 zcode 任务 ID，长度 1–128，只允许字母、数字、下划线或连字符。
POST 还须带同源 `Origin` 和 `Content-Type: application/json`。
`GET conversation` 返回 `{"enabled":true}` 或
`{"enabled":false}`，`POST conversation` 接收必填布尔字段
`enabled` 并返回新状态。`GET proposal` 返回 `{"proposal":null}`
或提议信息，包含 `action`、`confirmation`，以及单目标的
`targetId` 和记录或多目标的 `targetIds` 和记录。
`POST confirm-proposal` 接收 `confirmation` 和布尔型 `approved`，
同意时还要提交匹配的目标 ID 或同顺序 ID 列表。提议两分钟后过期，
确认只能使用一次。拒绝返回 `{"cancelled":true}`，受理返回操作和 ID，
服务提供任务 ID 或状态时一并返回。Agent 读取诊断并提交支持的修复提议，
由浏览器确认执行。

401 `sign-in-required` 时从 VOS 重新打开应用。403 `forbidden`
时检查管理员权限、会话和授权。409 `another-browser-authorized`
时返回发起授权的浏览器。409 `confirmation-unavailable` 或
`target-changed` 时刷新诊断并发起新提议。400 `invalid-body`、
`invalid-target` 或 `confirmation-mismatch` 表示参数或选择的目标无效。
429 `too-many-grants` 表示达到授权或提议数量上限。502
`upstream-unavailable` 表示依赖服务失败。VOS 或 V-Scheduler 在
复核执行条件后也可能拒绝修复。

### Gitea Actions 与 GARM

打开「模型连接 → Gitea 与 GARM」。在 Gitea 中选择仓库，查看最新 20 次
Actions 运行。仓库列表每页 50 项。GARM 可切换查看 Runner 池、实例和作业，
用于对照正在排队的任务、runner 状态和标签。查看 GARM 需要 VOS 系统
管理员权限。如需操作仓库，在「设置 → MCP 服务器」切换到「用户」范围，
启用 `vos-gitea`。在会话中可请 zcode 读取仓库或诊断 Actions。明确要求
触发或重跑工作流时，按当前 Gitea 账户在该仓库的权限执行。Runner 池设置
在 GARM 应用内管理。

面板调用 `/app/com.ictrek.zcode/_vos/ci/` 下的 GET 接口。请求须带
当前 zcode VOS 会话 Cookie 和同源 `X-ZCode-VOS: 1`。Gitea 前缀
`gitea/api/v1/` 支持 `user`、`user/repos`、`repos/<owner>/<repo>`，
以及仓库下的 `/actions/workflows`、`/actions/workflows/<workflow>`、
`/actions/runs`、`/actions/runs/<run-id>`、`/actions/runs/<run-id>/jobs`
和 `/actions/runners`。运行 ID 是十进制数字。仓库、所有者和工作流名
允许 1–128 个字母、数字、点、下划线或连字符，首位不能是点。网关代传
Gitea 授权，响应和查询参数遵循原接口。例如
`gitea/api/v1/user/repos?page=1&limit=50` 返回当前账户可见仓库，
`…/actions/runs?limit=20` 返回 `workflow_runs`。Gitea MCP 使用
Streamable HTTP，仓库、文件、分支、合并请求和议题工具继承 Gitea 权限。

GARM 前缀 `garm/api/v1/` 支持 `controller`、`pools`、
`pools/<id>`、`pools/<id>/instances`、`instances`、
`instances/<name>`、`jobs` 和 `repositories`。网关用当前 VOS 访问
令牌换取 GARM JWT，只返回诊断字段。列表返回 `items` 和
`truncated`，最多返回前 100 项。池字段包括 ID、归属、提供方、启用状态、
镜像、架构、最少闲置、最大 runner 数和标签。实例字段包括名称、池、
提供方和 runner 状态、架构与时间。作业字段包括运行 ID、名称、状态、
结果、仓库和 runner。控制器和仓库返回身份和非凭据配置字段。无对应
路由或方法时返回 404 或 405。401 `vos_session_required` 表示会话已
过期，403 `invalid_origin_or_content_type` 表示浏览器来源校验失败，
502 `ci_unavailable` 表示服务不可达。依赖服务的角色和资源错误保留
HTTP 状态，错误标识为 `garm_identity_unavailable`、
`garm_diagnostics_failed` 或 `gitea_diagnostics_failed`。

### 报销单与 V-Lens

打开 ZCode，进入要保存报销单的项目。在输入框输入 `@报销` 并选择报销技能，附上发票和附件，填写报销人、部门、类别。有原借款时填写金额，默认 0 元。微信私聊可用 `/报销` 开始，在同一个聊天里发原件，发完说「发完了」。核对 ZCode 给出的收件数、金额、科目和待确认信息，确认无误后回复「确认出单」。ZCode 生成公司模板 XLSX 和含本批原件的 ZIP。网页从会话链接或「查看文件」下载，微信从文件卡片下载。模板最多 20 条明细，审批签字栏保留。需要在线编辑时，可让 ZCode 上传一份副本到 V-Office。

默认用当前会话模型读取发票。PDF 优先读取文本层，再尝试铁路客票内嵌 XML。图片和扫描件需要支持读图的模型。可在会话中明确要求使用本地 OCR，这需要当前账户能访问 V-Lens 0.1.19 或更新版本。附件原样留存。票据缺字段时按错误提示补录，重复票据可在原申请继续处理。

#### 报销命令接口

在当前项目根目录运行 `python3 /usr/local/lib/zcode/vos-skills/reimbursement/scripts/reimbursement.py <命令>`。可用命令为 `status`、`config`、`init`、`text`、`extract`、`add`、`subjects`、`update`、`list`、`show`、`fill`、`discard`。用 `<命令> --help` 查看参数。建议保存 `init` 返回的申请 ID，后续使用 `--app <ID>`。例如 `fill --app <ID> --review <review>` 成功时返回 `ok: true`、申请 ID、文件路径及校验结果；业务错误返回 `ok: false`、`code` 和 `errors`，退出码为 2。运行在当前 VOS 用户的隔离项目内；`discard` 会把申请移入项目下的归档，不删除原件。

| 命令 | 输入与结果 |
| --- | --- |
| `status` | 无参数。返回账户识别设置 `config`、`config_path`、`recognition` 和项目申请 `apps`。每笔包含 ID、状态、报销人、类别、材料数、明细数、待确认字段及更新时间。状态为 `collecting`、`needs_review`、`filled`。 |
| `text <PDF>` | 返回 `file`、文本总字符数 `chars` 和前 4,000 字符 `text`。空文本可尝试 `extract`。 |
| `extract <PDF>` | 返回 `fields`。无可读铁路 XML 时返回 `no-embedded-xml`，可尝试渲染 PDF 或补录。 |
| `add <文件> --fields '<JSON>'` | 也接受 `--fields-file <路径>`。发票必填 `invoice_number`（8 或 20 位数字）、`issue_date`（如 `2026-12-01`）和含税金额 `total_with_tax`（十进制元）；可填 `invoice_type`、`seller_name`、`item_name`、`amount`、`tax_amount`、`is_red`（布尔）。返回申请 ID `app`、材料 ID `material` 和明细数 `rows`；同一申请重复材料返回 `duplicate: true`。文件在其他申请中返回 `duplicate-in-other-app`。字段缺失、格式无效或金额不符时按错误提示更正。用 `--kind attachment` 仅存附件。 |
| `subjects` | 返回模板允许的科目字符串数组 `subjects`。 |
| `fill --app <ID> --review <review> [--package]` | 确认后调用。默认只生成 XLSX。加 `--package` 同时生成含 XLSX 和本单原件的 ZIP，返回 `path` 和 `zip_path`。原件缺失返回 `package-material-missing`，存储写入失败返回 `package-failed`。修正后可在同一申请重试。 |
| `discard --app <ID>` | 确认作废后执行。成功返回 `discarded`（申请 ID）及 `archive`（归档路径）。 |

V-Scheduler 的 `model=auto` 使用管理员在「Auto 自动选型 → 推理能力 → 文字识别（OCR）」配置的名单。可勾选多个具体 OCR 模型，也可只勾选 `v-lens-auto`，由 V-Lens 选模型并按识别质量升级重试。V-Scheduler 0.0.177 与 V-Lens 0.1.21 或更新版本支持自动注册 `v-lens-auto`。直接指定这个 ID 可交给 V-Lens 级联，无需改 Scheduler 的 Auto 候选。V-Lens 发票详情也可选「Auto（本机）」后点「重新解析」。聊天模型单独设置。

`config --recognition scheduler --scheduler-model auto` 保存账户选项。`ocr <文件> [--page N] [--model <ID>]` 可单独调用，图片支持 PNG/JPEG/WebP，PDF 默认识别第 1 页。成功返回 `ok`、实际模型 `model`、可空的 Auto 决策 ID `decision_id` 和 `text`。核对字段后继续 `add --fields`。清晰科目自动预填，只有存在歧义时才集中确认。同一张 20 位数电票的不同副本在同一报销单中只入账一次。交付前分别核对收件、已入账和附件数量。

Scheduler OCR 使用账户能力凭据访问内部 `POST /v1/ocr`，再应用当前 VOS 账号的 Scheduler 权限。multipart 请求用 `model` 和单个 `image`，不直接上传 PDF。图片不超过 10 MiB，封装请求不超过 12 MiB。缺少会话为 401，路由未开放为 404，缺少长度为 411，超过请求上限为 413，格式不符为 415，上游拒绝或失败按原 HTTP 状态处理。CLI 失败会记录错误码，修正文件、权限或候选配置后重试。

报销命令沿用现有 VOS 浏览器 HTTP 和 WebSocket 接口。本地 OCR 通过账户网关调用 V-Lens 发票提取，参数为 multipart 的 `file` 和可选的 `model`（默认 `auto`）。单文件最大 10 MiB，请求须有长度且总计不超过 12 MiB。识别只返回字段，不在 V-Lens 创建发票记录。

微信私聊出单后，ZCode 可将同一报销单 `out/` 中回复链接指向的 XLSX 和 ZIP 作为文件消息发送。每个文件上限 10 MiB，最多发送两个。文件在微信中点卡片下载；若发送失败，从同一 ZCode 项目的「查看文件」下载。发送仅在绑定的微信私聊中发起任务时触发，沿用该会话的既有权限，未新增公开下载 API。

核对预览时可查看报销制度节选配置给出的限额和科目提示。出差住宿、异地工作餐、加班交通与加班工作餐按已确认的人次或天数计算。拆分的同一笔费用合并核算。超标时提示核对审批要求，保留原金额。Excel 的合计、结算和科目汇总可直接在 V-Office 预览，备用工作表默认隐藏。

会话应始终使用当前报销编号。发送「发完了」后核对预览，再单独发「确认出单」。更正金额、科目或原件后先重新核对。已登记项目中的同一 20 位数电票即使更换图片或 PDF，也只登记一次。可让助手查看当前账户的报销台账。旧项目打开后运行一次报销 `status` 即可纳入台账。微信文件超过 10 MiB 时，使用原 VOS 账户打开应用并从会话或项目文件下载。

`preview --app <ID>` 校验本单并返回 `app`、`review` 和含 `totals`、`warnings` 的 `receipt`。确认后调用 `fill --app <ID> --review <review> [--package]`。未指定申请 ID 返回 `app-required`，预览校验值缺失或已变化返回 `review-required`。无法读取 PDF 页数时返回 `pdf-page-count-unavailable`，核对后用 `update --app <ID> --header pages=<总页数>` 填写。 `ledger` 返回 `items`，含申请 ID、项目路径、状态、更新时间和导出记录，限当前 VOS 账户已登记项目。台账无法读取时返回 `ledger-unavailable`。既有浏览器 HTTP 和 WebSocket 契约保持兼容。

### 机器人渠道

在「机器人管理」中选择渠道，保存凭据或扫描设备二维码，再按提示通过消息
绑定。九种平台为微信、飞书／Lark、Telegram、Discord、Slack、钉钉、QQ、
企业微信和 WhatsApp。飞书和 Lark 按服务区域分别显示。

| 渠道 | 接入方式 |
| --- | --- |
| Discord | 填写 Bot Token，开启 Message Content Intent，再将机器人邀请到目标服务器。 |
| Slack | 开启 Socket Mode，订阅 `message.im` 和 `app_mention`，授予 `chat:write`。将 `xoxb-` 与 `xapp-` 令牌用空格隔开后填写。 |
| 钉钉 | 开启机器人 Stream 模式，将 Client ID 和 Client Secret 用空格隔开后填写。 |
| QQ | 开启 WebSocket 消息，将 App ID 和 App Secret 用空格隔开后填写。 |
| 企业微信 | 开启智能机器人长连接模式，将 Bot ID 和 Secret 用空格隔开后填写。 |
| WhatsApp | 在「已关联设备」扫码，随后在私聊中绑定。如需撤销设备，在 WhatsApp 的「已关联设备」中移除。 |

渠道由应用发起出站连接。机器人凭据和 WhatsApp 设备状态归创建它们的 VOS
账户。新增渠道处理文本消息，媒体、卡片和投递方式因平台而异。管理机器人页
显示连接状态及可用的设备关联二维码。配置和绑定复用宿主的已认证 RPC，
新增传输无需对外开放 webhook。

### 用 V-Scheduler 听写和转写音频

通过 HTTPS 在 VOS 内打开 zcode，并允许浏览器访问麦克风。从输入框麦克风旁的
「语音识别模型」菜单选择当前账户在 V-Scheduler 已授权的转写模型。只要提供
`audio/transcriptions` 接口，V-Voice、第三方和离线 ASR 上游均可使用。
「自动选择」优先使用可用的 SenseVoice，否则使用列表中的第一个模型。点击
麦克风录音，再点一次停止，文本会填入草稿。所选模型失效时，请换模型后重新录音。
无法使用麦克风时，可上传音频文件并请 zcode 转写，也可以指定可用的 V-Voice
计算位置。

听写复用已认证的宿主 RPC 通道 `voice-input`。VOS 的 `listModels()` 不接收
参数，返回包含字符串 `id` 和 `name` 的记录数组。空数组表示没有已授权的模型，
加载失败时菜单显示错误。 `start` 接收 `attemptId`（识别会话标识）、
`language`（`zh-CN` 或 `en-US`）及可选 `modelId`。传入目录中的准确模型 ID，
或省略该字段以自动选择。模型不存在或权限已撤销时，开始转写将返回 `unavailable`。
新会话会释放前一段录音。`sendAudio` 接收同一 ID 和二进制 `chunk`
（16 kHz 单声道小端 PCM16，累计最多 120 秒），忽略空块和奇数字节块。
`finish` 接收同一 ID 后开始识别，`cancel` 接收同一 ID 后取消。
已失效或未知 ID 不影响其它会话。事件 `started`、
`completed`（字符串 `text`）、`error` 都包含 `attemptId`。
错误为 `network`、`unauthorized`、`rate_limited`、
`unavailable`、`upstream_timeout`、`audio_limit_exceeded`、
`audio_too_short` 或 `failed`。VOS 实现一次返回最终文本。

账户运行时提供 GET `/v1/audio/models`，返回 `data` 中的 `id`
和 `name`。GET `/v1/audio/placements` 返回 `items` 中的
`deployment_id`、`executor_id`、`node_id`、`model_id`。
空列表表示没有可用模型或计算位置。POST `/v1/audio/transcriptions`
接收 multipart `file`、`model`、可选的 `language` 及
`response_format=json`，返回 `text`。POST
`/v1/audio/compute/transcriptions` 接收 multipart `file`、
`deployment_id`、`executor_id`，返回实际位置和
`transcription.text`。内置技能在提交前核对位置，返回时复核。当调用
运行时接口时，需要当前账户能力凭据和有效 VOS 会话。非 multipart 返回
415 `voice_multipart_required`。缺少有效请求长度返回 411
`content_length_required`，封装后超过 12 MiB 返回 413
`voice_audio_too_large`。技能接受不超过 10 MiB 的文件。发现或识别失败时，
请查看 V-Scheduler 和所选模型上游的运行状态。


### HybRAG 对话接口

两个接口的路径前缀均为 `/app/com.ictrek.zcode/_vos/hybrag/`。发送
当前 VOS 同源会话 Cookie 和 `X-ZCode-VOS: 1`。`GET knowledge-bases`
无需参数，返回当前账户的 `{"data":[{"id":"…","name":"…"}]}`，可为空。
`POST search` 另需同源 `Origin` 和 `Content-Type: application/json`。
请求体示例为 `{"ids":["<知识库 ID>"],"query":"<问题>"}`。必填一至
五个知识库 ID，只允许 1–128 位 ASCII 字母、数字、下划线和连字符。
重复 ID 计入上限，同一 ID 只检索一次。问题去掉首尾空白后须为 1–4,000 个
UTF-16 代码单元，请求体上限 16 KiB。响应为
`{"data":[{"title":"…","content":"…"}]}`，最多六条命中。标题可空，标题和
片段分别截取至 200 和 1,000 个 UTF-16 代码单元。无命中返回空数组。
检索为只读操作。其他 VOS 应用引用沿用对应技能接口。

错误响应的 `error` 为字符串。400 `invalid_hybrag_query` 表示参数无效
或请求体过大。401 `vos_session_required` 或 `hybrag_identity_unavailable`
表示需从 VOS 重新打开 zcode。403 `invalid_origin_or_content_type` 表示请求
头不符合要求。405 `method_not_allowed` 表示请求方法错误。HybRAG 返回
401、403、404 或 429 时，错误为 `hybrag_request_failed`。检查登录、权限
或服务是否可用，遇到 429 可稍后重试。502 `hybrag_unavailable` 或
`hybrag_request_failed` 表示上游不可用或响应异常。网关限制上游请求时间，
响应均设置 `Cache-Control: no-store`。

## 邮箱

登录 VOS 后在左侧点击「邮箱」。用完整邮箱地址添加账户，收件箱、搜索、写信和账户设置在同一窗口内。ictrek.com 自动使用阿里企业邮的 imap.qiye.aliyun.com:993 和 smtp.qiye.aliyun.com:465，均启用 TLS。登录失败时检查客户端访问权限与授权码。授权码只在邮箱中输入。窗口跟随应用的中文或英文设置。返回聊天后可以说「查找今天的报价并起草回复，先不要发送」。点击提示进入邮箱，检查每次草稿更新。未配置时点击「添加邮箱账户」或「检查账户」，填写地址、登录名和授权码。每次确认发送前都要选择发件账户，即使只配置了一个邮箱。确认前仔细核对收件人和正文。关闭会话后请重新登录。每个 VOS 用户的数据独立存储，桌面账户不会自动复制到 VOS。

### 邮箱接口

在邮箱设置的「外观」中查看说明。网页在当前应用下向 POST /app/com.ictrek.zcode/_vos/mail/rpc 发送 application/json，使用当前登录 Cookie 和同源 Origin，正文上限 1 MiB。必填 name 为操作名，args 为可省略的位置参数数组（默认 []）。例如 {"name":"accounts:list"} 返回 {"value":[]} 或当前账户列表。GET /app/com.ictrek.zcode/_vos/mail/status 返回 phase（无活动时为 null，其他值为 setup、writing、review、approval、credentials、sending、sent、cancelled、failed）。这两个路由仅供应用内部使用。聊天技能通过受保护的内部 POST /openmail 调用，使用 action 代替 name，help 列出可用操作。accounts:prepareSend 返回 choose_sender 或 configuration_required（add_account 或 repair_account）。draft:update 提交完整草稿并返回 draftId，draft:send 使用最新编号，需在邮箱中确认。未确认的请求在 180 秒后取消。出错时返回 error。400 检查参数或草稿编号，401 重新登录，403 检查来源，405 检查请求方法，413 缩小正文，502 检查服务器连接。发送状态不明时先检查已发送邮件。
