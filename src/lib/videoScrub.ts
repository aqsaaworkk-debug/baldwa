'use client';
// Seeks a paused video to a target time, one seek at a time (asking again while the decoder is
// busy only queues work); when a seek lands and the target has moved on, it seeks again.
export function scrubber(v: HTMLVideoElement) {
  let target = 0;
  let raf = 0;
  const go = () => {
    if (raf || v.seeking) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      // The source is 30 fps. Seeking between source frames adds decoder work without producing
      // a different visible frame, so cap assignments to one per paint and one source frame.
      if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - target) >= 1 / 30) v.currentTime = target;
    });
  };
  v.addEventListener('seeked', go);
  v.addEventListener('loadedmetadata', go);
  return {
    set(t: number) { target = t; go(); },
    destroy() { cancelAnimationFrame(raf); v.removeEventListener('seeked', go); v.removeEventListener('loadedmetadata', go); },
  };
}
