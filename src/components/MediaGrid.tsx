import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSize, type MediaRow } from "@/lib/media";

export function MediaGrid({
  rows, urls, onDownload, onDelete, owners,
}: {
  rows: MediaRow[];
  urls: Record<string, string>;
  onDownload: (r: MediaRow) => void;
  onDelete: (r: MediaRow) => void;
  owners?: Record<string, string>;
}) {
  if (!rows.length) return <p className="py-16 text-center text-muted-foreground">Nothing here yet.</p>;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {rows.map((r) => (
        <figure key={r.id} className="group overflow-hidden rounded-xl border bg-card">
          <div className="aspect-square bg-muted">
            {urls[r.path] && (r.kind === "video" ? (
              <video src={urls[r.path]} controls preload="metadata" className="h-full w-full object-cover" />
            ) : (
              <img src={urls[r.path]} alt={r.name} loading="lazy" className="h-full w-full object-cover" />
            ))}
          </div>
          <figcaption className="flex items-center gap-1 p-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{r.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {formatSize(r.size)}{owners ? ` · ${owners[r.user_id] ?? "unknown"}` : ""}
              </p>
            </div>
            <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Download" onClick={() => onDownload(r)}>
              <Download className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label="Delete" onClick={() => onDelete(r)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
