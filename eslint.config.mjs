import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Build folder of the end-to-end dev server and Playwright output.
    ".next-e2e/**",
    ".e2e/**",
    "test-results/**",
    "playwright-report/**",
    // Local video presentation (own Remotion project, not part of the app).
    "presentation/**",
  ]),
]);

export default eslintConfig;
