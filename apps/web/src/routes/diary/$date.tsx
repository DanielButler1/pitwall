import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { DiaryPage } from "@/components/pages/diary";
import { MONTHS, diaryView, parseDiarySlug } from "@pitwall/core/f1/diary";
import { getDb } from "@/lib/server";

const load = createServerFn({ method: "GET" })
	.validator(z.object({ date: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = data;
		const metadata = (() => {
			const d = parseDiarySlug(params.date);
			return { title: d ? `${d.day} ${MONTHS[d.month - 1]}` : "Diary" };
		})();
		const d = parseDiarySlug(params.date);
		if (!d) throw notFound();
		return { metadata, props: { view: diaryView(getDb(), d.month, d.day) } };
	});

export const Route = createFileRoute("/diary/$date")({
	loader: ({ params }) => load({ data: params }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <DiaryPage {...Route.useLoaderData().props} />;
}
