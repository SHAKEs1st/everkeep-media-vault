import { supabase } from "@/integrations/supabase/client";

export type MediaRow = {
  id: string;
  user_id: string;
  path: string;
  name: string;
  kind: string;
  mime: string | null;
  size: number;
  created_at: string;
  state?: string;
  locked?: boolean;
};

export function formatSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export async function signedUrls(rows: MediaRow[]) {
  if (!rows.length) return {} as Record<string, string>;
  const { data } = await supabase.storage.from("media").createSignedUrls(rows.map((r) => r.path), 3600);
  const map: Record<string, string> = {};
  data?.forEach((d) => { if (d.path && d.signedUrl) map[d.path] = d.signedUrl; });
  return map;
}

export async function downloadMedia(row: MediaRow, url?: string) {
  if (url) {
    const a = document.createElement("a");
    a.href = url;
    a.download = row.name;
    a.target = "_blank";
    a.rel = "noopener";
    a.click();
    return;
  }
  const { data, error } = await supabase.storage.from("media").createSignedUrl(row.path, 600, { download: row.name });
  if (error) throw error;
  const a = document.createElement("a");
  a.href = data.signedUrl;
  a.download = row.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function deleteMedia(row: MediaRow) {
  await supabase.storage.from("media").remove([row.path]);
  const { error } = await supabase.from("media").delete().eq("id", row.id);
  if (error) throw error;
}
