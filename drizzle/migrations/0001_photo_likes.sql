CREATE TABLE public.media_likes (
  user_id uuid NOT NULL,
  media_id uuid NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, media_id)
);
GRANT SELECT, INSERT, DELETE ON public.media_likes TO authenticated;
GRANT ALL ON public.media_likes TO service_role;
ALTER TABLE public.media_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own photo likes" ON public.media_likes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Like own photos" ON public.media_likes FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.media WHERE id = media_id AND user_id = auth.uid() AND kind = 'photo'
  )
);
CREATE POLICY "Unlike own photos" ON public.media_likes FOR DELETE TO authenticated USING (user_id = auth.uid());