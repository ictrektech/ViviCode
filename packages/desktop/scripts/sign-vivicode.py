"""Sign only the GitHub run selected by this Mac's release checkout."""
import argparse
import base64
import hashlib
import json
import os
import plistlib
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[3]
REPO = "ictrektech/ViviCode"
BUILD = Path.home() / "dev/build/ZCode"
OPENSSL = shutil.which("openssl", path="/opt/homebrew/bin:/usr/local/bin")


def run(*args, **kwargs):
    result = subprocess.run(args, **kwargs)
    if result.returncode:
        raise SystemExit(f"{args[0]} failed with status {result.returncode}")
    return result


def read(*args):
    return run(*args, text=True, stdout=subprocess.PIPE).stdout.strip()


def github(*args):
    return read("gh", *args, "-R", REPO)


def sign_bundle(app, identity, keychain):
    # Sign leaf Mach-O files before the frameworks, helpers and main bundle.
    command = ["codesign", "--force", "--timestamp", "--options", "runtime",
               "--keychain", keychain, "--sign", identity]
    entitlements = ROOT / "packages/desktop/build"
    magics = {bytes.fromhex(value) for value in
              ("cffaedfe", "feedfacf", "cefaedfe", "feedface", "cafebabe", "cafebabf")}
    for parent, dirs, files in os.walk(app, topdown=False):
        folder = Path(parent)
        # codesign treats the main executable as its enclosing bundle. Sign it
        # with the bundle once every nested helper has its final signature.
        principal = None
        info = folder.parent / "Info.plist"
        if folder.name == "MacOS" and info.is_file():
            with info.open("rb") as source:
                principal = plistlib.load(source).get("CFBundleExecutable")
        for filename in files:
            if filename == principal:
                continue
            item = folder / filename
            if item.is_symlink() or not item.is_file():
                continue
            with item.open("rb") as source:
                if source.read(4) not in magics:
                    continue
            if "Mach-O" in read("file", "-b", item):
                run(*command, item)
        if folder == app or folder.suffix in (".app", ".framework", ".xpc", ".appex"):
            plist = "entitlements.mac.plist" if folder == app else "entitlements.mac.inherit.plist"
            run(*command, "--entitlements", entitlements / plist, folder)
    run("codesign", "--verify", "--deep", "--strict", app)


def prepare(run_id, version, arch, output):
    prefix = f"ViviCode-{version}-mac-{arch}"
    stage = output / arch
    stage.mkdir()
    github("run", "download", run_id, "--name", "desktop-mac-" + arch, "--dir", stage)
    app = stage / "ViviCode.app"
    run("ditto", "-x", "-k", stage / (prefix + ".zip"), stage)
    info = app / "Contents/Info.plist"
    if app.is_symlink() or read("plutil", "-extract", "CFBundleIdentifier", "raw", info) != "com.ictrek.vivicode":
        raise SystemExit("Unexpected application bundle")
    if read("plutil", "-extract", "CFBundleShortVersionString", "raw", info) != version:
        raise SystemExit("Unexpected application version")
    run("lipo", "-verify_arch", "x86_64" if arch == "x64" else arch, app / "Contents/MacOS/ViviCode")
    updater = Path("vivicode-vos/vivi-vos-update.mjs")
    if (app / "Contents/Resources" / updater).read_bytes() != (ROOT / "packages/desktop/build" / updater).read_bytes():
        raise SystemExit("Packaged updater does not match the release source")
    for link in app.rglob("*"):
        if link.is_symlink() and not link.resolve().is_relative_to(app.resolve()):
            raise SystemExit("External symlink in application")
    return app, output / prefix


def notarize(app, prefix, credentials, keychain, key):
    identity = credentials["certificates"]["developerIdApplication"]["identity"]
    sign_bundle(app, identity, keychain)
    image = prefix.parent / (prefix.name + ".dmg")
    archive = prefix.parent / (prefix.name + ".zip")
    image_source = app.parent / "volume"
    image_source.mkdir()
    app = app.rename(image_source / app.name)
    (image_source / "Applications").symlink_to("/Applications")
    run("hdiutil", "create", "-volname", "ViviCode", "-srcfolder", image_source,
        "-format", "UDZO", "-fs", "HFS+", image)
    run("codesign", "--timestamp", "--keychain", keychain, "--sign", identity, image)
    asc = credentials["appStoreConnect"]
    result = json.loads(read("xcrun", "notarytool", "submit", image, "--key", key,
                             "--issuer", asc["issuerId"], "--key-id", asc["keyId"],
                             "--wait", "--output-format", "json"))
    if result.get("status") != "Accepted":
        raise SystemExit(f"Apple notarization failed for {image.name}, submission {result.get('id')}")
    for artifact in (app, image):
        run("xcrun", "stapler", "staple", artifact)
        run("xcrun", "stapler", "validate", artifact)
        run("codesign", "--verify", "--strict", artifact)
    run("spctl", "--assess", "--type", "execute", app)
    run("ditto", "-c", "-k", "--sequesterRsrc", "--keepParent", app, archive)
    return [image, archive]


def sign_update(files, version, pem, output):
    hashes = {}
    for file in files:
        with file.open("rb") as source:
            hashes[file.name] = hashlib.file_digest(source, "sha256").hexdigest()
    payload = json.dumps({"version": version, "hashes": hashes}, sort_keys=True)
    signature = run(OPENSSL, "dgst", "-sha256", "-sign", pem,
                    input=payload.encode(), stdout=subprocess.PIPE).stdout
    update = output / "ViviCode-update.json"
    update.write_text(json.dumps({"payload": payload, "signature": base64.b64encode(signature).decode()}))
    return update


def sign(inputs, output, header, proof, windows, version):
    config = Path.home() / ".apple.json"
    if config.stat().st_mode & 0o077:
        raise SystemExit("Restrict ~/.apple.json to its owner")
    common = json.loads(config.read_text())["common"]
    cert = common["certificates"]["developerIdApplication"]
    results = []
    with tempfile.TemporaryDirectory(dir=output) as scratch:
        private = Path(scratch)
        p12 = private / "identity.p12"
        p12.write_bytes(base64.b64decode(cert["p12Base64"], validate=True))
        key = private / "AuthKey.p8"
        key.write_bytes(base64.b64decode(common["appStoreConnect"]["privateKeyBase64"], validate=True))
        chain = private / "release.keychain-db"
        password = secrets.token_hex(32)
        previous = [line.strip().strip('"') for line in read("security", "list-keychains", "-d", "user").splitlines()]
        run("security", "create-keychain", "-p", password, chain)
        try:
            run("security", "unlock-keychain", "-p", password, chain)
            run("security", "set-keychain-settings", "-lut", "21600", chain)
            run("security", "import", p12, "-k", chain, "-P", cert["password"],
                "-T", "/usr/bin/codesign", stdout=subprocess.DEVNULL)
            run("security", "set-key-partition-list", "-S", "apple-tool:,apple:", "-s",
                "-k", password, chain, stdout=subprocess.DEVNULL)
            for app, prefix in inputs:
                results.extend(notarize(app, prefix, common, chain, key))
            manifest = private / "manifest"
            lines = [header]
            for file in results:
                with file.open("rb") as source:
                    lines.append(hashlib.file_digest(source, "sha256").hexdigest() + "  " + file.name)
            manifest.write_text("\n".join(lines) + "\n")
            pem = private / "signer.pem"
            run(OPENSSL, "pkcs12", "-legacy", "-in", p12, "-passin", "stdin",
                "-clcerts", "-nodes", "-out", pem, input=(cert["password"] + "\n").encode())
            run(OPENSSL, "cms", "-sign", "-binary", "-nodetach", "-md", "sha256",
                "-signer", pem, "-in", manifest, "-outform", "DER", "-out", proof)
            results.append(sign_update([*results, windows], version, pem, output))
        finally:
            run("security", "delete-keychain", chain)
            run("security", "list-keychains", "-d", "user", "-s", *previous)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run_id", type=int, nargs="?")
    parser.add_argument("--candidate", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    os.chdir(ROOT)
    if not OPENSSL:
        raise SystemExit("Install Homebrew OpenSSL 3")
    sha = read("git", "rev-parse", "HEAD")
    version = (ROOT / "ictrek.app/VERSION").read_text().strip()
    if args.candidate:
        version = read("bash", "ictrek.app/scripts/update_version.sh", "--dry-run")
    ref = "main" if args.candidate else "vos-zcode-v" + version
    if read("git", "status", "--porcelain") or read("git", "rev-parse", ref) != sha:
        raise SystemExit("Use the clean checkout matching the requested release")
    if args.candidate and not args.run_id:
        parser.error("Specify a candidate workflow run ID")
    run_id = str(args.run_id or "")
    for _ in range(36):
        if run_id:
            break
        runs = json.loads(github("run", "list", "--workflow", "vos-release.yml", "--commit", sha,
                                "--event", "push", "--json", "databaseId,headBranch"))
        run_id = next((str(row["databaseId"]) for row in runs if row["headBranch"] == ref), "")
        if not run_id:
            time.sleep(5)
    if not run_id:
        raise SystemExit("No matching release workflow found")
    print("Waiting for GitHub Actions run", run_id, flush=True)
    while True:
        job = json.loads(read("gh", "api", f"repos/{REPO}/actions/runs/{run_id}"))
        if (job["head_sha"] != sha or job["head_branch"] != ref or
                job["path"] != ".github/workflows/vos-release.yml" or
                job["event"] != ("workflow_dispatch" if args.candidate else "push")):
            raise SystemExit("Unexpected release source")
        if job["conclusion"] and job["conclusion"] != "success":
            raise SystemExit("Build did not succeed")
        jobs = json.loads(read("gh", "api", job["jobs_url"]))["jobs"]
        if any(j["conclusion"] in ("failure", "cancelled") for j in jobs):
            raise SystemExit("A release job failed or was cancelled")
        if all(any(j["name"] == name and j["conclusion"] == "success" for j in jobs)
               for name in ("ViviCode mac arm64", "ViviCode mac x64", "ViviCode win x64")):
            if args.candidate or any(j["name"] == "vos-package" and j["conclusion"] == "success" for j in jobs):
                break
        time.sleep(20)
    attempt = job["run_attempt"]
    output = BUILD / version / f"mac-{run_id}-{attempt}"
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as temp:
        work = Path(temp)
        inputs = [prepare(run_id, version, arch, work) for arch in ("arm64", "x64")]
        proof = work / f"mac-{run_id}-{attempt}.cms"
        github("run", "download", run_id, "--name", "desktop-win-x64", "--dir", work / "windows")
        windows = work / "windows" / f"ViviCode-{version}-win-x64.exe"
        if not windows.is_file():
            raise SystemExit("Missing Windows installer")
        assets = sign(inputs, work, f"{REPO} {sha} {run_id} {attempt} {version}", proof, windows, version)
        if not args.candidate:
            tag = "v" + version
            if github("release", "view", tag, "--json", "isDraft", "--jq", ".isDraft") != "true":
                raise SystemExit("Expected the paired draft release")
            github("release", "upload", tag, *assets, "--clobber")
            github("release", "upload", tag, proof, "--clobber")
        else:
            for asset in [*assets, proof]:
                shutil.move(asset, output / asset.name)
            print("Verified candidate assets:", output)



if __name__ == "__main__":
    main()
