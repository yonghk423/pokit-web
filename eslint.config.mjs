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
    "dist/**",
    "public/storybook/**",
    "storybook-static/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Client-only init (shuffle / in-app detect) intentionally syncs after mount
      // to avoid SSR hydration mismatches.
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;
