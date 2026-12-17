import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { PointsPage } from "@/components/pages/points";
import { pointsCompareView } from "@pitwall/core/f1/points-compare";
import { getDb } from "@/lib/server";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Points systems" };

	return { metadata, props: { view: pointsCompareView(getDb()) } };
});

export const Route = createFileRoute("/points/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <PointsPage {...Route.useLoaderData().props} />;
}
