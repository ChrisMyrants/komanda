/**
 * The few parts of Node.js that run.ts uses. The full types are a package of their own,
 * which this project does not have. The tests in e2e/ have a list like this too.
 */
declare module "node:fs/promises" {
  export function readFile(path: string | URL): Promise<Uint8Array>;
  export function readdir(
    path: string,
    options: { recursive: true; withFileTypes: true },
  ): Promise<{ name: string; parentPath: string; isFile(): boolean }[]>;
}

declare module "node:path" {
  export function join(...parts: string[]): string;
  export function relative(from: string, to: string): string;
}

declare module "node:child_process" {
  export function execFileSync(
    program: string,
    args: readonly string[],
    options: {
      encoding: "utf8";
      input: string;
      stdio: ["pipe", "pipe", "inherit"];
    },
  ): string;
}

declare const process: {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  exitCode: number;
};
