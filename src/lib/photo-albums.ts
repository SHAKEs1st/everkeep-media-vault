import { supabase } from "@/integrations/supabase/client";
import type { MediaRow } from "@/lib/media";

export type Album = { id: string; user_id: string; name: string };
export type AlbumPhoto = { album_id: string; media_id: string };

export function albumPhotos(rows: MediaRow[], albumId: string | null, memberships: AlbumPhoto[]) {
  if (!albumId) return rows;
  const ids = new Set(memberships.filter((item) => item.album_id === albumId).map((item) => item.media_id));
  return rows.filter((row) => ids.has(row.id));
}

export async function setAlbumPhoto(userId: string, album: Album, row: MediaRow, included: boolean) {
  if (album.user_id !== userId || row.user_id !== userId) {
    throw new Error("Only your own media can be organized into your albums.");
  }
  const { error } = included
    ? await supabase.from("media_albums").upsert({ album_id: album.id, media_id: row.id, user_id: userId }, { onConflict: "media_id" })
    : await supabase.from("media_albums").delete().eq("album_id", album.id).eq("media_id", row.id).eq("user_id", userId);
  if (error) throw error;
}

export async function setAlbumPhotos(userId: string, album: Album, rows: MediaRow[], included: boolean) {
  if (album.user_id !== userId || rows.some((row) => row.user_id !== userId)) {
    throw new Error("Only your own media can be organized into your albums.");
  }
  const ids = rows.map((row) => row.id);
  const { error } = included
    ? await supabase.from("media_albums").upsert(ids.map((media_id) => ({ album_id: album.id, media_id, user_id: userId })), { onConflict: "media_id" })
    : await supabase.from("media_albums").delete().eq("album_id", album.id).eq("user_id", userId).in("media_id", ids);
  if (error) throw error;
}