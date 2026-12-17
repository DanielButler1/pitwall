import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { DriverPage } from "@/components/pages/profiles";
import { describe, getDb, getFactIndex } from "@/lib/server";
import { subjectFacts, upcomingAbout } from "@pitwall/core/f1/race-facts";
import { driverTeammatesView } from "@pitwall/core/f1/teammates";
import { driverView } from "@pitwall/core/f1/views";
import { staticOgMetadata } from "@/lib/static-og";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { id } = params;
			return {
				title: getDb().drivers.get(id)?.name ?? "Driver",
				description: describe("driver", id),
				...staticOgMetadata("driver", id, "A Formula 1 driver's career on Pitwall"),
			};
		})();
		const id = params.id;
		const view = driverView(getDb(), id);
		if (!view) throw notFound();
		return {
			metadata,
			props: {
				view: view,
				asOf: new Date().toISOString().slice(0, 10),
				teammates: driverTeammatesView(getDb(), id),
				facts: subjectFacts(getDb(), getFactIndex(), "driver", id),
				upcoming: upcomingAbout(getDb(), { driver: id }),
			},
		};
	});

export const Route = createFileRoute("/drivers/$id")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <DriverPage {...Route.useLoaderData().props} />;
}
