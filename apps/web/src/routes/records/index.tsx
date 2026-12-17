import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { RecordsPage } from "@/components/pages/records";
import { recordsIndexView } from "@pitwall/core/f1/records";
import { getDb } from "@/lib/server";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Records" };

	return { metadata, props: { view: recordsIndexView(getDb()) } };
});

export const Route = createFileRoute("/records/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <RecordsPage {...Route.useLoaderData().props} />;
}
