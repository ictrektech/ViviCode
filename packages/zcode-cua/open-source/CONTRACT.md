# ViviCode open Computer Use adapter

The module translates authorized local tool calls to the open-source native
driver. It owns driver lifetime, serialized inputs and per-session window
observations. Calls from a stopped session fail before desktop interaction.
The existing package root selects this driver only for the desktop-local
authorized node_repl process. macOS and Windows system consent remains required.
