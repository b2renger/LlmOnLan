sculta 0.6.0 (sculta-3d@0.6.0, MIT: see LICENSE), unmodified, from https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.6.0.tgz: its web engine (lib/edge.mjs, wasm/sculta.wasm), which can reach neither the disk nor the network. solid.mjs is LlmOnLan's. Copied here by LlmOnLan the first time this page asked for them.
The page imports `./vendor/sculta/solid.mjs`, with three.js in its import map: `"three": "./vendor/three/three.module.js"`, `"three/addons/": "./vendor/three/"`.
Inside sculta.wasm: itoa 1.0.19, serde_json 1.0.157 and smallvec 1.16.6 (MIT or Apache-2.0).
