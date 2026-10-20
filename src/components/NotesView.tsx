import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

type Note = { id: string; title: string; body: string; updated_at: string };
export function NotesView({ userId, readOnly = false }: { userId: string; readOnly?: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const { data = [], isPending, error } = useQuery({ queryKey: ["notes", userId], queryFn: async () => {
    const { data, error } = await supabase.from("notes").select("id,title,body,updated_at").eq("user_id", userId).order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  } });
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try { await action(); await qc.invalidateQueries({ queryKey: ["notes", userId] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not save note."); }
    finally { setBusy(false); }
  }
  return <section className="mt-5">
    {!readOnly && <Button onClick={() => { setTitle(""); setBody(""); setEditing("new"); }}><Plus />New note</Button>}
    {error ? <p role="alert">{error.message}</p> : isPending ? <p className="mt-5">Loading notes…</p> : !data.length ? <p className="py-12 text-muted-foreground">No notes yet.</p> : <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map(note => <article key={note.id} className="rounded-lg border bg-card p-4">
      <h2 className="break-words text-lg font-semibold">{note.title || "Untitled"}</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm">{note.body}</p><p className="mt-4 text-xs text-muted-foreground">{new Date(note.updated_at).toLocaleDateString()}</p>
      {!readOnly && <div className="mt-3 flex gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${note.title}`} onClick={() => { setTitle(note.title); setBody(note.body); setEditing(note); }}><Pencil /></Button><Button size="icon" variant="ghost" disabled={busy} aria-label={`Delete ${note.title}`} onClick={() => { if (confirm("Delete this note?")) void run(async () => { const { error } = await supabase.from("notes").delete().eq("id", note.id).eq("user_id", userId); if (error) throw error; }); }}><Trash2 className="text-destructive" /></Button></div>}
    </article>)}</div>}
    <Dialog open={editing !== null} onOpenChange={open => { if (!open && !busy) setEditing(null); }}><DialogContent><DialogTitle>{editing === "new" ? "New note" : "Edit note"}</DialogTitle><DialogDescription className="sr-only">Personal thoughts</DialogDescription>
      <form className="grid gap-4" onSubmit={e => { e.preventDefault(); const target = editing; if (!target) return; void run(async () => {
        const values = { title: title.trim(), body, updated_at: new Date().toISOString() };
        const result = target === "new" ? await supabase.from("notes").insert({ ...values, user_id: userId }) : await supabase.from("notes").update(values).eq("id", target.id).eq("user_id", userId);
        if (result.error) throw result.error;
        setEditing(null);
      }); }}><label className="grid gap-2 text-sm">Title<Input value={title} maxLength={200} onChange={e => setTitle(e.target.value)} /></label><label className="grid gap-2 text-sm">Thoughts<Textarea className="min-h-48" maxLength={100000} value={body} onChange={e => setBody(e.target.value)} /></label><Button disabled={busy || (!title.trim() && !body.trim())}>{busy ? "Saving…" : "Save note"}</Button></form>
    </DialogContent></Dialog>
  </section>;
}