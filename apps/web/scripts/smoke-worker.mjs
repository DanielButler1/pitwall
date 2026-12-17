// Run against a built preview or the deployed Worker.
import assert from "node:assert/strict";

const origin = new URL(process.argv[2] ?? "http://localhost:8787");
const visit = (path, init) => fetch(new URL(path, origin), { redirect: "manual", ...init });
const sitemap = await (await visit("/sitemap.xml")).text();
const paths = new Set(["/", "/u/demo", "/share", "/teammates/lewis-hamilton/nico-rosberg", "/compare?d=lewis-hamilton,max-verstappen"]);
const sections = new Set();
for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
	const { pathname } = new URL(url);
	const parts = pathname.split("/");
	if (parts.length <= 2 || parts[1] === "play") paths.add(pathname);
	else if (!sections.has(parts[1])) {
		sections.add(parts[1]);
		paths.add(pathname);
	}
}
assert.ok(paths.size >= 46, "Expected every route family in the sitemap");
for (const path of paths) {
	const response = await visit(path);
	const html = await response.text();
	assert.equal(response.status, 200, path);
	assert.match(html, /<title>[^<]*Pitwall/, path);
	assert.doesNotMatch(html, /Something went wrong|Unhandled Server Error/, path);
}
assert.equal((await visit("/drivers/unknown-driver")).status, 404);
assert.equal((await visit("/random/race")).status, 307);
for (const path of ["/opengraph-image", "/social/driver/lewis-hamilton.png", "/og/compare?d=lewis-hamilton,max-verstappen"]) {
	const image = await visit(path);
	assert.equal(image.headers.get("content-type"), "image/png", path);
	assert.equal(
		Buffer.from(await image.arrayBuffer())
			.subarray(1, 4)
			.toString(),
		"PNG",
		path,
	);
}
async function tool(name, args) {
	const response = await visit("/mcp", {
		method: "POST",
		headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
	});
	const { result } = await response.json();
	assert.ok(!result.isError, result.content[0].text);
	return JSON.parse(result.content[0].text);
}
const query = await tool("run_sql", { sql: "SELECT count(*) FROM drivers" });
assert.ok(query.rows[0][0] > 800);
const race = await tool("get_race", { year: 2024, round: 1 });
assert.equal(race.race.name, "Bahrain");
assert.ok(race.lapData.pitStops.length > 0);
console.log("Verified", paths.size, "pages, 404, random redirect, social images, SQL and race data.");
