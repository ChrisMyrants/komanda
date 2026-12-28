import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// The layers from docs/architecture.md, as rules that fail the lint.
// The patterns match any import path that goes through the folder,
// such as "../ui/App" or "../../ui".
const noReact = {
  regex: "^react(-dom)?(/|$)",
  message: "src/game/ is pure logic and must not use React.",
};
const noStorage = {
  regex: "(^|/)storage(/|$)",
  message: "src/game/ must not depend on storage.",
};
const noUi = {
  regex: "(^|/)ui(/|$)",
  message: "Only the UI may depend on src/ui/.",
};

// no-restricted-imports only sees `import ... from`, so the other forms are
// not allowed in these folders: import("...") as code or as a type.
const noInlineImport = {
  selector: "ImportExpression, TSImportType",
  message: "Use a normal import at the top of the file.",
};

export default defineConfig(
  globalIgnores(["dist/", "coverage/", "playwright-report/", "test-results/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ["src/game/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [noReact, noStorage, noUi] },
      ],
      "no-restricted-syntax": [
        "error",
        noInlineImport,
        {
          // JSX uses React even without an import.
          selector: "JSXElement, JSXFragment",
          message: noReact.message,
        },
      ],
      // Every browser global: window, document, localStorage, indexedDB...
      // globalThis is added because it gives access to all of them.
      "no-restricted-globals": [
        "error",
        "globalThis",
        ...Object.keys(globals.browser),
      ],
    },
  },
  {
    files: ["src/storage/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noUi] }],
      "no-restricted-syntax": ["error", noInlineImport],
    },
  },
);
