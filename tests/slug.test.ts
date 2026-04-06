import { describe, it, expect } from "vitest";
import { slugify } from "@/lib/slug";

describe("slugify", () => {
  it("normalizes and trims", () => {
    expect(slugify("  Hello World  ")).toBe("hello-world");
  });

  it("falls back when empty", () => {
    expect(slugify("@@@")).toBe("post");
  });
});
