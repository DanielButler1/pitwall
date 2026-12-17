import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { RecordCategoryPage } from "@/components/pages/records";
import { findRecord, recordCategoryView } from "@pitwall/core/f1/records";
import { OG_SIZE } from "@/lib/static-og";
import { getDb } from "@/lib/server";

const idOf = (slug: string[]) => slug.join("/");
const load = createServerFn({ method: "GET" })
	.validator(z.object({ _splat: z.string().max(512) }))
	.handler(async ({ data }) => {
		const params = { slug: data._splat.split("/") };
		const metadata = (() => {
			const { slug } = params;
			const meta = findRecord(idOf(slug));
			if (!meta) return { title: "Records" };
			const title = `${meta.family}: ${meta.title} | Records`;
			return {
				title,
				// its share picture is drawn by src/app/og/records (an opengraph-image file can't follow a catch-all segment);
				// this replaces the layout's openGraph, so its fields are repeated
				openGraph: {
					siteName: "Pitwall",
					type: "website",
					images: [{ url: `/og/records/${slug.join("/")}`, ...OG_SIZE, alt: `${title} on Pitwall` }],
				},
			};
		})();
		const view = recordCategoryView(getDb(), idOf(params.slug));
		if (!view) throw notFound();
		return { metadata, props: { view: view } };
	});

export const Route = createFileRoute("/records/$")({
	loader: ({ params }) => load({ data: { _splat: params._splat ?? "" } }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return <RecordCategoryPage {...Route.useLoaderData().props} />;
}
