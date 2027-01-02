import { useEffect, useRef, useState } from 'react';
import { Sparkles, ImagePlus, Video, WandSparkles, Upload, ArrowUp, Save, FolderOpen, Trash2, House, Folder, Clapperboard, LayoutGrid, Images, BriefcaseBusiness, Clock3, Settings, MessageSquareText, Plus, PenTool, Shapes, Cuboid, PanelsTopLeft, Orbit, Check } from 'lucide-react';

const FLOWVA_API = (import.meta.env.VITE_FLOWVA_API_URL || 'https://flowva-backend-ztai.onrender.com/api').replace(/\/+$/, '');
const FLOWVA_LOGIN_URL = 'https://flowvamarket.com/login.html';
const FLOWVA_EDITOR_URL = import.meta.env.VITE_FLOWVA_EDITOR_URL || 'https://city-boy1.github.io/flowva-editor/editor.html?workspace_id=video&preset_id=video&fresh=1&embed=1';
const styles = ['Whiteboard', '2D', '3D', 'Explainer', '4D-style'];

export default function App() {
  const [mode, setMode] = useState('t2v');
  const [style, setStyle] = useState('Whiteboard');
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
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
  const [chatId, setChatId] = useState(null);
  const [recentChats, setRecentChats] = useState([]);
  const [recentProjects, setRecentProjects] = useState([]);
  const [credits, setCredits] = useState(null);
  const [creditsLoading, setCreditsLoading] = useState(false);
  const [creditPacks, setCreditPacks] = useState([]);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [creditCheckoutBusy, setCreditCheckoutBusy] = useState(false);
  const [accountUser, setAccountUser] = useState(null);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [activeView, setActiveView] = useState('delva');
  const editorWindowRef = useRef(null);
  const editorFrameRef = useRef(null);

  useEffect(() => {
    if (!image) { setImagePreview(''); return; }
    const previewUrl = URL.createObjectURL(image);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [image]);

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

  async function refreshCredits() {
    if (!sessionToken) return;
    setCreditsLoading(true);
    try {
      const response = await fetch(`${FLOWVA_API}/delva/workspace/credits`, { headers: { Authorization: `Bearer ${sessionToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Could not load credits.');
      setCredits(data.data || data);
    } catch (err) { setError(err.message || 'Could not load your credit balance.'); }
    finally { setCreditsLoading(false); }
  }

  async function refreshCreditPacks() {
    if (!sessionToken) return;
    try {
      const response = await fetch(`${FLOWVA_API}/delva/workspace/credits/packs`, { headers: { Authorization: `Bearer ${sessionToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Could not load credit packs.');
      setCreditPacks(data.data?.packs || []);
    } catch (err) { setError(err.message || 'Could not load credit packs.'); }
  }

  async function startCreditCheckout(packId) {
    if (!sessionToken || creditCheckoutBusy) return;
    const paymentWindow = window.open('about:blank', '_blank');
    setCreditCheckoutBusy(true);
    setError('');
    try {
      const pack = creditPacks.find(item => item.id === packId);
      if (!pack) throw new Error('This credit pack is no longer available.');
      const response = await fetch(`${FLOWVA_API}/delva/workspace/credits/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ packId, currency: pack.currency }),
      });
      const data = await response.json();
      if (!response.ok || !data.data?.authorizationUrl) throw new Error(data.message || data.error || 'Could not start credit checkout.');
      setCreditModalOpen(false);
      setProjectNotice('Complete payment in the new tab. Return here after confirmation to refresh your wallet.');
      if (paymentWindow) paymentWindow.location.href = data.data.authorizationUrl;
      else window.location.assign(data.data.authorizationUrl);
    } catch (err) {
      if (paymentWindow && !paymentWindow.closed) paymentWindow.close();
      setError(err.message || 'Could not start credit checkout.');
    } finally { setCreditCheckoutBusy(false); }
  }

  async function refreshRecentChats() {
    if (!sessionToken) return;
    try {
      const response = await fetch(`${FLOWVA_API}/delva/workspace/chats`, { headers: { Authorization: `Bearer ${sessionToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Could not load recent chats.');
      setRecentChats(Array.isArray(data.data) ? data.data : []);
    } catch (err) { setError(err.message || 'Could not load recent chats.'); }
  }

  async function refreshProjects() {
    if (!sessionToken) return;
    try {
      const response = await fetch(`${FLOWVA_API}/delva/workspace/projects`, { headers: { Authorization: `Bearer ${sessionToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Could not load projects.');
      setRecentProjects(Array.isArray(data.data) ? data.data : []);
    } catch (err) { setError(err.message || 'Could not load projects.'); }
  }

  async function createNewProject() {
    if (!sessionToken) { setError('Open DELVA from your signed-in FlowvaMarket account to create a project.'); return; }
    setError('');
    setProjectNotice('');
    try {
      const response = await fetch(`${FLOWVA_API}/delva/workspace/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({
          title: 'Untitled Project',
          payload: { version: 1, name: 'Untitled Project', objects: [], uploads: [], media: { objects: [], audio: [] } },
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.data?.id) throw new Error(data.message || data.error || 'Could not create a new project.');
      const nextUrl = new URL(FLOWVA_EDITOR_URL);
      nextUrl.searchParams.set('project_id', data.data.id);
      nextUrl.searchParams.delete('fresh');
      nextUrl.searchParams.set('embed', '1');
      setChatMessages([]);
      setChatId(null);
      setJob(null);
      setPrompt('');
      setEditorReady(false);
      if (editorFrameRef.current) editorFrameRef.current.src = nextUrl.toString();
      setProjectNotice('New editable FlowvaCanvas project created.');
      await refreshProjects();
    } catch (err) { setError(err.message || 'Could not create a new project.'); }
  }

  useEffect(() => {
    if (!sessionToken) return;
    refreshCredits();
    refreshCreditPacks();
    refreshRecentChats();
    refreshProjects();
    fetch(`${FLOWVA_API}/delva/workspace/me`, { headers: { Authorization: `Bearer ${sessionToken}` } })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Profile unavailable.'); setAccountUser(data.data || null); })
      .catch(() => setAccountUser(null));
  }, [sessionToken]);

  useEffect(() => {
    if (job?.status === 'failed' || job?.status === 'completed') refreshCredits();
  }, [job?.status]);

  useEffect(() => {
    if (!sessionToken) return;
    const onFocus = () => { refreshCredits(); refreshCreditPacks(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [sessionToken]);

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
    const editor = editorFrameRef.current?.contentWindow;
    if (!editor || !editorReady) {
      setError('FlowvaCanvas is still loading. Please wait until the editor is ready.');
      return;
    }
    const editorOrigin = new URL(FLOWVA_EDITOR_URL).origin;
    editorWindowRef.current = editor;
    editor.postMessage({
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
    setProjectNotice('Generated video sent to FlowvaCanvas. It is now available as an editable video layer.');
    setActiveView('editor');
  }

  function openCanvasForCommands() {
    const embeddedEditor = editorFrameRef.current?.contentWindow;
    if (!embeddedEditor) {
      setError('FlowvaCanvas is still loading. Please wait a moment.');
      return;
    }
    editorWindowRef.current = embeddedEditor;
    if (!editorReady) { setError('FlowvaCanvas is still loading. Please wait a moment.'); return; }
    setActiveView('delva');
    setProjectNotice('FlowvaCanvas is ready. Describe the edit you want DELVA to propose.');
    window.setTimeout(()=>document.getElementById('delva-chat-input')?.focus(),80);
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
      let activeChatId = chatId;
      if (!activeChatId) {
        const createResponse = await fetch(`${FLOWVA_API}/delva/workspace/chats`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
          body: JSON.stringify({ title: message.slice(0, 90) }),
        });
        const created = await createResponse.json();
        if (!createResponse.ok) throw new Error(created.message || created.error || 'Could not start a saved chat.');
        activeChatId = created.data.id;
        setChatId(activeChatId);
      }
      const persistUser = await fetch(`${FLOWVA_API}/delva/workspace/chats/${encodeURIComponent(activeChatId)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ role: 'user', content: message }),
      });
      if (!persistUser.ok) throw new Error('Could not save your message.');
      const response = await fetch(`${FLOWVA_API}/delva/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'DELVA could not reply.');
      const result = data.result || data.data?.result || data.data || {};
      if (typeof result.reply !== 'string') throw new Error('DELVA returned an invalid assistant reply.');
      const assistantMessage = { role: 'assistant', content: result.reply, actions: Array.isArray(result.actions) ? result.actions : [], script: result.script || null };
      setChatMessages([...nextMessages, assistantMessage].slice(-12));
      await fetch(`${FLOWVA_API}/delva/workspace/chats/${encodeURIComponent(activeChatId)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ role: 'assistant', content: assistantMessage.content, actions: [...assistantMessage.actions, ...(assistantMessage.script ? [{ type: 'script_data', script: assistantMessage.script }] : [])] }),
      });
      refreshRecentChats();
    } catch (err) {
      setChatMessages([...nextMessages, { role: 'assistant', content: err.message || 'The creative assistant is unavailable.', actions: [] }].slice(-12));
    } finally {
      setChatBusy(false);
    }
  }

  async function openRecentChat(id) {
    if (!sessionToken || chatBusy) return;
    try {
      const response = await fetch(`${FLOWVA_API}/delva/workspace/chats/${encodeURIComponent(id)}/messages`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Could not open this conversation.');
      setChatId(id);
      setChatMessages((data.data?.messages || []).map(item => { const stored = Array.isArray(item.actions) ? item.actions : []; const scriptRecord = stored.find(action => action?.type === 'script_data'); return { role: item.role, content: item.content, actions: stored.filter(action => action?.type !== 'script_data'), script: scriptRecord?.script || null }; }));
      setError('');
    } catch (err) { setError(err.message || 'Could not open this conversation.'); }
  }

  function scriptText(script) {
    return [script.title, ...script.scenes.map(scene => `${scene.start}–${scene.end} · ${scene.section}\nVoiceover: ${scene.voiceover}\nVisual: ${scene.visual}`)].join('\n\n');
  }

  async function copyScript(script) {
    try { await navigator.clipboard.writeText(scriptText(script)); setProjectNotice('Script copied.'); }
    catch { setError('Clipboard access is unavailable in this browser.'); }
  }

  function downloadScript(script) {
    const blob = new Blob([scriptText(script)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = (script.title || 'DELVA-script').replace(/[^a-z0-9-]+/gi, '-').toLowerCase() + '.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  function sendScriptToGenerate(script) {
    setPrompt(script.scenes.map(scene => `${scene.section}: ${scene.visual} Voiceover: ${scene.voiceover}`).join('\n\n'));
    setStyle('Explainer');
    setDuration('15 seconds');
    setProjectNotice('Script sent as a 15-second preview prompt. The current Wan 2.2 workflow supports single clips up to 15 seconds; full 45-second scene assembly is not yet enabled.');
    document.getElementById('prompt')?.focus();
  }

  function applyEditorAction(action) {
    const editor = editorWindowRef.current;
    if (!editor || editor.closed || !editorReady) {
      setError('Open FlowvaCanvas using the button above, wait until it is ready, then try again.');
      return;
    }
    if (action.type === 'delete_selected' && !window.confirm('Delete the currently selected object in FlowvaCanvas?')) return;
    const commandId = globalThis.crypto?.randomUUID?.() || String(Date.now());
    const allowed = ['add_text', 'replace_selected_text', 'set_selected_text_color', 'delete_selected', 'set_background'];
    if (!allowed.includes(action.type)) return;
    editor.postMessage({ type: 'FLOWVA_DELVA_COMMAND', commandId, command: action }, new URL(FLOWVA_EDITOR_URL).origin);
    setProjectNotice('Command sent to FlowvaCanvas. The editor will confirm whether it was applied.');
  }

  useEffect(() => {
    if (!sessionToken || !editorReady) return;
    const editor = editorFrameRef.current?.contentWindow;
    if (editor) editor.postMessage({ type: 'FLOWVA_DELVA_SESSION', accessToken: sessionToken }, new URL(FLOWVA_EDITOR_URL).origin);
  }, [sessionToken, editorReady]);

  useEffect(() => {
    const editorOrigin = new URL(FLOWVA_EDITOR_URL).origin;
    function onEditorMessage(event) {
      if (event.origin !== editorOrigin || event.source !== editorFrameRef.current?.contentWindow) return;
      if (event.data?.type === 'FLOWVA_DELVA_EDIT') {
        setActiveView('delva');
        window.setTimeout(()=>document.getElementById('delva-chat-input')?.focus(),80);
        return;
      }
      if (event.data?.type === 'FLOWVA_DELVA_OPEN') {
        setActiveView('delva');
        window.setTimeout(()=>document.getElementById('prompt')?.focus(),80);
        return;
      }
      if (event.data?.type === 'FLOWVA_EDITOR_READY') {
        editorWindowRef.current = event.source;
        setEditorReady(true);
        return;
      }
      if (event.data?.type === 'FLOWVA_DELVA_COMMAND_RESULT') {
        if (event.data.ok) setProjectNotice(event.data.message || 'FlowvaCanvas applied the DELVA command.');
        else setError(event.data.message || 'FlowvaCanvas could not apply that command.');
      }
    }
    window.addEventListener('message', onEditorMessage);
    return () => window.removeEventListener('message', onEditorMessage);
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
        { method: 'POST', headers: { Authorization: `Bearer ${sessionToken}`, 'Idempotency-Key': globalThis.crypto?.randomUUID?.() || String(Date.now()) }, body },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Generation request failed.');
      setJob(data.data || data);
      refreshCredits();
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function sendPromptToProduction(value, selectedStyle = 'Explainer', selectedDuration = null) {
    setPrompt(value); setStyle(selectedStyle); if (selectedDuration) setDuration(selectedDuration);
    setProjectNotice('Your script is ready in the production prompt.');
    window.requestAnimationFrame(() => {
      document.getElementById('delva-production')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(() => document.getElementById('prompt')?.focus({ preventScroll: true }), 350);
    });
  }
  return (
    <main className="flowva-product">
      <header className="delva-mobile-header" hidden={activeView !== "delva"}>
        <a href="https://flowvamarket.com" aria-label="Flowva home"><img src="https://city-boy1.github.io/flowva-editor/assets/logo.jpg" alt="Flowva"/></a>
        <span className="mobile-credit-pill">⚡ {creditsLoading ? "…" : (credits?.balance ?? "—")} credits</span>
        {accountUser?.avatarUrl ? <img className="mobile-account-avatar" src={accountUser.avatarUrl} alt={accountUser.name || "Account"}/> : <span className="mobile-account-avatar">{accountUser?.name?.slice(0,1)?.toUpperCase() || "F"}</span>}
      </header>
      <section className="delva-stage" hidden={activeView !== 'delva'}>
        <aside className="flowva-sidebar">
          <a className="flowva-wordmark" href="https://flowvamarket.com" aria-label="Flowva"><img className="flowva-logo-img" src="https://city-boy1.github.io/flowva-editor/assets/logo.jpg" alt="Flowva"/></a>
          <button className="new-project" type="button" onClick={createNewProject}>＋ New Project</button>
          <nav className="side-nav" aria-label="Flowva navigation">
            {['Home','Projects','Studio','Templates','Assets','Brand Kit','History','Settings'].map((item, index) => { const Icon=[House,Folder,Clapperboard,LayoutGrid,Images,BriefcaseBusiness,Clock3,Settings][index]; return <a key={item} href={index===2?'#editor':['https://flowvamarket.com/','https://flowvamarket.com/dashboard.html','','https://flowvamarket.com/marketplace.html','https://flowvamarket.com/dashboard.html','https://flowvamarket.com/dashboard.html','https://flowvamarket.com/dashboard.html','https://flowvamarket.com/dashboard.html'][index]} onClick={index===2?(event)=>{event.preventDefault();setActiveView('editor');}:undefined} className={index===2&&activeView==='editor'?'selected':''}><span className="nav-icon"><Icon size={15} strokeWidth={1.8}/></span>{item}</a>; })}
            <a className={`delva-nav ${activeView==='delva'?'selected':''}`} href="#delva-chat" onClick={event=>{event.preventDefault();setActiveView('delva');}}><span className="nav-icon"><Sparkles size={15} strokeWidth={1.9}/></span>DELVA AI <small>Beta</small></a>
          </nav>
          <div className="sidebar-section-label">RECENT CHATS</div>
          <div className="recent-list">
            {recentChats.length ? recentChats.slice(0,4).map(item=><button type="button" key={item.id} className={chatId===item.id?'active-chat':''} onClick={()=>openRecentChat(item.id)}><span>▤</span>{item.title}</button>) : <p>{sessionState==='ready'?'Your saved conversations will appear here.':'Sign in to load your chats.'}</p>}
          </div>
          <div className="credit-card"><b>Credits</b><strong>{creditsLoading?'Loading balance…':credits? `${credits.balance} credits available`:'Credit balance unavailable'}</strong><small>Generation cost: 10 credits per current Wan 2.2 clip.</small><button type="button" disabled={!creditPacks.length} onClick={()=>setCreditModalOpen(true)}>{creditPacks.length ? 'Buy credits' : 'Packs not configured'}</button></div>
          <div className="account-card">{accountUser?.avatarUrl?<img className="avatar" src={accountUser.avatarUrl} alt=""/>:<span className="avatar">{accountUser?.name?.slice(0,1)?.toUpperCase()||'F'}</span>}<div><b>{accountUser?.name||'Flowva account'}</b><small>{accountUser?.role|| (sessionState === 'ready' ? 'Connected' : 'Sign-in required')}</small></div></div>
        </aside>

        <section className="delva-chat-column">
          <header className="delva-topbar">
            <div className="step-number">1</div><div><h1>DELVA AI — Chat + Production Panel</h1><p>Flowva · Text-to-Video Studio</p></div>
            <span className={`engine-status ${engineStatus}`}><i />{sessionState !== 'ready' ? 'SIGN IN REQUIRED' : engineStatus === 'online' ? 'ENGINE CONNECTED' : engineStatus === 'offline' ? 'GPU NOT CONNECTED' : 'CHECKING ENGINE'}</span>
          </header>
          <div className="chat-workspace" id="delva-chat">
            <div className="chat-transcript" aria-live="polite">
              {chatMessages.length === 0 ? <div className="chat-welcome"><span className="assistant-avatar"><Sparkles size={17}/></span><div><b>DELVA AI</b><p>Tell me what you want to create. I can help shape your video idea, improve a prompt, and propose supported edits to the open FlowvaCanvas project.</p></div></div> : chatMessages.map((item,index)=><article className={`message-row ${item.role}`} key={index}><span className={item.role==='assistant'?'assistant-avatar':'user-avatar'}>{item.role==='assistant'?<Sparkles size={17} />:'You'}</span><div className="message-bubble"><small>{item.role==='assistant'?'DELVA AI':'YOU'}</small><p>{item.content}</p>{item.script&&<div className="script-card"><div className="script-card-head"><b>{item.script.title}</b><div><button type="button" onClick={()=>copyScript(item.script)}>Copy</button><button type="button" onClick={()=>downloadScript(item.script)}>Download</button></div></div>{item.script.scenes.map((scene,sceneIndex)=><div className="script-scene" key={sceneIndex}><span>{scene.start} – {scene.end}</span><div><b>{scene.section}</b><p>{scene.voiceover}</p><small>{scene.visual}</small></div></div>)}<button className="script-send" type="button" onClick={()=>sendPromptToProduction(item.script.scenes.map(scene => scene.section + ": " + scene.visual + " Voiceover: " + scene.voiceover).join("\n\n"),"Explainer","15 seconds")}>Send to Generate →</button><small className="script-limit">Full 45-second scene assembly requires the multi-scene Wan workflow.</small></div>}{item.role==='assistant'&&<div className="chat-actions"><button type="button" onClick={()=>sendPromptToProduction(item.content,'Explainer')}>Send to Generate →</button></div>}{item.actions?.length>0&&<div className="chat-actions">{item.actions.map((action,actionIndex)=><button type="button" key={actionIndex} onClick={()=>applyEditorAction(action)}>{action.type==='add_text'?'Add text':action.type==='replace_selected_text'?'Replace selected text':action.type==='set_selected_text_color'?'Change selected text colour':action.type==='delete_selected'?'Delete selected object':'Change background'}</button>)}</div>}</div></article>)}
              {chatBusy&&<div className="chat-typing"><i/> DELVA is thinking…</div>}
              {error&&<p className="inline-error" role="alert">{error}</p>}
            </div>
            <div className="chat-shortcuts"><button type="button" onClick={()=>setChatInput('Make this idea more energetic and engaging.')}>✦ Make it more energetic</button><button type="button" onClick={()=>setChatInput('Add voiceover notes to this video idea.')}>♬ Add voiceover notes</button><button type="button" onClick={()=>setChatInput('Shorten this video concept to 15 seconds.')}>◷ Shorten to 15s</button></div>
            <form className="chat-compose" onSubmit={sendChat}>
              <input id="delva-chat-input" value={chatInput} onChange={event=>setChatInput(event.target.value)} maxLength={2000} placeholder="Ask DELVA anything… or try “Write a script for a product launch”" disabled={chatBusy||sessionState!=='ready'}/>
              <button type="button" className="attach-button" aria-label="Attach file" onClick={()=>setError('File attachments are not enabled for chat yet.')}><Plus size={16}/></button>
              <button type="submit" disabled={chatBusy||!chatInput.trim()||sessionState!=='ready'} aria-label="Send message">↑</button>
            </form>
            <small className="disclaimer">DELVA can make mistakes. Review generated scripts before publishing.</small>
          </div>
        </section>

        <aside className="production-panel" id="delva-production">
          <div className="panel-tabs"><span>PRODUCTION</span><span className="panel-beta">DELVA AI</span></div>
          <label className="field">MODE</label>
          <div className="mode-switch"><button type="button" className={mode==='t2v'?'active':''} onClick={()=>setMode('t2v')}>✣ Text-to-Video</button><button type="button" className={mode==='i2v'?'active':''} onClick={()=>setMode('i2v')}>▧ Image-to-Video</button></div>
          <label className="field">STYLE <button type="button" className="view-all" onClick={()=>setStyle('Whiteboard')}>View all</button></label>
          <div className="style-grid">{styles.map((item,index)=>{const Icon=[PenTool,Shapes,Cuboid,PanelsTopLeft,Orbit][index];return <button key={item} type="button" className={style===item?'chosen':''} onClick={()=>setStyle(item)}><span className={`style-art style-${index}`}><Icon size={30} strokeWidth={1.5}/></span><b>{item}</b>{item==='4D-style'&&<small>New</small>}{style===item&&<i><Check size={10}/></i>}</button>;})}</div>
          {mode==='i2v'&&<label className="image-upload"><input type="file" accept="image/png,image/jpeg,image/webp" capture="environment" onChange={event=>setImage(event.target.files?.[0]||null)}/><b>{image?image.name:'＋ Upload starting image'}</b><small>PNG, JPG or WebP · up to 15MB · Camera, gallery or files</small>{imagePreview&&<img className="image-upload-preview" src={imagePreview} alt="Selected starting frame preview"/>}</label>}
          <small className="style-note">4D-Style uses a 3D look with moving camera; it is not literal 4D.</small><div className="prompt-heading"><label className="field" htmlFor="prompt">PROMPT</label><button type="button" onClick={composePrompt} disabled={assistantBusy||busy||sessionState!=='ready'}>✣ {assistantBusy?'Enhancing…':'Enhance'}</button></div>
          <textarea id="prompt" maxLength={500} rows={5} value={prompt} onChange={event=>setPrompt(event.target.value)} placeholder="Describe the scene, subject, movement and atmosphere…"/>
          <div className="prompt-count">{prompt.length}/500</div>
          <div className="creation-settings"><label>DURATION<select value={duration} onChange={event=>setDuration(event.target.value)}><option>5 seconds</option><option>10 seconds</option><option>15 seconds</option><option value="45 seconds" disabled>45 seconds — multi-scene pipeline pending</option></select></label><label>ASPECT RATIO<select value={aspectRatio} onChange={event=>setAspectRatio(event.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option></select></label></div>
          <div className="settings-extra"><label>MOOD<input value={mood} maxLength={80} onChange={event=>setMood(event.target.value)}/></label><label>CAMERA<input value={camera} maxLength={120} onChange={event=>setCamera(event.target.value)}/></label></div>
          <button className="generate" disabled={busy||sessionState!=='ready'||(mode==='i2v'&&!image)||!credits||credits.balance<10||!credits.generationEnabled} onClick={generate}><span>✦</span>{busy?'Submitting…':!credits?.generationEnabled?'Generation unavailable':credits?.balance<10?'Insufficient credits':'Generate Video'}<small>10 credits</small></button>
          {mode==='i2v'&&!image&&<small className="upload-required">Upload an image to continue.</small>}{credits&&credits.balance<10&&<button type="button" className="mobile-buy-credits" onClick={()=>setCreditModalOpen(true)}>Buy credits to continue</button>}
          <p className="render-note">Wan 2.2 · Flowva generation engine · No third-party video provider{credits&&!credits.generationEnabled?' · Awaiting billing and GPU activation':''}</p>
          {job&&<div className="job" aria-live="polite"><b>Generation {job.status||'submitted'}</b><code>{job.promptId}</code><small>{job.status==='failed'?(job.message||'Generation failed. Check engine logs.'):job.status==='completed'?'Your DELVA video is ready.':job.status==='queued'?(job.queuePosition?`You are number ${job.queuePosition} in the queue. Estimated ${job.estimatedMinutes||'a few'} minutes.`:'Your request is waiting for the GPU.'):'DELVA is processing your request.'}</small>{job.status==='completed'&&videoObjectUrl&&<><video controls playsInline src={videoObjectUrl}/><button type="button" className="open-editor" onClick={openInFlowvaCanvas}>Add generated video to FlowvaCanvas</button></>}</div>}
        </aside>
      </section>

      <nav className="delva-mobile-nav" hidden={activeView !== "delva"} aria-label="DELVA navigation">
        <a href="https://flowvamarket.com/"><House size={18}/><span>Home</span></a>
        <button type="button" className="active" onClick={()=>document.getElementById("delva-chat")?.scrollIntoView({behavior:"smooth",block:"start"})}><MessageSquareText size={18}/><span>Chat</span></button>
        <button type="button" onClick={()=>document.getElementById("delva-production")?.scrollIntoView({behavior:"smooth",block:"start"})}><Sparkles size={18}/><span>Generate</span></button>
        <a href="https://flowvamarket.com/dashboard.html"><Folder size={18}/><span>Projects</span></a>
      </nav>
      <section className="editor-stage" hidden={activeView !== 'editor'}>
        <div className="editor-stage-heading"><div className="step-number">2</div><div><b>FlowvaCanvas Editor — DELVA AI Inside</b><small>Whiteboard Animation · Timeline &amp; Properties</small></div><span>{editorReady?'EDITOR CONNECTED':'LOADING EDITOR'}</span><button type="button" onClick={openCanvasForCommands}>Ask DELVA to edit</button></div>
        <iframe ref={editorFrameRef} title="FlowvaCanvas video editor" src={FLOWVA_EDITOR_URL} onLoad={()=>{const target=editorFrameRef.current?.contentWindow;if(target){editorWindowRef.current=target;setEditorReady(true);}}} allow="clipboard-read; clipboard-write; fullscreen" />
      </section>
      {creditModalOpen&&<div className="credit-modal-backdrop" role="presentation" onClick={event=>{if(event.target===event.currentTarget)setCreditModalOpen(false);}}><section className="credit-modal" role="dialog" aria-modal="true" aria-labelledby="credit-modal-title"><header><div><h2 id="credit-modal-title">Buy DELVA credits</h2><p>Secure checkout through Flowva's configured payment provider.</p></div><button type="button" onClick={()=>setCreditModalOpen(false)} aria-label="Close">×</button></header>{creditPacks.length?creditPacks.map(pack=><div className="credit-pack" key={pack.id}><div><b>{pack.credits} credits</b><small>{pack.currency} {Number(pack.amount).toFixed(2)}</small></div><button type="button" disabled={creditCheckoutBusy} onClick={()=>startCreditCheckout(pack.id)}>{creditCheckoutBusy?'Opening…':'Continue'}</button></div>):<p className="credit-empty">Credit packs have not been configured by Flowva yet.</p>}</section></div>}
    </main>
  );
}
