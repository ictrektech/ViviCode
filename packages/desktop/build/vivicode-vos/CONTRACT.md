# ViviCode LAN hosts

Electron Main owns a saved host and its encrypted credential. Browser windows
are scoped to one host and account. The renderer can ask Main to manage saved
hosts, while the remote workspace can request only its own app OAuth grant.
The voice adapter listens only on loopback and accepts a temporary host-process
credential. A selected model remains bound to its saved host for each request.

Before the first login, Main probes /ping without credentials. For an untrusted
private certificate, Main displays the origin and observed SHA-256 digest in a
native dialog. Cancel is the default and saves nothing. A saved or manually
supplied pin must match before login. Changing a saved pin requires explicit
verification and a newly entered password. Remote content cannot approve trust.
