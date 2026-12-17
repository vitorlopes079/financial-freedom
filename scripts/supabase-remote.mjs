import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../.env.supabase", import.meta.url));
const cliPath = fileURLToPath(
  new URL("../node_modules/.bin/supabase", import.meta.url),
);

try {
  // The project file is the source of truth for this workflow.
  delete process.env.SUPABASE_ACCESS_TOKEN;
  process.loadEnvFile(envPath);
} catch (error) {
  const missing = error && typeof error === "object" && error.code === "ENOENT";
  console.error(
    missing
      ? "Missing .env.supabase. Copy .env.supabase.example and set SUPABASE_ACCESS_TOKEN."
      : "Could not read .env.supabase.",
  );
  process.exit(1);
}

const token = process.env.SUPABASE_ACCESS_TOKEN?.trim() ?? "";
if (!token) {
  console.error("SUPABASE_ACCESS_TOKEN is missing in .env.supabase.");
  process.exit(1);
}

process.env.SUPABASE_ACCESS_TOKEN = token;

const child = spawnSync(cliPath, process.argv.slice(2), {
  stdio: "inherit",
  env: process.env,
});

if (child.error) {
  console.error("Could not start the Supabase CLI.");
  process.exit(1);
}

if (child.signal) {
  process.kill(process.pid, child.signal);
}

process.exit(child.status ?? 1);
