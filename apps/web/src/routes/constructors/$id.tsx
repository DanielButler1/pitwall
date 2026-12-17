import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { ConstructorPage } from "@/components/pages/profiles";
import { describe, getDb, getFactIndex } from "@/lib/server";
import { subjectFacts, upcomingAbout } from "@pitwall/core/f1/race-facts";
import { constructorView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { id } = params;
			return { title: getDb().constructors.get(id)?.name ?? "Constructor", description: describe("team", id) };
		})();
		const view = constructorView(getDb(), params.id);
		if (!view) throw notFound();
		return {
			metadata,
			props: {
				view: view,
				facts: subjectFacts(getDb(), getFactIndex(), "constructor", view.team.id),
				upcoming: upcomingAbout(getDb(), { constructor: view.team.id }),
			},
		};
	});

export const Route = createFileRoute("/constructors/$id")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <ConstructorPage {...Route.useLoaderData().props} />;
}
