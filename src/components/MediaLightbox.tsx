import * as React from "react";
import { ChevronLeft, ChevronRight, Download, Heart } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatSize, type MediaRow } from "@/lib/media";

type Props = {
  rows: MediaRow[];
  urls: Record<string, string>;
  index: number | null;
  onIndexChange: (index: number | null) => void;
  onDownload: (row: MediaRow) => void;
  ownerLabel?: ((row: MediaRow) => string | null) | undefined;
  likedIds?: ReadonlySet<string> | undefined;
  onToggleLike?: ((row: MediaRow) => void) | undefined;
  likingId?: string | null | undefined;
};

export function MediaLightbox({
  rows,
  urls,
  index,
  onIndexChange,
  onDownload,
  ownerLabel,
  likedIds,
  onToggleLike,
  likingId,
}: Props) {
  const row = index !== null && index >= 0 && index < rows.length ? rows[index] : null;
  const url = row ? urls[row.path] : undefined;

  function step(delta: number) {
    if (index === null || rows.length < 2) return;
    onIndexChange((index + delta + rows.length) % rows.length);
  }

  return (
    <Dialog open={!!row} onOpenChange={(next) => !next && onIndexChange(null)}>
      <DialogContent
        aria-label={row?.name}
        className="flex h-[100dvh] w-screen max-w-none -translate-x-1/2 -translate-y-1/2 flex-col gap-0 overflow-hidden border-0 bg-background/95 p-0 backdrop-blur-sm sm:rounded-none"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3 pr-14">
          <div className="min-w-0">
            <DialogTitle className="truncate text-sm">{row?.name}</DialogTitle>
            <DialogDescription className="truncate text-xs">
              {row
                ? [formatSize(row.size), ownerLabel?.(row)].filter(Boolean).join(" · ")
                : ""}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
            {rows.length > 1 && (
              <span>
                {(index ?? 0) + 1} / {rows.length}
              </span>
            )}
            {row && (
              <>
              {row.kind === "photo" && onToggleLike && (
                <Button size="icon" variant="ghost" className="shrink-0 text-primary"
                  aria-label={`${likedIds?.has(row.id) ? "Unlike" : "Like"} ${row.name}`}
                  title={likedIds?.has(row.id) ? "Unlike photo" : "Like photo"}
                  aria-pressed={likedIds?.has(row.id) ?? false}
                  disabled={likingId != null}
                  onClick={() => onToggleLike(row)}>
                  <Heart className={`h-4 w-4 ${likedIds?.has(row.id) ? "fill-current" : ""}`} />
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => onDownload(row)}>
                <Download className="mr-1 h-4 w-4" />
                Save
              </Button>
              </>
            )}
          </div>
        </div>

        <div
          className="relative flex min-h-0 flex-1 items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onIndexChange(null);
          }}
        >
          {row &&
            (url ? (
              row.kind === "video" ? (
                <video
                  key={row.id}
                  src={url}
                  controls
                  autoPlay
                  className="max-h-full max-w-full rounded-lg"
                />
              ) : (
                <img
                  key={row.id}
                  src={url}
                  alt={row.name}
                  className="max-h-full max-w-full rounded-lg object-contain"
                />
              )
            ) : (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ))}

          {rows.length > 1 && (
            <>
              <Button
                size="icon"
                variant="secondary"
                className="absolute left-3 top-1/2 -translate-y-1/2"
                aria-label="Previous"
                onClick={() => step(-1)}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                size="icon"
                variant="secondary"
                className="absolute right-3 top-1/2 -translate-y-1/2"
                aria-label="Next"
                onClick={() => step(1)}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
