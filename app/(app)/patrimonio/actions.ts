"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  BRAZIL_TIME_ZONE,
  civilToday,
  commandFromDeleteForm,
  commandFromSaveForm,
  evaluateSnapshotCommand,
  failureState,
  snapshotMessages,
  type SnapshotFormState,
} from "@/lib/finance/snapshots";
import {
  listWealthSnapshots,
  removeWealthSnapshot,
  writeWealthSnapshot,
} from "@/lib/wealth-snapshots";

export type { SnapshotFormState };

export async function saveSnapshotAction(
  _state: SnapshotFormState,
  formData: FormData,
): Promise<SnapshotFormState> {
  const parsed = commandFromSaveForm(formData, civilToday(BRAZIL_TIME_ZONE));
  if (!parsed.ok) {
    return { status: "error", message: snapshotMessages[parsed.error] };
  }

  const user = await getAuthenticatedUser();
  if (!user) return { status: "error", message: snapshotMessages.unauthorized };

  const loaded = await listWealthSnapshots();
  if (!loaded.ok) return { status: "error", message: snapshotMessages.save_failed };

  const planned = evaluateSnapshotCommand(loaded.snapshots, parsed.command);
  if (!planned.ok) return failureState(planned);

  const written = await writeWealthSnapshot(parsed.command);
  if (!written.ok) {
    return written.duplicate
      ? failureState({ ok: false, error: "duplicate_date" })
      : { status: "error", message: snapshotMessages.save_failed };
  }

  revalidatePath("/patrimonio");
  revalidatePath("/");
  return {
    status: "saved",
    message: parsed.command.id ? "Registro atualizado." : "Registro salvo.",
    savedAt: Date.now(),
  };
}

export async function deleteSnapshotAction(
  _state: SnapshotFormState,
  formData: FormData,
): Promise<SnapshotFormState> {
  const command = commandFromDeleteForm(formData);
  const user = await getAuthenticatedUser();
  if (!user) return { status: "error", message: snapshotMessages.unauthorized };

  const loaded = await listWealthSnapshots();
  if (!loaded.ok) return { status: "error", message: snapshotMessages.delete_failed };

  const planned = evaluateSnapshotCommand(loaded.snapshots, command);
  if (!planned.ok) return failureState(planned);

  const removed = await removeWealthSnapshot(command.id);
  if (!removed.ok) return { status: "error", message: snapshotMessages.delete_failed };

  revalidatePath("/patrimonio");
  revalidatePath("/");
  return { status: "deleted", message: "Registro excluído.", savedAt: Date.now() };
}
