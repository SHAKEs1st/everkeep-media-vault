import { createFileRoute } from "@tanstack/react-router";
import { VaultMediaPage } from "@/components/VaultMediaPage";
import { headMeta } from "@/lib/vault-rules";
export const Route = createFileRoute("/_authenticated/recovery")({ head: () => headMeta("Admin recovery", "Admin recovery for Vault media."), component: Page });
function Page() { const { user } = Route.useRouteContext(); return <VaultMediaPage userId={user.id} view="recovery" />; }
