import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, Archive, ArrowRight, Check, ChevronDown, CircleHelp,
  Clock3, Command, Copy, FileText, FolderOpen, LayoutDashboard, LogOut, Plus,
  RotateCcw, Search, Send, Sparkles, Trash2, UserRound, X, Zap, Pencil, Save,
} from 'lucide-react';
import { authApi, getErrorMessage, projectsApi, promptsApi } from './api';
import './styles.css';

const dateLabel = value => value
  ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  : 'Just now';

function App() {
  const [prompts, setPrompts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [active, setActive] = useState('dashboard');
  const [selected, setSelected] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [promptDraft, setPromptDraft] = useState({ prompt: '', project_id: '' });
  const [projectDraft, setProjectDraft] = useState({ name: '', description: '' });
  const [createdProject, setCreatedProject] = useState(null);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ps-user')); } catch { return null; }
  });
  const [authMode, setAuthMode] = useState('login');
  const [auth, setAuth] = useState({ name: '', username: '', email: '', password: '' });
  const [authBusy, setAuthBusy] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [projectData, promptData] = await Promise.all([
        projectsApi.list(),
        promptsApi.list(),
      ]);
      if (!Array.isArray(projectData) || !Array.isArray(promptData)) {
        throw new Error('The API returned an unexpected projects or prompts response.');
      }
      setProjects(projectData);
      setPrompts(promptData);
      setSelectedProjectId(current => (
        projectData.some(project => project.id === current)
          ? current
          : (projectData.find(project => project.is_active) || projectData[0])?.id || ''
      ));
      setSelected(current => current ? (promptData.find(prompt => prompt.id === current.id) || current) : null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const activeProjects = useMemo(() => projects.filter(project => project.is_active), [projects]);
  const selectedProject = projects.find(project => project.id === selectedProjectId);
  const projectPrompts = prompts.filter(prompt => prompt.project_id === selectedProjectId);
  const filtered = useMemo(() => projectPrompts.filter(prompt => (
    (prompt.prompt || '').toLowerCase().includes(search.toLowerCase())
  )), [projectPrompts, search]);
  const latest = [...prompts].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];

  function showNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  function startNewPrompt() {
    setEditingPrompt(false);
    setSelected(null);
    setPromptDraft({
      prompt: '',
      project_id: activeProjects.some(project => project.id === selectedProjectId)
        ? selectedProjectId
        : (activeProjects[0]?.id || ''),
    });
    setActive('compose');
  }

  function startEditPrompt(prompt) {
    setSelected(prompt);
    setPromptDraft({ prompt: prompt.prompt, project_id: prompt.project_id });
    setEditingPrompt(true);
    setActive('compose');
  }

  function startEditProject(project) {
    setEditingProjectId(project.id);
    setProjectDraft({ name: project.name, description: project.description || '' });
  }

  async function savePrompt(event) {
    event.preventDefault();
    if (!promptDraft.prompt.trim() || !promptDraft.project_id) return;
    setSaving(true);
    setError('');
    try {
      const saved = editingPrompt
        ? await promptsApi.update(selected.id, {
          prompt: promptDraft.prompt.trim(),
          project_id: promptDraft.project_id,
        })
        : await promptsApi.create({
          prompt: promptDraft.prompt.trim(),
          project_id: promptDraft.project_id,
        });
      setSelected(saved);
      setSelectedProjectId(saved.project_id);
      await loadData();
      setActive('library');
      setEditingPrompt(false);
      showNotice(editingPrompt ? 'Prompt updated' : 'Prompt saved to its project');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function saveProject(event) {
    event.preventDefault();
    if (!projectDraft.name.trim() || !projectDraft.description.trim()) return;
    setSaving(true);
    setError('');
    try {
      if (editingProjectId) {
        await projectsApi.update(editingProjectId, {
          name: projectDraft.name.trim(),
          description: projectDraft.description.trim(),
        });
        setEditingProjectId(null);
        showNotice('Project updated');
      } else {
        const created = await projectsApi.create({
          name: projectDraft.name.trim(),
          description: projectDraft.description.trim(),
        });
        setCreatedProject(created);
        setSelectedProjectId(created.id);
        setProjectDraft({ name: '', description: '' });
        showNotice('Project created');
      }
      await loadData();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function removeProject(project) {
    if (!window.confirm(`Delete "${project.name}"? This will also deactivate all prompts in this project.`)) return;
    setError('');
    try {
      await projectsApi.remove(project.id);
      await loadData();
      showNotice('Project and its prompts deactivated');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  async function restoreProject(project) {
    setError('');
    try {
      await projectsApi.restore(project.id);
      await loadData();
      showNotice('Project restored; its prompts were reactivated by the API');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  async function removePrompt(prompt) {
    if (!window.confirm('Deactivate this prompt? You can restore it later.')) return;
    setError('');
    try {
      await promptsApi.remove(prompt.id);
      await loadData();
      showNotice('Prompt deactivated');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  async function restorePrompt(prompt) {
    setError('');
    try {
      await promptsApi.restore(prompt.id);
      await loadData();
      showNotice('Prompt restored');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  async function authenticate(event) {
    event.preventDefault();
    setAuthBusy(true);
    setError('');
    try {
      if (authMode === 'register') {
        await authApi.register(auth);
        setAuthMode('login');
        showNotice('Account created. Sign in to continue.');
      } else {
        const data = await authApi.login({ email: auth.email, password: auth.password });
        const signedInUser = { email: auth.email, token: data.token };
        localStorage.setItem('ps-user', JSON.stringify(signedInUser));
        setUser(signedInUser);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setAuthBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem('ps-user');
    setUser(null);
  }

  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice('Copied to clipboard');
    } catch {
      setError('Clipboard access was blocked by your browser');
    }
  };

  if (!user) {
    return (
      <div className="auth-shell">
        <div className="auth-art">
          <div className="brand"><div className="brand-mark"><Sparkles size={21} /></div><span>prompt<span className="brand-light">studio</span></span></div>
          <div className="auth-copy">
            <span className="eyebrow">YOUR IDEAS, ORGANIZED</span>
            <h1>A calmer space<br />for sharper prompts.</h1>
            <p>Capture, refine and revisit the instructions that power your best work.</p>
            <div className="orb"><div className="orb-core"><Command size={42} /></div><i /><i /><i /></div>
          </div>
          <span className="art-foot">A little structure goes a long way.</span>
        </div>
        <div className="auth-panel">
          <form className="auth-card" onSubmit={authenticate}>
            <span className="eyebrow">WELCOME TO PROMPT STUDIO</span>
            <h2>{authMode === 'login' ? 'Good to see you.' : 'Create your space.'}</h2>
            <p className="muted">{authMode === 'login' ? 'Sign in and pick up where you left off.' : 'A few details and you’re ready to go.'}</p>
            {authMode === 'register' && <>
              <label>Full name</label>
              <input required value={auth.name} onChange={event => setAuth({ ...auth, name: event.target.value })} placeholder="Your name" />
              <label>Username</label>
              <input required value={auth.username} onChange={event => setAuth({ ...auth, username: event.target.value })} placeholder="Choose a username" />
            </>}
            <label>Email address</label>
            <input required type="email" value={auth.email} onChange={event => setAuth({ ...auth, email: event.target.value })} placeholder="you@example.com" />
            <label>Password</label>
            <input required type="password" value={auth.password} onChange={event => setAuth({ ...auth, password: event.target.value })} placeholder="Enter your password" />
            <button className="primary wide" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={17} /></button>
            {error && <p className="error">{error}</p>}
            <p className="switch-auth">{authMode === 'login' ? 'New to Prompt Studio?' : 'Already have an account?'} <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); }}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Sparkles size={20} /></div><span>prompt<span className="brand-light">studio</span></span></div>
        <div className="workspace"><div className="workspace-icon">P</div><div><b>Personal workspace</b><small>Free workspace</small></div><ChevronDown size={15} /></div>
        <span className="nav-label">WORKSPACE</span>
        <nav>
          <button className={active === 'dashboard' ? 'nav-active' : ''} onClick={() => setActive('dashboard')}><LayoutDashboard size={18} /> Overview</button>
          <button className={active === 'projects' ? 'nav-active' : ''} onClick={() => setActive('projects')}><FolderOpen size={18} /> Projects <span className="nav-count">{projects.length}</span></button>
          <button className={active === 'library' ? 'nav-active' : ''} onClick={() => setActive('library')}><Archive size={18} /> Prompt library <span className="nav-count">{prompts.length}</span></button>
          <button className={active === 'compose' ? 'nav-active' : ''} onClick={startNewPrompt}><Plus size={18} /> New prompt</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="tip"><div className="tip-icon"><Zap size={16} /></div><b>Small tip</b><p>Give your prompts a clear role, context and desired output.</p></div>
          <button className="profile" onClick={logout}><div className="avatar"><UserRound size={17} /></div><div className="profile-text"><b>{user.email}</b><small>Signed in</small></div><LogOut size={16} /></button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">Workspace <span>/</span> <b>{active === 'dashboard' ? 'Overview' : active === 'compose' ? (editingPrompt ? 'Edit prompt' : 'New prompt') : active === 'projects' ? 'Projects' : 'Prompt library'}</b></div>
          <div className="top-actions"><span className="status"><i /> API workspace</span><button className="icon-button" title="Refresh projects and prompts" onClick={loadData}><Activity size={17} /></button><div className="mini-avatar">{(user.email || 'U')[0].toUpperCase()}</div></div>
        </header>
        <div className="content">
          {error && <div className="alert" role="alert"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}><X size={16} /></button></div>}
          {notice && <div className="toast" role="status"><Check size={16} />{notice}</div>}

          {active === 'dashboard' && <>
            <div className="page-heading"><div><span className="eyebrow">YOUR CREATIVE WORKSPACE</span><h1>Good things start<br className="mobile-break" /> with a prompt.</h1><p>Keep your best instructions close, clear and ready to use.</p></div><button className="primary" onClick={startNewPrompt}><Plus size={18} /> Create prompt</button></div>
            <div className="stats">
              <div className="stat-card"><div className="stat-icon violet"><FileText size={19} /></div><span>Total prompts</span><strong>{prompts.length}</strong><small>Active and inactive</small></div>
              <div className="stat-card"><div className="stat-icon mint"><FolderOpen size={19} /></div><span>Active projects</span><strong>{activeProjects.length}</strong><small>{projects.length} total projects</small></div>
              <div className="stat-card"><div className="stat-icon peach"><Clock3 size={19} /></div><span>Latest activity</span><strong className="stat-date">{latest ? dateLabel(latest.created_at).split(',')[0] : '—'}</strong><small>{latest ? 'Most recent prompt' : 'No activity yet'}</small></div>
            </div>
            <div className="section-head"><div><h3>Recently saved</h3><p>Your latest prompt snippets</p></div><button className="text-button" onClick={() => setActive('library')}>View library <ArrowRight size={15} /></button></div>
            <div className="prompt-grid">{loading ? <div className="empty">Loading your prompts…</div> : prompts.length === 0 ? <div className="empty"><div className="empty-icon"><FileText size={23} /></div><b>Your library is a blank page.</b><p>Create a project, then save your first prompt.</p><button className="secondary" onClick={() => setActive('projects')}><Plus size={16} /> Create a project</button></div> : [...prompts].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 3).map(prompt => <PromptCard key={prompt.id} p={prompt} onClick={() => { setSelected(prompt); setSelectedProjectId(prompt.project_id); setActive('library'); }} onCopy={copy} />)}</div>
            <div className="bottom-banner"><div className="banner-symbol"><Sparkles size={22} /></div><div><b>Make the good ones reusable.</b><p>Organize your prompts into projects and find them in seconds.</p></div><button className="secondary" onClick={() => setActive('projects')}>Manage projects <ArrowRight size={15} /></button></div>
          </>}

          {active === 'projects' && <>
            <div className="page-heading compact"><div><span className="eyebrow">ORGANIZE YOUR WORK</span><h1>Projects.</h1><p>Each prompt belongs to a project. Inactive projects remain available to restore.</p></div></div>
            <div className="management-layout">
              <form className="editor-card compact-form" onSubmit={saveProject}>
                <div className="editor-top"><div className="editor-label"><div className="editor-icon"><FolderOpen size={18} /></div><div><b>{editingProjectId ? 'Edit project' : 'New project'}</b><small>{editingProjectId ? 'Update project details' : 'Create a home for related prompts'}</small></div></div></div>
                <label htmlFor="project-name">Project name</label>
                <input id="project-name" required value={projectDraft.name} onChange={event => setProjectDraft({ ...projectDraft, name: event.target.value })} placeholder="e.g. Product launch" />
                <label htmlFor="project-description">Description</label>
                <textarea id="project-description" required value={projectDraft.description} onChange={event => setProjectDraft({ ...projectDraft, description: event.target.value })} placeholder="What are you organizing in this project?" />
                <div className="form-actions"><button className="primary" disabled={saving || !projectDraft.name.trim() || !projectDraft.description.trim()}>{saving ? 'Saving…' : editingProjectId ? 'Save changes' : 'Create project'} <Save size={15} /></button>{editingProjectId && <button type="button" className="secondary" onClick={() => { setEditingProjectId(null); setProjectDraft({ name: '', description: '' }); }}>Cancel</button>}</div>
                {createdProject?.id && <div className="project-id-card" role="status">
                  <div><span className="eyebrow">PROJECT CREATED</span><b>{createdProject.name}</b></div>
                  <code>{createdProject.id}</code>
                  <button type="button" className="secondary" onClick={() => copy(createdProject.id)}><Copy size={15} /> Copy ID</button>
                </div>}
              </form>
              <section className="project-list">
                <div className="section-head"><div><h3>All projects</h3><p>{projects.length} projects · inactive items can be restored</p></div></div>
                {loading ? <div className="empty">Loading projects…</div> : projects.length === 0 ? <div className="empty"><div className="empty-icon"><FolderOpen size={22} /></div><b>No projects yet</b><p>Create a project before adding prompts.</p></div> : projects.map(project => (
                  <article className={`project-card ${!project.is_active ? 'is-inactive' : ''}`} key={project.id}>
                    <div className="project-card-heading"><div className="item-file"><FolderOpen size={18} /></div><div className="item-info"><b>{project.name}</b><p>{project.description || 'No description'}</p><small>{prompts.filter(prompt => prompt.project_id === project.id).length} prompts · {dateLabel(project.created_at)}</small></div><span className={`state-pill ${project.is_active ? 'state-active' : 'state-inactive'}`}>{project.is_active ? 'Active' : 'Inactive'}</span></div>
                    <div className="project-card-actions"><button className="text-button" onClick={() => { setSelectedProjectId(project.id); setActive('library'); }}><FileText size={14} /> View prompts</button>{project.is_active ? <><button className="text-button" onClick={() => startEditProject(project)}><Pencil size={14} /> Edit</button><button className="danger-button" onClick={() => removeProject(project)}><Trash2 size={14} /> Delete</button></> : <button className="text-button" onClick={() => restoreProject(project)}><RotateCcw size={14} /> Restore project and prompts</button>}</div>
                  </article>
                ))}
              </section>
            </div>
          </>}

          {active === 'compose' && <>
            <div className="page-heading compact"><div><span className="eyebrow">PROMPT EDITOR</span><h1>{editingPrompt ? 'Refine your prompt.' : 'Write something useful.'}</h1><p>Save an instruction inside an active project.</p></div></div>
            <form className="editor-card" onSubmit={savePrompt}>
              <div className="editor-top"><div className="editor-label"><div className="editor-icon"><Sparkles size={18} /></div><div><b>{editingPrompt ? 'Edit prompt' : 'New prompt'}</b><small>{editingPrompt ? 'Changes are saved to the selected project' : 'Choose the project that should contain this prompt'}</small></div></div><span className="soft-pill">Autosave is off</span></div>
              <label htmlFor="prompt-project">Project</label>
              <select id="prompt-project" required value={promptDraft.project_id} onChange={event => setPromptDraft({ ...promptDraft, project_id: event.target.value })}>
                <option value="">Select an active project</option>
                {activeProjects.map(project => <option value={project.id} key={project.id}>{project.name}</option>)}
              </select>
              {activeProjects.length === 0 && <p className="inline-help">Create or restore an active project before saving a prompt. <button type="button" className="text-button" onClick={() => setActive('projects')}>Manage projects</button></p>}
              <label htmlFor="prompt-text">Your prompt</label>
              <textarea id="prompt-text" className="prompt-editor-textarea" autoFocus value={promptDraft.prompt} onChange={event => setPromptDraft({ ...promptDraft, prompt: event.target.value })} placeholder={'You are an expert…\n\nDescribe the role, context, task and format you want.'} />
              <div className="editor-footer"><span>{promptDraft.prompt.length} characters</span><button type="button" className="secondary" onClick={() => setPromptDraft({ ...promptDraft, prompt: '' })} disabled={!promptDraft.prompt}><Trash2 size={15} /> Clear</button><button type="submit" className="primary" disabled={!promptDraft.prompt.trim() || !promptDraft.project_id || saving || activeProjects.length === 0}>{saving ? 'Saving…' : editingPrompt ? 'Save changes' : 'Save prompt'} <Send size={16} /></button>{editingPrompt && <button type="button" className="secondary" onClick={() => { setEditingPrompt(false); setActive('library'); }}>Cancel</button>}</div>
            </form>
            <div className="helper-note"><CircleHelp size={17} /><span><b>Quick thought:</b> Specific context and a clear output format usually make a prompt more reliable.</span></div>
          </>}

          {active === 'library' && <>
            <div className="page-heading compact"><div><span className="eyebrow">YOUR COLLECTION</span><h1>Prompt library.</h1><p>Browse prompts by project, including inactive prompts.</p></div><button className="primary" onClick={startNewPrompt}><Plus size={18} /> New prompt</button></div>
            <div className="project-filter"><label htmlFor="project-filter">Selected project</label><select id="project-filter" value={selectedProjectId} onChange={event => { setSelectedProjectId(event.target.value); setSelected(null); }}><option value="">Choose a project</option>{projects.map(project => <option value={project.id} key={project.id}>{project.name}{project.is_active ? '' : ' (Inactive)'}</option>)}</select>{selectedProject && <span className={`state-pill ${selectedProject.is_active ? 'state-active' : 'state-inactive'}`}>{selectedProject.is_active ? 'Active project' : 'Inactive project'}</span>}</div>
            <div className="library-layout">
              <section className="library-list">
                <div className="search-row"><div className="searchbox"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search this project…" /></div><span className="result-count">{filtered.length} prompts</span></div>
                {loading ? <div className="empty">Loading prompts…</div> : !selectedProjectId ? <div className="empty"><b>Select a project</b><p>Choose a project to browse its prompts.</p></div> : filtered.length === 0 ? <div className="empty"><div className="empty-icon"><Search size={22} /></div><b>{search ? 'No matching prompts' : 'Nothing saved in this project'}</b><p>{search ? 'Try another keyword.' : selectedProject?.is_active ? 'Create a prompt to start this collection.' : 'This project has no prompts.'}</p></div> : filtered.map(prompt => (
                  <button key={prompt.id} className={`library-item ${selected?.id === prompt.id ? 'item-selected' : ''}`} onClick={() => setSelected(prompt)}>
                    <div className="item-file"><FileText size={18} /></div><div className="item-info"><b>{(prompt.prompt || '').split('\n')[0].slice(0, 64) || 'Untitled prompt'}</b><p>{(prompt.prompt || '').replace(/\s+/g, ' ').slice(0, 105)}</p><small>{dateLabel(prompt.created_at)} · {prompt.is_active ? 'Active' : 'Inactive'}</small></div><ArrowRight size={16} />
                  </button>
                ))}
              </section>
              <section className="detail-card">
                {selected && selected.project_id === selectedProjectId ? <>
                  <div className="detail-head"><div><span className="eyebrow">PROMPT DETAILS</span><h3>Saved prompt</h3></div><button className="icon-button" onClick={() => copy(selected.prompt)} title="Copy prompt"><Copy size={17} /></button></div>
                  <div className="detail-meta"><span><Clock3 size={14} /> {dateLabel(selected.created_at)}</span><span className={`state-pill ${selected.is_active ? 'state-active' : 'state-inactive'}`}>{selected.is_active ? 'Active' : 'Inactive'}</span></div>
                  <div className="prompt-project-meta">Project: <b>{projects.find(project => project.id === selected.project_id)?.name || 'Unknown project'}</b></div>
                  <pre className="prompt-detail">{selected.prompt}</pre>
                  <div className="detail-actions">
                    <button className="primary" onClick={() => copy(selected.prompt)}><Copy size={16} /> Copy prompt</button>
                    {selected.is_active && selectedProject?.is_active && <button className="secondary" onClick={() => startEditPrompt(selected)}><Pencil size={15} /> Edit</button>}
                    {selected.is_active ? <button className="danger-button" onClick={() => removePrompt(selected)}><Trash2 size={15} /> Deactivate</button> : selectedProject?.is_active ? <button className="secondary" onClick={() => restorePrompt(selected)}><RotateCcw size={15} /> Restore</button> : <span className="inline-help">Restore the project before restoring this prompt.</span>}
                  </div>
                </> : <div className="detail-placeholder"><div className="empty-icon"><FileText size={23} /></div><b>Select a prompt</b><p>Choose an item from the selected project to view and copy its contents.</p></div>}
              </section>
            </div>
          </>}
        </div>
      </main>
    </div>
  );
}

function PromptCard({ p, onClick, onCopy }) {
  return (
    <article className="prompt-card">
      <div className="card-top"><div className="item-file"><FileText size={18} /></div><button className="icon-button" onClick={() => onCopy(p.prompt)} title="Copy"><Copy size={16} /></button></div>
      <button className="card-body" onClick={onClick}><h4>{(p.prompt || '').split('\n')[0].slice(0, 54) || 'Untitled prompt'}</h4><p>{(p.prompt || '').replace(/\s+/g, ' ').slice(0, 125)}{(p.prompt || '').length > 125 ? '…' : ''}</p></button>
      <div className="card-foot"><span><Clock3 size={13} /> {dateLabel(p.created_at)}</span><button onClick={onClick}>Open <ArrowRight size={14} /></button></div>
    </article>
  );
}

createRoot(document.getElementById('root')).render(<App />);
