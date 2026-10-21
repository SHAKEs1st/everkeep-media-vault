import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Upload, Share2, Trash2, RotateCcw, LockKeyhole, LogOut, CheckSquare } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listVaultMedia, changeVaultMedia } from "@/lib/vault.functions";
import { downloadMedia, type MediaRow } from "@/lib/media";
import { filterMedia, setPhotoLiked, type MediaFilter } from "@/lib/photo-likes";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { MediaGrid } from "@/components/MediaGrid";
import { PhotoAlbums } from "@/components/PhotoAlbums";
import { ShareDialog } from "@/components/ShareDialog";
import { VaultNav } from "@/components/VaultNav";

export function VaultMediaPage({ userId, view = "active", token, onLock }: { userId: string; view?: "active" | "trash" | "recovery" | "locked"; token?: string; onLock?: () => void }) {
  const list = useServerFn(listVaultMedia);
  const change = useServerFn(changeVaultMedia);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [shareIds, setShareIds] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [liking, setLiking] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ done: number; total: number } | null>(null);
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["vault-media", userId, view, token], queryFn: () => list({ data: { view, ...(token ? { token } : {}) } }), refetchInterval: 45000 });
  const { data: likes = [] } = useQuery({ queryKey: ["photo-likes", userId], queryFn: async () => {
    const { data, error } = await supabase.from("media_likes").select("media_id").eq("user_id", userId);
    if (error) throw error;
    return data.map(r => r.media_id);
  } });
  const likedIds = new Set(likes);
  const rows = filterMedia(data?.rows ?? [], filter, likedIds);
  async function mutate(action: "trash" | "restore" | "retain" | "erase" | "lock" | "unlock", ids: string[]) {
    if (busy || !ids.length) return;
    if (action === "erase" && !confirm("Erase these retained files forever? This cannot be undone.")) return;
    if (action === "retain" && !confirm("Remove these from your trash? They will remain available for admin recovery.")) return;
    setBusy(true);
    try {
      for (let i = 0; i < ids.length; i += 200) await change({ data: { action, ids: ids.slice(i, i + 200), ...(token ? { token } : {}) } });
      setSelected(new Set());
      await qc.invalidateQueries({ queryKey: ["vault-media"] });
      await qc.invalidateQueries({ queryKey: ["photo-albums"] });
      await qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(action === "retain" ? "Removed from trash; retained for admin recovery" : "Saved");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not update media."); }
    finally { setBusy(false); }
  }
  async function onFiles(files: FileList | null) {
    const list = Array.from(files ?? []).filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (!list.length) return;
    setUpload({ done: 0, total: list.length });
    let saved = 0;
    for (const [i, f] of list.entries()) {
      const path = `${userId}/${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]/g, "_")}`;
      try {
        const uploaded = await supabase.storage.from("media").upload(path, f, { contentType: f.type });
        if (uploaded.error) throw uploaded.error;
        const inserted = await supabase.from("media").insert({ user_id: userId, path, name: f.name, mime: f.type, size: f.size, kind: f.type.startsWith("video/") ? "video" : "photo" });
        if (inserted.error) { await supabase.storage.from("media").remove([path]); throw inserted.error; }
        saved++;
      } catch (e) { toast.error(`${f.name}: ${e instanceof Error ? e.message : "Upload failed"}`); }
      setUpload({ done: i + 1, total: list.length });
    }
    setUpload(null);
    if (input.current) input.current.value = "";
    await qc.invalidateQueries({ queryKey: ["vault-media"] });
    toast.success(`${saved} item${saved === 1 ? "" : "s"} uploaded`);
  }
  async function toggleLike(row: MediaRow) {
    setLiking(row.id);
    try { await setPhotoLiked(userId, row, !likedIds.has(row.id)); await qc.invalidateQueries({ queryKey: ["photo-likes", userId] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not save like"); }
    finally { setLiking(null); }
  }
  function grid(items: MediaRow[], organize?: (r: MediaRow) => void) {
    return <MediaGrid rows={items} urls={data?.urls ?? {}} selectedIds={selected}
      onSelect={row => setSelected(prev => { const next = new Set(prev); next.has(row.id) ? next.delete(row.id) : next.add(row.id); return next; })}
      onOrganize={organize} onShare={view === "active" ? row => setShareIds([row.id]) : undefined}
      likedIds={likedIds} onToggleLike={view === "active" ? toggleLike : undefined} likingId={liking}
      onDownload={row => downloadMedia(row, data?.urls[row.path]).catch(e => toast.error(e.message))}
      deleteLabel={view === "trash" ? "Remove from trash" : view === "recovery" ? "Erase forever" : "Move to trash"}
      onDelete={row => { void mutate(view === "trash" ? "retain" : view === "recovery" ? "erase" : "trash", [row.id]); }} />;
  }
  return <main className="mx-auto max-w-6xl px-4 py-6">
    <VaultNav userId={userId} />
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-bold">{view === "active" ? "Your library" : view === "locked" ? "Locked folder" : view === "trash" ? "Trash" : "Admin recovery"}</h1><p className="mt-2 text-sm text-muted-foreground">{data?.rows.length ?? 0} items</p></div>
      {view === "active" && <div className="flex gap-2"><input ref={input} type="file" multiple accept="image/*,video/*" className="hidden" onChange={e => { void onFiles(e.target.files); }} /><Button disabled={!!upload} onClick={() => input.current?.click()}><Upload />Upload</Button><Button size="icon" variant="ghost" title="Sign out" aria-label="Sign out" onClick={async () => { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); await navigate({ to: "/auth", replace: true }); }}><LogOut /></Button></div>}
      {onLock && <Button onClick={onLock}><LockKeyhole />Lock now</Button>}
    </div>
    {upload && <div className="mt-4"><p className="mb-2 text-sm">Uploading {upload.done}/{upload.total}</p><Progress value={upload.done / upload.total * 100} /></div>}
    <div className="my-5 flex flex-wrap gap-2">{(["all", "photo", "video", "liked"] as const).filter(k => view === "active" || k !== "liked").map(k => <Button size="sm" key={k} variant={filter === k ? "default" : "secondary"} onClick={() => { setFilter(k); setSelected(new Set()); }}>{k === "all" ? "All" : k === "photo" ? "Photos" : k === "video" ? "Videos" : "Liked"}</Button>)}</div>
    <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Media actions">
      <Button variant="outline" size="sm" onClick={() => setSelected(selected.size ? new Set() : new Set(rows.map(r => r.id)))}><CheckSquare />{selected.size ? "Clear selection" : "Select all"}</Button><span className="text-sm text-muted-foreground">{selected.size} selected</span>
      {selected.size > 0 && <>
        {(view === "trash" || view === "recovery") && <Button size="sm" disabled={busy} onClick={() => { void mutate("restore", [...selected]); }}><RotateCcw />Restore</Button>}
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => { void mutate(view === "trash" ? "retain" : view === "recovery" ? "erase" : "trash", [...selected]); }}><Trash2 />{view === "recovery" ? "Erase forever" : view === "trash" ? "Remove from trash" : "Move to trash"}</Button>
        {view === "active" && <><Button size="sm" onClick={() => setShareIds([...selected])}><Share2 />Share</Button><Button asChild size="sm" variant="secondary"><LinkToLocked ids={[...selected]} /></Button></>}
        {view === "locked" && <Button size="sm" disabled={busy} onClick={() => { void mutate("unlock", [...selected]); }}><LockKeyhole />Move to library</Button>}
      </>}
    </div>
    {error ? <p role="alert">{error.message}<Button variant="link" onClick={() => { void refetch(); }}>Retry</Button></p> : isPending ? <p>Loading…</p> : view === "active" ? <PhotoAlbums userId={userId} rows={rows} selectedIds={selected} onOrganized={() => setSelected(new Set())}>{(items, organize) => grid(items, organize)}</PhotoAlbums> : grid(rows)}
    {shareIds && <ShareDialog ids={shareIds} onClose={() => setShareIds(null)} />}
  </main>;
}

import { Link } from "@tanstack/react-router";
function LinkToLocked({ ids }: { ids: string[] }) {
  return <Link to="/locked" search={{ move: ids.join(",") }}><LockKeyhole />Move to locked</Link>;
}