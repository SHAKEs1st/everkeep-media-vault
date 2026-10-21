import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { nextMediaState, canShareMedia } from "@/lib/vault-rules";

export const listVaultMedia = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ view: z.enum(["active", "trash", "locked", "recovery"]), token: z.string().optional(), owner: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if ((data.owner && data.owner !== context.userId || data.view === "recovery") && !admin) throw new Error("Not allowed");
    const security = await import("@/lib/vault-security.server");
    if (data.view === "locked" && !(admin && data.owner)) await security.requireUnlock(context.userId, data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin.from("media").select("*").order("created_at", { ascending: false });
    if (data.view !== "recovery") query = query.eq("user_id", data.owner ?? context.userId);
    query = query.eq("state", data.view === "locked" ? "active" : data.view);
    if (data.view === "active" && !(admin && data.owner)) query = query.eq("locked", false);
    if (data.view === "locked") query = query.eq("locked", true);
    const { data: rows, error } = await query;
    if (error) throw error;
    return { rows: rows ?? [], urls: await security.mediaUrls(rows ?? []) };
  });

export const changeVaultMedia = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()).min(1).max(200), action: z.enum(["trash", "restore", "retain", "erase", "lock", "unlock"]), token: z.string().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const security = await import("@/lib/vault-security.server");
    const { data: rows, error } = await supabaseAdmin.from("media").select("*").in("id", data.ids);
    if (error) throw error;
    if (!rows || rows.length !== new Set(data.ids).size || rows.some(r => r.user_id !== context.userId && !admin)) throw new Error("Not allowed");
    if ((!admin && rows.some(r => r.locked)) || data.action === "lock" || data.action === "unlock") await security.requireUnlock(context.userId, data.token);
    if (data.action === "erase") {
      if (!admin || rows.some(r => r.state !== "recovery")) throw new Error("Only admins can erase retained items.");
      const removed = await supabaseAdmin.storage.from("media").remove(rows.map(r => r.path));
      if (removed.error) throw removed.error;
      const deleted = await supabaseAdmin.from("media").delete().in("id", data.ids);
      if (deleted.error) throw deleted.error;
      return { ok: true };
    }
    // "erase" returned early above; only state-changing actions remain here.
    const action = data.action as "trash" | "restore" | "retain" | "lock" | "unlock";
    const updates = rows.map(row => {
      const update = action === "lock" || action === "unlock"
        ? { locked: action === "lock" }
        : { state: nextMediaState(row.state as "active" | "trash" | "recovery", action, !!admin), trashed_at: action === "restore" ? null : new Date().toISOString() };
      if ((action === "lock" || action === "unlock") && row.state !== "active") throw new Error("Restore this item first.");
      return update;
    });
    const update = updates[0];
    if (!update) throw new Error("Select media first.");
    const changed = await supabaseAdmin.from("media").update(update).in("id", data.ids);
    if (changed.error) throw changed.error;
    // Existing share links stop working immediately when an item is trashed or locked.
    return { ok: true };
  });

export const manageShares = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ action: z.enum(["create", "list", "revoke", "received"]), ids: z.array(z.string().uuid()).max(200).optional(), recipientEmail: z.string().email().optional(), shareId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const security = await import("@/lib/vault-security.server");
    if (data.action === "revoke") {
      if (!data.shareId) throw new Error("Choose a share.");
      const { error } = await supabaseAdmin.from("media_shares").update({ revoked: true }).eq("id", data.shareId).eq("user_id", context.userId);
      if (error) throw error;
      return { shares: [], rows: [], urls: {}, token: "" };
    }
    if (data.action === "create") {
      if (!data.ids?.length) throw new Error("Select media to share.");
      const { data: rows, error } = await context.supabase.from("media").select("id,user_id,state,locked").in("id", data.ids).eq("user_id", context.userId);
      if (error) throw error;
      if (!rows || rows.length !== new Set(data.ids).size || rows.some(r => !canShareMedia(r))) throw new Error("Only your active, unlocked media can be shared.");
      let recipientId: string | null = null;
      if (data.recipientEmail) {
        const { data: recipient } = await supabaseAdmin.from("profiles").select("id").ilike("email", data.recipientEmail.replace(/[%_]/g, "\\$&")).maybeSingle();
        if (!recipient || recipient.id === context.userId) throw new Error("No other Vault account found for that email.");
        recipientId = recipient.id;
      }
      const token = recipientId ? "" : crypto.randomUUID() + crypto.randomUUID();
      const { data: share, error: shareError } = await supabaseAdmin.from("media_shares").insert({ user_id: context.userId, recipient_id: recipientId, token_hash: token ? await security.hash(token) : null }).select("id").single();
      if (shareError) throw shareError;
      const added = await supabaseAdmin.from("media_share_items").insert(data.ids.map(id => ({ share_id: share.id, media_id: id })));
      if (added.error) { await supabaseAdmin.from("media_shares").delete().eq("id", share.id); throw added.error; }
      return { shares: [], rows: [], urls: {}, token };
    }
    let query = supabaseAdmin.from("media_shares").select("id,created_at,expires_at,recipient_id,revoked").eq("revoked", false).gt("expires_at", new Date().toISOString());
    query = data.action === "received" ? query.eq("recipient_id", context.userId) : query.eq("user_id", context.userId);
    const { data: shares, error } = await query.order("created_at", { ascending: false });
    if (error) throw error;
    if (data.action !== "received" || !shares?.length) return { shares: shares ?? [], rows: [], urls: {}, token: "" };
    const { data: items, error: itemError } = await supabaseAdmin.from("media_share_items").select("media_id").in("share_id", shares.map(s => s.id));
    if (itemError) throw itemError;
    const { data: rows, error: rowError } = await supabaseAdmin.from("media").select("*").in("id", (items ?? []).map(i => i.media_id)).eq("state", "active").eq("locked", false);
    if (rowError) throw rowError;
    return { shares, rows: rows ?? [], urls: await security.mediaUrls(rows ?? []), token: "" };
  });

export const openPublicShare = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ token: z.string().min(64).max(100) }).parse(d))
  .handler(async ({ data }) => {
    const security = await import("@/lib/vault-security.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: share } = await supabaseAdmin.from("media_shares").select("id").eq("token_hash", await security.hash(data.token)).is("recipient_id", null).eq("revoked", false).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (!share) return { rows: [], urls: {} };
    const { data: items } = await supabaseAdmin.from("media_share_items").select("media_id").eq("share_id", share.id);
    const { data: rows, error } = await supabaseAdmin.from("media").select("id,name,path,kind,mime,size,created_at").in("id", (items ?? []).map(i => i.media_id)).eq("state", "active").eq("locked", false);
    if (error) throw error;
    const urls = await security.mediaUrls(rows ?? []);
    return { rows: (rows ?? []).map(({ path, ...r }) => ({ ...r, path: r.id, user_id: "" })), urls: Object.fromEntries((rows ?? []).map(r => [r.id, urls[r.path]])) };
  });