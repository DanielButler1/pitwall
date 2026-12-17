import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { ShareOpener } from "@/components/lab/share-opener";

export const Route = createFileRoute("/share/")({
	head: ({ match }) => pageHead(match.pathname.replace(/\/$/, ""), { title: "Shared universe" }),
	component: Page,
});

function Page() {
	return <ShareOpener />;
}
