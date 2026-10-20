import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Link2, Send } from "lucide-react";
import { manageShares } from "@/lib/vault.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function ShareDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const share = useServerFn(manageShares);
  const qc = useQueryClient();
  const [mode, setMode] = useState<"link" | "account">("link");
  const [email, setEmail] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent>
    <DialogTitle>Share {ids.length} item{ids.length === 1 ? "" : "s"}</DialogTitle>
    <DialogDescription>Shares expire after seven days.</DialogDescription>
    <div className="flex gap-2"><Button variant={mode === "link" ? "default" : "secondary"} onClick={() => { setMode("link"); setUrl(""); }}><Link2 />Quick share</Button><Button variant={mode === "account" ? "default" : "secondary"} onClick={() => { setMode("account"); setUrl(""); }}><Send />Vault account</Button></div>
    {mode === "account" ? <label className="grid gap-2 text-sm">Account email<Input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label> : <p className="text-sm text-muted-foreground">Anyone with the link can open these items.</p>}
    {url ? <div className="grid gap-2"><Input aria-label="Share link" readOnly value={url} /><Button variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(url); toast.success("Link copied"); } catch { toast.error("Select and copy the link above."); } }}><Copy />Copy link</Button></div> : <Button disabled={busy || (mode === "account" && !email)} onClick={async () => {
      setBusy(true);
      try {
        const result = await share({ data: { action: "create", ids, ...(mode === "account" ? { recipientEmail: email.trim() } : {}) } });
        await qc.invalidateQueries({ queryKey: ["shares"] });
        if (result.token) setUrl(`${window.location.origin}/share/${result.token}`);
        else { toast.success("Shared with Vault account"); onClose(); }
      } catch (e) { toast.error(e instanceof Error ? e.message : "Could not share."); }
      finally { setBusy(false); }
    }}>{busy ? "Sharing…" : mode === "link" ? "Create link" : "Send share"}</Button>}
  </DialogContent></Dialog>;
}