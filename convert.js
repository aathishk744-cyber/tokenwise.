
const fs = require("fs");
const esbuild = require("esbuild");

const files = [
  ["src/app/layout.tsx", "src/app/layout.jsx", "tsx"],
  ["src/app/page.tsx", "src/app/page.jsx", "tsx"],
  ["src/lib/cost/catalog.ts", "src/lib/cost/catalog.js", "ts"],
  ["src/lib/cost/calculate.ts", "src/lib/cost/calculate.js", "ts"],
  ["src/lib/cost/recommend.ts", "src/lib/cost/recommend.js", "ts"],
  ["src/lib/cost/index.ts", "src/lib/cost/index.js", "ts"],
  ["next.config.ts", "next.config.mjs", "ts"]
];

for (const [source, target, loader] of files) {
  if (!fs.existsSync(source)) {
    console.log("SKIPPED:", source);
    continue;
  }

  const code = fs.readFileSync(source, "utf8");

  const result = esbuild.transformSync(code, {
    loader: loader,
    target: "es2022",
    format: "esm",
    jsx: "automatic"
  });

  fs.writeFileSync(target, result.code);
  console.log("Converted:", source, "->", target);
}
