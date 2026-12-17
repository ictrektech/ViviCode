# ViviCode LAN hosts

Electron Main owns a saved host and its encrypted credential. Browser windows
are scoped to one host and account. The renderer can ask Main to manage saved
hosts, while the remote workspace can request only its own app OAuth grant.
The voice adapter listens only on loopback and accepts a temporary host-process
credential. A selected model remains bound to its saved host for each request.
