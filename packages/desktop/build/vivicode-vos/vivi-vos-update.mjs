import { createHash, verify } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

const releases = 'https://github.com/ictrektech/ViviCode/releases/';
const publicKey = `
-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAz1GwuJeAr1JU7AO9acoi
ElC6Ztg/QcDKFRCCCbp+38qwVe/Z/oz2MxhWssOXofB7SJdJzD2uHqhRdN6JU0Rm
Nn1GoJlJZY/PPw8Z/c1wDdgfl3AEL4P4A6xhS7ve08z//L4eL/tvbgBxYozRoTRc
xWkmq+hXZd4k6mNBLBrAcQvB6CJmLjjml1h+zgefVIEBry4tomjkgK6NC0K7aQlU
Q0+EhOQlzw2X5Lm/R+02DAi8QvLt0zszWBWRpdWFzOlIYPTjj1dWInVK0cYmhGwA
c1cSA19ldeOCnz9Ht5zvDyXVsFxxhEeAPyZMj2jWm1joVNToZhhRJ46jxt2w9xMb
XwIDAQAB
-----END PUBLIC KEY-----
`.trim();

function revision(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)-vos\.(0[1-9]|[1-9]\d)$/.exec(version);
  if (!match) throw new Error('Invalid ViviCode version');
  return match.slice(1).map(Number);
}

export function newer(version, current) {
  const installed = revision(current);
  const delta = revision(version).map((n, i) => n - installed[i]);
  return (delta.find(Boolean) ?? 0) > 0;
}

export function installer({ payload, signature }, platform, arch, key = publicKey) {
  if (!verify('sha256', Buffer.from(payload), key, Buffer.from(signature, 'base64'))) {
    throw new Error('Invalid update signature');
  }
  const { version, hashes } = JSON.parse(payload);
  revision(version);
  const suffix = platform === 'win32' ? 'win-x64.exe'
    : platform === 'darwin' && ['x64', 'arm64'].includes(arch) ? 'mac-' + arch + '.dmg' : null;
  if (!suffix) throw new Error('Unsupported platform');
  const name = 'ViviCode-' + version + '-' + suffix;
  const digest = hashes[name];
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('Missing installer checksum');
  return { version, name, digest };
}

async function retrieve(fetch, path, timeout, consume) {
  const routes = ['', 'https://ghfast.top/', 'https://gh-proxy.com/'];
  for (const prefix of routes) {
    const controller = new AbortController();
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), timeout);
    };
    try {
      reset();
      const r = await fetch(prefix + releases + path, {
        credentials: 'omit', cache: 'no-store', signal: controller.signal,
      });
      if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
      return await consume(r.body, reset);
    } catch (error) {
      if (prefix === routes.at(-1)) throw error;
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
}

export function latest(fetch, platform, arch, key = publicKey) {
  return retrieve(fetch, 'latest/download/ViviCode-update.json', 12000, async body => {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of body) {
      if ((bytes += chunk.length) > 16384) throw new Error('Invalid manifest size');
      chunks.push(chunk);
    }
    return installer(JSON.parse(Buffer.concat(chunks).toString()), platform, arch, key);
  });
}

// Destination is inside a fresh private directory. Never overwrite an existing download.
export function download(fetch, { version, name, digest }, file, progress) {
  return retrieve(fetch, 'download/v' + version + '/' + name, 30000, async (body, reset) => {
    const hash = createHash('sha256');
    let bytes = 0;
    try {
      await pipeline(body, async function* (source) {
        for await (const chunk of source) {
          reset();
          if ((bytes += chunk.length) > 2 ** 31) throw new Error('Installer too large');
          hash.update(chunk);
          progress?.(bytes);
          yield chunk;
        }
      }, createWriteStream(file, { flags: 'wx', mode: 0o600 }));
      if (hash.digest('hex') !== digest) throw new Error('Installer checksum mismatch');
    } catch (error) {
      if (error.code !== 'EEXIST') await rm(file, { force: true });
      throw error;
    }
  });
}
