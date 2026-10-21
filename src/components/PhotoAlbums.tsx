import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Folder, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { albumPhotos, setAlbumPhoto, setAlbumPhotos, type Album } from "@/lib/photo-albums";
import type { MediaRow } from "@/lib/media";

export function PhotoAlbums({ userId, rows, selectedIds, onOrganized, children }: {
  userId: string;
  rows: MediaRow[];
  selectedIds?: ReadonlySet<string> | undefined;
  onOrganized?: (() => void) | undefined;
  children: (rows: MediaRow[], organize: (row: MediaRow) => void, albumKey: string) => ReactNode;
}) {
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Album | "new" | null>(null);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<MediaRow | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const queryKey = ["photo-albums", userId];
  const { data, isPending, isError } = useQuery({
    queryKey,
    queryFn: async () => {
      const [albums, memberships] = await Promise.all([
        supabase.from("albums").select("id,user_id,name").eq("user_id", userId).order("created_at"),
        supabase.from("media_albums").select("album_id,media_id").eq("user_id", userId),
      ]);
      if (albums.error) throw albums.error;
      if (memberships.error) throw memberships.error;
      return { albums: albums.data, memberships: memberships.data };
    },
  });
  const albums = data?.albums ?? [];
  const memberships = data?.memberships ?? [];
  const active = albums.find((album) => album.id === activeId);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); await qc.invalidateQueries({ queryKey }); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not save your album. Try again."); }
    finally { setBusy(false); }
  }

  return <>
    <section aria-label="Photo albums" className="mt-5 border-y py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 text-sm font-semibold">Albums</h2>
        <Button size="sm" variant={!activeId ? "default" : "secondary"} onClick={() => setActiveId(null)}>All albums</Button>
        {albums.map((album) => <Button key={album.id} size="sm" variant={activeId === album.id ? "default" : "secondary"}
          className="max-w-full" title={album.name} onClick={() => setActiveId(album.id)}>
          <Folder className="mr-1 h-4 w-4 shrink-0" /><span className="truncate">{album.name}</span>
          <span className="ml-2 text-xs">{memberships.filter((item) => item.album_id === album.id).length}</span>
        </Button>)}
        <Button size="sm" variant="outline" disabled={isPending || isError || busy} onClick={() => { setName(""); setEditing("new"); }}>
          <FolderPlus className="mr-1 h-4 w-4" />New album
        </Button>
        {selectedIds && selectedIds.size > 0 && <Button size="sm" disabled={isPending || isError || busy} onClick={() => setBatchOpen(true)}>
          <FolderPlus className="mr-1 h-4 w-4" />Add {selectedIds.size} selected to album
        </Button>}
        {active && <>
          <Button size="icon" variant="ghost" title="Rename album" aria-label="Rename album" disabled={busy} onClick={() => { setName(active.name); setEditing(active); }}><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" title="Delete album" aria-label="Delete album" disabled={busy} onClick={() => {
            if (!confirm(`Delete album “${active.name}”? Your photos will stay in your library.`)) return;
            void run(async () => {
              const { error } = await supabase.from("albums").delete().eq("id", active.id).eq("user_id", userId);
              if (error) throw error;
              setActiveId(null);
            });
          }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </>}
      </div>
      {isPending && <p className="mt-2 text-sm text-muted-foreground">Loading albums…</p>}
      {isError && <p role="alert" className="mt-2 text-sm text-destructive">Could not load albums. <Button variant="link" onClick={() => qc.invalidateQueries({ queryKey })}>Retry</Button></p>}
    </section>
    {children(albumPhotos(rows, activeId, memberships), (row) => setPhoto(row), activeId ?? "all")}
    <Dialog open={editing !== null} onOpenChange={(open) => { if (!open && !busy) setEditing(null); }}>
      <DialogContent className="w-[calc(100%-2rem)]">
        <DialogTitle>{editing === "new" ? "New album" : "Rename album"}</DialogTitle>
        <DialogDescription className="sr-only">Choose an album name.</DialogDescription>
        <form className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          const target = editing;
          if (!target || !name.trim()) return;
          void run(async () => {
            const result = target === "new"
              ? await supabase.from("albums").insert({ user_id: userId, name: name.trim() }).select("id").single()
              : await supabase.from("albums").update({ name: name.trim() }).eq("id", target.id).eq("user_id", userId);
            if (result.error) throw result.error;
            setEditing(null);
          });
        }}>
          <label className="grid gap-2 text-sm">Album name<Input autoFocus maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} /></label>
          <Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save album"}</Button>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={photo !== null} onOpenChange={(open) => { if (!open && !busy) setPhoto(null); }}>
      <DialogContent className="w-[calc(100%-2rem)]">
        <DialogTitle>Choose album</DialogTitle>
        <DialogDescription className="break-all">{photo?.name}</DialogDescription>
        <div className="max-h-[50dvh] space-y-3 overflow-y-auto">
          {albums.map((album) => <label key={album.id} className="flex items-center gap-3 text-sm">
            <Checkbox aria-label={album.name} disabled={busy || isPending || isError} checked={memberships.some((item) => item.album_id === album.id && item.media_id === photo?.id)}
              onCheckedChange={(checked) => { if (photo) void run(() => setAlbumPhoto(userId, album, photo, checked === true)); }} />
            <span className="break-all">{album.name}</span>
          </label>)}
          {!albums.length && <Button variant="outline" onClick={() => { setName(""); setEditing("new"); }}> <FolderPlus className="mr-2 h-4 w-4" />New album</Button>}
        </div>
        <Button disabled={busy} onClick={() => setPhoto(null)}>Done</Button>
      </DialogContent>
    </Dialog>
    <Dialog open={batchOpen} onOpenChange={(open) => { if (!open && !busy) setBatchOpen(false); }}>
      <DialogContent className="w-[calc(100%-2rem)]">
        <DialogTitle>Add {selectedIds?.size ?? 0} selected to an album</DialogTitle>
        <DialogDescription>Pick an album — each item keeps only one album, so anything already in another album will be moved.</DialogDescription>
        <div className="max-h-[50dvh] space-y-2 overflow-y-auto">
          {albums.map((album) => <Button key={album.id} variant="outline" className="w-full justify-start" disabled={busy} onClick={() => {
            const selected = rows.filter((row) => selectedIds?.has(row.id));
            void run(async () => {
              await setAlbumPhotos(userId, album, selected, true);
              setBatchOpen(false);
              onOrganized?.();
              toast.success(`${selected.length} item${selected.length === 1 ? "" : "s"} added to “${album.name}”`);
            });
          }}><Folder className="mr-2 h-4 w-4 shrink-0" /><span className="truncate">{album.name}</span></Button>)}
          {!albums.length && <Button variant="outline" onClick={() => { setBatchOpen(false); setName(""); setEditing("new"); }}><FolderPlus className="mr-2 h-4 w-4" />New album</Button>}
        </div>
        <Button variant="ghost" disabled={busy} onClick={() => setBatchOpen(false)}>Cancel</Button>
      </DialogContent>
    </Dialog>
  </>;
}