import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useMemo, type ComponentProps } from "react";

export function usePathname() {
	return useLocation({ select: (location) => location.pathname });
}

export function useSearchParams() {
	const search = useLocation({ select: (location) => location.searchStr });
	return useMemo(() => new URLSearchParams(search), [search]);
}

export function useRouter() {
	const navigate = useNavigate();
	return useMemo(
		() => ({
			push: (href: string) => navigate({ href }),
			replace: (href: string, options?: { scroll?: boolean }) => navigate({ href, replace: true, resetScroll: options?.scroll }),
		}),
		[navigate],
	);
}

type Props = ComponentProps<"a"> & { href: string; prefetch?: boolean | null; scroll?: boolean };
export default function SiteLink({ href, prefetch, scroll, ...props }: Props) {
	if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/random/")) return <a href={href} {...props} />;
	const url = new URL(href, "https://pitwall.phaseo.app");
	return (
		<Link
			{...props}
			to={url.pathname}
			search={Object.fromEntries(url.searchParams)}
			hash={url.hash.slice(1)}
			preload={prefetch === false ? false : "intent"}
			resetScroll={scroll}
		/>
	);
}
