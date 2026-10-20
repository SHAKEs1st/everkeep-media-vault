import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { manageShares } from "@/lib/vault.functions";
import { headMeta } from "@/lib/vault-rules";
import { VaultNav } from "@/components/VaultNav";
import { MediaGrid } from "@/components/MediaGrid";
import { Button } from "@/components/ui/button";
import { downloadMedia } from "@/lib/media";
export const Route = createFileRoute("/_authenticated/shared")({ head: () => headMeta("Shared media", "Manage shares and media received in Vault."), component: Shared });
function Shared() {
  const { user } = Route.useRouteContext();
  const share = useServerFn(manageShares);
  const qc = useQueryClient();
  const sent = useQuery({ queryKey: ["shares", user.id, "sent"], queryFn: () => share({ data: { action: "list" } }) });
  const received = useQuery({ queryKey: ["shares", user.id, "received"], queryFn: () => share({ data: { action: "received" } }), refetchInterval: 45000 });
  return <main className="mx-auto max-w-6xl px-4 py-6"><VaultNav userId={user.id} /><h1 className="text-3xl font-bold">Shared</h1>
    <h2 className="mt-7 text-lg font-semibold">Received</h2><div className="mt-4">{received.error ? <p role="alert">{received.error.message}</p> : received.isPending ? <p>Loading…</p> : <MediaGrid rows={received.data?.rows ?? []} urls={received.data?.urls ?? {}} onDownload={row => { void downloadMedia(row, received.data?.urls[row.path]); }} />}</div>
    <h2 className="mt-8 text-lg font-semibold">Sent shares</h2><div className="mt-3 divide-y">{sent.error ? <p role="alert">{sent.error.message}</p> : sent.isPending ? <p>Loading…</p> : !sent.data?.shares.length ? <p className="py-4 text-muted-foreground">No active shares.</p> : sent.data.shares.map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="text-sm">{s.recipient_id ? "Vault account" : "Quick link"}</p><p className="text-xs text-muted-foreground">Expires {new Date(s.expires_at).toLocaleDateString()}</p></div><Button variant="destructive" size="sm" onClick={async () => { try { await share({ data: { action: "revoke", shareId: s.id } }); await qc.invalidateQueries({ queryKey: ["shares"] }); toast.success("Share revoked"); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not revoke share."); } }}>Revoke</Button></div>)}</div>
  </main>;
}