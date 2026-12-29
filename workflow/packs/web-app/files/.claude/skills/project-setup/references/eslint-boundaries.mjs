import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

// ESLint with feature boundaries: shared code, features and app routes (see the folder-structure rule).
// create-loxper writes this file; /setup-project merges it into an existing config.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: { boundaries },
    settings: {
      "boundaries/legacy-warnings": false,
      "boundaries/include": ["**/*"],
      "boundaries/elements": [
        {
          mode: "full",
          type: "shared",
          pattern: [
            "src/components/**/*",
            "src/hooks/**/*",
            "src/lib/**/*",
            "src/server/**/*",
            "src/utils/**/*",
            "src/types/**/*",
            "src/styles/**/*",
          ],
        },
        {
          // The design confirmed in Loxper Studio, with its made-up data. A screen asks it for data until it gets the real one.
          mode: "full",
          type: "design",
          pattern: ["src/design/**/*"],
        },
        {
          mode: "full",
          type: "feature",
          capture: ["featureName"],
          pattern: ["src/features/*/**/*"],
        },
        {
          mode: "full",
          type: "app",
          capture: ["_", "fileName"],
          pattern: ["src/app/**/*"],
        },
        {
          mode: "full",
          type: "neverImport",
          pattern: [
            "/*",
            "supabase/**/*",
            "proxy.ts",
            "src/proxy.ts",
            "*.config.mjs",
            "*.config.ts",
            "tsconfig.json",
          ],
        },
      ],
    },
    rules: {
      // An apostrophe in a sentence is fine as it is. These two are usually a typo.
      "react/no-unescaped-entities": ["error", { forbid: [">", "}"] }],
      "boundaries/no-unknown-dependencies": ["error"],
      "boundaries/no-unknown-files": ["error"],
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          rules: [
            {
              from: { element: { type: ["shared", "design"] } },
              allow: { to: { element: { type: ["shared", "design"] } } },
            },
            {
              from: { element: { type: "feature" } },
              allow: { to: { element: { type: "shared" } } },
            },
            {
              // A feature may import itself, never another feature.
              from: { element: { type: "feature" } },
              allow: {
                to: {
                  element: {
                    type: "feature",
                    captured: {
                      featureName: "{{ from.element.captured.featureName }}",
                    },
                  },
                },
              },
            },
            {
              from: { element: { type: ["app", "neverImport"] } },
              allow: {
                to: { element: { type: ["shared", "feature", "design"] } },
              },
            },
            {
              from: { element: { type: "app" } },
              allow: {
                to: {
                  element: { type: "app", captured: { fileName: "*.css" } },
                },
              },
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".claude/**",
    "docs/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "eslint.config.mjs",
  ]),
]);

export default eslintConfig;
