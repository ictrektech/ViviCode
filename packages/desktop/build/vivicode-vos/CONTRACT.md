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
Check for Updates reads the latest public ictrektech/ZCode release's ViviCode-update.json without credentials. Verify the signed payload against the pinned release public key before comparing numeric VOS revisions or selecting an installer. Retry network failures via ghfast.top then gh-proxy.com, validate SHA-256 before revealing the download, and never launch an installer automatically. Preview and upstream update channels remain separate.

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
