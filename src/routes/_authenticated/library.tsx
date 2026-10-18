import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Heart, Upload, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { MediaGrid } from "@/components/MediaGrid";
import { PhotoAlbums } from "@/components/PhotoAlbums";
import { deleteMedia, downloadMedia, signedUrls, type MediaRow } from "@/lib/media";
import { filterMedia, setPhotoLiked, type MediaFilter } from "@/lib/photo-likes";

export const Route = createFileRoute("/_authenticated/library")({
  head: () => ({ meta: [{ title: "My library — Vault" }, { name: "description", content: "Your private photos and videos." }, { property: "og:title", content: "My library — Vault" }, { property: "og:description", content: "Your private photos and videos." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Library,
});

function Library() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [likingId, setLikingId] = useState<string | null>(null);
  const { data: likes = [], isPending: likesPending, isError: likesError } = useQuery({
    queryKey: ["photo-likes", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("media_likes").select("media_id").eq("user_id", user.id);
      if (error) throw error;
      return data.map((like) => like.media_id);
    },
  });
  const likedIds = new Set(likes);

  async function toggleLike(row: MediaRow) {
    if (likingId || likesPending || likesError) return;
    setLikingId(row.id);
    try {
      const liked = !likedIds.has(row.id);
      await setPhotoLiked(user.id, row, liked);
      qc.setQueryData<string[]>(["photo-likes", user.id], (previous = []) =>
        liked ? [...previous, row.id] : previous.filter((id) => id !== row.id));
      await qc.invalidateQueries({ queryKey: ["photo-likes", user.id] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your like. Try again.");
    } finally {
      setLikingId(null);
    }
  }
  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", user.id],
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      return !!data;
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["media", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("media").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      const rows = data as MediaRow[];
      return { rows, urls: await signedUrls(rows) };
    },
  });

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    setUploading({ done: 0, total: list.length });
    for (const [i, f] of list.entries()) {
      const path = `${user.id}/${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]/g, "_")}`;
      const { error } = await supabase.storage.from("media").upload(path, f, { contentType: f.type });
      if (error) { toast.error(`${f.name}: ${error.message}`); continue; }
      await supabase.from("media").insert({
        user_id: user.id, path, name: f.name, mime: f.type, size: f.size,
        kind: f.type.startsWith("video/") ? "video" : "photo",
      });
      setUploading({ done: i + 1, total: list.length });
    }
    setUploading(null);
    if (input.current) input.current.value = "";
    qc.invalidateQueries({ queryKey: ["media", user.id] });
    toast.success("Upload finished");
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const rows = filterMedia(data?.rows ?? [], filter, likedIds);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="flex items-center justify-between">
        <span className="font-display text-xl font-bold">Vault</span>
        <div className="flex gap-1">
          {isAdmin && (
            <Button asChild variant="secondary" size="sm"><Link to="/vault-admin">Admin panel</Link></Button>
          )}
          <Button variant="ghost" size="sm" onClick={signOut}><LogOut className="mr-1 h-4 w-4" />Sign out</Button>
        </div>
      </header>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">Your library</h1>
          <p className="text-sm text-muted-foreground">{data?.rows.length ?? 0} items · only you can see these</p>
        </div>
        <input ref={input} type="file" multiple accept="image/*,video/*" className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <Button onClick={() => input.current?.click()} disabled={!!uploading}><Upload className="mr-2 h-4 w-4" />Upload</Button>
      </div>
      {uploading && (
        <div className="mt-4 rounded-xl border bg-card p-4">
          <p className="mb-2 text-sm">Uploading {uploading.done}/{uploading.total} — large videos may take a while…</p>
          <Progress value={(uploading.done / uploading.total) * 100} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {(["all", "photo", "video", "liked"] as const).map((k) => (
          <Button key={k} size="sm" variant={filter === k ? "default" : "secondary"} onClick={() => setFilter(k)}>
            {k === "liked" && <Heart className="mr-1 h-4 w-4" />}
            {k === "all" ? "All" : k === "photo" ? "Photos" : k === "video" ? "Videos" : "Liked"}
          </Button>
        ))}
      </div>
      <PhotoAlbums userId={user.id} rows={rows}>{(albumRows, organize, albumKey) => <div className="mt-5">
        {likesError && <p role="alert" className="mb-3 text-sm text-destructive">Could not load liked photos. <Button variant="link" size="sm" onClick={() => qc.invalidateQueries({ queryKey: ["photo-likes", user.id] })}>Retry</Button></p>}
        {isLoading || (filter === "liked" && likesPending) ? <p className="text-muted-foreground">Loading…</p> : filter === "liked" && !rows.length && !likesError ? <p className="py-16 text-center text-muted-foreground">No liked photos yet.</p> : (
          <MediaGrid
            key={`${filter}-${albumKey}`}
            rows={albumRows}
            onOrganize={organize}
            urls={data?.urls ?? {}}
            likedIds={likedIds}
            onToggleLike={likesPending || likesError ? undefined : toggleLike}
            likingId={likingId}
            onDownload={(r) => downloadMedia(r).catch((e) => toast.error(e.message))}
            onDelete={async (r) => {
              if (!confirm(`Delete ${r.name}?`)) return;
              await deleteMedia(r).catch((e) => toast.error(e.message));
              qc.invalidateQueries({ queryKey: ["media", user.id] });
              qc.invalidateQueries({ queryKey: ["photo-albums", user.id] });
            }}
          />
        )}
      </div>}</PhotoAlbums>
    </main>
  );
}
