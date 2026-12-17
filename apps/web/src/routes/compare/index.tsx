import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pageHead } from "@/lib/head";
import { Suspense } from "react";
import { CompareRoute } from "@/components/pages/compare-route";
import { compareNames, compareQuery } from "@pitwall/core/f1/compare";
import { OG_SIZE } from "@/lib/static-og";
import { getDb } from "@/lib/server";

const load = createServerFn({ method: "GET" })
	.validator(z.string().max(8192))
	.handler(async ({ data }) => {
		const metadata = (() => {
			const { kind, ids } = compareQuery(new URLSearchParams(data));
			const names = compareNames(getDb(), kind, ids);
			const title = names.length >= 2 ? names.join(" vs ") : "Compare";
			const query = ids.length ? `?${kind === "team" ? "t" : "d"}=${ids.map(encodeURIComponent).join(",")}` : "";
			return {
				title,
				// replaces the layout's openGraph, so its fields are repeated
				openGraph: {
					siteName: "Pitwall",
					type: "website",
					images: [{ url: `/og/compare${query}`, ...OG_SIZE, alt: `${title} on Pitwall` }],
				},
			};
		})();

		return { metadata, props: {} };
	});

export const Route = createFileRoute("/compare/")({
	loaderDeps: ({ search }) => search,
	loader: ({ location }) => load({ data: location.searchStr }),
	head: ({ match, loaderData }) => pageHead(match.pathname.replace(/\/$/, ""), loaderData?.metadata),
	component: Page,
});

function Page() {
	return (
		<Suspense>
			<CompareRoute />
		</Suspense>
	);
}
