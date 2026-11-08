import { describe, expect, it } from "vitest";
import { isH3SwallowedErrorBody } from "@/lib/server-errors";

describe("published server error response detection", () => {
  it("recognizes the generic published 500 response", () => {
    expect(isH3SwallowedErrorBody(JSON.stringify({ error: true, status: 500, unhandled: true }))).toBe(true);
  });

  it("recognizes h3's swallowed HTTP error response", () => {
    expect(isH3SwallowedErrorBody(JSON.stringify({ status: 500, unhandled: true, message: "HTTPError" }))).toBe(true);
  });

  it("leaves unrelated JSON responses alone", () => {
    expect(isH3SwallowedErrorBody(JSON.stringify({ error: true, status: 400 }))).toBe(false);
    expect(isH3SwallowedErrorBody("not json")).toBe(false);
  });
});