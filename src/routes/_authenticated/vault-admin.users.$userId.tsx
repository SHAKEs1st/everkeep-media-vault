import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { listVaultMedia } from "@/lib/vault.functions";
import { downloadMedia } from "@/lib/media";
import { headMeta } from "@/lib/vault-rules";
import { NotesView } from "@/components/NotesView";
import { MediaGrid } from "@/components/MediaGrid";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/vault-admin/users/$userId")({
  head: () => headMeta("User records", "Admin view of a Vault user's media and notes."),
  beforeLoad: async ({ context }) => { const { data, error } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" }); if (error || !data) throw redirect({ to: "/library" }); },
  component: UserRecords,
});
function UserRecords() {
  const { userId } = Route.useParams();
  const list = useServerFn(listVaultMedia);
  const { data, isPending, error } = useQuery({ queryKey: ["admin", "user", userId], queryFn: async () => {
    const [profile, active, trash, recovery] = await Promise.all([
      supabase.from("profiles").select("display_name,email").eq("id", userId).single(),
      list({ data: { view: "active", owner: userId } }), list({ data: { view: "trash", owner: userId } }), list({ data: { view: "recovery", owner: userId } }),
    ]);
    if (profile.error) throw profile.error;
    return { profile: profile.data, groups: [{ title: "Active media (including locked)", ...active }, { title: "Trash", ...trash }, { title: "Retained for recovery", ...recovery, rows: recovery.rows.filter(r => r.user_id === userId) }] };
  }, refetchInterval: 45000 });
  return <main className="mx-auto max-w-6xl px-4 py-6"><Button asChild variant="ghost"><Link to="/vault-admin">Back to admin</Link></Button>
    <h1 className="mt-6 break-words text-3xl font-bold">{data?.profile.display_name || "User records"}</h1><p className="mt-2 break-all text-muted-foreground">{data?.profile.email}</p>
    {error ? <p role="alert">{error.message}</p> : isPending ? <p>Loading…</p> : data?.groups.map(group => <section key={group.title} className="mt-8"><h2 className="mb-4 text-xl font-semibold">{group.title}</h2><MediaGrid rows={group.rows} urls={group.urls} onDownload={r => { void downloadMedia(r, group.urls[r.path]); }} /></section>)}
    <h2 className="mt-8 text-xl font-semibold">Personal notes</h2><NotesView userId={userId} readOnly />
  </main>;
}