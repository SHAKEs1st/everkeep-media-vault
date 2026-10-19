import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const folderLock = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ action: z.enum(["status", "setup", "password", "lock", "registerOptions", "registerVerify", "authOptions", "authVerify"]), password: z.string().min(4).max(128).optional(), token: z.string().optional(), challengeId: z.string().uuid().optional(), response: z.unknown().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const security = await import("@/lib/vault-security.server");
    const { data: lock, error: lockError } = await supabaseAdmin.from("vault_locks").select("*").eq("user_id", context.userId).maybeSingle();
    if (lockError) throw lockError;
    const { data: keys, error: keyError } = await supabaseAdmin.from("vault_passkeys").select("*").eq("user_id", context.userId);
    if (keyError) throw keyError;
    const base = { configured: !!lock, passkeys: keys?.length ?? 0, token: "", options: "", challengeId: "" };
    if (data.action === "status") return base;
    if (data.action === "lock") {
      if (data.token) await supabaseAdmin.from("vault_unlocks").delete().eq("user_id", context.userId).eq("token_hash", await security.hash(data.token));
      return base;
    }
    if (data.action === "setup" || data.action === "password") {
      if (!data.password) throw new Error("Enter a PIN or password of at least four characters.");
      if (data.action === "setup") {
        if (lock) throw new Error("This folder already has a password.");
        const salt = crypto.randomUUID();
        const { error } = await supabaseAdmin.from("vault_locks").insert({ user_id: context.userId, salt, password_hash: await security.passwordHash(data.password, salt) });
        if (error) throw error;
      } else {
        if (!lock) throw new Error("Set up your folder first.");
        if (lock.blocked_until && Date.parse(lock.blocked_until) > Date.now()) throw new Error("Too many attempts. Try again in 15 minutes.");
        // Serialize attempts in the database before doing expensive password verification.
        const { data: allowed, error } = await supabaseAdmin.rpc("vault_take_lock_attempt", { owner: context.userId });
        if (error || !allowed) throw new Error("Too many attempts. Try again in 15 minutes.");
        if (await security.passwordHash(data.password, lock.salt) !== lock.password_hash) throw new Error("Incorrect PIN or password.");
        const reset = await supabaseAdmin.from("vault_locks").update({ failed_attempts: 0, blocked_until: null }).eq("user_id", context.userId);
        if (reset.error) throw reset.error;
      }
      return { ...base, configured: true, token: await security.issueUnlock(context.userId) };
    }
    if (!lock) throw new Error("Set up a PIN or password first.");
    const origin = getRequestHeader("origin");
    if (!origin) throw new Error("Open Vault in your browser to use passkeys.");
    const rpID = new URL(origin).hostname;
    const webauthn = await import("@simplewebauthn/server");
    if (data.action === "registerOptions" || data.action === "authOptions") {
      if (data.action === "registerOptions") await security.requireUnlock(context.userId, data.token);
      if (data.action === "authOptions" && !keys?.length) throw new Error("No passkey registered for this folder.");
      const options = data.action === "registerOptions"
        ? await webauthn.generateRegistrationOptions({ rpName: "Vault locked folder", rpID, userName: context.userId, userID: new TextEncoder().encode(context.userId), attestationType: "none", authenticatorSelection: { residentKey: "preferred", userVerification: "required" }, excludeCredentials: (keys ?? []).map(k => ({ id: k.id })) })
        : await webauthn.generateAuthenticationOptions({ rpID, userVerification: "required", allowCredentials: (keys ?? []).map(k => ({ id: k.id })) });
      const { data: challenge, error } = await supabaseAdmin.from("vault_challenges").insert({ user_id: context.userId, challenge: options.challenge, origin, kind: data.action }).select("id").single();
      if (error) throw error;
      return { ...base, options: JSON.stringify(options), challengeId: challenge.id };
    }
    if (!data.challengeId || !data.response) throw new Error("Passkey response missing.");
    if (data.action === "registerVerify") await security.requireUnlock(context.userId, data.token);
    const { data: challenges, error: consumeError } = await supabaseAdmin.from("vault_challenges").delete().eq("id", data.challengeId).eq("user_id", context.userId).eq("kind", data.action === "registerVerify" ? "registerOptions" : "authOptions").eq("origin", origin).gt("expires_at", new Date().toISOString()).select("challenge");
    const challenge = challenges?.[0];
    if (consumeError || !challenge) throw new Error("Passkey request expired. Try again.");
    if (data.action === "registerVerify") {
      const result = await webauthn.verifyRegistrationResponse({ response: data.response as Parameters<typeof webauthn.verifyRegistrationResponse>[0]["response"], expectedChallenge: challenge.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!result.verified || !result.registrationInfo) throw new Error("Could not verify passkey.");
      const credential = result.registrationInfo.credential;
      const { error } = await supabaseAdmin.from("vault_passkeys").insert({ id: credential.id, user_id: context.userId, public_key: btoa(String.fromCharCode(...credential.publicKey)), counter: credential.counter, transports: credential.transports ?? [] });
      if (error) throw error;
      return { ...base, passkeys: (keys?.length ?? 0) + 1 };
    }
    const response = data.response as Parameters<typeof webauthn.verifyAuthenticationResponse>[0]["response"];
    const credential = keys?.find(k => k.id === response.id);
    if (!credential) throw new Error("Passkey not recognized.");
    const result = await webauthn.verifyAuthenticationResponse({ response, expectedChallenge: challenge.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, credential: { id: credential.id, publicKey: Uint8Array.from(atob(credential.public_key), c => c.charCodeAt(0)), counter: credential.counter } });
    if (!result.verified) throw new Error("Could not verify passkey.");
    const saved = await supabaseAdmin.from("vault_passkeys").update({ counter: result.authenticationInfo.newCounter }).eq("id", credential.id);
    if (saved.error) throw saved.error;
    return { ...base, token: await security.issueUnlock(context.userId) };
  });