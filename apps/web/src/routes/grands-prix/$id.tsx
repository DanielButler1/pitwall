import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { GrandPrixPage } from "@/components/pages/entities";
import { describe, getDb, getFactIndex } from "@/lib/server";
import { upcomingAbout, venueFacts } from "@pitwall/core/f1/race-facts";
import { grandPrixView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { id } = params;
			return { title: getDb().grandsPrix.get(id)?.fullName ?? "Grand Prix", description: describe("grandPrix", id) };
		})();
		const view = grandPrixView(getDb(), params.id);
		if (!view) throw notFound();
		return {
			metadata,
			props: {
				view: view,
				facts: venueFacts(getDb(), getFactIndex(), { grandPrixId: view.gp.id }),
				upcoming: upcomingAbout(getDb(), { grandPrixId: view.gp.id }),
			},
		};
	});

export const Route = createFileRoute("/grands-prix/$id")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <GrandPrixPage {...Route.useLoaderData().props} />;
}
