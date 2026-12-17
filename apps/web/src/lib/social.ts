import { compareQuery } from "@pitwall/core/f1/compare";
import { entityOgImage, siteOgImage, sectionOgImage } from "./og-cards";
import { recordOgImage, gameOgImage, teammatesOgImage, diaryOgImage, compareOgImage } from "./og-pages";

const kinds = {
	drivers: "driver",
	constructors: "team",
	circuits: "circuit",
	"grands-prix": "grandPrix",
	engines: "engine",
	tyres: "tyre",
	nations: "nation",
	seasons: "season",
} as const;

export function socialImage(url: URL) {
	const path = url.pathname;
	const staticImage = path.match(/^\/social\/(driver|race|season)\/([^/]+)\.png$/);
	if (staticImage) return entityOgImage(staticImage[1] as "driver" | "race" | "season", decodeURIComponent(staticImage[2]));
	if (path === "/og/compare") {
		const { kind, ids } = compareQuery(url.searchParams);
		return compareOgImage(kind, ids);
	}
	if (path.startsWith("/og/records/")) return recordOgImage(decodeURIComponent(path.slice(12)));
	if (!path.endsWith("/opengraph-image")) return new Response("Not found", { status: 404 });
	const [section, id, b] = path.split("/").slice(1, -1).map(decodeURIComponent);
	if (!section || section === "share") return siteOgImage();
	if (!id) return sectionOgImage(section);
	if (section === "diary") return diaryOgImage(id);
	if (section === "teammates" && b) return teammatesOgImage(id, b);
	if (section === "races" && b) return entityOgImage("race", id + "-" + b);
	if (section === "play") return gameOgImage(id);
	if (Object.hasOwn(kinds, section)) return entityOgImage(kinds[section as keyof typeof kinds], id);
	return new Response("Not found", { status: 404 });
}
