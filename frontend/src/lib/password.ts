export const passwordRules = [
  {
    label: "At least 8 characters",
    message: "Password must be at least 8 characters.",
    test: (password: string) => password.length >= 8,
  },
  {
    label: "Contains a letter",
    message: "Password must contain a letter.",
    test: (password: string) => /[a-zA-Z]/.test(password),
  },
  {
    label: "Contains a number",
    message: "Password must contain a number.",
    test: (password: string) => /\d/.test(password),
  },
] as const;

export function getPasswordValidationError(password: string): string | null {
  return passwordRules.find((rule) => !rule.test(password))?.message ?? null;
}
