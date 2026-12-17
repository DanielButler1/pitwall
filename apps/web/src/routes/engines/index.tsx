import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { SuppliersPage } from "@/components/pages/entities";
import { getDb } from "@/lib/server";
import { enginesView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Engines" };

	return { metadata, props: { view: enginesView(getDb()) } };
});

export const Route = createFileRoute("/engines/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <SuppliersPage {...Route.useLoaderData().props} />;
}
