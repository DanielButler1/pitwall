import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { SeasonsPage } from "@/components/pages/season";
import { getDb } from "@/lib/server";
import { seasonsView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Seasons" };

	return { metadata, props: { view: seasonsView(getDb()) } };
});

export const Route = createFileRoute("/seasons/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <SeasonsPage {...Route.useLoaderData().props} />;
}
