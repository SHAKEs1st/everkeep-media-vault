import { describe, expect, it, vi } from "vitest";
import { albumPhotos, setAlbumPhoto, setAlbumPhotos } from "@/lib/photo-albums";
import type { MediaRow } from "@/lib/media";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      upsert: vi.fn(async () => ({ error: null })),
      delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })), in: vi.fn(async () => ({ error: null })) })) })) })),
    })),
  },
}));
const photo: MediaRow = { id: "p1", user_id: "u1", path: "u1/photo.jpg", name: "photo.jpg", kind: "photo", mime: "image/jpeg", size: 100, created_at: "2026-10-18" };
const album = { id: "a1", user_id: "u1", name: "Family" };
describe("User-chosen albums", () => {
  it("shows only media assigned to the chosen named album", () => {
    expect(albumPhotos([photo, { ...photo, id: "p2" }], "a1", [{ album_id: "a1", media_id: "p1" }])).toEqual([photo]);
  });
  it("keeps each media item in exactly one album", () => {
    const memberships = [{ album_id: "a2", media_id: "p1" }];
    expect(albumPhotos([photo], "a1", memberships)).toEqual([]);
    expect(albumPhotos([photo], "a2", memberships)).toEqual([photo]);
  });
  it("keeps media in the library after removing album membership", () => {
    expect(albumPhotos([photo], "a1", [])).toEqual([]);
    expect(albumPhotos([photo], null, [])).toEqual([photo]);
  });
  it("rejects another user's album", async () => {
    await expect(setAlbumPhoto("u1", { ...album, user_id: "u2" }, photo, true)).rejects.toThrow("Only your own media");
  });
  it("rejects another user's media", async () => {
    await expect(setAlbumPhoto("u1", album, { ...photo, user_id: "u2" }, true)).rejects.toThrow("Only your own media");
  });
  it("allows videos in albums", async () => {
    await expect(setAlbumPhoto("u1", album, { ...photo, kind: "video" }, true)).resolves.toBeUndefined();
  });
  it("adds many selected items to an album at once", async () => {
    const many = [photo, { ...photo, id: "p2" }, { ...photo, id: "p3", kind: "video" as const }];
    await expect(setAlbumPhotos("u1", album, many, true)).resolves.toBeUndefined();
  });
  it("removes many selected items from an album at once", async () => {
    await expect(setAlbumPhotos("u1", album, [photo, { ...photo, id: "p2" }], false)).resolves.toBeUndefined();
  });
  it("rejects a batch containing another user's media", async () => {
    await expect(setAlbumPhotos("u1", album, [photo, { ...photo, id: "p2", user_id: "u2" }], true)).rejects.toThrow("Only your own media");
  });
});
