import { renameSync, rmSync, writeFileSync } from "node:fs";

const MARKER = "export type Database";

export function publishGeneratedFile({ destination, contents, status }) {
  const temporary = `${destination}.tmp`;
  const failed = {
    ok: false,
    message:
      "Type generation failed. The existing database types were left unchanged.",
  };

  if (!isPublishable(contents, status)) {
    rmSync(temporary, { force: true });
    return failed;
  }

  try {
    writeFileSync(temporary, contents);
    renameSync(temporary, destination);
    return { ok: true };
  } catch {
    rmSync(temporary, { force: true });
    return failed;
  }
}

function isPublishable(contents, status) {
  return (
    status === 0 &&
    typeof contents === "string" &&
    contents.includes(MARKER) &&
    !contents.includes("sbp_") &&
    !contents.includes("SUPABASE_ACCESS_TOKEN")
  );
}
