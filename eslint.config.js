const coreWebVitals = require("eslint-config-next/core-web-vitals");
const typescript = require("eslint-config-next/typescript");

module.exports = [
  {
    ignores: [".next/**", "out/**", "coverage/**", "node_modules/**", "next-env.d.ts", "scripts/**"],
  },
  ...coreWebVitals,
  ...typescript,
  {
    files: ["**/*.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
];
