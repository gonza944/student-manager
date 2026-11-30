import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const clientModule = 'Program:has(> ExpressionStatement[directive="use client"])';
const fetchCall = 'CallExpression:matches([callee.name="fetch"], [callee.property.name="fetch"])';
const readPath = String.raw`/^\x2fapi\x2freads\x2f/`;
const singleQueryCalls = [
  "use(Suspense)?(Infinite)?Query",
  "(infiniteQuery|query)Options",
  "(fetch|prefetch)(Infinite)?Query",
  "ensure(Infinite)?QueryData",
  "setQueryDefaults",
];
const queryCall = (names) => {
  const pattern = `/^(${names.join("|")})$/`;
  return `CallExpression:matches([callee.name=${pattern}], [callee.property.name=${pattern}])`;
};
const retryOption = "Property:matches([key.name=/^(retry|retryDelay)$/], [key.value=/^(retry|retryDelay)$/])";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            `${clientModule} ${fetchCall} > :matches(Literal.arguments[value=${readPath}], TemplateLiteral.arguments:has(> TemplateElement.quasis:first-child[value.cooked=${readPath}]))`,
          message: "Use readAppData in a TanStack Query queryFn for /api/reads/ requests.",
        },
        {
          selector:
            `${clientModule} ${queryCall(singleQueryCalls)} > ObjectExpression.arguments > ${retryOption}, ` +
            `${clientModule} ${queryCall(["use(Suspense)?Queries"])} > ObjectExpression.arguments > Property[key.name="queries"] > ArrayExpression > ObjectExpression > ${retryOption}`,
          message: "Use the shared retry policy from StudentsQueryProvider.",
        },
      ],
    },
  },
  {
    files: ["app/**/*.ts", "app/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              importNames: ["FormEvent"],
              message: "Let React infer form event types from JSX handlers.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    ".open-next/**",
    ".wrangler/**",
    "cloudflare-env.d.ts",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
