import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MediaGrid } from "@/components/MediaGrid";
import type { MediaRow } from "@/lib/media";

function row(name: string): MediaRow {
  return {
    id: name,
    user_id: "u1",
    path: `u1/${name}.jpg`,
    name: `${name}.jpg`,
    kind: "photo",
    mime: "image/jpeg",
    size: 1234,
    created_at: "2026-01-01T00:00:00Z",
  };
}

const rows = [row("sunset"), row("receipt")];
const urls = { "u1/sunset.jpg": "https://cdn.test/sunset.jpg", "u1/receipt.jpg": "https://cdn.test/receipt.jpg" };

describe("MediaGrid tapping", () => {
  it("opens the tapped photo full size", () => {
    render(<MediaGrid rows={rows} urls={urls} onDownload={vi.fn()} onDelete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open sunset.jpg" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByAltText("sunset.jpg")).toHaveAttribute("src", "https://cdn.test/sunset.jpg");
    expect(within(dialog).getByText("1 / 2")).toBeInTheDocument();
  });

  it("moves to the next photo with the arrow controls", () => {
    render(<MediaGrid rows={rows} urls={urls} onDownload={vi.fn()} onDelete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open sunset.jpg" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(within(screen.getByRole("dialog")).getByAltText("receipt.jpg")).toBeInTheDocument();
  });
});
