import { z } from "zod";

export const primitives = z.array(z.enum(["sphere", "cube", "cone", "ring"])).min(1).max(8);
export const anatomyParts = z.enum(["human", "brain", "heart"]);
// A small, curated set of textbook molecules with well-known structures — chosen deliberately
// over LLM-invented geometry, so a scene never shows fabricated chemistry (render/models.mjs has
// the actual verified atom/bond coordinates for each). Kept deliberately short: a molecule not
// confidently simple/well-known enough to hand-code correctly is left out rather than guessed.
export const moleculeNames = z.enum(["water", "methane", "carbon-dioxide", "benzene"]);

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

// Rows/agent output written before "kind" existed are abstract scenes; keep reading them as such.
export const sceneSpec = z.preprocess(
  (v) => (v && typeof v === "object" && !("kind" in v) ? { ...v, kind: "abstract" } : v),
  z.discriminatedUnion("kind", [abstractSpec, anatomySpec, moleculeSpec]),
);
export type SceneSpecValue = z.infer<typeof sceneSpec>;

export const defaultDirection: z.infer<typeof abstractSpec> = abstractSpec.parse({
  kind: "abstract", layout: "orbit", movement: "orbit", material: "ceramic", lighting: "cool", objects: ["sphere"],
});

export function readSpec(camera: unknown): SceneSpecValue {
  const result = sceneSpec.safeParse(camera);
  return result.success ? result.data : defaultDirection;
}
