import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { TeammatePairPage } from "@/components/pages/teammates";
import { getDb } from "@/lib/server";
import { teammatePairView } from "@pitwall/core/f1/teammates";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ a: z.string().max(512), b: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const { a, b } = params;
			const db = getDb();
			const name = (id: string) => db.drivers.get(decodeURIComponent(id))?.name ?? id;
			return { title: `${name(a)} vs ${name(b)}` };
		})();
		const { a, b } = params;
		const view = teammatePairView(getDb(), a, b);
		if (!view) throw notFound();
		return { metadata, props: { view: view } };
	});

export const Route = createFileRoute("/teammates/$a/$b")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <TeammatePairPage {...Route.useLoaderData().props} />;
}
