import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { publishGeneratedFile } from "./publish-generated-file.mjs";

const generated = "export type Database = { replaced: true };\n";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "db-types-"));
  const destination = join(root, "database.types.ts");
  writeFileSync(destination, "export type Database = { original: true };\n");
  return {
    root,
    destination,
    cleanup() {
      rmSync(root, { recursive: true, force: true });
    },
  };
}

describe("atomic database type generation", () => {
  it("replaces the file only after a successful generation", () => {
    const files = fixture();
    try {
      const result = publishGeneratedFile({
        destination: files.destination,
        contents: generated,
        status: 0,
      });

      expect(result.ok).toBe(true);
      expect(readFileSync(files.destination, "utf8")).toBe(generated);
      expect(readdirSync(files.root)).toEqual(["database.types.ts"]);
    } finally {
      files.cleanup();
    }
  });

  it("keeps the existing file when generation fails", () => {
    const files = fixture();
    const original = readFileSync(files.destination, "utf8");
    try {
      const failed = publishGeneratedFile({
        destination: files.destination,
        contents: "export type Database = { partial: true };\n",
        status: 1,
      });
      const empty = publishGeneratedFile({
        destination: files.destination,
        contents: "",
        status: 0,
      });
      const secret = publishGeneratedFile({
        destination: files.destination,
        contents: `export type Database = {};\nsbp_secret\n`,
        status: 0,
      });

      expect(failed.ok).toBe(false);
      expect(empty.ok).toBe(false);
      expect(secret.ok).toBe(false);
      expect(readFileSync(files.destination, "utf8")).toBe(original);
      expect(readdirSync(files.root)).toEqual(["database.types.ts"]);
    } finally {
      files.cleanup();
    }
  });

  it("does not create a types file when generation fails and none exists", () => {
    const root = mkdtempSync(join(tmpdir(), "db-types-missing-"));
    const destination = join(root, "database.types.ts");
    try {
      const result = publishGeneratedFile({
        destination,
        contents: "",
        status: 1,
      });

      expect(result.ok).toBe(false);
      expect(readdirSync(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
