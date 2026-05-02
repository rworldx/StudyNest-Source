import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "node_modules/",
      "logs/",
      "test-*.js",
      "test_*.js",
      "scripts/",
      "socket-test-client.html",
      "eslint.config.mjs",
    ],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      "no-unused-vars": ["warn", {
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_",
        "caughtErrorsIgnorePattern": "^_"
      }],
      "no-undef": "error",
      "no-constant-condition": "warn",
      "no-empty": ["warn", { "allowEmptyCatch": true }],
      "no-useless-escape": "warn",
      "no-prototype-builtins": "off",
      "preserve-caught-error": "off",
    },
  },
  // Override for .mjs files (ES modules)
  {
    files: ["**/*.mjs"],
    languageOptions: {
      sourceType: "module",
    },
  },
];
