import { useCallback, useEffect, useRef, useState } from 'react';
import { SPEED, clamp, countWords, formatTime, pixelsPerSecond } from './engine.js';

export default function Prompter({ script, settings, onSettings, onEdit }) {
  const [playing, setPlaying] = useState(false);
  const scroller = useRef(null);
  const speed = useRef(settings.speed);
  speed.current = settings.speed;
  const words = countWords(script.text);

  const set = useCallback((patch) => onSettings((s) => ({ ...s, ...patch })), [onSettings]);
  const faster = useCallback(
    (delta) => onSettings((s) => ({ ...s, speed: clamp(s.speed + delta, SPEED.min, SPEED.max) })),
    [onSettings]
  );

  const restart = useCallback(() => {
    setPlaying(false);
    scroller.current.scrollTop = 0;
  }, []);

  const toggle = useCallback(() => {
    const el = scroller.current;
    if (el.scrollTop >= el.scrollHeight - el.clientHeight - 1) el.scrollTop = 0;
    setPlaying((p) => !p);
  }, []);

  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }, []);

  useEffect(() => restart(), [script.text, restart]);

  useEffect(() => {
    if (!playing) return undefined;
    const el = scroller.current;
    let position = el.scrollTop;
    let last = null;
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      // A finger or wheel moved the text: carry on from there.
      if (Math.abs(el.scrollTop - position) > 3) position = el.scrollTop;
      const end = el.scrollHeight - el.clientHeight;
      position = Math.min(end, position + pixelsPerSecond(end, words, speed.current) * elapsed);
      el.scrollTop = position;
      if (position >= end) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, words]);

  // Keep the screen on while the text is moving.
  useEffect(() => {
    if (!playing || !navigator.wakeLock) return undefined;
    let lock = null;
    let done = false;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => {
        if (done) l.release();
        else lock = l;
      }).catch(() => {});
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      done = true;
      lock?.release();
      document.removeEventListener('visibilitychange', take);
    };
  }, [playing]);

  // Presentation clickers and foot pedals send Page Up / Page Down.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('button, input') && (e.key === ' ' || e.key === 'Enter')) return;
      const actions = {
        ' ': toggle,
        PageDown: toggle,
        PageUp: restart,
        ArrowUp: () => faster(SPEED.step),
        ArrowDown: () => faster(-SPEED.step),
        r: restart,
        m: () => onSettings((s) => ({ ...s, mirror: !s.mirror })),
        f: fullscreen
      };
      const action = actions[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, restart, faster, fullscreen, onSettings]);

  const release = (e) => e.target.closest('button')?.blur();

  return (
    <main className={playing ? 'prompter playing' : 'prompter'}>
      <div className="scroller" ref={scroller} onClick={toggle}>
        <div className="lead" />
        <div
          className={settings.mirror ? 'text mirrored' : 'text'}
          style={{ fontSize: `${settings.size}px`, width: `${settings.width}%` }}
        >
          {script.text}
        </div>
        <div className="tail" />
      </div>
      <div className="marker" aria-hidden="true" />

      <footer className="controls" onClick={release}>
        <div className="row">
          <button className="primary" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
          <button onClick={restart}>Restart</button>
          <button aria-pressed={settings.mirror} onClick={() => set({ mirror: !settings.mirror })}>Mirror</button>
          <button onClick={fullscreen}>Full screen</button>
          <button onClick={onEdit}>Script</button>
        </div>
        <div className="row">
          <label>
            Speed <output>{settings.speed} wpm · {formatTime((words / settings.speed) * 60)}</output>
            <input type="range" min={SPEED.min} max={SPEED.max} step={SPEED.step} value={settings.speed}
              onChange={(e) => set({ speed: Number(e.target.value) })} />
          </label>
          <label>
            Text size <output>{settings.size} px</output>
            <input type="range" min="24" max="120" step="2" value={settings.size}
              onChange={(e) => set({ size: Number(e.target.value) })} />
          </label>
          <label>
            Width <output>{settings.width}%</output>
            <input type="range" min="40" max="100" step="5" value={settings.width}
              onChange={(e) => set({ width: Number(e.target.value) })} />
          </label>
        </div>
      </footer>
    </main>
  );
}
