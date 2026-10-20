import { createFileRoute } from "@tanstack/react-router";
import { VaultMediaPage } from "@/components/VaultMediaPage";
import { headMeta } from "@/lib/vault-rules";
export const Route = createFileRoute("/_authenticated/trash")({ head: () => headMeta("Trash", "Trash for Vault media."), component: Page });
function Page() { const { user } = Route.useRouteContext(); return <VaultMediaPage userId={user.id} view="trash" />; }
