import { z } from "zod";

export const primitives = z.array(z.enum(["sphere", "cube", "cone", "ring", "cylinder", "pyramid", "diamond"])).min(1).max(8);
// "human" is procedural (render/models.mjs); the rest load a real CT-scan mesh (public/anatomy/,
// CC BY 4.0, see public/anatomy/ATTRIBUTION.md) instead of a hand-drawn approximation.
export const anatomyParts = z.enum(["human", "brain", "heart", "lungs", "liver", "kidneys", "spine", "ribcage", "pelvis", "digestive-tract", "aorta-and-veins"]);
// A small, curated set of textbook molecules with well-known structures — chosen deliberately
// over LLM-invented geometry, so a scene never shows fabricated chemistry (render/models.mjs has
// the actual verified atom/bond coordinates for each). Kept deliberately short: a molecule not
// confidently simple/well-known enough to hand-code correctly is left out rather than guessed.
export const moleculeNames = z.enum(["water", "methane", "carbon-dioxide", "benzene"]);

// A small, categorized library of real, non-branded objects (public/library/, see its
// ATTRIBUTION.md) — electronics, home, vehicle (vehicles AND hand/power tools), clothing, and
// real rigged human avatars by profession. Pulled from an existing catalog on request rather than
// drawn procedurally; kept to clean CC-BY-4.0/MIT, non-branded items (see ATTRIBUTION.md for what
// was deliberately left out and why).
export const LIBRARY_CATEGORY = {
  computer_desktop_tower_a01: "electronics", computer_keyboard_a01: "electronics", computer_monitor_office_a01: "electronics", phone_reception_b01: "electronics",
  sofa_soft_b02: "home", furniture_table_coffee_low_a01: "home", kitchenware_bowl_c01: "home", furniture_workbench_modular_a01: "home",
  vehicle_forklift_blue_a01: "vehicle", handTool_torque_wrench_a01: "vehicle", powerTool_drill_a01: "vehicle",
  clogs_hospital_a01: "clothing", ppe_gloves_chemical_a01: "clothing", ppe_eyeProtection_safetyGlasses_a01: "clothing",
  "shirt-745d0d18": "clothing", "shoes-8202cb5f": "clothing", "hat-8508094a": "clothing", "beanie-hat-25cb3b05": "clothing", "glasses-d25f2b7d": "clothing",
  "business-female-01": "human", "medical-female-01": "human", "police-male-01": "human", "construction-male-01": "human", "pilot-female-01": "human", "sports-female-01": "human", "fire-female-01": "human",
} as const;
export const libraryItemId = z.enum(Object.keys(LIBRARY_CATEGORY) as [string, ...string[]]);

const movement = z.enum(["orbit", "push", "pan"]);
const lighting = z.enum(["cool", "warm", "neutral"]);

export const abstractSpec = z.object({
  kind: z.literal("abstract"),
  objects: primitives,
  layout: z.enum(["orbit", "sequence", "layers"]),
  movement, material: z.enum(["ceramic", "metal", "glass"]), lighting,
});
export const anatomySpec = z.object({
  kind: z.literal("anatomy"), part: anatomyParts,
  mood: z.enum(["calm", "distressed", "focused"]).default("calm"),
  movement, lighting,
});
export const moleculeSpec = z.object({
  kind: z.literal("molecule"), name: moleculeNames,
  movement, lighting,
});
export const objectSpec = z.object({
  kind: z.literal("object"), item: libraryItemId,
  movement, lighting,
});

// Rows/agent output written before "kind" existed are abstract scenes; keep reading them as such.
export const sceneSpec = z.preprocess(
  (v) => (v && typeof v === "object" && !("kind" in v) ? { ...v, kind: "abstract" } : v),
  z.discriminatedUnion("kind", [abstractSpec, anatomySpec, moleculeSpec, objectSpec]),
);
export type SceneSpecValue = z.infer<typeof sceneSpec>;

export const defaultDirection: z.infer<typeof abstractSpec> = abstractSpec.parse({
  kind: "abstract", layout: "orbit", movement: "orbit", material: "ceramic", lighting: "cool", objects: ["sphere"],
});

export function readSpec(camera: unknown): SceneSpecValue {
  const result = sceneSpec.safeParse(camera);
  return result.success ? result.data : defaultDirection;
}
