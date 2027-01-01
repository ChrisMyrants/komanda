/**
 * Empty on purpose. Vite's types ask for those of Node.js, and wrangler installs them. They
 * would allow names such as "process" everywhere, also in the app, where they do not exist.
 * "typeRoots" in tsconfig.json makes TypeScript find this file first. The few parts of
 * Node.js that we use are in the files node.d.ts.
 */
