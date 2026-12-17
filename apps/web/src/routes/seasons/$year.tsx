import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { SeasonPage } from "@/components/pages/season";
import { seasonProgression } from "@pitwall/core/f1/progression";
import { describe, getDb, getFactIndex } from "@/lib/server";
import { seasonFacts } from "@pitwall/core/f1/race-facts";
import { seasonView } from "@pitwall/core/f1/views";
import { staticOgMetadata } from "@/lib/static-og";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ year: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { year } = params;
			return {
				title: `${year} season`,
				description: describe("season", year),
				...staticOgMetadata("season", String(Number(year)), "A Formula 1 season on Pitwall"),
			};
		})();
		const year = Number(params.year);
		const view = seasonView(getDb(), year);
		if (!view) throw notFound();
		return {
			metadata,
			props: { view: view, progression: seasonProgression(getDb(), year), facts: seasonFacts(getDb(), getFactIndex(), year) },
		};
	});

export const Route = createFileRoute("/seasons/$year")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <SeasonPage {...Route.useLoaderData().props} />;
}
