import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { CircuitGame } from "@/components/play/circuit-guess";

export const Route = createFileRoute("/play/circuit/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Guess the circuit",
			description:
				"A daily Formula 1 puzzle: guess the mystery circuit in eight tries from its country, distance and direction, layout and Grand Prix history.",
		}),
	component: Page,
});

function Page() {
	return <CircuitGame />;
}
