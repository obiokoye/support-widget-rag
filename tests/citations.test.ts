import { describe, expect, it } from "vitest";
import { checkCitations, splitCitations } from "@/lib/citations";

describe("citations", () => {
  it("keeps valid source numbers in order and flags made-up ones", () => {
    expect(checkCitations("Costs ₦8,000 [2]. Open 8am [1][2]. Free parking [7].", 3)).toEqual({
      cited: [2, 1],
      invalid: [7],
    });
  });

  it("understands [1, 2] lists", () => {
    expect(checkCitations("Both [1, 3].", 3).cited).toEqual([1, 3]);
  });

  it("splits text into parts and citation numbers for rendering", () => {
    expect(splitCitations("A [1]. B [2, 3]")).toEqual(["A ", 1, ". B ", 2, 3]);
  });
});
