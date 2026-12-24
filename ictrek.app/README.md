# zcode VOS build and release

The package includes the source-built Web client, HTTP server and Agent CLI.
VOS supplies sign-in through the iframe bridge. The gateway starts one
workspace process per verified subject. VOS storage mounts at `/data` and
includes the durable account registry, workspace files and ZCode settings.

The account registry, tenant confinement, PKCE fallback, model classification,
App Store tunnel and dependency resolver are adapted from ictrektech/v-harness
at commit `0f62283190` under its MIT license. The V-Office skill follows the
same approach of applying the current user's credential at the gateway. The
[VOS guide](runtime/README.en.md) covers the model connection menu, marketplace
plugins, and links to MCPHub, HybRAG, Image Studio, AI Album and PhotoCraft.
The guide also opens from inside the app. In a conversation, type `@` to
select a HybRAG knowledge base or insert a bundled VOS app skill reference.

The gateway precompresses the packaged JavaScript and CSS at image build time.
Check first load through a slow VOS connection, including the visible reload
action and the sign-in bridge that VOS installs after the iframe loads.

## Release

For a GitHub title correction, edit the existing release directly. For desktop-only
or packaging-only releases, check that the VOS runtime, web bundle, dependencies
and image inputs have no effective changes. Verify both published manifests, skip
steps 2 and 3, then use `ictrek.app/scripts/update_version.sh --reuse-images` in
step 4. Add `--dry-run` to preview the package and image versions without pushing.
The release commit records the original service version in `ictrek.app/IMAGE_VERSION`
across consecutive reuses. Both Feishu lookups must succeed before tagging.
For a changed service use the normal flow below, which resets the image version.

1. Run `ictrek.app/scripts/update_version.sh --dry-run` on the Git checkout.
2. Synchronize the checkout to the two native build hosts. Build and verify the
   candidate with the following commands. Replace the version with the one
   printed by the script.

   ```sh
   ./build_image.sh --target amd --sheet AMD_with_cuda --version 4.2.0-vos.01 --local-only
   ./build_image.sh --target arm --sheet ARM_without_cuda --version 4.2.0-vos.01 --local-only
   ```

3. Run on each matching host with `--publish-existing` to publish the tested
   image and register its tag in the canonical Feishu sheet. The host needs
   SWR write access and a write-capable `~/.feishu.json`.
4. Run `ictrek.app/scripts/update_version.sh` from the clean checkout. It
   pushes the version commit and trigger tag. CI reads the two exact-version
   images from Feishu, resolves the published optional V-Scheduler dependency,
   and publishes the package to GitHub Releases and the stable VOS App Store.
   CI uses `FEISHU_APP_ID`, `FEISHU_APP_SECRET` and the store environment below.
5. Verify installation on ARM64 and AMD64 VOS and update both application guides.

The upstream version comes from `package.json`. VOS releases increment
`-vos.01` through `-vos.99` for that version. A new upstream version resets the
counter.

## Validation

Run the Dockerfile's `typecheck` and `lint` targets on a build host. For the
runtime smoke, run `node ictrek.app/scripts/runtime-smoke.mjs fixture` on an
isolated test network and point the candidate's `VOS_OIDC_USERINFO_URL` and
`V_SCHEDULER_URL` at that fixture. Then run the script with the candidate HTTP
origin. Use a fresh test storage directory and the tenant confinement settings
from `src/docker-compose.yml`. Repeat installed acceptance with actual VOS
accounts and models as described in the [VOS specification](../specs/vos/README.md).

The Slack, QQ and WhatsApp channel icons use the paths in dsh-im revision
`9642128415adbc15475e4c03fe6a77c2ae4b08c9`. QQ and WhatsApp marks use Simple
Icons path data under CC0 1.0. Product marks identify their respective services.
The dsh-im notice ships in `runtime/LICENSE-dsh-im`.

## VOS offline startup / 离线启动

离线启动需要本机已缓存所选平台的镜像，且原存储已挂载并可写。应用会自动重建临时运行目录。请保留数据中的隐藏文件 .vos-volume-id。若日志出现 VOS storage not ready，请恢复原存储和标记后重新启用应用。离线时依赖外网的功能仍需联网。API、端口和认证方式保持不变。 首次启动中断后，若数据目录里只有空的 .vos-volume-id，且独立校验文件尚未生成，应用会在下次启动时自动恢复。若已有其他数据或校验文件不匹配，请保留现场并核对原存储卷，切勿删除标记。

Offline startup requires cached images for the selected platform and the original writable storage. The app recreates its temporary runtime directory. Keep the hidden .vos-volume-id file with the data. If the log shows VOS storage not ready, restore the original mount and marker before enabling the app again. Online features still require connectivity. APIs, ports and authentication are unchanged. If the first start left only an empty .vos-volume-id in the data directory and no separate verification file, the app recovers on the next start. If other data accompanies an empty marker or the files disagree, check the original volume and keep both files intact.

## Store publication via Console

After the GitHub release, the separate `appstore` job uses V-Scheduler's pinned publisher. Restrict the `vos-appstore` environment to the trusted release branch and this app's trigger tags. Set the direct asset manager origin `VOS_APPSTORE_URL` (scheme, host and port only) and the Console login `VOS_CONSOLE_USERNAME` and `VOS_CONSOLE_PASSWORD` in that environment.

The job verifies the GitHub digest and manifest ID `com.ictrek.zcode`, publishes to `apps-prod` on `stable` via OIDC, then checks the version and downloaded bytes. If publication fails, check the store before retrying only the failed job. Existing versions are never overwritten.

## OpenMail on VOS

Open Mail in the left sidebar. The web client and chat skill use the signed-in VOS account. The service stores mail separately from the agent home in /data/openmail. Back up the complete protected directory, including the account key. See the in-app guide for the internal routes. The image excludes the two desktop control engines.

Build with the reviewed VAI modules/OpenMail checkout matching scripts/openmail/revision. On standalone build hosts set OPENMAIL_SOURCE to that synchronized checkout before running build_image.sh. Build both service architectures after changing the mail UI or service. Run ictrek.app/scripts/check-openmail.mjs mounted beside vos/openmail.mjs in the image, from the distribution root with an empty, temporary /data mount.

## Immediate VOS publication

The release workflow submits the release digest to the central publisher and waits for the stable download to match the packaged bytes. Check the appstore job for the delivery link. If it fails, retry the failed job for the same release. Developers need no local dispatch credentials or central repository access.
