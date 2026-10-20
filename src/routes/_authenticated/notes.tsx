import { createFileRoute } from "@tanstack/react-router";
import { headMeta } from "@/lib/vault-rules";
import { VaultNav } from "@/components/VaultNav";
import { NotesView } from "@/components/NotesView";
export const Route = createFileRoute("/_authenticated/notes")({ head: () => headMeta("Personal notes", "Your personal thoughts in Vault."), component: Notes });
function Notes() { const { user } = Route.useRouteContext(); return <main className="mx-auto max-w-6xl px-4 py-6"><VaultNav userId={user.id} /><h1 className="text-3xl font-bold">Personal notes</h1><NotesView userId={user.id} /></main>; }