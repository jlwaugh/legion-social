import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

// Docs: https://rsbuild.rs/config/
export default defineConfig({
  plugins: [pluginReact()],
  server: {
    proxy: {
      "/api/nearblocks": {
        target: "https://api.nearblocks.io/v1/nfts",
        changeOrigin: true,
        pathRewrite: (path: string) => {
          // Extract path param: /api/nearblocks?path=/contract/holders&per_page=250
          // Should become: /contract/holders?per_page=250
          const url = new URL(path, "http://localhost");
          const apiPath = (url.searchParams.get("path") || "").replace(/^\//, "");
          url.searchParams.delete("path");
          const queryString = url.searchParams.toString();
          return `/${apiPath}${queryString ? `?${queryString}` : ""}`;
        },
        onProxyReq: (proxyReq) => {
          // Add API key in development only
          const apiKey = process.env.NEARBLOCKS_API_KEY;
          if (apiKey) {
            proxyReq.setHeader("Authorization", `Bearer ${apiKey}`);
          }
        },
      },
    },
  },
});
