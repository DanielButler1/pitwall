import { createServerEntry, createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { asset, loadDataset } from "./lib/server";
import { SITE_URL } from "./lib/site";
import sitemap from "./app/sitemap";
import { GET as random } from "./app/random/[kind]/route";

const render = createStartHandler(defaultStreamHandler);

export default createServerEntry({
	async fetch(request, opts) {
		const url = new URL(request.url);
		const path = url.pathname;
		if (path === "/robots.txt") {
			return new Response(
				"User-agent: *\nAllow: /\nDisallow: /u/\nDisallow: /share\nDisallow: /search-index\nDisallow: /random/\nSitemap: " +
					SITE_URL +
					"/sitemap.xml\n",
			);
		}
		if (path === "/search-index") return asset("/data/search-index.json");
		await loadDataset();
		if (path === "/mcp") {
			const mcp = await import("./app/mcp/route");
			if (request.method === "OPTIONS") return mcp.OPTIONS();
			if (!["POST", "DELETE", "GET"].includes(request.method)) return new Response(null, { status: 405 });
			return mcp.GET(request);
		}
		if (path === "/sitemap.xml") {
			const entries = sitemap().map(
				({ url, lastModified }) => "<url><loc>" + url.replaceAll("&", "&amp;") + "</loc><lastmod>" + lastModified + "</lastmod></url>",
			);
			return new Response(
				'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
					entries.join("") +
					"</urlset>",
				{ headers: { "content-type": "application/xml; charset=utf-8" } },
			);
		}
		if (path.startsWith("/random/")) return random(request, { params: Promise.resolve({ kind: path.slice(8) }) });
		if (path.endsWith("/opengraph-image") || path.startsWith("/og/") || path.startsWith("/social/")) {
			const { socialImage } = await import("./lib/social");
			return socialImage(url);
		}
		return render(request, opts);
	},
});
