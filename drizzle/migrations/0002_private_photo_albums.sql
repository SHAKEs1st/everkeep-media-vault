CREATE TABLE public.albums (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.albums TO authenticated;
GRANT ALL ON public.albums TO service_role;
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own albums" ON public.albums FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Create own albums" ON public.albums FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Rename own albums" ON public.albums FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Delete own albums" ON public.albums FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TABLE public.album_photos (
 album_id uuid NOT NULL,
 media_id uuid NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (album_id, media_id),
 FOREIGN KEY (album_id, user_id) REFERENCES public.albums(id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, DELETE ON public.album_photos TO authenticated;
GRANT ALL ON public.album_photos TO service_role;
ALTER TABLE public.album_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own album photos" ON public.album_photos FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Add own photos to own albums" ON public.album_photos FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.media WHERE media.id = media_id AND media.user_id = auth.uid() AND media.kind = 'photo'));
CREATE POLICY "Remove own album photos" ON public.album_photos FOR DELETE TO authenticated USING (user_id = auth.uid());