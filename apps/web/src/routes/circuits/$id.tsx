import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { CircuitPage } from "@/components/pages/profiles";
import { describe, getDb, getFactIndex } from "@/lib/server";
import { upcomingAbout, venueFacts } from "@pitwall/core/f1/race-facts";
import { circuitView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { id } = params;
			return { title: getDb().circuits.get(id)?.fullName ?? "Circuit", description: describe("circuit", id) };
		})();
		const view = circuitView(getDb(), params.id);
		if (!view) throw notFound();
		return {
			metadata,
			props: {
				view: view,
				facts: venueFacts(getDb(), getFactIndex(), { circuitId: view.circuit.id }),
				upcoming: upcomingAbout(getDb(), { circuitId: view.circuit.id }),
			},
		};
	});

export const Route = createFileRoute("/circuits/$id")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <CircuitPage {...Route.useLoaderData().props} />;
}
