import { describe, expect, it } from "vitest";
import {
  DISPLAY_NAME_MAX,
  initialsFor,
  normalizeDisplayName,
} from "@/lib/profile";

describe("normalizeDisplayName", () => {
  it("keeps an ordinary name as it is", () => {
    expect(normalizeDisplayName("Amos Abdulai")).toBe("Amos Abdulai");
  });

  it("trims and collapses whitespace", () => {
    expect(normalizeDisplayName("  Amos   Abdulai \n")).toBe("Amos Abdulai");
  });

  it("strips the invisible characters a paste carries", () => {
    // A zero-width space between the names, and a stray bidi mark.
    expect(normalizeDisplayName("Amos\u200b Abdulai\u200e")).toBe(
      "Amos Abdulai",
    );
  });

  it("rejects anything with nothing left in it", () => {
    expect(normalizeDisplayName("")).toBeNull();
    expect(normalizeDisplayName("   ")).toBeNull();
    expect(normalizeDisplayName("\u200b\u200b")).toBeNull();
  });

  it("rejects a non-string, which is what a crafted PATCH body sends", () => {
    expect(normalizeDisplayName(undefined)).toBeNull();
    expect(normalizeDisplayName(42)).toBeNull();
    expect(normalizeDisplayName({ name: "Amos" })).toBeNull();
    expect(normalizeDisplayName(["Amos"])).toBeNull();
  });

  it("enforces the length limit on what is left after cleaning", () => {
    expect(normalizeDisplayName("a".repeat(DISPLAY_NAME_MAX))).toHaveLength(
      DISPLAY_NAME_MAX,
    );
    expect(normalizeDisplayName("a".repeat(DISPLAY_NAME_MAX + 1))).toBeNull();
    // Trailing spaces must not count towards the limit.
    expect(
      normalizeDisplayName(`${"a".repeat(DISPLAY_NAME_MAX)}    `),
    ).toHaveLength(DISPLAY_NAME_MAX);
  });

  it("keeps names that are not two Latin words", () => {
    expect(normalizeDisplayName("Kwame")).toBe("Kwame");
    expect(normalizeDisplayName("de la Cruz")).toBe("de la Cruz");
    expect(normalizeDisplayName("李雷")).toBe("李雷");
  });
});

describe("initialsFor", () => {
  it("takes the first letter of the first two words", () => {
    expect(initialsFor("Amos Abdulai", "a@example.com")).toBe("AA");
    expect(initialsFor("Lade Abdulai Junior", "l@example.com")).toBe("LA");
  });

  it("gives one letter for a one-word name", () => {
    expect(initialsFor("Kwame", "k@example.com")).toBe("K");
  });

  it("falls back to the email when there is no name", () => {
    expect(initialsFor(null, "amos@example.com")).toBe("A");
    expect(initialsFor("   ", "amos@example.com")).toBe("A");
  });

  it("renders something even with neither, because it is in the header", () => {
    expect(initialsFor(null, null)).toBe("–");
    expect(initialsFor("", "")).toBe("–");
  });

  it("handles a name outside the Latin alphabet", () => {
    expect(initialsFor("李雷", "l@example.com")).toBe("李");
  });

  it("does not take punctuation as an initial", () => {
    // A single astral character must not be cut in half either.
    expect(initialsFor("🙂 Amos", "a@example.com")).toBe("A");
  });
});
