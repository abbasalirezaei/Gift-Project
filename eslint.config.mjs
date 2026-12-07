import tseslint from "typescript-eslint";

export default [
  { ignores: ["**/dist/**", "**/.next/**", "**/next-env.d.ts"] },
  {
    files: ["apps/**/*.{ts,tsx}", "packages/**/*.ts"],
    languageOptions: { parser: tseslint.parser },
    rules: { "no-debugger": "error", "no-duplicate-case": "error" },
  },
];
