import { describe, expect, it } from "vitest";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  checkPassword,
  passwordOk,
} from "@/lib/password-rules";

const codes = (password: string, email?: string): string[] =>
  checkPassword(password, email).map((problem) => problem.code);

describe("password rules", () => {
  it("accepts an ordinary passphrase", () => {
    expect(passwordOk("correct horse battery")).toBe(true);
    expect(checkPassword("correct horse battery")).toEqual([]);
  });

  it("rejects anything shorter than the minimum", () => {
    expect(codes("short")).toContain("too-short");
    expect(codes("a".repeat(PASSWORD_MIN - 1))).toContain("too-short");
    expect(codes("a".repeat(PASSWORD_MIN))).not.toContain("too-short");
  });

  it("rejects anything past the maximum, so hashing stays bounded", () => {
    expect(codes("a".repeat(PASSWORD_MAX + 1))).toContain("too-long");
    expect(codes("a".repeat(PASSWORD_MAX))).not.toContain("too-long");
  });

  it("rejects the passwords everybody tries first", () => {
    expect(codes("password123")).toContain("obvious");
    expect(codes("PASSWORD123")).toContain("obvious");
    expect(codes("careercompass")).toContain("obvious");
  });

  it("rejects a password built from the address's local part", () => {
    expect(codes("amosabdulai1", "amosabdulai@gmail.com")).toContain(
      "contains-email",
    );
  });

  it("ignores the domain, since half the world shares it", () => {
    // Rejecting every password containing "gmail" would help nobody.
    expect(codes("gmail is a mail service", "someone@gmail.com")).not.toContain(
      "contains-email",
    );
  });

  it("does not match a local part too short to mean anything", () => {
    // "abc" inside a long passphrase is a coincidence, not the address.
    expect(codes("abcdefghijklmnop", "abc@example.com")).not.toContain(
      "contains-email",
    );
  });

  it("rejects a password of only spaces, and says so once", () => {
    expect(codes("              ")).toEqual(["whitespace-only"]);
  });

  it("reports every problem at once rather than one at a time", () => {
    // Finding the rules one rejection at a time is a guessing game.
    const found = codes("password", "password@example.com");
    expect(found).toContain("too-short");
    expect(found).toContain("obvious");
    expect(found.length).toBeGreaterThan(1);
  });

  it("does not demand capitals, digits or symbols", () => {
    // NIST advises against composition rules: they mostly produce
    // Password1!, which satisfies every one of them and is in every
    // breach list.
    expect(passwordOk("thequickbrownfox")).toBe(true);
  });
});
