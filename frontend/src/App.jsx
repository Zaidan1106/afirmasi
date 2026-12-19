
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart, Sparkles, Trophy, Lock, LogOut,
  Plus, Pencil, Trash2, X, ArrowUpRight,
  CalendarDays, ShieldCheck, RefreshCw
} from 'lucide-react';
import './App.css';

const API = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || 'Something went wrong');
  }

  return result;
}

function todayKey() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return '';
  return new Date(`${value.slice(0, 10)}T00:00:00`)
    .toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
}

function App() {
  const [affirmations, setAffirmations] = useState([]);
  const [wins, setWins] = useState([]);
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('home');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [introStage, setIntroStage] = useState('welcome'); // welcome -> word -> site
  const [selectedAffirmation, setSelectedAffirmation] = useState(null);
  const [selectedWin, setSelectedWin] = useState(null);
  const [wordOfDayOpen, setWordOfDayOpen] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newUsername: '', newPassword: '', confirmPassword: '' });
  const lastScrollY = useRef(0);
  const [navbarHidden, setNavbarHidden] = useState(false);

  
const dailyAffirmation = useMemo(() => {
  if (!affirmations.length) return null;

  const date = todayKey();

  // Membuat angka pseudo-random berdasarkan tanggal.
  // Hasilnya stabil selama tanggal belum berganti.
  let seed = 0;
  for (let i = 0; i < date.length; i++) {
    seed = (seed * 31 + date.charCodeAt(i)) >>> 0;
  }

  seed = (seed * 1664525 + 1013904223) >>> 0;

  return affirmations[seed % affirmations.length];
}, [affirmations]);
function openAffirmation(item) {
  setSelectedAffirmation(item);
}

function closeAffirmation() {
  setSelectedAffirmation(null);
}

function closeWordOfDay() {
  setWordOfDayOpen(false);
  setIntroStage('site');
}

function navigate(nextPage) {
  setPage(nextPage);
}


  async function loadData() {
    setLoading(true);
    try {
      const [affirmationData, winData] = await Promise.all([
        request('/affirmations'),
        request('/small-wins')
      ]);

      setAffirmations(affirmationData.data || []);
      setWins(winData.data || []);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function checkSession() {
    try {
      const result = await request('/auth/me');
      setUser(result.user);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    loadData();
    checkSession();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  useEffect(() => {
    const onScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollY.current;
      if (currentY < 80) setNavbarHidden(false);
      else if (delta > 6) setNavbarHidden(true);
      else if (delta < -6) setNavbarHidden(false);
      lastScrollY.current = currentY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const locked = Boolean(selectedAffirmation || selectedWin || wordOfDayOpen);
    document.body.classList.toggle('modal-open', locked);
    return () => document.body.classList.remove('modal-open');
  }, [selectedAffirmation, selectedWin, wordOfDayOpen]);

  function showNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3500);
  }

  async function login(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const result = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: form.username,
          password: form.password
        })
      });

      setUser(result.user);
      setForm({});
      setPage('admin');
      showNotice('Welcome back, Zaidan!');
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateCredentials(event) {
    event.preventDefault();
    if (passwordForm.newPassword.length < 12) return showNotice('New password must be at least 12 characters.');
    if (passwordForm.newPassword !== passwordForm.confirmPassword) return showNotice('New passwords do not match.');
    setSaving(true);
    try {
      await request('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          username: passwordForm.newUsername,
          newPassword: passwordForm.newPassword
        })
      });
      setPasswordForm({ currentPassword: '', newUsername: '', newPassword: '', confirmPassword: '' });
      setShowPasswordForm(false);
      await request('/auth/logout', { method: 'POST' });
      setUser(null);
      setPage('login');
      showNotice('Credentials updated. Please sign in using your new credentials.');
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    try {
      await request('/auth/logout', { method: 'POST' });
      setUser(null);
      setPage('home');
      showNotice('You have been logged out.');
    } catch (error) {
      showNotice(error.message);
    }
  }

  function openForm(type, item = null) {
    setModal({ type, item });
    setForm(item ? {
      ...item,
      occurred_at: item.occurred_at?.slice(0, 10)
    } : {
      content: '',
      title: '',
      description: '',
      occurred_at: todayKey()
    });
  }

  async function saveItem(event) {
    event.preventDefault();
    if (!modal) return;

    setSaving(true);
    const { type, item } = modal;
    const isWin = type === 'win';
    const base = isWin ? '/small-wins' : '/affirmations';

    const payload = isWin
      ? {
          title: form.title,
          description: form.description,
          occurred_at: form.occurred_at
        }
      : { content: form.content };

    try {
      await request(item ? `${base}/${item.id}` : base, {
        method: item ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });

      setModal(null);
      await loadData();
      showNotice('Changes saved successfully.');
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(type, id) {
    if (!window.confirm('Move this item to archive?')) return;

    try {
      await request(`${type === 'win' ? '/small-wins' : '/affirmations'}/${id}`, {
        method: 'DELETE'
      });
      await loadData();
      showNotice('Item archived.');
    } catch (error) {
      showNotice(error.message);
    }
  }

  async function restoreWin(id) {
    try {
      await request(`/small-wins/${id}/restore`, { method: 'PATCH' });
      await loadData();
      showNotice('Small win restored.');
    } catch (error) {
      showNotice(error.message);
    }
  }

  return (
    <div className="app-shell">
      <header className={`navbar ${navbarHidden ? "navbar-hidden" : ""}`}>
        <button className="brand" onClick={() => navigate('home')}>
          <span className="brand-icon"><Heart size={19} /></span>
          <span>dear <b>zaidan.</b></span>
        </button>

        
<nav>
  <button
    className={page === 'home' ? 'nav-link active' : 'nav-link'}
    onClick={() => navigate('home')}
  >
    Home
  </button>

  <button
    className={page === 'affirmations' ? 'nav-link active' : 'nav-link'}
    onClick={() => navigate('affirmations')}
  >
    Affirmations
  </button>

  <button
    className={page === 'wins' ? 'nav-link active' : 'nav-link'}
    onClick={() => navigate('wins')}
  >
    Small Wins
  </button>

  {user && (
    <button
      className={page === 'admin' ? 'nav-link active' : 'nav-link'}
      onClick={() => navigate('admin')}
    >
      Dashboard
    </button>
  )}
</nav>


        {user ? (
          <button className="login-button" onClick={logout}>
            <LogOut size={16} /> Logout
          </button>
        ) : (
          <button className="login-button" onClick={() => {
            setPage('login');
            setForm({});
          }}>
            <Lock size={15} /> Login
          </button>
        )}
      </header>

      {notice && <div className="toast">{notice}</div>}

      <main>
        {loading ? (
          <div className="loading"><RefreshCw className="spin" /> Loading your little space...</div>
        ) : page === 'home' ? (
          <>
            <section className="hero">
              <div className="eyebrow"><Sparkles size={14} /> A LITTLE SPACE FOR YOU</div>
              <h1>Dear Zaidan,<br /><span>keep becoming.</span></h1>
              <p>A gentle reminder that your journey matters.<br />
                Even the smallest steps deserve to be remembered.</p>
              <button className="primary-button" onClick={() => navigate('wins')}>
                Explore your small wins <ArrowUpRight size={17} />
              </button>
              <div className="hero-decoration">✳</div>
            </section>

            <section className="section affirmation-section">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">A NOTE FOR TODAY</div>
                  <h2>Today's affirmation</h2>
                </div>
                <span className="date-chip"><CalendarDays size={14} /> {formatDate(todayKey())}</span>
              </div>

              <div className="affirmation-card">
                <span className="quote-mark">“</span>
                <p>{dailyAffirmation?.content || 'Your next reminder is waiting to be written.'}</p>
                <div className="card-foot">
                  <span>With love, from <a style={{ color: 'inherit', fontWeight: 'bold',fontSize: '16px' }} href="https://www.instagram.com/idun1106" target="_blank" rel="noopener noreferrer">Zaidan</a></span>
                  <Heart size={17} />
                </div>
              </div>
              <div className="affirmation-actions">
                <button
                  className="primary-button"
                  onClick={() => navigate('affirmations')}
                >
                  Explore all affirmations
                  <ArrowUpRight size={16} />
                </button>
              </div>
            </section>

            <section className="section">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">A COLLECTION OF PROGRESS</div>
                  <h2>Your small wins</h2>
                </div>
                <button className="primary-button" onClick={() => navigate('wins')}>
                  View all <ArrowUpRight size={16} />
                </button>
              </div>

              <div className="win-grid">
                {wins.slice(0, 3).map(win => (
                  <button type="button" className="win-card win-card-button" key={win.id} onClick={() => setSelectedWin(win)}>
                    <div className="win-icon"><Trophy size={19} /></div>
                    <span className="win-date">{formatDate(win.occurred_at)}</span>
                    <h3>{win.title}</h3>
                    <p>{win.description || 'A small win worth remembering.'}</p>
                  </button>
                ))}
                {!wins.length && <p className="empty">Your small wins will live here.</p>}
              </div>
            </section>
          </>
        ) : page === 'wins' ? (
          <section className="page-section">
            <div className="eyebrow"><Trophy size={14} /> ZAIDAN'S PERSONAL ARCHIVE</div>
            <h1 className="page-title">Small wins,<br /><span>big meaning.</span></h1>
            <p className="page-intro">A place to keep the little things that prove you're growing.</p>
            <div className="win-grid archive-grid">
              {wins.map(win => (
                <button type="button" className="win-card win-card-button" key={win.id} onClick={() => setSelectedWin(win)}>
                  <div className="win-icon"><Trophy size={19} /></div>
                  <span className="win-date">{formatDate(win.occurred_at)}</span>
                  <h3>{win.title}</h3>
                  <p>{win.description || 'A small win worth remembering.'}</p>
                  <span className="tile-open">Read this moment <ArrowUpRight size={14} /></span>
                </button>
              ))}
              {!wins.length && <p className="empty">No small wins recorded yet. Every journey starts somewhere.</p>}
            </div>
          </section>
        ) : page === 'affirmations' ? (
          <section className="page-section">
            <div className="eyebrow"><Heart size={14} /> WORDS FROM YOURSELF</div>
            <h1 className="page-title">All your <span>affirmations.</span></h1>
            <p className="page-intro">Every word has a place. Every reminder deserves to be remembered.</p>
            <div className="affirmation-grid">
              {affirmations.map((item, index) => (
                <button
                  type="button"
                  className="affirmation-tile"
                  key={item.id}
                  onClick={() => openAffirmation(item)}
                >
                  <span className="tile-number">{String(index + 1).padStart(2, '0')}</span>
                  <span className="tile-heart"><Heart size={17} /></span>
                  <p>{item.content}</p>
                  <span className="tile-date">{formatDate(item.created_at)}</span>
                  <span className="tile-open">Click to read <ArrowUpRight size={14} /></span>
                </button>
              ))}
              {!affirmations.length && <p className="empty">No affirmations available yet.</p>}
            </div>
          </section>
) : page === 'login' ? (
          <section className="login-wrap">
            <form className="login-card" onSubmit={login}>
              <div className="login-symbol"><Lock size={23} /></div>
              <div className="eyebrow">PRIVATE ACCESS</div>
              <h2>Welcome back.</h2>
              <p>Sign in to manage your little corner of the internet.</p>
              <label>Username</label>
              <input required autoComplete="username"
                value={form.username || ''}
                onChange={e => setForm({ ...form, username: e.target.value })}
                placeholder="Your username" />
              <label>Password</label>
              <input required type="password" autoComplete="current-password"
                value={form.password || ''}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Your password" />
              <button className="primary-button full-button" disabled={saving}>
                {saving ? 'Signing in...' : 'Sign in'} <ArrowUpRight size={17} />
              </button>
              <button type="button" className="back-button" onClick={() => navigate('home')}>
                Back to home
              </button>
            </form>
          </section>
        ) : page === 'admin' ? (
          !user ? (
            <section className="login-wrap">
              <div className="login-card">
                <Lock size={25} />
                <h2>Admin access required</h2>
                <button className="primary-button" onClick={() => navigate('login')}>Sign in</button>
              </div>
            </section>
          ) : (
            <section className="page-section">
              <div className="eyebrow"><ShieldCheck size={14} /> ADMIN WORKSPACE</div>
              <h1 className="page-title">Hello, Zaidan.</h1>
              <p className="page-intro">Manage the words and moments you want to keep.</p>
              <div className="admin-panel">
                <div className="admin-heading">
                  <div><h2>Login & password</h2><p>Update the username and password used for admin access.</p></div>
                  <button className="primary-button compact" type="button" onClick={() => setShowPasswordForm(v => !v)}>
                    {showPasswordForm ? 'Close' : 'Update credentials'}
                  </button>
                </div>
                {showPasswordForm && (
                  <form className="credential-form" onSubmit={updateCredentials}>
                    <label>Current password</label>
                    <input required type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={e => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} />
                    <label>New username</label>
                    <input required autoComplete="username" value={passwordForm.newUsername || user?.username || ''} onChange={e => setPasswordForm({ ...passwordForm, newUsername: e.target.value })} />
                    <label>New password (minimum 12 characters)</label>
                    <input required minLength={12} type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={e => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} />
                    <label>Confirm new password</label>
                    <input required minLength={12} type="password" autoComplete="new-password" value={passwordForm.confirmPassword} onChange={e => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} />
                    <button className="primary-button full-button" disabled={saving}>{saving ? 'Updating...' : 'Save new credentials'}</button>
                  </form>
                )}
              </div>


              <div className="admin-panel">
                <div className="admin-heading">
                  <div><h2>Affirmations</h2><p>{affirmations.length} active reminders</p></div>
                  <button className="primary-button compact" onClick={() => openForm('affirmation')}>
                    <Plus size={16} /> Add new
                  </button>
                </div>
                {affirmations.map(item => (
                  <div className="admin-row" key={item.id}>
                    <p>{item.content}</p>
                    <div className="row-actions">
                      <button onClick={() => openForm('affirmation', item)} aria-label="Edit"><Pencil size={16} /></button>
                      <button onClick={() => deleteItem('affirmation', item.id)} aria-label="Archive"><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="admin-panel">
                <div className="admin-heading">
                  <div><h2>Small Wins</h2><p>{wins.length} recorded moments</p></div>
                  <button className="primary-button compact" onClick={() => openForm('win')}>
                    <Plus size={16} /> Add new
                  </button>
                </div>
                {wins.map(item => (
                  <div className="admin-row" key={item.id}>
                    <div><b>{item.title}</b><p>{formatDate(item.occurred_at)}</p></div>
                    <div className="row-actions">
                      <button onClick={() => openForm('win', item)} aria-label="Edit"><Pencil size={16} /></button>
                      <button onClick={() => deleteItem('win', item.id)} aria-label="Archive"><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )
        ) : null}
      </main>

{/* FIRST-VISIT INTRO + WORD OF THE DAY */}
      {introStage === 'welcome' && (
        <div className="welcome-screen">
          <div className="welcome-content">
            <div className="welcome-symbol"><Heart size={27} /></div>
            <div className="eyebrow">A LITTLE SOMETHING FOR YOU</div>
            <h1>Dear Zaidan,<br /><span>this one's for you.</span></h1>
            <p>Before you explore this little space,<br />there's something you need to hear today.</p>
            <button
  className="primary-button welcome-button"
  disabled={!dailyAffirmation}
  onClick={() => {
      setIntroStage('word');
      setWordOfDayOpen(true);
  }}
>
  Click to get word of the day
  <ArrowUpRight size={17} />
</button>
            <span className="welcome-footer">Take a moment. You deserve it.</span>
          </div>
        </div>
      )}

      {wordOfDayOpen && dailyAffirmation && (
        <div className="affirmation-modal" onClick={closeWordOfDay}>
          <button className="modal-close" onClick={closeWordOfDay} aria-label="Close"><X size={23} /></button>
          <div className="affirmation-modal-content" onClick={e => e.stopPropagation()}>
            <div className="eyebrow"><Sparkles size={14} /> WORD OF THE DAY</div>
            <span className="modal-quote">“</span>
            <h1>{dailyAffirmation.content}</h1>
            <div className="modal-divider" />
            <p>Today's reminder · {formatDate(todayKey())}</p>
            <span className="modal-signature">With love, from you. <Heart size={16} /></span>
          </div>
        </div>
      )}

      {selectedAffirmation && (
  <div
  className="affirmation-modal"
  onClick={closeAffirmation}
>
    <button
      className="modal-close"
      onClick={closeAffirmation}
      aria-label="Close"
    >
      <X size={23} />
    </button>

    <div
      className="affirmation-modal-content"
      onClick={e => e.stopPropagation()}
    >
      <div className="eyebrow">
        <Sparkles size={14} /> A REMINDER FROM YOU
      </div>

      <span className="modal-quote">“</span>

      <h1>{selectedAffirmation.content}</h1>

      <div className="modal-divider" />

      <p>
        Written on {formatDate(selectedAffirmation.created_at)}
      </p>

      <span className="modal-signature">
        With love, from you. <Heart size={16} />
      </span>
    </div>
  </div>
)}

      {selectedWin && (
        <div className="affirmation-modal win-detail-modal" onClick={() => setSelectedWin(null)}>
          <button className="modal-close" onClick={() => setSelectedWin(null)} aria-label="Close"><X size={23} /></button>
          <div className="affirmation-modal-content" onClick={e => e.stopPropagation()}>
            <div className="eyebrow"><Trophy size={14} /> ZAIDAN'S SMALL WIN</div>
            <span className="modal-quote">✳</span>
            <h1>{selectedWin.title}</h1>
            <div className="modal-divider" />
            <p className="win-detail-description">{selectedWin.description || 'A small win worth remembering.'}</p>
            <span className="modal-signature">Remember this moment. <Heart size={16} /></span>
            <p>{formatDate(selectedWin.occurred_at)}</p>
          </div>
        </div>
      )}

      <footer>
        <div className="footer-brand"><Heart size={16} /> dear zaidan.</div>
        <p>Made with a little love, and a lot of hope.</p>
        <span>© {new Date().getFullYear()} · A reminder to keep going.</span>
      </footer>

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <form className="edit-modal" onSubmit={saveItem} onClick={e => e.stopPropagation()}>
            <div className="modal-heading">
              <h2>{modal.item ? 'Edit' : 'Add'} {modal.type === 'win' ? 'Small Win' : 'Affirmation'}</h2>
              <button type="button" onClick={() => setModal(null)}><X size={19} /></button>
            </div>

            {modal.type === 'win' ? (
              <>
                <label>Title</label>
                <input required maxLength="150" value={form.title || ''}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="What happened?" />
                <label>Description</label>
                <textarea value={form.description || ''}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Tell the story behind this little win..." />
                <label>When did it happen?</label>
                <input required type="date" value={form.occurred_at || ''}
                  onChange={e => setForm({ ...form, occurred_at: e.target.value })} />
              </>
            ) : (
              <>
                <label>Your affirmation</label>
                <textarea required value={form.content || ''}
                  onChange={e => setForm({ ...form, content: e.target.value })}
                  placeholder="Write something you need to hear..." />
              </>
            )}

            <button className="primary-button full-button" disabled={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
 
}

export default App;
