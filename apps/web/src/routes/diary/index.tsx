import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import { pageHead } from "@/lib/head";
import { DiaryIndexPage } from "@/components/pages/diary";
import { diaryIndexView } from "@pitwall/core/f1/diary";
import { getDb } from "@/lib/server";

const load = createServerFn({ method: "GET" }).handler(async () => {
	const metadata = { title: "Diary" };

	return { metadata, props: { view: diaryIndexView(getDb()) } };
});

export const Route = createFileRoute("/diary/")({
	loader: () => load(),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <DiaryIndexPage {...Route.useLoaderData().props} />;
}
