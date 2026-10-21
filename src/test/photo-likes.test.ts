import { describe, expect, it, vi } from "vitest";
import { filterMedia, setPhotoLiked } from "@/lib/photo-likes";
import type { MediaRow } from "@/lib/media";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: vi.fn(async () => ({ error: null })),
      delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) })) })),
    })),
  },
}));

const photo: MediaRow = { id: "p1", user_id: "u1", path: "u1/photo.jpg", name: "photo.jpg", kind: "photo", mime: "image/jpeg", size: 100, created_at: "2026-10-18" };
const otherPhoto = { ...photo, id: "p2" };
const video = { ...photo, id: "v1", kind: "video" };

describe("Categorization by liking", () => {
  it("includes liked photos and videos in the liked category", () => {
    expect(filterMedia([photo, otherPhoto, video], "liked", new Set(["p1", "v1"]))).toEqual([photo, video]);
  });
  it("removes an unliked photo from the liked category", () => {
    expect(filterMedia([photo], "liked", new Set())).toEqual([]);
  });
  it("keeps liked and unliked photos in the photos category", () => {
    expect(filterMedia([photo, otherPhoto, video], "photo", new Set(["p1"]))).toEqual([photo, otherPhoto]);
  });
  it("allows liking videos", async () => {
    await expect(setPhotoLiked("u1", video as MediaRow, true)).resolves.toBeUndefined();
  });
  it("does not allow liking another user's media", async () => {
    await expect(setPhotoLiked("u2", photo, true)).rejects.toThrow("Only your own media can be liked.");
  });
});
