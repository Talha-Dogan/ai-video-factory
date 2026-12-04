import {z} from "zod";
import {agent} from "./agent";
import type {AnimateSnapshot} from "./animate-snapshot";

// Advisory, informational-only: review.mjs's own deterministic checks (text overlap, ffprobe
// validity) already gate pass/fail (vendor/animate-runner/run.mjs). This is a second, independent
// look specifically at what those pixel/signal checks can't judge — does the result actually look
// like the requested topic and style — using the one-frame-per-second contact sheet review.mjs
// already produces (review/phone.jpg: cheap, single image, whole-video-at-a-glance) rather than
// every per-shot sheet, to keep this to one small vision call per completed render.
const verdict=z.object({
  conceptFidelity:z.number().min(0).max(10),
  styleAuthenticity:z.number().min(0).max(10),
  visualIssues:z.array(z.string().max(200)).max(8),
  overallNote:z.string().max(600),
});
export type QualityVerdict=z.infer<typeof verdict>;

export async function reviewRenderFrames(projectId:string,snapshot:AnimateSnapshot,phoneSheetJpegBase64:string){
  const instruction=`You are reviewing a finished short vertical (9:16) procedural-animation video, given one contact-sheet image: one frame per second, tiled left-to-right then top-to-bottom, at small size. The video's topic is "${snapshot.topic}" and it was requested in the "${snapshot.style}" visual style. Score conceptFidelity (0-10: does the video actually depict this topic) and styleAuthenticity (0-10: does it genuinely read as the requested style, not just a generic animation). List concrete visualIssues you can see in the frames (e.g. "frame 4: shape overlaps caption area", empty/blank-looking frames, something that looks broken or unrelated to the topic) — empty array if none. overallNote: one or two sentences. This is advisory quality feedback, not a pass/fail gate — be specific and honest, not generically positive. Output JSON {conceptFidelity,styleAuthenticity,visualIssues,overallNote}.`;
  return agent(projectId,"QUALITY_CONTROL",instruction,{topic:snapshot.topic,style:snapshot.style},verdict,[phoneSheetJpegBase64]);
}
