import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { Suspense } from "react";
import { Lab } from "@/components/lab/lab";

export const Route = createFileRoute("/lab/")({
	head: ({ match }) => pageHead(match.pathname.replace(/\/$/, ""), { title: "Lab" }),
	component: Page,
});

function Page() {
	return (
		<Suspense>
			<Lab />
		</Suspense>
	);
}
