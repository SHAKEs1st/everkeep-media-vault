import { useState } from "react";
import { Download, FolderPlus, Heart, Play, Trash2, Share2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { MediaLightbox } from "@/components/MediaLightbox";
import { formatSize, type MediaRow } from "@/lib/media";

export function MediaGrid({
  rows, urls, onDownload, onDelete, owners, likedIds, onToggleLike, likingId, onOrganize, selectedIds, onSelect, onShare, deleteLabel = "Delete",
}: {
  rows: MediaRow[];
  urls: Record<string, string>;
  onDownload: (r: MediaRow) => void;
  onDelete?: ((r: MediaRow) => void) | undefined;
  selectedIds?: ReadonlySet<string> | undefined;
  onSelect?: ((r: MediaRow) => void) | undefined;
  onShare?: ((r: MediaRow) => void) | undefined;
  deleteLabel?: string;
  owners?: Record<string, string>;
  likedIds?: ReadonlySet<string> | undefined;
  onToggleLike?: ((r: MediaRow) => void) | undefined;
  likingId?: string | null | undefined;
  onOrganize?: ((r: MediaRow) => void) | undefined;
}) {
  const [open, setOpen] = useState<number | null>(null);

  if (!rows.length) return <p className="py-16 text-center text-muted-foreground">Nothing here yet.</p>;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((r, i) => (
          <figure key={r.id} className="group overflow-hidden rounded-xl border bg-card">
            <Button variant="ghost"
              type="button"
              className="relative block h-auto w-full cursor-zoom-in overflow-hidden rounded-none p-0"
              aria-label={`Open ${r.name}`}
              onClick={() => setOpen(i)}
            >
              <div className="aspect-square bg-muted">
                {urls[r.path] && (r.kind === "video" ? (
                  <video src={urls[r.path]} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                ) : (
                  <img src={urls[r.path]} alt={r.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                ))}
              </div>
              {r.kind === "video" && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/70 ring-1 ring-border backdrop-blur-sm">
                    <Play className="ml-0.5 h-5 w-5" />
                  </span>
                </span>
              )}
            </Button>
            <figcaption className="flex flex-wrap items-center gap-1 p-2">
              <div className="min-w-0 w-full">
                <p className="truncate text-xs font-medium">{r.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {formatSize(r.size)}{owners ? ` · ${owners[r.user_id] ?? "unknown"}` : ""}
                </p>
              </div>
              {onSelect && <Checkbox aria-label={`Select ${r.name}`} checked={selectedIds?.has(r.id) ?? false} onCheckedChange={() => onSelect(r)} />}
              {onShare && <Button size="icon" variant="ghost" className="h-8 w-8" title="Share" aria-label={`Share ${r.name}`} onClick={() => onShare(r)}><Share2 /></Button>}
              {onOrganize && <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Choose album" aria-label={`Choose albums for ${r.name}`} onClick={() => onOrganize(r)}><FolderPlus className="h-4 w-4" /></Button>}
              {onToggleLike && (
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-primary"
                  aria-label={`${likedIds?.has(r.id) ? "Unlike" : "Like"} ${r.name}`}
                  title={likedIds?.has(r.id) ? "Unlike photo" : "Like photo"}
                  aria-pressed={likedIds?.has(r.id) ?? false}
                  disabled={likingId != null}
                  onClick={() => onToggleLike(r)}>
                  <Heart className={`h-4 w-4 ${likedIds?.has(r.id) ? "fill-current" : ""}`} />
                </Button>
              )}
              <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Download" onClick={() => onDownload(r)}>
                <Download className="h-4 w-4" />
              </Button>
              {onDelete && <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" title={deleteLabel} aria-label={deleteLabel} onClick={() => onDelete(r)}>
                <Trash2 className="h-4 w-4" />
              </Button>}
            </figcaption>
          </figure>
        ))}
      </div>
      <MediaLightbox
        rows={rows}
        urls={urls}
        index={open}
        onIndexChange={setOpen}
        onDownload={onDownload}
        likedIds={likedIds}
        onToggleLike={onToggleLike}
        likingId={likingId}
        ownerLabel={owners ? (r) => owners[r.user_id] ?? "unknown" : undefined}
      />
    </>
  );
}
