import { supabaseAdmin } from "@/integrations/supabase/client.server";
export async function hash(value: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join("");
}
export async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const result = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2, "0")).join("");
}
export async function requireUnlock(userId: string, token?: string) {
  if (!token) throw new Error("Unlock your folder first.");
  const { data, error } = await supabaseAdmin.from("vault_unlocks").select("user_id,expires_at").eq("token_hash", await hash(token)).eq("user_id", userId).single();
  if (error || !data || Date.parse(data.expires_at) <= Date.now()) throw new Error("Your folder is locked. Unlock it again.");
}
export async function issueUnlock(userId: string) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const { error } = await supabaseAdmin.from("vault_unlocks").insert({ user_id: userId, token_hash: await hash(token), expires_at: new Date(Date.now() + 10 * 60000).toISOString() });
  if (error) throw error;
  return token;
}
export async function mediaUrls(rows: { path: string }[]) {
  if (!rows.length) return {} as Record<string, string>;
  const { data, error } = await supabaseAdmin.storage.from("media").createSignedUrls(rows.map(r => r.path), 60);
  if (error) throw error;
  return Object.fromEntries((data ?? []).filter(r => r.path && r.signedUrl).map(r => [r.path, r.signedUrl]));
}