# Production bundle integrity and Git line endings

The files under `recovered/webpack/original-bundles/` are byte-for-byte recovered production artifacts. Their SHA-256 values in `recovered/webpack/bundle-sha256.json` are integrity anchors, not hashes of normalized text.

`.gitattributes` marks the recovered bundle trees as `-text` so Git does not apply LF/CRLF conversion. Do not run formatters, minifiers, newline normalization, or text editors that rewrite these files. If a CI hash differs, compare the committed blob and working-tree bytes against the supplied archive before changing the manifest. Do not update the expected hash merely to silence a mismatch.

The verifier now reports byte length and CRLF/LF counts alongside the expected and actual hashes to make checkout transformations diagnosable.
