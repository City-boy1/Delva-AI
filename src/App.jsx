import { useEffect, useRef, useState } from 'react';
import { Sparkles, ImagePlus, Video, WandSparkles, Upload, ArrowUp, Save, FolderOpen, Trash2 } from 'lucide-react';

const FLOWVA_API = (import.meta.env.VITE_FLOWVA_API_URL || 'https://flowva-backend-ztai.onrender.com/api').replace(/\/+$/, '');
const FLOWVA_LOGIN_URL = 'https://flowvamarket.com/login.html';
const FLOWVA_EDITOR_URL = import.meta.env.VITE_FLOWVA_EDITOR_URL || 'https://city-boy1.github.io/flowva-editor/editor.html?workspace_id=video&preset_id=video&fresh=1&embed=1';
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
  const [sessionToken, setSessionToken] = useState('');
  const [sessionState, setSessionState] = useState('checking');
  const [videoObjectUrl, setVideoObjectUrl] = useState('');
  const [videoBlob, setVideoBlob] = useState(null);
  const [duration, setDuration] = useState('5 seconds');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [mood, setMood] = useState('engaging and cinematic');
  const [camera, setCamera] = useState('smooth, intentional camera movement');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantNote, setAssistantNote] = useState('');
  const [savedProjects, setSavedProjects] = useState([]);
  const [projectNotice, setProjectNotice] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const editorWindowRef = useRef(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('delva-local-projects') || '[]');
      if (Array.isArray(stored)) setSavedProjects(stored);
    } catch {
      setSavedProjects([]);
    }
  }, []);

  // A one-time ticket is issued by FlowvaMarket after its normal login check.
  // Exchange it immediately and remove it from the address bar; only the
  // short-lived, DELVA-scoped session is retained in this tab.
  useEffect(() => {
    let active = true;
    async function establishSession() {
      const url = new URL(window.location.href);
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
      const ticket = hashParams.get('flowva_ticket');
      if (ticket) {
        // Keep the one-time ticket in the URL fragment only (never sent to
        // GitHub Pages or included in HTTP referrer headers), then erase it.
        hashParams.delete('flowva_ticket');
        url.hash = hashParams.toString();
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
      } else {
        try {
          const cached = JSON.parse(sessionStorage.getItem('delva-flowva-session') || 'null');
          if (cached?.accessToken && Number(cached.expiresAt) > Date.now()) {
            if (active) { setSessionToken(cached.accessToken); setSessionState('ready'); }
            return;
          }
        } catch { /* Invalid or unavailable tab storage: request a new ticket. */ }
      }
      if (!ticket) {
        if (active) setSessionState('required');
        return;
      }
      try {
        const response = await fetch(`${FLOWVA_API}/delva/session-exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ ticket }),
        });
        const result = await response.json();
        const data = result.data;
        if (!response.ok || !data?.accessToken) throw new Error(result.message || 'This Flowva sign-in link has expired.');
        const expiresAt = Date.now() + Math.max(60, Number(data.expiresIn) || 600) * 1000;
        sessionStorage.setItem('delva-flowva-session', JSON.stringify({ accessToken: data.accessToken, expiresAt }));
        if (active) { setSessionToken(data.accessToken); setSessionState('ready'); }
      } catch (err) {
        if (active) { setSessionState('required'); setError(err.message || 'Please return to FlowvaMarket and open DELVA again.'); }
      }
    }
    establishSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!sessionToken) return;
    let active = true;
    const checkEngine = async () => {
      try {
        const response = await fetch(`${FLOWVA_API}/delva/engine/status`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        const data = await response.json();
        if (active) setEngineStatus(response.ok && data.ok ? 'online' : 'offline');
      } catch {
        if (active) setEngineStatus('offline');
      }
    };
    checkEngine();
    const timer = setInterval(checkEngine, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [sessionToken]);

  useEffect(() => {
    if (!job?.promptId || job.status !== 'completed' || !sessionToken) return;
    let active = true;
    let objectUrl = '';
    (async () => {
      try {
        const response = await fetch(`${FLOWVA_API}/delva/${encodeURIComponent(job.promptId)}/video`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!response.ok) throw new Error('Your generated video could not be loaded.');
        const downloaded = await response.blob();
        const responseType = (response.headers.get('content-type') || downloaded.type || '').toLowerCase();
        const mime = responseType.includes('webm') ? 'video/webm' : 'video/mp4';
        if (!['video/mp4', 'video/webm', 'application/octet-stream'].includes((downloaded.type || responseType).toLowerCase())) {
          throw new Error('The generated file is not a supported video.');
        }
        const blob = new Blob([downloaded], { type: mime });
        objectUrl = URL.createObjectURL(blob);
        if (active) { setVideoBlob(blob); setVideoObjectUrl(objectUrl); }
        else URL.revokeObjectURL(objectUrl);
      } catch (err) {
        if (active) setError(err.message || 'Could not load the generated video.');
      }
    })();
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [job?.promptId, job?.status, sessionToken]);

  useEffect(() => {
    if (!job?.promptId || ['completed', 'failed'].includes(job.status) || !sessionToken) return;
    let active = true;
    const poll = async () => {
      try {
        const response = await fetch(`${FLOWVA_API}/delva/${encodeURIComponent(job.promptId)}`, { headers: { Authorization: `Bearer ${sessionToken}` } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || data.error || 'Could not check generation status.');
        if (active) setJob(data.data || data);
      } catch (err) {
        if (active) setError(`Unable to check generation status: ${err.message}`);
      }
    };
    poll();
    const timer = setInterval(poll, 4000);
    return () => { active = false; clearInterval(timer); };
  }, [job?.promptId, job?.status, sessionToken]);

  function saveProject() {
    if (prompt.trim().length < 8) { setError('Add an idea before saving this project.'); return; }
    const project = { id: globalThis.crypto?.randomUUID?.() || String(Date.now()), title: prompt.trim().split(/[.!?]/)[0].slice(0, 52) || 'Untitled project', prompt, mode, style, duration, aspectRatio, mood, camera, updatedAt: new Date().toISOString() };
    const next = [project, ...savedProjects].slice(0, 30);
    try { localStorage.setItem('delva-local-projects', JSON.stringify(next)); setSavedProjects(next); setProjectNotice('Idea saved on this device.'); setError(''); }
    catch { setError('Could not save this project in this browser. Check available storage.'); }
  }

  function openProject(project) {
    setPrompt(project.prompt || ''); setMode(project.mode || 't2v'); setStyle(project.style || '2D');
    setDuration(project.duration || '5 seconds'); setAspectRatio(project.aspectRatio || '16:9');
    setMood(project.mood || 'engaging and cinematic'); setCamera(project.camera || 'smooth, intentional camera movement');
    setJob(null); setError(''); setProjectNotice('Idea opened.'); window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteProject(projectId) {
    const next = savedProjects.filter((item) => item.id !== projectId);
    try { localStorage.setItem('delva-local-projects', JSON.stringify(next)); setSavedProjects(next); setProjectNotice('Idea deleted from this device.'); }
    catch { setError('Could not update saved projects.'); }
  }
  function openInFlowvaCanvas() {
    if (!videoBlob) return;
    const editorOrigin = new URL(FLOWVA_EDITOR_URL).origin;
    const sendVideo = (target) => {
      target.postMessage({
        type: 'FLOWVA_DELVA_LOAD_VIDEO',
        blob: videoBlob,
        mime: videoBlob.type || 'video/mp4',
        filename: 'DELVA-generation.mp4',
        generation: {
          prompt, style, duration, aspectRatio, mood, camera,
          promptId: job?.promptId || '',
          generatedAt: new Date().toISOString(),
        },
      }, editorOrigin);
      setProjectNotice('Generated video sent to FlowvaCanvas. You can now edit it on the timeline.');
    };
    const existing = editorWindowRef.current;
    if (existing && !existing.closed && editorReady) {
      existing.focus();
      sendVideo(existing);
      return;
    }
    const editorWindow = window.open(FLOWVA_EDITOR_URL, '_blank');
    if (!editorWindow) {
      setError('Your browser blocked the editor window. Allow pop-ups for DELVA and try again.');
      return;
    }
    editorWindowRef.current = editorWindow;
    setEditorReady(false);
    const onEditorReady = (event) => {
      if (event.source !== editorWindow || event.origin !== editorOrigin || event.data?.type !== 'FLOWVA_EDITOR_READY') return;
      window.removeEventListener('message', onEditorReady);
      clearTimeout(timeout);
      setEditorReady(true);
      sendVideo(editorWindow);
    };
    const timeout = setTimeout(() => {
      window.removeEventListener('message', onEditorReady);
      setError('FlowvaCanvas did not become ready. Please try opening it again.');
    }, 20000);
    window.addEventListener('message', onEditorReady);
  }

  function openCanvasForCommands() {
    const existing = editorWindowRef.current;
    if (existing && !existing.closed && editorReady) {
      existing.focus();
      setProjectNotice('FlowvaCanvas is open. You can now apply DELVA editing proposals.');
      return;
    }
    const editorOrigin = new URL(FLOWVA_EDITOR_URL).origin;
    const editorWindow = window.open(FLOWVA_EDITOR_URL, '_blank');
    if (!editorWindow) {
      setError('Your browser blocked the editor window. Allow pop-ups for DELVA and try again.');
      return;
    }
    editorWindowRef.current = editorWindow;
    setEditorReady(false);
    let settled = false;
    const onReady = (event) => {
      if (event.source !== editorWindow || event.origin !== editorOrigin || event.data?.type !== 'FLOWVA_EDITOR_READY') return;
      settled = true;
      window.removeEventListener('message', onReady);
      clearTimeout(timeout);
      setEditorReady(true);
      setProjectNotice('FlowvaCanvas is ready. DELVA can now propose edits to the open canvas.');
    };
    const timeout = setTimeout(() => {
      if (settled) return;
      window.removeEventListener('message', onReady);
      setError('FlowvaCanvas did not become ready. Please try opening it again.');
    }, 20000);
    window.addEventListener('message', onReady);
  }

  async function sendChat(event) {
    event?.preventDefault?.();
    const message = chatInput.trim();
    if (!message || chatBusy || sessionState !== 'ready') return;
    const nextMessages = [...chatMessages, { role: 'user', content: message }].slice(-12);
    setChatMessages(nextMessages);
    setChatInput('');
    setChatBusy(true);
    setError('');
    try {
      const response = await fetch(`${FLOWVA_API}/delva/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'DELVA could not reply.');
      const result = data.result || data.data?.result || data.data || {};
      if (typeof result.reply !== 'string') throw new Error('DELVA returned an invalid assistant reply.');
      setChatMessages([...nextMessages, {
        role: 'assistant',
        content: result.reply,
        actions: Array.isArray(result.actions) ? result.actions : [],
      }].slice(-12));
    } catch (err) {
      setChatMessages([...nextMessages, { role: 'assistant', content: err.message || 'The creative assistant is unavailable.', actions: [] }].slice(-12));
    } finally {
      setChatBusy(false);
    }
  }

  function applyEditorAction(action) {
    const editor = editorWindowRef.current;
    if (!editor || editor.closed || !editorReady) {
      setError('Open FlowvaCanvas using the button above, wait until it is ready, then try again.');
      return;
    }
    if (action.type === 'delete_selected' && !window.confirm('Delete the currently selected object in FlowvaCanvas?')) return;
    const commandId = globalThis.crypto?.randomUUID?.() || String(Date.now());
    const allowed = ['add_text', 'replace_selected_text', 'delete_selected', 'set_background'];
    if (!allowed.includes(action.type)) return;
    editor.postMessage({ type: 'FLOWVA_DELVA_COMMAND', commandId, command: action }, new URL(FLOWVA_EDITOR_URL).origin);
    setProjectNotice('Command sent to FlowvaCanvas. The editor will confirm whether it was applied.');
  }

  useEffect(() => {
    function onEditorCommandResult(event) {
      const editorOrigin = new URL(FLOWVA_EDITOR_URL).origin;
      if (event.origin !== editorOrigin || event.source !== editorWindowRef.current || event.data?.type !== 'FLOWVA_DELVA_COMMAND_RESULT') return;
      if (event.data.ok) setProjectNotice(event.data.message || 'FlowvaCanvas applied the DELVA command.');
      else setError(event.data.message || 'FlowvaCanvas could not apply that command.');
    }
    window.addEventListener('message', onEditorCommandResult);
    return () => window.removeEventListener('message', onEditorCommandResult);
  }, []);

  async function composePrompt() {
    if (prompt.trim().length < 8) {
      setError('Write a short idea first so DELVA can help shape it.');
      return;
    }
    setAssistantBusy(true);
    setError('');
    setAssistantNote('');
    try {
      const response = await fetch(`${FLOWVA_API}/delva/assistant/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ idea: prompt.trim(), style, duration, aspectRatio, mood, camera }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not compose your prompt.');
      setPrompt(data.result.prompt);
      setAssistantNote(data.result.note);
    } catch (err) {
      setError(err.message || 'The creative assistant is unavailable.');
    } finally {
      setAssistantBusy(false);
    }
  }

  async function generate() {
    if (sessionState !== 'ready' || !sessionToken) {
      setError('Open DELVA from your signed-in FlowvaMarket account to continue.');
      return;
    }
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
    setVideoBlob(null);
    setVideoObjectUrl('');
    try {
      const body = new FormData();
      body.append('prompt', prompt.trim());
      body.append('style', style);
      body.append('duration', duration);
      body.append('aspectRatio', aspectRatio);
      body.append('mood', mood);
      body.append('camera', camera);
      const seconds = Number.parseInt(duration, 10);
      const frames = seconds * 16 + 1;
      const dimensions = aspectRatio === '9:16' ? { width: 480, height: 832 } : aspectRatio === '1:1' ? { width: 640, height: 640 } : { width: 832, height: 480 };
      body.append('width', String(dimensions.width));
      body.append('height', String(dimensions.height));
      body.append('frames', String(frames));
      body.append('steps', '20');
      body.append('fps', '16');
      if (mode === 'i2v') body.append('image', image);

      const response = await fetch(
        `${FLOWVA_API}/delva/${mode === 't2v' ? 'text-to-video' : 'image-to-video'}`,
        { method: 'POST', headers: { Authorization: `Bearer ${sessionToken}` }, body },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Generation request failed.');
      setJob(data.data || data);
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
        <span className={`engine-status ${engineStatus}`}><i />{sessionState !== 'ready' ? 'FLOWVA SIGN-IN REQUIRED' : engineStatus === 'online' ? 'ENGINE CONNECTED' : engineStatus === 'offline' ? 'GPU NOT CONNECTED' : 'CHECKING ENGINE'}</span>
      </header>

      <section className="hero">
        <label>✦ YOUR CREATIVE AI STUDIO</label>
        <h1>Imagine it.<br /><em>Bring it to life.</em></h1>
        <p>Shape your ideas and turn them into animation with DELVA.</p>
        {sessionState !== 'ready' && <div className="session-notice" role="status"><b>Continue with your FlowvaMarket account</b><span>Sign in or create your FlowvaMarket account, then open DELVA from there to securely connect your workspace.</span><a href={FLOWVA_LOGIN_URL}>Sign in to FlowvaMarket</a>{sessionState === 'checking' && <small>Checking your sign-in link…</small>}</div>}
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
              <option>5 seconds</option><option>10 seconds</option><option>15 seconds</option>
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
        <div className="foot"><span>DELVA · WAN 2.2 ENGINE</span><span>{prompt.length}/5000</span></div>
        <div className="assistant-row">
          <button type="button" className="assist" onClick={composePrompt} disabled={assistantBusy || busy || sessionState !== 'ready'}>
            <Sparkles size={16} /> {assistantBusy ? 'Shaping your idea...' : 'Help me build this prompt'}
          </button>
          <span>Turn a simple idea into a detailed video direction.</span>
        </div>
        {assistantNote && <p className="assistant-note" role="status">{assistantNote}</p>}

        <section className="delva-chat" aria-label="DELVA creative assistant">
          <div className="chat-heading"><div><span className="chat-spark"><Sparkles size={15} /></span><div><b>Talk to DELVA</b><small>Creative direction and FlowvaCanvas editing commands</small></div></div><div className="chat-heading-actions"><button type="button" className="open-canvas-chat" onClick={openCanvasForCommands}>Open FlowvaCanvas</button><span className="chat-mode">{editorReady ? "CANVAS READY" : "ASSISTANT"}</span></div></div>
          <div className="chat-messages" aria-live="polite">
            {chatMessages.length === 0 ? <p className="chat-empty">Tell DELVA what you are imagining, or ask it to add text, replace selected text, delete a selected object, or change the page background in FlowvaCanvas.</p> : chatMessages.map((item, index) => <article className={`chat-message ${item.role}`} key={index}><span>{item.role === 'user' ? 'YOU' : 'DELVA'}</span><p>{item.content}</p>{item.actions?.length > 0 && <div className="chat-actions">{item.actions.map((action, actionIndex) => <button type="button" key={actionIndex} onClick={() => applyEditorAction(action)}>{action.type === 'add_text' ? 'Add text in FlowvaCanvas' : action.type === 'replace_selected_text' ? 'Replace selected text' : action.type === 'delete_selected' ? 'Delete selected object' : 'Change page background'}</button>)}</div>}</article>)}
            {chatBusy && <div className="chat-typing"><i /> DELVA is thinking…</div>}
          </div>
          <form className="chat-compose" onSubmit={sendChat}>
            <input value={chatInput} onChange={(event) => setChatInput(event.target.value)} maxLength={2000} placeholder="Tell DELVA what you want to create or change…" disabled={chatBusy || sessionState !== 'ready'} />
            <button type="submit" disabled={chatBusy || !chatInput.trim() || sessionState !== 'ready'} aria-label="Send message"><ArrowUp size={17} /></button>
          </form>
          <small className="chat-footnote">Canvas changes are proposed first. You choose when to apply them.</small>
        </section>

        {error && <p className="error" role="alert">{error}</p>}
        <div className="studio-actions">
          <button type="button" className="save-project" onClick={saveProject}><Save size={16} /> Save idea</button>
          <button className="generate" disabled={busy || sessionState !== "ready"} onClick={generate}>
            <WandSparkles size={18} />{busy ? 'Submitting...' : 'Generate with DELVA'}<ArrowUp size={17} />
          </button>
        </div>

        {job && (
          <div className="job" aria-live="polite">
            <b>Generation {job.status || 'submitted'}</b>
            <code>{job.promptId}</code>
            {job.status === 'completed' && videoObjectUrl && <><video controls playsInline src={videoObjectUrl} /><button type="button" className="open-editor" onClick={openInFlowvaCanvas}>Open in FlowvaCanvas</button></>}
            <small>
              {job.status === 'failed' ? (job.message || 'Generation failed. Check the engine logs.') :
                job.status === 'completed' ? 'Your DELVA video is ready.' :
                  job.status === 'queued' ? 'Your request is waiting for the GPU.' :
                    'DELVA is processing your request.'}
            </small>
          </div>
        )}
      </section>
      <section className="projects">
        <div className="projects-heading"><div><h2>Your saved ideas</h2><p>Creative drafts on this device · up to 30 ideas</p></div><span>{savedProjects.length} saved</span></div>
        {projectNotice && <p className="project-notice" role="status">{projectNotice}</p>}
        {savedProjects.length === 0 ? <div className="empty-projects"><FolderOpen size={22} /><b>No saved ideas yet</b><span>Save an idea to continue shaping it later.</span></div> : <div className="project-list">{savedProjects.map((project) => <article className="project-card" key={project.id}><div className="project-info"><b>{project.title}</b><small>{project.style} · {project.mode === 'i2v' ? 'Image to Video' : 'Text to Video'} · {new Date(project.updatedAt).toLocaleDateString()}</small></div><button type="button" onClick={() => openProject(project)}><FolderOpen size={15} /> Open</button><button type="button" className="delete-project" onClick={() => deleteProject(project.id)} aria-label={'Delete ' + project.title}><Trash2 size={15} /></button></article>)}</div>}
      </section>
      <footer>DELVA AI · FLOWVAMARKET</footer>
    </main>
  );
}
