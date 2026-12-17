/// <reference types="vite/client" />
declare module "cloudflare:workers" {
 export const env: { ASSETS: { fetch(request: Request): Promise<Response> } };
}
declare module "*.wasm?module" {
 const module: WebAssembly.Module;
 export default module;
}
