import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { DriversPage } from "@/components/pages/people";
import { getDb } from "@/lib/server";
import { driversView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Drivers" };

	return { metadata, props: { view: driversView(getDb()) } };
});

export const Route = createFileRoute("/drivers/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <DriversPage {...Route.useLoaderData().props} />;
}
