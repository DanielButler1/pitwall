import { AnalyticsChoice } from "@/components/analytics-choice";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import css from "@/app/globals.css?url";
import flags from "flag-icons/css/flag-icons.min.css?url";
import Link from "@/lib/navigation";
import ErrorPage from "@/app/error";
import NotFound from "@/app/not-found";
import { ThemeProvider } from "next-themes";
import { EntityCards } from "@/components/entity-cards";
import { SiteHeader } from "@/components/site-header";
import { Toaster } from "@/components/ui/sonner";
import { getDb } from "@/lib/server";

const datasetInfo = createServerFn({ method: "GET" }).handler(async () => {
	const { release, firstYear, lastCompletedYear, jolpica } = getDb().meta;
	return { release, firstYear, lastCompletedYear, jolpica };
});

export const Route = createRootRoute({
	loader: () => datasetInfo(),
	head: () => ({
		meta: [{ charSet: "utf-8" }, { name: "viewport", content: "width=device-width, initial-scale=1" }],
		links: [
			{ rel: "stylesheet", href: css },
			{ rel: "stylesheet", href: flags },
			{ rel: "icon", href: "/icon.svg" },
		],
	}),
	component: Layout,
	shellComponent: Document,
	notFoundComponent: NotFound,
	errorComponent: ({ error, reset }) => <ErrorPage error={error instanceof Error ? error : new Error(String(error))} retry={reset} />,
});

function Document({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body className="min-h-dvh antialiased">
				{children}
				<Scripts />
			</body>
		</html>
	);
}

function Layout() {
	const meta = Route.useLoaderData();
	return (
		<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
			<SiteHeader />
			<Outlet />
			<Toaster />
			<EntityCards />
			<footer className="text-muted-foreground mt-16 border-t px-4 py-8 text-xs sm:px-6 lg:px-10">
				Data:{" "}
				<a className="underline" href="https://github.com/f1db/f1db">
					F1DB
				</a>
				{meta.release && ` ${meta.release.tag}`} (CC BY 4.0), seasons {meta.firstYear}–{meta.lastCompletedYear}.
				{meta.jolpica && (
					<>
						{" "}
						Lap charts:{" "}
						<a className="underline" href="https://github.com/jolpica/jolpica-f1">
							Jolpica F1
						</a>{" "}
						(free non-commercial data dump{meta.jolpica.dumpDate && ` of ${meta.jolpica.dumpDate}`}, laps since {meta.jolpica.lapsFrom}).
					</>
				)}{" "}
				Not affiliated with Formula 1.{" "}
				<Link className="underline" href="/ai">
					Use Pitwall with ChatGPT or Claude
				</Link>
				.{" "}
				<Link className="underline" href="/privacy">
					Privacy
				</Link>{" "}
				·{" "}
				<Link className="underline" href="/terms">
					Terms
				</Link>
				<AnalyticsChoice />
			</footer>
		</ThemeProvider>
	);
}
