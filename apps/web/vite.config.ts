import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
	resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
	plugins: [
		// sql.js probes the Web Worker location even when given a compiled WASM
		// module. workerd has no location, and never fetches the WASM by URL.
		{
			name: "sql-js-worker-location",
			enforce: "pre",
			transform(code, id) {
				if (id.endsWith("/sql.js/dist/sql-wasm-browser.js"))
					return { code: code.replace("self.location.href", "self.location?.href"), map: null };
			},
		},
		cloudflare({ viteEnvironment: { name: "ssr" } }),
		tanstackStart(),
		react(),
	],
	worker: { format: "es" },
});
