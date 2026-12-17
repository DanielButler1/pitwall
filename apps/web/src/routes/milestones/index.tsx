import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { MilestonesPage } from "@/components/pages/milestones";
import { milestonesView } from "@pitwall/core/f1/milestones";
import { getDb } from "@/lib/server";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Milestone watch" };

	return { metadata, props: { view: milestonesView(getDb()) } };
});

export const Route = createFileRoute("/milestones/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <MilestonesPage {...Route.useLoaderData().props} />;
}
