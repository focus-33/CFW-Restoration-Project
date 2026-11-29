# Runtime dependency restoration

The first portable build exposed an incomplete vendored `node_modules` tree. In particular, `@vue/reactivity@3.2.33/index.js` requires `./dist/reactivity.cjs.js`, but the recovered directory contained only `index.js`, `package.json`, and `LICENSE`. `@vue/shared` and several other packages also lacked their published runtime entry files. Checking only for each direct dependency's `package.json` therefore gave a false pass.

The Windows GitHub Actions workflow now restores the production dependency tree from the npm registry before verification and ASAR packing:

- `npm install --prefix recovered/app-runtime --omit=dev` restores complete package contents and transitive dependencies.
- `--ignore-scripts` prevents native build/install scripts from replacing or compiling the recovered `.node` binaries; the four supplied platform binaries remain part of the package.
- `--package-lock=false` avoids writing an incidental lockfile during CI.
- The runtime verifier now resolves every declared direct dependency and explicitly checks the Vue reactivity/shared CommonJS distribution files.

This addresses the reported `Cannot find module './dist/reactivity.cjs.js'` failure at its source. The resulting executable still requires a fresh GitHub Actions build and a real startup test; this repository change alone is not evidence that all runtime issues are resolved.
