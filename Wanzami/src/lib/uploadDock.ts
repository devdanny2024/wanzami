"use client";
// Upload dock store. Lives at module level so a film upload keeps running while
// the creator moves around the Creator Hub (the dock itself is mounted in the
// creators layout, which persists across client-side navigation).
import { useSyncExternalStore } from "react";
import { uploadMasterFile, uploadTrailerFile } from "./creatorClient";

export type DockStatus = "uploading" | "done" | "error" | "cancelled";
export type DockItem = {
  id: string;
  submissionId: string;
  kind: "master" | "trailer";
  title: string;
  fileName: string;
  size: number;
  loaded: number;
  pct: number;
  status: DockStatus;
  error?: string;
  startedAt: number;
  bytesPerSec: number;
  phase: "uploading" | "waiting" | "resumed";
};

type Internal = DockItem & { file: File; controller: AbortController };

let items: Internal[] = [];
let snapshot: DockItem[] = [];
const listeners = new Set<() => void>();
const doneListeners = new Set<(item: DockItem) => void>();

function publish() {
  snapshot = items.map(({ file: _f, controller: _c, ...rest }) => rest);
  listeners.forEach((l) => l());
  syncUnloadGuard();
}

function syncUnloadGuard() {
  if (typeof window === "undefined") return;
  const active = items.some((i) => i.status === "uploading");
  window.removeEventListener("beforeunload", warn);
  if (active) window.addEventListener("beforeunload", warn);
}
function warn(e: BeforeUnloadEvent) {
  e.preventDefault();
  e.returnValue = "";
}

function patch(id: string, p: Partial<Internal>) {
  items = items.map((i) => (i.id === id ? { ...i, ...p } : i));
  publish();
}

async function run(id: string) {
  const item = items.find((i) => i.id === id);
  if (!item) return;
  const controller = new AbortController();
  patch(id, { controller, status: "uploading", error: undefined, loaded: 0, pct: 0, startedAt: Date.now(), bytesPerSec: 0, phase: "uploading" });
  const fn = item.kind === "master" ? uploadMasterFile : uploadTrailerFile;
  let lastPublish = 0;
  try {
    await fn(item.submissionId, item.file, {
      signal: controller.signal,
      onPhase: (phase) => patch(id, { phase }),
      onProgress: ({ pct, loaded }) => {
        const now = Date.now();
        if (pct < 100 && now - lastPublish < 150) return; // keep re-renders cheap
        lastPublish = now;
        const secs = Math.max(0.5, (now - (items.find((i) => i.id === id)?.startedAt ?? now)) / 1000);
        patch(id, { pct, loaded, bytesPerSec: loaded / secs });
      },
    });
    patch(id, { status: "done", pct: 100, loaded: item.size });
    const finished = snapshot.find((i) => i.id === id);
    if (finished) doneListeners.forEach((l) => l(finished));
  } catch (e: any) {
    if (e?.name === "AbortError") patch(id, { status: "cancelled" });
    else patch(id, { status: "error", error: e?.message || "Upload failed. Please try again." });
  }
}

export function startDockUpload(input: { submissionId: string; kind: "master" | "trailer"; title: string; file: File }) {
  // One live upload per submission+kind; a new pick replaces any finished/failed row.
  if (items.some((i) => i.submissionId === input.submissionId && i.kind === input.kind && i.status === "uploading")) return;
  items = items.filter((i) => !(i.submissionId === input.submissionId && i.kind === input.kind));
  const id = `${input.submissionId}:${input.kind}:${Date.now()}`;
  items = [
    ...items,
    {
      id,
      submissionId: input.submissionId,
      kind: input.kind,
      title: input.title,
      fileName: input.file.name,
      size: input.file.size,
      loaded: 0,
      pct: 0,
      status: "uploading",
      startedAt: Date.now(),
      bytesPerSec: 0,
      phase: "uploading",
      file: input.file,
      controller: new AbortController(),
    },
  ];
  publish();
  void run(id);
}

export const cancelDockUpload = (id: string) => items.find((i) => i.id === id)?.controller.abort();
export const retryDockUpload = (id: string) => void run(id);
export function dismissDockUpload(id: string) {
  items = items.filter((i) => i.id !== id || i.status === "uploading");
  publish();
}
export function onDockUploadDone(fn: (item: DockItem) => void) {
  doneListeners.add(fn);
  return () => void doneListeners.delete(fn);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export function useDockUploads(): DockItem[] {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}
