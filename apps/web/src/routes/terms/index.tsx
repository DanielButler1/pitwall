import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { TermsPage } from "@/components/pages/legal";

export const Route = createFileRoute("/terms/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Terms of use",
			description: "The terms for using Pitwall's website, AI server and Android app.",
		}),
	component: Page,
});

function Page() {
	return <TermsPage />;
}
