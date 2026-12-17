# @zcode/zcode-cua

API-compatible placeholder package for Computer Use. This build ships without
Computer Use: every runtime surface (Computer Use runtime, broker RPC, Helper
install/launch/verify, PiP session client, native addon loader) reports
**unavailable** and fails closed, predicates about official CUA frames are
`false`, and permission ports keep their privacy fail-closed semantics.

License: Apache-2.0.

## ViviCode desktop adapter

The exported contracts and official Helper placeholders keep their existing behavior.
ViviCode supplies the explicit open-source driver only to its authorized local
Computer Use host. The adapter is based on ZCode-CE commit
`ad1540e5b606f2371731a9f30b75599cc63a2e29` (Apache-2.0) and uses the
MIT-licensed `@trycua/cua-driver` native runtime. See the
[ViviCode desktop guide](../../docs/desktop/vivicode-vos.md) for activation and limitations.
