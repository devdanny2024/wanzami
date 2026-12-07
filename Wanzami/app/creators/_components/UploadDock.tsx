"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, RotateCw, UploadCloud, X, AlertCircle } from "lucide-react";
import Link from "next/link";
import { cancelDockUpload, dismissDockUpload, retryDockUpload, useDockUploads, type DockItem } from "@/lib/uploadDock";

const mb = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : `${(b / 1024 ** 2).toFixed(b < 10 * 1024 ** 2 ? 1 : 0)} MB`);
function eta(i: DockItem) {
  if (i.status !== "uploading" || i.bytesPerSec < 1 || i.loaded < 1) return "";
  const s = Math.round((i.size - i.loaded) / i.bytesPerSec);
  if (s < 60) return `${s}s left`;
  if (s < 3600) return `${Math.round(s / 60)} min left`;
  return `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m left`;
}

export function UploadDock() {
  const items = useDockUploads();
  const [open, setOpen] = useState(true);
  const active = items.filter((i) => i.status === "uploading");
  // Pop the dock open again whenever a new upload starts.
  useEffect(() => { if (active.length) setOpen(true); }, [active.length]);
  if (!items.length) return null;

  const failed = items.filter((i) => i.status === "error").length;
  const heading = active.length
    ? `Uploading ${active.length} file${active.length > 1 ? "s" : ""}`
    : failed ? "Upload needs attention" : "Uploads complete";

  return (
    <aside className="upload-dock" aria-label="Uploads" role="region">
      <header>
        <button className="upload-dock-title" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <UploadCloud size={16} aria-hidden /> <span aria-live="polite">{heading}</span>
          {open ? <ChevronDown size={16} aria-hidden /> : <ChevronUp size={16} aria-hidden />}
        </button>
        {!active.length && (
          <button className="upload-dock-icon" aria-label="Close uploads" onClick={() => items.forEach((i) => dismissDockUpload(i.id))}><X size={16} /></button>
        )}
      </header>
      {open && (
        <ul>
          {items.map((i) => (
            <li key={i.id} data-status={i.status}>
              <div className="upload-dock-row">
                <div className="upload-dock-name">
                  <strong>{i.title}</strong>
                  <span title={i.fileName}>{i.fileName}</span>
                </div>
                {i.status === "uploading" && <button className="upload-dock-icon" aria-label={`Cancel ${i.title} upload`} onClick={() => cancelDockUpload(i.id)}><X size={15} /></button>}
                {i.status === "done" && <CheckCircle2 size={18} className="ok" aria-label="Uploaded" />}
                {(i.status === "error" || i.status === "cancelled") && <button className="upload-dock-icon" aria-label={`Retry ${i.title} upload`} onClick={() => retryDockUpload(i.id)}><RotateCw size={15} /></button>}
                {i.status !== "uploading" && <button className="upload-dock-icon" aria-label="Dismiss" onClick={() => dismissDockUpload(i.id)}><X size={15} /></button>}
              </div>
              {i.status === "uploading" && (
                <>
                  <div className="upload-dock-bar" role="progressbar" aria-valuenow={i.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${i.title} progress`}><i style={{ width: `${i.pct}%` }} /></div>
                  <p>{i.pct}% · {mb(i.loaded)} of {mb(i.size)}{i.phase === "uploading" && eta(i) && ` · ${eta(i)}`}</p>
                  {i.phase === "waiting"
                    ? <p className="warn">Connection lost. Waiting to continue automatically, your progress is saved.</p>
                    : <p className="hint">{i.phase === "resumed" ? "Picked up where it stopped. " : ""}Keep this tab open. You can keep browsing the Creator Hub.</p>}
                </>
              )}
              {i.status === "done" && <p>Uploaded · {mb(i.size)} · <Link href={`/creators/submissions/${i.submissionId}`}>Open film</Link></p>}
              {i.status === "error" && <p className="bad"><AlertCircle size={13} aria-hidden /> {i.error} Press retry to continue from where it stopped.</p>}
              {i.status === "cancelled" && <p>Paused. Retry to continue from where it stopped.</p>}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
