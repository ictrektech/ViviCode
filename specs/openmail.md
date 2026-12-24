# OpenMail desktop
ViviCode desktop owns a single mail window, independent from workspace renderers. The sidebar mail button opens or focuses it. The OpenMail module owns its per-profile state. Language changes propagate to the window and active agent preview without navigation. The openmail skill exposes approved mailbox operations over authenticated loopback. Account secrets are entered only in the mail window. A draft is never sent without review. The VOS edition and web client have no new services.

## VOS mail assets

A login under the VOS app prefix renders its own logo without requesting a site-root asset. After session validation, the gateway may serve fingerprinted Nuxt scripts and styles from the packaged public directory with private immutable caching and negotiated gzip. HTML, account data and APIs remain uncached. Tests cover both encodings, a signed-out request and the login screen.
