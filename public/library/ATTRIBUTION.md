# General model library — provenance and license

A small, curated, categorized selection of real 3D models (not the whole upstream datasets —
those run into GBs and thousands of files; see each dataset's own page for the rest), all CC-BY-4.0
or MIT, picked deliberately for generic/non-branded subjects so they're safe to show in a video
about an unrelated topic (no real company's product or logo on screen).

## electronics/, home/, vehicle/, clothing/ — NVIDIA SimReady
Source: https://huggingface.co/datasets/codepawl/simready-glb (CC-BY-4.0, each file's own
`LICENSE.txt` checked by the dataset's own pipeline per its README).
**Required attribution:** credit NVIDIA as the original author and link the source above.
Generic, non-branded simulation assets (NVIDIA Isaac Sim "SimReady" library) — no real company's
product or logo.

- `electronics/`: computer_desktop_tower_a01, computer_keyboard_a01, computer_monitor_office_a01, phone_reception_b01
- `home/`: sofa_soft_b02, furniture_table_coffee_low_a01, kitchenware_bowl_c01, furniture_workbench_modular_a01
- `vehicle/`: vehicle_forklift_blue_a01, handTool_torque_wrench_a01, powerTool_drill_a01 (vehicles AND hand/power tools — "araç" covers both)
- `clothing/`: clogs_hospital_a01, ppe_gloves_chemical_a01, ppe_eyeProtection_safetyGlasses_a01
  (SimReady has no general apparel; these are its closest wearable items — supplemented below)

## clothing/ (continued) — Objaverse Clean GLB
Source: https://huggingface.co/datasets/codepawl/objaverse-clean-glb (each model keeps its own
CC-BY-4.0 license, individually tracked — see that dataset's `metadata.jsonl`/`LICENSES.md`).
**Required attribution per item** (name the author, link the model, link the license, say nothing
was changed — all from Objaverse 1.0 / Sketchfab):

| File | Title | Author | Source |
|---|---|---|---|
| `shirt-745d0d18.glb` | Shirt | eigenscene | https://sketchfab.com/3d-models/745d0d185b49405694ef4e16cf78e224 |
| `shoes-8202cb5f.glb` | Shoes | Phobos | https://sketchfab.com/3d-models/8202cb5fdf654563aa6e3d8e188a17d1 |
| `hat-8508094a.glb` | Hat | Siesta | https://sketchfab.com/3d-models/8508094aafb64b70bb132ce099194adf |
| `beanie-hat-25cb3b05.glb` | Beanie Hat | Shedmon | https://sketchfab.com/3d-models/25cb3b0549d049dfb4f180c81e43be90 |
| `glasses-d25f2b7d.glb` | Glasses | Dokono Kinokoda | https://sketchfab.com/3d-models/d25f2b7d0b094eea960e7b6c5277e60e |

Picked from objaverse-clean-glb's 200-item `fashion-style` category: all CC-BY-4.0, but most of
that category is brand-adjacent or costume/character props (sneaker-brand collabs, cyber-cop
costumes, anime hair) — these 5 were chosen specifically because they're plain, generic apparel
with no brand or character association, consistent with the rest of this library.

## human/ — Microsoft Rocketbox Avatars
Source: https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb (MIT License —
https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md).
**Required notice:** "Avatars from the Microsoft Rocketbox Avatar Library, Copyright (c) 2020
Microsoft, released under the MIT License." Not made or endorsed by Microsoft. If used in
research, cite Gonzalez-Franco et al. 2020, doi:10.3389/frvir.2020.561558.

- business-female-01, medical-female-01, police-male-01, construction-male-01, pilot-female-01,
  sports-female-01, fire-female-01 — 7 of the dataset's 140 rigged professions, picked for variety.

## Format
glTF 2.0 binary (.glb), meshopt-compressed — same `GLTFLoader().setMeshoptDecoder(MeshoptDecoder)`
loading path as `public/anatomy/` (see `render/models.mjs`), no new dependency.

## Deliberately not included (see the delivery note for why)
- Google Scanned Objects (`codepawl/scanned-objects-glb`) — real branded consumer products (Asus,
  adidas, Black+Decker...); CC-BY-4.0 per item, but showing a specific real brand/logo in an
  unrelated video felt like the wrong default. Revisit if the user wants real-product realism.
- `objaverse-clean-glb` as a whole (6,015 models) / `google-poly-glb` — huge, useful, but per-model
  licensing (CC-BY or CC0 per file) needs tracking per asset actually used; only the 5 specific,
  individually-attributed clothing items above were pulled from objaverse-clean-glb, not the rest.
- Several other codepawl datasets have unresolved or share-alike/murky licensing (NASA, 0 A.D.,
  KiCad components, sand3d-cad, robocasa365's Lightwheel subset) and were left out entirely.
