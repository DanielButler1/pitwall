// Downloads an F1DB release (split JSON) into ./f1db for scripts/build-data.mjs.
// scripts/prepare-data.mjs runs it with the tag pinned in data/sources.json.
//
//   node scripts/update-f1db.mjs            (latest stable release)
//   node scripts/update-f1db.mjs v2026.22.0 (a specific tag)
//
// F1DB ships npm-style .tgz archives (files under package/data/); it dropped .zip from 2027.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dest = join(root, "f1db");
const tag = process.argv[2];
const ASSET = "f1db-json-splitted.tgz";

const headers = { "User-Agent": "pitwall-f1db-updater", Accept: "application/vnd.github+json" };
// Anonymous API calls share a small hourly limit per IP, which CI runners often exhaust
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
const api = tag
	? `https://api.github.com/repos/f1db/f1db/releases/tags/${tag}`
	: "https://api.github.com/repos/f1db/f1db/releases/latest";

/** The regular files in a tar archive, as [path, bytes]. Enough for npm-style archives. */
function* untar(buf) {
	const str = (start, len) => buf.subarray(start, start + len).toString("utf8").replace(/\0.*$/s, "");
	let longName = null;
	for (let off = 0; off + 512 <= buf.length; ) {
		if (buf[off] === 0) break; // end-of-archive block
		const size = parseInt(str(off + 124, 12).trim() || "0", 8);
		const type = String.fromCharCode(buf[off + 156] || 48);
		const prefix = str(off + 345, 155);
		const path = longName ?? (prefix ? `${prefix}/${str(off, 100)}` : str(off, 100));
		const body = buf.subarray(off + 512, off + 512 + size);
		off += 512 + Math.ceil(size / 512) * 512;
		longName = null;
		if (type === "L") longName = body.toString("utf8").replace(/\0.*$/s, "");
		else if (type === "x") longName = body.toString("utf8").match(/\d+ path=([^\n]*)\n/)?.[1] ?? null;
		else if (type === "0") yield [path, body];
	}
}

const res = await fetch(api, { headers });
if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
const release = await res.json();
const asset = release.assets?.find((a) => a.name === ASSET);
if (!asset) throw new Error(`Release ${release.tag_name} has no ${ASSET}`);

console.log(`Downloading F1DB ${release.tag_name} (${(asset.size / 1024 / 1024).toFixed(1)} MB)…`);
const download = await fetch(asset.browser_download_url, { headers: { "User-Agent": headers["User-Agent"] } });
if (!download.ok) throw new Error(`Download failed: ${download.status}`);
const tar = gunzipSync(Buffer.from(await download.arrayBuffer()));

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
let count = 0;
for (const [path, bytes] of untar(tar)) {
	const name = path.split("/").pop();
	if (!name?.endsWith(".json") || name === "package.json") continue;
	writeFileSync(join(dest, name), bytes);
	count++;
}
if (!count) throw new Error(`${ASSET} in ${release.tag_name} held no JSON files`);
writeFileSync(
	join(dest, "f1db-release.json"),
	JSON.stringify({ sourceRepo: "f1db/f1db", tag: release.tag_name, publishedAt: release.published_at, downloadedAt: new Date().toISOString() }, null, 2),
);
console.log(`Installed ${count} files into ${dest}`);
