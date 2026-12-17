import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { completedRaces } from "@pitwall/core/f1/dataset";
import { recordIndex } from "@pitwall/core/f1/records";
import { AiPage } from "@/components/pages/ai";
import { getDb } from "@/lib/server";
import { SITE_URL } from "@/lib/site";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = {
		title: "Use Pitwall with ChatGPT, Claude and other AI assistants",
		description:
			"Connect ChatGPT, Claude or any MCP-compatible AI assistant to Pitwall and ask it anything about Formula 1 history since 1950.",
	};
	const db = getDb();
	const { meta } = db;
	const raced = db.years.filter((y) => completedRaces(db, y).length);
	return {
		metadata,
		props: {
			view: {
				endpoint: `${SITE_URL}/mcp`,
				firstYear: meta.firstYear,
				lastYear: raced[raced.length - 1] ?? meta.lastCompletedYear,
				races: raced.reduce((n, y) => n + completedRaces(db, y).length, 0),
				drivers: db.resultsByDriver.size,
				records: recordIndex().length,
				f1dbRelease: meta.release?.tag ?? null,
				jolpica: meta.jolpica
					? { dumpDate: meta.jolpica.dumpDate, lapsFrom: meta.jolpica.lapsFrom, pitStopsFrom: meta.jolpica.pitStopsFrom }
					: null,
			},
		},
	};
});

export const Route = createFileRoute("/ai/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <AiPage {...Route.useLoaderData().props} />;
}
