import { describe, expect, it } from "vitest";

import { getPasswordValidationError } from "./password";

describe("getPasswordValidationError", () => {
  it.each([
    ["short1", "Password must be at least 8 characters."],
    ["password", "Password must contain a number."],
    ["12345678", "Password must contain a letter."],
  ])("rejects %s when a signup password rule is unmet", (password, expected) => {
    expect(getPasswordValidationError(password)).toBe(expected);
  });

  it("accepts a password that satisfies every displayed rule", () => {
    expect(getPasswordValidationError("interview123")).toBeNull();
  });
});
