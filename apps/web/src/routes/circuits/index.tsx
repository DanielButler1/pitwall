import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { CircuitsPage } from "@/components/pages/profiles";
import { getDb } from "@/lib/server";
import { circuitsView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Circuits" };

	return { metadata, props: { view: circuitsView(getDb()) } };
});

export const Route = createFileRoute("/circuits/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <CircuitsPage {...Route.useLoaderData().props} />;
}
