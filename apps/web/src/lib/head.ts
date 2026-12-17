import { SITE_URL } from "./site";

export type PageMeta = {
	title?: string;
	description?: string;
	openGraph?: { siteName: string; type: string; images: { url: string; alt: string; width: number; height: number }[] };
	twitter?: { card: string; images: { url: string }[] };
};

export function pageHead(path: string, data: PageMeta = {}) {
	const title = data.title ? data.title + " | Pitwall" : "Pitwall: Formula 1 statistics and what-ifs";
	const description =
		data.description ?? "Every Formula 1 season, race, driver and team since 1950, plus a lab to rewrite history and browse the result.";
	const canonical = SITE_URL + (path || "/");
	const image = data.openGraph?.images[0];
	const fallback = path.startsWith("/u/") ? "/u" : ["/privacy", "/terms"].includes(path) ? "" : path;
	const src = SITE_URL + (image?.url ?? (fallback === "/" ? "" : fallback) + "/opengraph-image");
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:site_name", content: "Pitwall" },
			{ property: "og:type", content: "website" },
			{ property: "og:url", content: canonical },
			{ property: "og:image", content: src },
			{ property: "og:image:alt", content: image?.alt ?? title },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:image", content: src },
			...(/^\/(u\/|share$)/.test(path) ? [{ name: "robots", content: "noindex" }] : []),
		],
		links: [{ rel: "canonical", href: canonical }],
	};
}
