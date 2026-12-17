import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { publishGeneratedFile } from "./publish-generated-file.mjs";

const wrapper = fileURLToPath(new URL("./supabase-remote.mjs", import.meta.url));
const destination = fileURLToPath(
  new URL("../lib/supabase/database.types.ts", import.meta.url),
);

const child = spawnSync(
  process.execPath,
  [
    wrapper,
    "gen",
    "types",
    "--lang",
    "typescript",
    "--schema",
    "public",
    "--remote=xhunguimkbczudttjwxr",
  ],
  { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] },
);

if (child.error) {
  console.error("Could not start the Supabase CLI.");
  process.exit(1);
}

const published = publishGeneratedFile({
  destination,
  contents: child.stdout ?? "",
  status: child.status,
});

if (!published.ok) {
  console.error(published.message);
  process.exit(child.status && child.status !== 0 ? child.status : 1);
}
