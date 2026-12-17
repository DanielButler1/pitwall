import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { HomePage } from "@/components/pages/home";
import { onThisDayView } from "@pitwall/core/f1/diary";
import { milestoneWatch } from "@pitwall/core/f1/milestones";
import { getDb, getFactIndex } from "@/lib/server";
import { homeView } from "@pitwall/core/f1/views";
import { onThisDayFacts, raceEntries, seasonFacts, upcomingFacts } from "@pitwall/core/f1/race-facts";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = {};
	const now = new Date();
	const db = getDb();
	const index = getFactIndex();
	const view = homeView(db);
	const latest = view.latestRace && db.racesByYear.get(view.latestRace.race.year)?.find((r) => r.round === view.latestRace!.race.round);
	return {
		metadata,
		props: {
			view: view,
			milestones: milestoneWatch(db),
			onThisDay: onThisDayView(db, now.getUTCMonth() + 1, now.getUTCDate()),
			upcoming: upcomingFacts(db, 4),
			facts: {
				latest: latest ? raceEntries(db, index, latest.id) : [],
				season: view.titleFight ? seasonFacts(db, index, view.lastYear, 4) : [],
				onThisDay: onThisDayFacts(db, index, now.getUTCMonth() + 1, now.getUTCDate(), 3),
			},
		},
	};
});

export const Route = createFileRoute("/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <HomePage {...Route.useLoaderData().props} />;
}
