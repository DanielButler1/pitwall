import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { PredictGame } from "@/components/play/predict";

export const Route = createFileRoute("/play/predict/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Race prediction",
			description:
				"A daily Formula 1 puzzle: a historical race's starting grid. Predict the top six and the fastest lap, then see how it really finished.",
		}),
	component: Page,
});

function Page() {
	return <PredictGame />;
}
