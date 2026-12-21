# ViviCode LAN hosts

Electron Main owns a saved host and its encrypted credential. Browser windows
are scoped to one host and account. The renderer can ask Main to manage saved
hosts, while local skills request approved resources through the selected host.
The voice adapter listens only on loopback and accepts a temporary host-process
credential. A selected model remains bound to its saved host for each request.

Before the first login, Main probes /ping without credentials. For an untrusted
private certificate, Main displays the origin and observed SHA-256 digest in a
native dialog. Cancel is the default and saves nothing. A saved or manually
supplied pin must match before login. Changing a saved pin requires explicit
verification and a newly entered password. Remote content cannot approve trust.

## Desktop updates
Check for Updates reads the latest public ictrektech/ViviCode release's ViviCode-update.json without credentials. Verify the signed payload against the pinned release public key before comparing numeric VOS revisions or selecting an installer. Retry network failures via ghfast.top then gh-proxy.com, validate SHA-256 before revealing the download, and require confirmation before installation. On macOS, use a signed ZIP from the verified manifest and stage it with Squirrel.Mac over a private loopback feed. On failure retain the manual installation path. Preview and upstream update channels remain separate.

## Local desktop startup
ViviCode uses Root's optional official login mode. An empty profile with no Z.AI
account, API key, VOS host or model must reach the workspace. Losing an official
session must leave the workspace accessible. Provider requests open model
settings. VOS hosts still require independent authentication. Other desktop
distributions keep their existing startup policy.

Local Bots and local @ skills require no host. Saved hosts contribute app-specific
skills to the local agent catalog. A skill references only the selected saved
host and account. Removing a host revokes access even in an existing chat.
Host diagnostics and mapped reads require confirmation. Restarting an app or P2P session and reconciling exposed paths require a separate native confirmation with the host, account and target. The CLI never receives a VOS account password or platform token.

## Independent ports
Require a verified VOS account on creation. SSH cannot replace it. Use only the configured HTTPS origin (1180 or its external mapping) for VOS login, models, ASR, apps and management. SSH (22) and HTTP diagnostics (1182) are optional, explicit checks. Never send credentials to the HTTP diagnostic endpoint. SSH checks use one chosen account, a verified server fingerprint and a one-use password or private key. Authentication failures must not change the HTTPS connection.

An authenticated SSH session may be kept in Main for 15 minutes. @SSH targets that connection only. Each operation requires native approval of its exact command and destination. Restrict operations to typed diagnostics, service/container lifecycle and bounded CPU or memory changes. Never accept arbitrary shell input. On edit, removal, disconnect, expiry or quit, invalidate the session. Do not use the VOS web account for SSH.

SSH authentication can be selected when adding or editing a host. Save HTTPS first. Failed or cancelled SSH must leave that account usable. Only remember SSH access after successful authentication and explicit opt-in. Use safeStorage for the password or key path and passphrase. Never persist private key bytes or expose saved secrets to the renderer. Reconfirm the SSH fingerprint at each connection and discard saved access on SSH identity or port changes.
