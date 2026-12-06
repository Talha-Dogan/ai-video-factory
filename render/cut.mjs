export function outputFrames(duration = 30) {
  return duration === 60 ? 1800 : 900;
}

export function playback(sourceFrames, duration) {
  // Short narration keeps its natural pace. Longer narration fits the cut.
  return Math.max(1, sourceFrames / outputFrames(duration));
}

export function sourceFrame(frame, sourceFrames, duration) {
  return Math.floor(frame * playback(sourceFrames, duration));
}
