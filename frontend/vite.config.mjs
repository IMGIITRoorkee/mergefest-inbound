import { readFile } from "node:fs/promises";
import { defineConfig, transformWithOxc } from "vite";
import react from "@vitejs/plugin-react";

// The source keeps JSX in .js files, as Create React App allowed, so compile them as JSX.
const srcJs = /\/src\/.*\.js$/;

function jsxInJs() {
  let config;
  return {
    name: "inbound:jsx-in-js",
    enforce: "pre",
    configResolved(resolved) {
      config = resolved;
    },
    transform: {
      filter: { id: srcJs },
      async handler(code, id) {
        const dev = config.command === "serve" && config.mode !== "test";
        const result = await transformWithOxc(
          code,
          id,
          {
            lang: "jsx",
            jsx: { runtime: "automatic", development: dev, refresh: dev },
          },
          undefined,
          config,
        );
        return { code: result.code, map: result.map };
      },
    },
  };
}

// The dependency scan reads the source too, before any plugin above runs.
const scanJsAsJsx = {
  name: "inbound:scan-jsx-in-js",
  load: {
    filter: { id: srcJs },
    async handler(id) {
      return { code: await readFile(id, "utf8"), moduleType: "jsx" };
    },
  },
};

export default defineConfig({
  plugins: [jsxInJs(), react({ include: /\.(js|jsx)$/ })],
  server: {
    // The backend only accepts logins from FRONTEND_HOST, port 3000 by default.
    port: 3000,
  },
  optimizeDeps: { rolldownOptions: { plugins: [scanJsAsJsx] } },
  build: {
    outDir: "build",
    rolldownOptions: {
      output: {
                strictExecutionOrder: true,
        codeSplitting: {
          // Move only the matched packages. Without this, what they import comes along, and
          // the sign-in page ends up downloading grid code.
          includeDependenciesRecursively: false,
          groups: [
            // Keeps the data grid's file under Vite's 500 kB warning.
            {
              name: "grid-internals",
                            test: /node_modules[\\/]@mui[\\/](x-(internals|virtualizer)|x-data-grid[\\/](colDef|constants|locales))[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    // test(), expect() and the cleanup after each test work without imports, as in Jest.
    globals: true,
    setupFiles: "./src/setupTests.js",
  },
});
