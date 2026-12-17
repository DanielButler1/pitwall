import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { RacePage } from "@/components/pages/race";
import { describe, getDb } from "@/lib/server";
import { raceView } from "@pitwall/core/f1/views";
import { factsFor, sprintFacts } from "@pitwall/core/f1/race-facts";
import { staticOgMetadata } from "@/lib/static-og";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ year: z.string().max(512), round: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { year, round } = params;
			const view = raceView(getDb(), Number(year), Number(round));
			return {
				title: view ? `${year} ${view.race.name} Grand Prix` : "Race",
				description: describe("race", `${year}-${round}`),
				...staticOgMetadata("race", `${Number(year)}-${Number(round)}`, "A Formula 1 race's result on Pitwall"),
			};
		})();
		const { year, round } = params;
		const view = raceView(getDb(), Number(year), Number(round));
		if (!view) throw notFound();
		return {
			metadata,
			props: {
				view: view,
				labHref: `/lab?race=${view.raceId}`,
				facts: { ...factsFor(getDb(), view.raceId), sprint: sprintFacts(getDb(), view.raceId) },
			},
		};
	});

export const Route = createFileRoute("/races/$year/$round")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <RacePage {...Route.useLoaderData().props} />;
}
