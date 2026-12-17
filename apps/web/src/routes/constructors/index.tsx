import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { ConstructorsPage } from "@/components/pages/people";
import { getDb } from "@/lib/server";
import { constructorsView } from "@pitwall/core/f1/views";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Constructors" };

	return { metadata, props: { view: constructorsView(getDb()) } };
});

export const Route = createFileRoute("/constructors/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <ConstructorsPage {...Route.useLoaderData().props} />;
}
