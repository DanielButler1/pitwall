import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { ConstructorGame } from "@/components/play/constructor-guess";

export const Route = createFileRoute("/play/constructor/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Guess the constructor",
			description: "A daily Formula 1 puzzle: guess the mystery constructor in eight tries from nationality, years, engines and results.",
		}),
	component: Page,
});

function Page() {
	return <ConstructorGame />;
}
