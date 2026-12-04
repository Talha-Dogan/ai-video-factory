// Karaoke-style word/line timeline for kinetic typography, built entirely on this app's existing,
// real ElevenLabs word-level alignment (lib/production/voice.ts's wordsFromAlignment, via
// lib/production/timing.ts) — not any new alignment technology. Every line/word boundary here is a
// real ElevenLabs timestamp; nothing is estimated or faked.
//
// Shape mined from mexicat/pdoom-video's app/src/engine/lyrics.ts (MIT license; see
// MUSIC_AGENT_REPORT.md) — line/word structs plus progress-at-time helpers for a karaoke wipe — but
// reimplemented from scratch and deliberately simpler: that engine supports real forced-aligned
// sub-word syllable timing (from a CTC acoustic model, see analysis/ctcalign.py there); this app
// only ever has word-level timing, so wordProgress below is a plain linear interpolation across the
// word's real span rather than a fake syllable subdivision of it.

export interface TimedWord { word: string; startTimeSec: number; endTimeSec: number }
export interface LyricWord extends TimedWord { line: number; index: number }
export interface LyricLine { index: number; text: string; startTimeSec: number; endTimeSec: number; words: LyricWord[] }

/** Groups flat word-level timing into lines for display: breaks after sentence-ending punctuation,
 * or once a line would exceed maxCharsPerLine — never mid-word, never dropping or reordering a word. */
export function buildLyricTimeline(words: TimedWord[], opts: {maxCharsPerLine?: number} = {}): LyricLine[] {
  const maxChars = opts.maxCharsPerLine ?? 40;
  const lines: LyricLine[] = [];
  let current: TimedWord[] = [];
  const flush = () => {
    if (!current.length) return;
    const index = lines.length;
    const lineWords: LyricWord[] = current.map((w, i) => ({...w, line: index, index: i}));
    lines.push({
      index,
      text: lineWords.map(w => w.word).join(" "),
      startTimeSec: lineWords[0]!.startTimeSec,
      endTimeSec: lineWords.at(-1)!.endTimeSec,
      words: lineWords,
    });
    current = [];
  };
  for (const w of words) {
    const lineLenIfAdded = current.reduce((n, x) => n + x.word.length + 1, 0) + w.word.length;
    if (current.length && lineLenIfAdded > maxChars) flush();
    current.push(w);
    if (/[.!?]$/.test(w.word)) flush();
  }
  flush();
  return lines;
}

/** 0 before the word starts, 1 after it ends, linear across its real [start, end] span in between. */
export function wordProgress(word: TimedWord, t: number): number {
  if (t <= word.startTimeSec) return 0;
  if (t >= word.endTimeSec) return 1;
  return (t - word.startTimeSec) / Math.max(1e-6, word.endTimeSec - word.startTimeSec);
}

/** Progress through a whole line in characters (0..line.text.length), for per-glyph kinetic wipes —
 * same idea as pdoom-video's Lyrics.lineCharProgress, reimplemented over this file's own types. */
export function lineCharProgress(line: LyricLine, t: number): number {
  let chars = 0;
  for (const w of line.words) {
    const p = wordProgress(w, t);
    chars += p * w.word.length;
    if (p < 1) break;
    chars += 1; // the joining space
  }
  return Math.min(chars, line.text.length);
}

/** The line being displayed at t, or null in a gap/out of range. */
export function lineAt(lines: LyricLine[], t: number): LyricLine | null {
  return lines.find(l => t >= l.startTimeSec && t < l.endTimeSec) ?? null;
}

/**
 * Manual/editable timing fallback for the case this round does NOT attempt real alignment for: a
 * user-uploaded song plus user-pasted lyric text, with no ElevenLabs (or other) word-level timing
 * at all. Real forced alignment of arbitrary audio to arbitrary text needs a trained acoustic model
 * (see MUSIC_AGENT_REPORT.md, citing pdoom-video's own analysis/ctcalign.py + whisper_run.py stack)
 * — out of scope here. This instead splits an editor-supplied line span proportionally by word
 * length, the same "approximate: evenly spaced" technique pdoom-video's own data/lyrics.approx.json
 * fallback uses when it has no real alignment either. Not real alignment — a deliberately honest
 * placeholder for a future line-by-line waveform-scrubbing editor to override.
 */
export function evenlySpaceWordsInLine(text: string, startTimeSec: number, endTimeSec: number): TimedWord[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  if (!(endTimeSec > startTimeSec)) throw new Error("line end must be after line start");
  const totalChars = words.reduce((n, w) => n + w.length, 0) || 1;
  const span = endTimeSec - startTimeSec;
  let t = startTimeSec;
  return words.map((word) => {
    const dur = (word.length / totalChars) * span;
    const timed: TimedWord = {word, startTimeSec: t, endTimeSec: t + dur};
    t += dur;
    return timed;
  });
}
