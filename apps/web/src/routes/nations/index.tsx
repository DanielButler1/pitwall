import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { NationsPage } from "@/components/pages/entities";
import { getDb } from "@/lib/server";
import { nationsView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Nations" };

	return { metadata, props: { view: nationsView(getDb()) } };
});

export const Route = createFileRoute("/nations/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <NationsPage {...Route.useLoaderData().props} />;
}
