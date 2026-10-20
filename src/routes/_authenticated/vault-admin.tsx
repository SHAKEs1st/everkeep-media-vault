import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { MediaGrid } from "@/components/MediaGrid";
import { downloadMedia, formatSize, signedUrls, type MediaRow } from "@/lib/media";
import { changeVaultMedia } from "@/lib/vault.functions";
import { deleteUser } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/vault-admin")({
  head: () => ({ meta: [{ title: "Admin — Vault" }, { name: "description", content: "Manage Vault users and stored media." }, { property: "og:title", content: "Admin — Vault" }, { property: "og:description", content: "Manage Vault users and stored media." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (!data) throw redirect({ to: "/library" });
  },
  component: Admin,
});

function Admin() {
  const qc = useQueryClient();
  const removeUser = useServerFn(deleteUser);
  const change = useServerFn(changeVaultMedia);
  const [tab, setTab] = useState<"media" | "users">("media");

  const { data } = useQuery({
    queryKey: ["admin"],
    queryFn: async () => {
      const [{ data: media }, { data: profiles }] = await Promise.all([
        supabase.from("media").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      ]);
      const rows = (media ?? []) as MediaRow[];
      return { rows, profiles: profiles ?? [], urls: await signedUrls(rows) };
    },
  });

  const owners = Object.fromEntries((data?.profiles ?? []).map((p) => [p.id, p.email ?? p.display_name ?? ""]));
  const usage = (id: string) => (data?.rows ?? []).filter((r) => r.user_id === id);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="flex items-center justify-between">
        <span className="font-display text-xl font-bold">Vault <span className="text-primary">Admin</span></span>
        <Button asChild variant="ghost" size="sm"><Link to="/library">My library</Link></Button>
      </header>
      <div className="mt-6 flex gap-2">
        <Button asChild size="sm" variant="outline"><Link to="/recovery">Admin recovery</Link></Button>
        <Button size="sm" variant={tab === "media" ? "default" : "secondary"} onClick={() => setTab("media")}>All media ({data?.rows.length ?? 0})</Button>
        <Button size="sm" variant={tab === "users" ? "default" : "secondary"} onClick={() => setTab("users")}>Users ({data?.profiles.length ?? 0})</Button>
      </div>
      <div className="mt-5">
        {tab === "media" ? (
          <MediaGrid
            rows={data?.rows ?? []}
            urls={data?.urls ?? {}}
            owners={owners}
            onDownload={(r) => downloadMedia(r).catch((e) => toast.error(e.message))}
            onDelete={async (r) => {
              if (!confirm(`Delete ${r.name}?`)) return;
              await change({ data: { action: r.state === "trash" ? "retain" : r.state === "recovery" ? "erase" : "trash", ids: [r.id] } }).catch((e) => toast.error(e.message));
              qc.invalidateQueries({ queryKey: ["admin"] });
            }}
          />
        ) : (
          <div className="divide-y rounded-xl border bg-card">
            {(data?.profiles ?? []).map((p) => {
              const u = usage(p.id);
              return (
                <div key={p.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Button asChild variant="link" className="h-auto max-w-full justify-start p-0"><Link to="/vault-admin/users/$userId" params={{ userId: p.id }}><span className="truncate">{p.display_name || p.email}</span></Link></Button>
                    <p className="truncate text-xs text-muted-foreground">{p.email} · {u.length} files · {formatSize(u.reduce((s, r) => s + r.size, 0))}</p>
                  </div>
                  <Button size="sm" variant="destructive" onClick={async () => {
                    if (!confirm(`Delete ${p.email} and all their files?`)) return;
                    try { await removeUser({ data: { userId: p.id } }); toast.success("User deleted"); }
                    catch (e) { toast.error((e as Error).message); }
                    qc.invalidateQueries({ queryKey: ["admin"] });
                  }}>Remove</Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
