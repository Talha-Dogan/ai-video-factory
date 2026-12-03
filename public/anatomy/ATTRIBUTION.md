# Anatomy assets — provenance and license

10 organ meshes from body scan `s0690`, downloaded from:
https://huggingface.co/datasets/codepawl/ct-anatomy-glb (commit at download time: `main`, 2026-12-03)

- `s0690_brain.glb`, `s0690_heart.glb`, `s0690_lungs.glb`, `s0690_liver.glb`, `s0690_kidneys.glb`,
  `s0690_spine.glb`, `s0690_ribcage.glb`, `s0690_pelvis.glb`, `s0690_digestive_tract.glb`,
  `s0690_aorta_and_veins.glb`

**License:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), per the dataset's own
`README.md`/metadata. For visualization, education and graphics only — not for diagnosis or any
clinical use (the dataset's own stated restriction, repeated here for our use).

**Required attribution:** built by codepawl from the segmentation masks of the TotalSegmentator
dataset v2.0.1, by Jakob Wasserthal and colleagues, Department of Research and Analysis, University
Hospital Basel, released under CC BY 4.0. Cite: Wasserthal J. et al., "TotalSegmentator: Robust
Segmentation of 104 Anatomic Structures in CT Images", Radiology: Artificial Intelligence, 2023,
doi:10.1148/ryai.230024.

**Format:** glTF 2.0 binary (.glb), meshopt-compressed (loaded in `render/models.mjs` via
`GLTFLoader().setMeshoptDecoder(MeshoptDecoder)`, both from `three/addons/...`, already bundled
with the project's existing `three` dependency — no new npm package).

**Not vendored:** the full `bodies/` (skin+skeleton composites, no full external skin surface anyway),
`lods/`, and `engine/` variants, and the second body `s1045` — only the single-organ files this
project's anatomy scenes actually use. Re-fetch from the dataset URL above if more are ever needed.
