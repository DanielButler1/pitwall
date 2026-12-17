import type { PageMeta } from "./head";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

export type StaticOgKind = "race" | "driver" | "season";

/** Stable share URLs supported by the Worker across deployments. */
export function staticOgUrl(kind: StaticOgKind, id: string): string {
	return `/social/${kind}/${encodeURIComponent(id)}.png`;
}

export function staticOgMetadata(kind: StaticOgKind, id: string, alt: string): Pick<PageMeta, "openGraph" | "twitter"> {
	const image = { url: staticOgUrl(kind, id), ...OG_SIZE, alt };
	return {
		openGraph: { siteName: "Pitwall", type: "website", images: [image] },
		twitter: { card: "summary_large_image", images: [image] },
	};
}
