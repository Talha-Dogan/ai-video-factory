import { z } from "zod";

export const primitives = z.array(z.enum(["sphere", "cube", "cone", "ring"])).min(1).max(8);
export const direction = z.object({
  layout: z.enum(["orbit", "sequence", "layers"]),
  movement: z.enum(["orbit", "push", "pan"]),
  material: z.enum(["ceramic", "metal", "glass"]),
  lighting: z.enum(["cool", "warm", "neutral"]),
});
export const sceneSpec = direction.extend({ objects: primitives });
export const defaultDirection = direction.parse({
  layout: "orbit", movement: "orbit", material: "ceramic", lighting: "cool",
});

export function readDirection(camera: unknown) {
  const result = direction.safeParse(camera);
  return result.success ? result.data : defaultDirection;
}
