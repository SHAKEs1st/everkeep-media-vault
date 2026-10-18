import { supabase } from "@/integrations/supabase/client";
import type { MediaRow } from "@/lib/media";

export type MediaFilter = "all" | "photo" | "video" | "liked";

export function filterMedia(rows: MediaRow[], filter: MediaFilter, likedIds: ReadonlySet<string>) {
  return rows.filter((row) => filter === "all" || (filter === "liked"
    ? row.kind === "photo" && likedIds.has(row.id)
    : row.kind === filter));
}

export async function setPhotoLiked(userId: string, row: MediaRow, liked: boolean) {
  if (row.kind !== "photo" || row.user_id !== userId) throw new Error("Only your own photos can be liked.");
  const { error } = liked
    ? await supabase.from("media_likes").insert({ user_id: userId, media_id: row.id })
    : await supabase.from("media_likes").delete().eq("user_id", userId).eq("media_id", row.id);
  if (error) throw error;
}