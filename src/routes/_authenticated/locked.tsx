import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Fingerprint, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { folderLock } from "@/lib/lock.functions";
import { changeVaultMedia } from "@/lib/vault.functions";
import { headMeta } from "@/lib/vault-rules";
import { VaultNav } from "@/components/VaultNav";
import { VaultMediaPage } from "@/components/VaultMediaPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/locked")({
  validateSearch: (search: Record<string, unknown>): { move?: string } => typeof search["move"] === "string" ? { move: search["move"] } : {},
  head: () => headMeta("Locked folder", "Unlock your Vault folder with a PIN, password or passkey."), component: Locked,
});
function Locked() {
  const { user } = Route.useRouteContext();
  const { move } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const lock = useServerFn(folderLock);
  const change = useServerFn(changeVaultMedia);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, isPending, error } = useQuery({ queryKey: ["folder-lock", user.id], queryFn: () => lock({ data: { action: "status" } }) });
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => { setToken(""); qc.removeQueries({ queryKey: ["vault-media", user.id, "locked"] }); }, 10 * 60000);
    return () => clearTimeout(timer);
  }, [token, qc, user.id]);
  useEffect(() => {
    function hide() { if (document.visibilityState === "hidden") { setToken(""); qc.removeQueries({ queryKey: ["vault-media", user.id, "locked"] }); } }
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); qc.removeQueries({ queryKey: ["vault-media", user.id, "locked"] }); };
  }, [qc, user.id]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); await qc.invalidateQueries({ queryKey: ["folder-lock", user.id] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not unlock folder."); }
    finally { setBusy(false); }
  }
  async function unlocked(value: string) {
    setToken(value);
    setPassword("");
    if (move) {
      const ids = move.split(",");
      for (let i = 0; i < ids.length; i += 200) await change({ data: { action: "lock", ids: ids.slice(i, i + 200), token: value } });
      await qc.invalidateQueries({ queryKey: ["vault-media"] });
      await navigate({ to: "/locked", search: {} });
      toast.success("Moved to locked folder");
    }
  }
  async function passkey(register: boolean) {
    await run(async () => {
      const browser = await import("@simplewebauthn/browser");
      const result = await lock({ data: { action: register ? "registerOptions" : "authOptions", ...(token ? { token } : {}) } });
      const options = JSON.parse(result.options);
      const response = register ? await browser.startRegistration({ optionsJSON: options }) : await browser.startAuthentication({ optionsJSON: options });
      const verified = await lock({ data: { action: register ? "registerVerify" : "authVerify", token, challengeId: result.challengeId, response } });
      if (verified.token) await unlocked(verified.token);
      if (register) toast.success("Passkey registered");
    });
  }
  if (token) return <>
    <VaultMediaPage userId={user.id} view="locked" token={token} onLock={() => { void run(async () => { await lock({ data: { action: "lock", token } }); setToken(""); qc.removeQueries({ queryKey: ["vault-media", user.id, "locked"] }); }); }} />
    <div className="mx-auto max-w-6xl px-4 pb-8"><Button variant="outline" disabled={busy} onClick={() => { void passkey(true); }}><Fingerprint />Add passkey</Button></div>
  </>;
  return <main className="mx-auto max-w-6xl px-4 py-6"><VaultNav userId={user.id} />
    <div className="mx-auto max-w-sm py-10"><LockKeyhole className="mb-5 h-12 w-12 text-primary" /><h1 className="text-3xl font-bold">Locked folder</h1>
      {isPending ? <p className="mt-4">Loading…</p> : error ? <p role="alert">{error.message}</p> : <>
        <form className="mt-6 grid gap-4" onSubmit={e => { e.preventDefault(); void run(async () => { const result = await lock({ data: { action: data?.configured ? "password" : "setup", password } }); await unlocked(result.token); }); }}>
          <label className="grid gap-2 text-sm">{data?.configured ? "Folder PIN or password" : "Set folder PIN or password"}<Input aria-label="Folder PIN or password" type="password" autoComplete={data?.configured ? "current-password" : "new-password"} minLength={4} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} /></label>
          <Button disabled={busy}>{busy ? "Please wait…" : data?.configured ? "Unlock folder" : "Set up folder"}</Button>
        </form>
        {!!data?.passkeys && <Button className="mt-3 w-full" variant="secondary" disabled={busy} onClick={() => { void passkey(false); }}><Fingerprint />Unlock with passkey</Button>}
      </>}
    </div>
  </main>;
}