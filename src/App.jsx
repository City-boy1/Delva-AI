import { useEffect, useState } from 'react';
import { Sparkles, ImagePlus, Video, WandSparkles, Upload, ArrowUp } from 'lucide-react';

const API = import.meta.env.VITE_DELVA_API_URL || 'http://localhost:4000';
const styles = ['Whiteboard', '2D', '3D', 'Explainer', '4D-style'];

export default function App() {
  const [mode, setMode] = useState('t2v');
  const [style, setStyle] = useState('2D');
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState(null);
  const [job, setJob] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [engineStatus, setEngineStatus] = useState('checking');
  const [duration, setDuration] = useState('10 seconds');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [mood, setMood] = useState('engaging and cinematic');
  const [camera, setCamera] = useState('smooth, intentional camera movement');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantNote, setAssistantNote] = useState('');

  useEffect(() => {
    let active = true;
    const checkEngine = async () => {
      try {
        const response = await fetch(`${API}/api/v1/engine/status`);
        const data = await response.json();
        if (active) setEngineStatus(data.ok ? 'online' : 'offline');
      } catch {
        if (active) setEngineStatus('offline');
      }
    };
    checkEngine();
    const timer = setInterval(checkEngine, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!job?.promptId || ['completed', 'failed'].includes(job.status)) return;
    let active = true;
    const poll = async () => {
      try {
        const response = await fetch(`${API}/api/v1/generations/${encodeURIComponent(job.promptId)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not check generation status.');
        if (active) setJob(data);
      } catch (err) {
        if (active) setError(`Unable to check generation status: ${err.message}`);
      }
    };
    poll();
    const timer = setInterval(poll, 4000);
    return () => { active = false; clearInterval(timer); };
  }, [job?.promptId, job?.status]);

  async function composePrompt() {\n    if (prompt.trim().length < 8) {\n      setError('Write a short idea first so DELVA can help shape it.');\n      return;\n    }\n    setAssistantBusy(true);\n    setError('');\n    setAssistantNote('');\n    try {\n      const response = await fetch(`${API}/api/v1/assistant/compose`, {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json' },\n        body: JSON.stringify({ idea: prompt.trim(), style, duration, aspectRatio, mood, camera }),\n      });\n      const data = await response.json();\n      if (!response.ok) throw new Error(data.error || 'Could not compose your prompt.');\n      setPrompt(data.result.prompt);\n      setAssistantNote(data.result.note);\n    } catch (err) {\n      setError(err.message || 'The creative assistant is unavailable.');\n    } finally {\n      setAssistantBusy(false);\n    }\n  }\n\n  async function generate() {
    if (prompt.trim().length < 8) {
      setError('Describe your animation in at least 8 characters.');
      return;
    }
    if (mode === 'i2v' && !image) {
      setError('Upload an image for Image-to-Video.');
      return;
    }

    setBusy(true);
    setError('');
    setJob(null);
    try {
      const body = new FormData();
      body.append('prompt', prompt.trim());
      body.append('style', style);
      if (mode === 'i2v') body.append('image', image);

      const response = await fetch(
        `${API}/api/v1/generations/${mode === 't2v' ? 'text-to-video' : 'image-to-video'}`,
        { method: 'POST', body },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Generation request failed.');
      setJob(data);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header>
        <a className="brand"><span><Sparkles size={19} /></span> DELVA <b>AI</b></a>
        <small>BY FLOWVAMARKET</small>
        <span className={`engine-status ${engineStatus}`}><i />{engineStatus === 'online' ? 'ENGINE CONNECTED' : engineStatus === 'offline' ? 'GPU NOT CONNECTED' : 'CHECKING ENGINE'}</span>
      </header>

      <section className="hero">
        <label>✦ YOUR CREATIVE AI STUDIO</label>
        <h1>Imagine it.<br /><em>Bring it to life.</em></h1>
        <p>Shape your ideas and turn them into animation with DELVA.</p>
      </section>

      <section className="studio">
        <h2>Animation studio</h2>
        <p className="muted">Choose how you want to create.</p>
        <nav>
          <button className={mode === 't2v' ? 'active' : ''} onClick={() => setMode('t2v')}><Video size={16} /> Text to Video</button>
          <button className={mode === 'i2v' ? 'active' : ''} onClick={() => setMode('i2v')}><ImagePlus size={16} /> Image to Video</button>
        </nav>

        <label className="field">ANIMATION STYLE</label>
        <div className="styles">
          {styles.map((item) => (
            <button key={item} className={style === item ? 'chosen' : ''} onClick={() => setStyle(item)}>{item}</button>
          ))}
        </div>

        {mode === 'i2v' && (
          <label className="upload">
            <Upload />
            <b>{image ? image.name : 'Upload your starting image'}</b>
            <small>PNG, JPG or WebP · up to 15MB</small>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setImage(event.target.files?.[0] || null)} />
          </label>
        )}

        <div className="creation-settings">
          <label>VIDEO LENGTH
            <select value={duration} onChange={(event) => setDuration(event.target.value)}>
              <option>5 seconds</option><option>10 seconds</option><option>15 seconds</option><option>30 seconds</option>
            </select>
          </label>
          <label>ASPECT RATIO
            <select value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)}>
              <option>16:9</option><option>9:16</option><option>1:1</option>
            </select>
          </label>
        </div>
        <div className="creation-settings">
          <label>MOOD
            <input value={mood} maxLength={80} onChange={(event) => setMood(event.target.value)} />
          </label>
          <label>CAMERA MOVEMENT
            <input value={camera} maxLength={120} onChange={(event) => setCamera(event.target.value)} />
          </label>
        </div>

        <label className="field" htmlFor="prompt">YOUR IDEA</label>
        <textarea id="prompt" maxLength={5000} rows={5} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Describe the scene, character, movement, camera and atmosphere..." />
        <div className="foot"><span>DELVA · WAN 2.2 ENGINE</span><span>{prompt.length}/5000</span></div>\n        <div className="assistant-row">
          <button type="button" className="assist" onClick={composePrompt} disabled={assistantBusy || busy}>
            <Sparkles size={16} /> {assistantBusy ? 'Shaping your idea...' : 'Help me build this prompt'}
          </button>
          <span>Turn a simple idea into a detailed video direction.</span>
        </div>
        {assistantNote && <p className="assistant-note" role="status">{assistantNote}</p>}

        {error && <p className="error" role="alert">{error}</p>}
        <button className="generate" disabled={busy} onClick={generate}>
          <WandSparkles size={18} />{busy ? 'Submitting...' : 'Generate with DELVA'}<ArrowUp size={17} />
        </button>

        {job && (
          <div className="job" aria-live="polite">
            <b>Generation {job.status || 'submitted'}</b>
            <code>{job.promptId}</code>
            {job.status === 'completed' && job.videoUrl && <video controls playsInline src={API + job.videoUrl} />}
            <small>
              {job.status === 'failed' ? (job.message || 'Generation failed. Check the engine logs.') :
                job.status === 'completed' ? 'Your DELVA video is ready.' :
                  job.status === 'queued' ? 'Your request is waiting for the GPU.' :
                    'DELVA is processing your request.'}
            </small>
          </div>
        )}
      </section>
      <footer>DELVA AI · FLOWVAMARKET</footer>
    </main>
  );
}
