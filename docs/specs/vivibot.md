# ViviBot desktop chat

A local ViviCode sidebar action opens or focuses an embedded chat in the main pane.
Opening, closing or changing the selected bot must not change workspace, active
task, sidebar selection or composer. The main process owns provider credentials,
polling and conversation identifiers. The sandboxed chat receives no saved key.
Only the current chat main frame can configure and send. Separate drafts, replies
and remote IDs per provider, reset on target replacement and never resend after
a timeout. Verify each provider, blocked redirects, close/reopen, concurrent
switches, IME input and disabled remote entry. No public ViviCode API change.
