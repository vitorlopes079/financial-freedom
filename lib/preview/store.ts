import type { GoalInput } from "@/lib/finance/goal";
import type { Snapshot } from "@/lib/finance/snapshots";

const STORAGE_KEY = "financial-freedom.preview.v1";

export type PreviewData = {
  goal: GoalInput;
  snapshots: Snapshot[];
};

/** Fixed demonstration rows. They are not a user account. */
export const demoPreview: PreviewData = {
  goal: { baseDate: "2024-06-15", monthlyIncome: 10_000 },
  snapshots: [
    {
      id: "demo-2025-12-20",
      date: "2025-12-20",
      amount: 800_000,
      contribution: 0,
      withdrawal: 0,
    },
    {
      id: "demo-2026-06-10",
      date: "2026-06-10",
      amount: 980_000,
      contribution: 40_000,
      withdrawal: 0,
    },
    {
      id: "demo-2026-11-02",
      date: "2026-11-02",
      amount: 1_180_000,
      contribution: 20_000,
      withdrawal: 0,
    },
    {
      id: "demo-2026-11-20",
      date: "2026-11-20",
      amount: 1_210_000,
      contribution: 0,
      withdrawal: 5_000,
    },
  ],
};

let memory: PreviewData | null = null;
const listeners = new Set<() => void>();

export function subscribePreview(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPreviewData(): PreviewData {
  if (typeof window === "undefined") return demoPreview;
  if (!memory) memory = readStorage();
  return memory;
}

export function getPreviewServerData(): PreviewData {
  return demoPreview;
}

export function savePreviewGoal(goal: GoalInput) {
  commit({ ...getPreviewData(), goal });
}

export function savePreviewSnapshots(snapshots: Snapshot[]) {
  commit({ ...getPreviewData(), snapshots });
}

export function restorePreviewDemo() {
  commit(structuredClone(demoPreview));
}

function commit(next: PreviewData) {
  memory = next;
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  listeners.forEach((listener) => listener());
}

function readStorage(): PreviewData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(demoPreview);
    const parsed = JSON.parse(raw) as PreviewData;
    if (!parsed?.goal?.baseDate || !Array.isArray(parsed.snapshots)) {
      return structuredClone(demoPreview);
    }
    return parsed;
  } catch {
    return structuredClone(demoPreview);
  }
}
