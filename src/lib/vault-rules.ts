export type MediaState = "active" | "trash" | "recovery";
export function nextMediaState(state: MediaState, action: "trash" | "restore" | "retain", admin: boolean) {
  if (action === "trash" && state === "active") return "trash";
  if (action === "retain" && state === "trash") return "recovery";
  if (action === "restore" && (state === "trash" || (state === "recovery" && admin))) return "active";
  throw new Error("This action is not available for that item.");
}
export function canShareMedia(row: { state?: string; locked?: boolean }) {
  return row.state === "active" && !row.locked;
}
export function headMeta(title: string, description: string) {
  return { meta: [{ title: `${title} — Vault` }, { name: "description", content: description }, { property: "og:title", content: `${title} — Vault` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
}