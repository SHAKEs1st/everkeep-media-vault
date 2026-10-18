import { supabase } from "@/integrations/supabase/client";
import type { MediaRow } from "@/lib/media";

export type Album = { id: string; user_id: string; name: string };
export type AlbumPhoto = { album_id: string; media_id: string };

export function albumPhotos(rows: MediaRow[], albumId: string | null, memberships: AlbumPhoto[]) {
  if (!albumId) return rows;
  const ids = new Set(memberships.filter((item) => item.album_id === albumId).map((item) => item.media_id));
  return rows.filter((row) => row.kind === "photo" && ids.has(row.id));
}

export async function setAlbumPhoto(userId: string, album: Album, row: MediaRow, included: boolean) {
  if (album.user_id !== userId || row.user_id !== userId || row.kind !== "photo") {
    throw new Error("Only your own photos can be organized into your albums.");
  }
  const { error } = included
    ? await supabase.from("album_photos").insert({ album_id: album.id, media_id: row.id, user_id: userId })
    : await supabase.from("album_photos").delete().eq("album_id", album.id).eq("media_id", row.id).eq("user_id", userId);
  if (error) throw error;
}