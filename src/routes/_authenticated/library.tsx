import { createFileRoute } from "@tanstack/react-router";
import { VaultMediaPage } from "@/components/VaultMediaPage";
import { headMeta } from "@/lib/vault-rules";
export const Route = createFileRoute("/_authenticated/library")({ head: () => headMeta("Your library", "Your private Vault photos, videos and albums."), component: Library });
function Library() { const { user } = Route.useRouteContext(); return <VaultMediaPage userId={user.id} />; }
