# Elevated Windows PDX website

The website project starts in `sites/elevated-windows-pdx-preview`.

Use Node.js 20.18.1 or newer and pnpm. From the repository root:

```sh
cd sites/elevated-windows-pdx-preview
pnpm install --frozen-lockfile
node build-site.mjs
```

Preserve the entire repository layout. The build reads original page captures from
`outputs/pdx-cloudflare-source-2026-11-11/inventory` and the sibling catalog
manifest/covers in `sites/elevated-windows-catalogs`.

Keep `dist/`: it contains authored styles, scripts, mirrored media, and preview
assets that the build does not recreate. For Muse, select the project at
`sites/elevated-windows-pdx-preview` while keeping the complete repository available.
