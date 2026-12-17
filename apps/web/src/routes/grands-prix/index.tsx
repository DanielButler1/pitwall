import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { GrandsPrixPage } from "@/components/pages/entities";
import { getDb } from "@/lib/server";
import { grandsPrixView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Grands Prix" };

	return { metadata, props: { view: grandsPrixView(getDb()) } };
});

export const Route = createFileRoute("/grands-prix/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <GrandsPrixPage {...Route.useLoaderData().props} />;
}
