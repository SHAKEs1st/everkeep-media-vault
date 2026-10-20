import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { openPublicShare } from "@/lib/vault.functions";
import { headMeta } from "@/lib/vault-rules";
import { MediaGrid } from "@/components/MediaGrid";
import { downloadMedia } from "@/lib/media";
const shareOptions = (token: string) => queryOptions({ queryKey: ["public-share", token], queryFn: () => openPublicShare({ data: { token } }), refetchInterval: 45000 });
export const Route = createFileRoute("/share/$token")({ head: () => headMeta("Shared with you", "Photos and videos shared through Vault."), loader: ({ context, params }) => context.queryClient.ensureQueryData(shareOptions(params.token)), component: PublicShare });
function PublicShare() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(shareOptions(token));
  return <main className="mx-auto max-w-6xl px-4 py-6"><span className="font-display text-2xl font-bold">Vault</span><h1 className="my-8 text-3xl font-bold">Shared with you</h1>{data.rows.length ? <MediaGrid rows={data.rows} urls={data.urls} onDownload={r => { void downloadMedia(r, data.urls[r.path]); }} /> : <p>This share is unavailable or has expired.</p>}</main>;
}