export const OUTPUT_FPS = 30;

export function outputFrames(duration = 30) {
  return (duration === 60 ? 60 : 30) * OUTPUT_FPS;
}

export function playback(sourceFrames, duration) {
  // Short narration keeps its natural pace. Longer narration fits the cut.
  return Math.max(1, sourceFrames / outputFrames(duration));
}

export function sourceFrame(frame, sourceFrames, duration) {
  return Math.floor(frame * playback(sourceFrames, duration));
}
