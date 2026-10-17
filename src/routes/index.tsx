import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vault — store unlimited photos & big videos" },
      { name: "description", content: "A private vault for unlimited photos and videos over 100MB. Upload, keep, download anytime." },
      { property: "og:title", content: "Vault — store unlimited photos & big videos" },
      { property: "og:description", content: "A private vault for unlimited photos and large videos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/library" });
    });
  }, [navigate]);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <span className="font-display text-xl font-bold">Vault</span>
        <Button asChild variant="ghost"><Link to="/auth">Sign in</Link></Button>
      </header>
      <section className="flex flex-1 flex-col justify-center py-20">
        <p className="mb-4 text-sm uppercase tracking-[0.3em] text-primary">Private media storage</p>
        <h1 className="text-5xl font-extrabold leading-[0.95] sm:text-7xl">
          Every photo.<br />Every video.<br /><span className="text-primary">Kept safe.</span>
        </h1>
        <p className="mt-6 max-w-md text-lg text-muted-foreground">
          Unlimited photos and videos well beyond 100MB. Only you can see them — download them whenever you want.
        </p>
        <div className="mt-10">
          <Button asChild size="lg"><Link to="/auth">Open your vault</Link></Button>
        </div>
      </section>
    </main>
  );
}
