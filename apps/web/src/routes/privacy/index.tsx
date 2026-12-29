import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { PrivacyPage } from "@/components/pages/legal";

export const Route = createFileRoute("/privacy/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Privacy policy",
			description: "What Pitwall's website, AI server and Android app collect and how to manage optional analytics cookies.",
		}),
	component: Page,
});

function Page() {
	return <PrivacyPage />;
}
