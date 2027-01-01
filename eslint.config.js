import { dirname, relative, resolve } from "node:path";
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
const noMain = {
  regex: "(\\.\\./|(^|/)src/)main([.?]|$)",
  message: "src/main.tsx starts the app. Nothing may depend on it.",
};

// no-restricted-imports only sees `import ... from`, so the other forms are
// not allowed in these folders: import("...") as code or as a type.
const noInlineImport = {
  selector: "ImportExpression, TSImportType",
  message: "Use a normal import at the top of the file.",
};

// Every name that starts with "IDB" or "indexedDB", and the ways to reach it.
const databaseGlobals = Object.keys(globals.browser).filter((name) =>
  /^(IDB|indexedDB)/.test(name),
);
const noDatabase = "Only src/storage/ uses IndexedDB. Use GameStorage instead.";

// The app and the server meet only in src/game/. This is a rule of its own, because
// "../src/" means the app or the server's own code, depending on the file that says it.
const appAndServer = {
  create(context) {
    const placeOf = (path) =>
      relative(import.meta.dirname, path).replaceAll("\\", "/");
    const fromServer = placeOf(context.filename).startsWith("server/");

    function check(node) {
      const path = node.source?.value;
      if (typeof path !== "string" || !path.startsWith(".")) return;
      const target = `${placeOf(resolve(dirname(context.filename), path))}/`;
      if (fromServer && /^src\/(?!game\/)/.test(target)) {
        context.report({
          node,
          message: "server/ may use only src/game/ from the app.",
        });
      }
      if (!fromServer && target.startsWith("server/")) {
        context.report({ node, message: "The app must not use server/." });
      }
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    };
  },
};

export default defineConfig(
  globalIgnores([
    "dist/",
    "coverage/",
    "playwright-report/",
    "test-results/",
    "**/.wrangler/",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  // ESLint skips .jsx files unless a config names them.
  { files: ["**/*.jsx"] },
  {
    files: ["src/**", "server/**"],
    plugins: { komanda: { rules: { "app-and-server": appAndServer } } },
    rules: { "komanda/app-and-server": "error" },
  },
  {
    files: ["server/**"],
    rules: { "no-restricted-syntax": ["error", noInlineImport] },
  },
  {
    files: ["src/game/**"],
    // The parser knows only the types of the language itself, not the browser's.
    // Keep this the same as the ES version in tsconfig.json.
    languageOptions: { parserOptions: { lib: ["es2023"] } },
    rules: {
      // Refuses every name that is not imported, declared or part of the
      // language, such as the types Window and React.ReactNode.
      // no-restricted-globals below does not look at types.
      "no-undef": "error",
      "no-restricted-imports": [
        "error",
        { patterns: [noReact, noStorage, noUi, noMain] },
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
        {
          name: "Date",
          message: "src/game/ uses no clock. Times are passed in as numbers.",
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "src/game/ uses no randomness. Pass the result in.",
        },
      ],
    },
  },
  {
    files: ["src/ui/**"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...databaseGlobals.map((name) => ({ name, message: noDatabase })),
      ],
      // window.indexedDB, globalThis.indexedDB, and so on.
      "no-restricted-properties": [
        "error",
        { property: "indexedDB", message: noDatabase },
      ],
      // The two files that talk to it. main.tsx gives the storage to the screens.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "(^|/)storage/(database|indexedDbStorage)([.?]|$)",
              message: noDatabase,
            },
          ],
        },
      ],
      "no-restricted-syntax": ["error", noInlineImport],
    },
  },
  {
    files: ["src/storage/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noUi, noMain] }],
      "no-restricted-syntax": ["error", noInlineImport],
    },
  },
);
