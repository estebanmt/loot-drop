import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Makes a secret, or copies one from `.env`, without ever printing it (PLAN.md step 27). The value goes into `.env`
 * (git-ignored) and onto the clipboard, ready to paste into Vercel or GitHub; the terminal only shows its name and
 * length.
 *
 *   npm run env:secret -- CRON_SECRET            # new random value → .env and the clipboard
 *   npm run env:secret -- ADMIN_SESSION_SECRET
 *   npm run env:secret -- ADMIN_PASSWORD
 *   npm run env:secret -- DATABASE_URL --copy    # copy the value already in .env (nothing is written)
 */
const GENERATED = {
  CRON_SECRET: 32,
  ADMIN_SESSION_SECRET: 48,
  ADMIN_PASSWORD: 24,
} as const;

const ENV_FILE = ".env";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function copyToClipboard(value: string): boolean {
  const command =
    process.platform === "win32" ? ["clip"] : process.platform === "darwin" ? ["pbcopy"] : ["xclip", "-selection", "clipboard"];
  const result = spawnSync(command[0], command.slice(1), { input: value, stdio: ["pipe", "ignore", "ignore"] });
  return result.status === 0;
}

/** The value of `name` in `.env` (quotes removed), or "". */
function readEnvValue(text: string, name: string): string {
  const line = text.split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  if (!line) return "";
  return line.slice(name.length + 1).trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
}

/** `text` with `name` set to `value`, keeping the file's line endings; appended when absent. */
function writeEnvValue(text: string, name: string, value: string): string {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.length > 0 ? text.split(/\r?\n/) : [];
  const entry = `${name}="${value}"`;
  const at = lines.findIndex((l) => l.startsWith(`${name}=`));
  if (at >= 0) lines[at] = entry;
  else {
    if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
    lines.push(entry, "");
  }
  return lines.join(eol);
}

const [name, flag] = process.argv.slice(2);
if (!name || !/^[A-Z][A-Z0-9_]*$/.test(name)) fail("Usage: npm run env:secret -- <NAME> [--copy]");
const text = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";

if (flag === "--copy") {
  const value = readEnvValue(text, name);
  if (!value) fail(`${name} is not set in ${ENV_FILE}.`);
  if (!copyToClipboard(value)) fail("Couldn't reach the clipboard; nothing was copied.");
  console.log(`${name}: the ${value.length}-character value from ${ENV_FILE} is on the clipboard.`);
} else {
  if (flag) fail(`Unknown option ${flag}. Usage: npm run env:secret -- <NAME> [--copy]`);
  if (!(name in GENERATED)) fail(`Only ${Object.keys(GENERATED).join(", ")} can be generated; use --copy for ${name}.`);
  const value = randomBytes(GENERATED[name as keyof typeof GENERATED]).toString("base64url");
  writeFileSync(ENV_FILE, writeEnvValue(text, name, value));
  const copied = copyToClipboard(value);
  console.log(
    `${name}: a new ${value.length}-character value is in ${ENV_FILE}` +
      (copied ? " and on the clipboard." : " (the clipboard wasn't reachable: run again with --copy)."),
  );
}
console.log("Paste it where it belongs, then copy something else so it doesn't stay on the clipboard.");
