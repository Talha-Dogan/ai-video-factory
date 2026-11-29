export function pose(layout, i, count) {
  if (layout === 'sequence') return [(i - (count-1)/2) * Math.min(.95, 3.3/count), 0, 0];
  if (layout === 'layers') return [0, (i - (count-1)/2) * Math.min(.78, 3/count), -.12*i];
  if (!i) return [0, 0, 0];
  const angle = i * 2.399963;
  return [Math.cos(angle)*1.22, Math.sin(angle)*1.48, -.25];
}

export function cameraAt(movement, progress) {
  const t = Math.max(0, Math.min(1, progress));
  if (movement === 'pan') return [(t-.5)*1.4, .1, 5.4];
  if (movement === 'push') return [0, 0, 6.2-1.5*t];
  return [Math.sin(t*.9)*5.4, .18, Math.cos(t*.9)*5.4];
}
