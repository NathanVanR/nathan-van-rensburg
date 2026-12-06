import { useCallback, useEffect, useRef, useState } from 'react';
import Prompter from './Prompter.jsx';
import { SPEED } from './engine.js';
import { fetchPublished, openScript } from './vault.js';
import { load, save } from './store.js';

const WELCOME = {
  title: 'Welcome',
  text: 'Press Play, or the space bar, to start scrolling.\n\nPress Script to paste in your own words.\n\nUse Mirror when you are reading through teleprompter glass.'
};

const DEFAULTS = { speed: SPEED.initial, size: 56, width: 85, mirror: false };

export default function App() {
  const [script, setScript] = useState(() => load('script', WELCOME));
  const [settings, setSettings] = useState(() => ({ ...DEFAULTS, ...load('settings', {}) }));
  const [view, setView] = useState('prompt');
  const [published, setPublished] = useState(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const dismissed = useRef(null);

  useEffect(() => save('script', script), [script]);
  useEffect(() => save('settings', settings), [settings]);

  const show = useCallback((next, envelope) => {
    setScript(next);
    save('seen', envelope.updated);
    setView('prompt');
  }, []);

  // A newly published script opens by itself. Once it has been shown, whatever you
  // pasted since stays until the next one is published.
  const check = useCallback(async () => {
    const envelope = await fetchPublished();
    setPublished(envelope);
    if (!envelope || viewRef.current === 'edit') return;
    if (envelope.updated === load('seen', null) || envelope.updated === dismissed.current) return;
    const passphrase = load('passphrase', null);
    if (!passphrase) return setView('unlock');
    try {
      show(await openScript(envelope, passphrase), envelope);
    } catch {
      setView('unlock');
    }
  }, [show]);

  useEffect(() => {
    check();
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [check]);

  async function openPublished() {
    const passphrase = load('passphrase', null);
    if (!passphrase) return setView('unlock');
    try {
      show(await openScript(published, passphrase), published);
    } catch {
      setView('unlock');
    }
  }

  function forget() {
    save('passphrase', null);
    save('seen', null);
    setScript(WELCOME);
    setView('prompt');
  }

  if (view === 'unlock' && published) {
    return (
      <Unlock
        envelope={published}
        onOpen={(next, passphrase) => {
          save('passphrase', passphrase);
          show(next, published);
        }}
        onSkip={() => {
          dismissed.current = published.updated;
          setView('prompt');
        }}
      />
    );
  }

  if (view === 'edit') {
    return (
      <Editor
        script={script}
        published={published}
        onUse={(text) => {
          if (text !== script.text) setScript({ title: 'Pasted script', text });
          setView('prompt');
        }}
        onCancel={() => setView('prompt')}
        onPublished={openPublished}
        onForget={forget}
      />
    );
  }

  return <Prompter script={script} settings={settings} onSettings={setSettings} onEdit={() => setView('edit')} />;
}

function Editor({ script, published, onUse, onCancel, onPublished, onForget }) {
  const [text, setText] = useState(script.text);
  return (
    <main className="panel">
      <h1>{script.title}</h1>
      <textarea aria-label="Script" value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Paste your script here" />
      <div className="row">
        <button className="primary" disabled={!text.trim()} onClick={() => onUse(text)}>Use this script</button>
        <button onClick={() => setText('')}>Clear</button>
        <button onClick={onCancel}>Cancel</button>
        {published && <button onClick={onPublished}>Load video script</button>}
        {load('passphrase', null) && <button onClick={onForget}>Forget passphrase</button>}
      </div>
    </main>
  );
}

function Unlock({ envelope, onOpen, onSkip }) {
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      onOpen(await openScript(envelope, passphrase), passphrase);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <main className="panel narrow">
      <h1>A new script is ready</h1>
      <p>Enter your passphrase. This device remembers it.</p>
      <form onSubmit={submit}>
        <input type="password" aria-label="Passphrase" autoComplete="current-password" autoFocus
          value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
        {failed && <p className="error" role="alert">That passphrase does not open this script.</p>}
        <div className="row">
          <button className="primary" type="submit" disabled={!passphrase || busy}>{busy ? 'Opening…' : 'Open'}</button>
          <button type="button" onClick={onSkip}>Not now</button>
        </div>
      </form>
    </main>
  );
}
