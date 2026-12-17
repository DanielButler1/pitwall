import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { SuppliersPage } from "@/components/pages/entities";
import { getDb } from "@/lib/server";
import { tyresView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Tyres" };

	return { metadata, props: { view: tyresView(getDb()) } };
});

export const Route = createFileRoute("/tyres/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <SuppliersPage {...Route.useLoaderData().props} />;
}
