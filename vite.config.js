import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Use one stable public marketing origin across builds; preview deploy URLs are not canonical.
// An explicit HTTPS public URL can override the production host.
const publicOrigin = {
  name: "pronto-public-origin",
  transformIndexHtml(html) {
    const configured = process.env.VITE_PUBLIC_SITE_URL;
    if (!configured) return html;
    const url = new URL(configured);
    if (url.protocol !== "https:") throw new Error("A URL pública precisa usar HTTPS.");
    return html.replaceAll("https://usarpronto.pages.dev", url.origin);
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), publicOrigin],
});
