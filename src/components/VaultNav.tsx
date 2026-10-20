import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Images, LockKeyhole, NotebookPen, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function VaultNav({ userId }: { userId: string }) {
  const { data: admin } = useQuery({ queryKey: ["is-admin", userId], queryFn: async () => {
    const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (error) throw error;
    return data;
  } });
  return <header className="mb-8 border-b pb-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link to="/library" className="font-display text-2xl font-bold">Vault</Link>
      {admin && <Button asChild variant="secondary" size="sm"><Link to="/vault-admin">Admin panel</Link></Button>}
    </div>
    <nav aria-label="Vault pages" className="mt-4 flex flex-wrap gap-1">
      <Button asChild variant="ghost" size="sm"><Link to="/library"><Images />Library</Link></Button>
      <Button asChild variant="ghost" size="sm"><Link to="/locked"><LockKeyhole />Locked folder</Link></Button>
      <Button asChild variant="ghost" size="sm"><Link to="/notes"><NotebookPen />Notes</Link></Button>
      <Button asChild variant="ghost" size="sm"><Link to="/shared"><Share2 />Shared</Link></Button>
      <Button asChild variant="ghost" size="sm"><Link to="/trash"><Trash2 />Trash</Link></Button>
    </nav>
  </header>;
}