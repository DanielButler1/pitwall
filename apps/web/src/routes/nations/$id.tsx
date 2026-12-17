import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { NationPage } from "@/components/pages/entities";
import { describe, getDb } from "@/lib/server";
import { nationView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { id } = params;
			return { title: getDb().countries.get(id)?.name ?? "Nation", description: describe("nation", id) };
		})();
		const view = nationView(getDb(), params.id);
		if (!view) throw notFound();
		return { metadata, props: { view: view } };
	});

export const Route = createFileRoute("/nations/$id")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <NationPage {...Route.useLoaderData().props} />;
}
