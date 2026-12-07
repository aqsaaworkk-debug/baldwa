'use client';
// Player for the Clarks Udaipur pencil film: a 1920 x 1080 canvas letterboxed to the window, with play / pause, restart,
// a scrubber with chapter marks, fullscreen and video export. The controls stay hidden while the film plays and come
// back on pointer movement or when it is paused. Keys: space play/pause, R restart, F fullscreen, arrows seek 2 s.
import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@/lib/gsap';
import { prefersReducedMotion } from '@/lib/dom';
import { ClarksFilm } from '@/lib/clarks/engine';
import { CHAPTERS, DURATION } from '@/lib/clarks/config';

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export default function ClarksPlayer() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const film = useRef<ClarksFilm | null>(null);
  const cancel = useRef(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ui, setUi] = useState(true);
  const [exporting, setExporting] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const hideTimer = useRef(0);

  useGSAP(() => {
    const f = new ClarksFilm(canvas.current!);
    film.current = f;
    f.onTick = (t) => {
      if (range.current) range.current.value = String(t);
      if (clock.current) clock.current.textContent = `${fmt(t)} / ${fmt(DURATION)}`;
    };
    f.tl.eventCallback('onComplete', () => setPlaying(false));
    f.ready.then(() => {
      if (film.current !== f) return;
      setReady(true);
      // ?t=12.5 opens the film paused on that moment (for reviewing a single frame)
      const at = Number(new URLSearchParams(location.search).get('t'));
      if (at > 0) { f.seek(at); return; }
      if (!prefersReducedMotion()) { f.play(); setPlaying(true); }
    });
    return () => { film.current = null; f.dispose(); };
  }, { scope: wrap });

  // controls: visible while paused; while playing only for a moment after the pointer moves
  const poke = () => {
    setUi(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setUi(false), 2200);
  };
  useEffect(() => {
    if (playing) poke();
    else { window.clearTimeout(hideTimer.current); setUi(true); }
    return () => window.clearTimeout(hideTimer.current);
  }, [playing]);

  const toggle = () => {
    const f = film.current;
    if (!f || exporting !== null) return;
    if (f.playing) { f.pause(); setPlaying(false); } else { f.play(); setPlaying(true); }
  };
  const restart = () => { const f = film.current; if (!f || exporting !== null) return; f.restart(); setPlaying(true); };
  const seek = (t: number) => { const f = film.current; if (!f || exporting !== null) return; f.seek(t); };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrap.current?.requestFullscreen();
  };
  const exportVideo = async () => {
    const f = film.current;
    if (!f || exporting !== null) return;
    setPlaying(false);
    cancel.current = false;
    setExporting(0);
    setNote('');
    try {
      const kind = await f.exportVideo((p) => setExporting(p), () => cancel.current);
      setNote(kind === 'cancelled' ? 'Export cancelled' : kind === 'mp4' ? 'Saved MP4 (1920 x 1080, 60 fps)' : 'Saved WebM (this browser has no MP4 encoder)');
    } catch (e) {
      setNote(`Export failed: ${(e as Error).message}`);
    } finally {
      setExporting(null);
      setPlaying(f.playing);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
      const f = film.current;
      if (!f) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      else if (e.key === 'r' || e.key === 'R') restart();
      else if (e.key === 'f' || e.key === 'F') fullscreen();
      else if (e.key === 'ArrowRight') seek(f.time + 2);
      else if (e.key === 'ArrowLeft') seek(f.time - 2);
      else return;
      if (f.playing) poke();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const hidden = (playing && !ui) || exporting !== null;

  return (
    <div ref={wrap} className={`ck${hidden ? ' ck-hide' : ''}`} onPointerMove={() => playing && poke()}>
      <canvas ref={canvas} className="ck-canvas" onClick={toggle} aria-label="Clarks Udaipur Resort & Spa: pencil drawing coming to life" />
      {!ready && <p className="ck-loading">Preparing the drawing…</p>}

      {exporting !== null && (
        <div className="ck-export" role="status">
          <span>Rendering video {Math.round(exporting * 100)}%</span>
          <span className="ck-export-bar"><i style={{ width: `${exporting * 100}%` }} /></span>
          <button type="button" onClick={() => (cancel.current = true)}>Cancel</button>
        </div>
      )}

      <div className="ck-ui" aria-hidden={hidden}>
        <div className="ck-track">
          <input
            ref={range}
            type="range"
            min={0}
            max={DURATION}
            step={0.01}
            defaultValue={0}
            aria-label="Timeline"
            onPointerDown={() => { film.current?.pause(); setPlaying(false); }}
            onInput={(e) => seek(Number((e.target as HTMLInputElement).value))}
          />
          <ol className="ck-marks">
            {CHAPTERS.map((c) => (
              <li key={c.t} style={{ left: `${(c.t / DURATION) * 100}%` }}>
                <button type="button" onClick={() => seek(c.t)}>{c.label}</button>
              </li>
            ))}
          </ol>
        </div>
        <div className="ck-bar">
          <button type="button" onClick={toggle} disabled={!ready}>{playing ? 'Pause' : 'Play'}</button>
          <button type="button" onClick={restart} disabled={!ready}>Restart</button>
          <span ref={clock} className="ck-clock">{`${fmt(0)} / ${fmt(DURATION)}`}</span>
          {note && <span className="ck-note">{note}</span>}
          <span className="ck-gap" />
          <button type="button" onClick={exportVideo} disabled={!ready}>Export video</button>
          <button type="button" onClick={fullscreen}>Fullscreen</button>
        </div>
      </div>
    </div>
  );
}
