import { build } from "esbuild";

await build({
  entryPoints: ["server/index.ts"],
  platform: "node",
  bundle: true,
  format: "esm",
  outdir: "dist",
  external: [
    "sharp",
    "bcrypt",
    "lightningcss",
    "@babel/preset-typescript",
  ],
  banner: {
    js: [
      'import { createRequire as __banner_cR } from "module";',
      'import { fileURLToPath as __banner_fU } from "url";',
      'import { dirname as __banner_dn } from "path";',
      'const require = __banner_cR(import.meta.url);',
      'const __filename = __banner_fU(import.meta.url);',
      'const __dirname = __banner_dn(__filename);',
    ].join("\n"),
  },
  define: {
    "import.meta.dirname": "__dirname",
  },
  logLevel: "info",
});
