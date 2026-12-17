import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, cpSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const scriptPath = fileURLToPath(
  new URL("./supabase-remote.mjs", import.meta.url),
);

function runWithEnv(contents) {
  const root = mkdtempSync(join(tmpdir(), "supabase-remote-"));
  mkdirSync(join(root, "scripts"));
  cpSync(scriptPath, join(root, "scripts", "supabase-remote.mjs"));
  if (contents !== undefined) {
    writeFileSync(join(root, ".env.supabase"), contents);
  }

  try {
    return spawnSync(
      process.execPath,
      [join(root, "scripts", "supabase-remote.mjs"), "migration", "list"],
      { encoding: "utf8" },
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("supabase remote wrapper", () => {
  it("exits with a clear error when .env.supabase is missing", () => {
    const result = runWithEnv(undefined);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Missing .env.supabase");
    expect(result.stdout).toBe("");
  });

  it("exits with a clear error when the token is empty", () => {
    const result = runWithEnv("SUPABASE_ACCESS_TOKEN=\n");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "SUPABASE_ACCESS_TOKEN is missing in .env.supabase.",
    );
    expect(`${result.stdout}${result.stderr}`).not.toContain("sbp_");
  });

  it("does not print a present token when the CLI cannot start", () => {
    const token = "sbp_testtoken";
    const result = runWithEnv(`SUPABASE_ACCESS_TOKEN=${token}\n`);

    expect(result.status).toBe(1);
    expect(`${result.stdout}${result.stderr}`).not.toContain(token);
    expect(result.stderr).toContain("Could not start the Supabase CLI.");
  });
});
