/**
 * The few parts of Node.js that the tests use to handle files. The full types are a
 * package of their own, which this project does not have.
 */
declare module "node:fs/promises" {
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function writeFile(path: string, text: string): Promise<void>;
  export function cp(
    from: string,
    to: string,
    options: { recursive: boolean },
  ): Promise<void>;
  export function rm(
    path: string,
    options: { recursive: boolean; force: boolean },
  ): Promise<void>;
}

declare const Buffer: { from(text: string): Uint8Array };
