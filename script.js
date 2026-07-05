/* =========================================================================
   STORAGE ADAPTER
   -------------------------------------------------------------------------
   This file was originally built for the Claude.ai artifact sandbox, which
   provides a built-in `window.storage` key-value API. That API doesn't
   exist outside Claude.ai, so this version ships with a small adapter that
   defaults to localStorage (so the file works standalone in any browser)
   and can be swapped for real calls to your backend/database in a few
   lines. Everywhere else in this file calls `storage.get/set/list`, so you
   only need to edit this one block to go from "toy database" to "real
   database".

   To connect a real backend, replace the three methods below with fetch()
   calls to your API, e.g.:

     async get(key) {
       const res = await fetch(`/api/users/${key}`);
       if (!res.ok) return null;
       return { value: await res.text() };
     },
     async set(key, value) {
       const res = await fetch(`/api/users/${key}`, {
         method: 'PUT',
         headers: { 'Content-Type': 'application/json' },
         body: value,
       });
       return res.ok ? { value } : null;
     },
     async list(prefix) {
       const res = await fetch(`/api/users?prefix=${prefix}`);
       const keys = await res.json();
       return { keys };
     }
   ========================================================================= */
const storage = {
  async get(key) {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    return { key, value: raw };
  },
  async set(key, value) {
    localStorage.setItem(key, value);
    return { key, value };
  },
  async list(prefix) {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix));
    return { keys, prefix };
  },
};

/* ========================================================================= */

(function () {
  const SEED_USERS = [
    { id: 'u1', name: 'Asha Menon',      role: 'Product Design',   available: true  },
    { id: 'u2', name: 'Kabir Rao',       role: 'Backend Eng',      available: false },
    { id: 'u3', name: 'Lena Fischer',    role: 'Frontend Eng',     available: true  },
    { id: 'u4', name: 'Daniel Osei',     role: 'DevOps',           available: false },
    { id: 'u5', name: 'Priya Nair',      role: 'Product Manager',  available: true  },
    { id: 'u6', name: 'Marco Silva',     role: 'QA Engineering',   available: false },
    { id: 'u7', name: 'Yuki Tanaka',     role: 'Data Science',     available: true  },
    { id: 'u8', name: 'Grace Okafor',    role: 'Customer Success', available: false },
  ];

  const root = document.getElementById('root');
  let users = null;
  let query = '';
  let pending = new Set(); // ids currently being written to storage

  function initials(name) {
    return name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }

  async function loadUsers() {
    try {
      const listRes = await storage.list('avail:');
      const keys = (listRes && listRes.keys) || [];
      if (keys.length === 0) {
        // seed
        for (const u of SEED_USERS) {
          await storage.set('avail:' + u.id, JSON.stringify(u));
        }
        users = SEED_USERS.slice();
      } else {
        const loaded = [];
        for (const k of keys) {
          try {
            const r = await storage.get(k);
            if (r && r.value) loaded.push(JSON.parse(r.value));
          } catch (e) { /* skip bad key */ }
        }
        loaded.sort((a, b) => a.name.localeCompare(b.name));
        users = loaded;
      }
    } catch (e) {
      console.error('Failed to load users', e);
      users = SEED_USERS.slice();
    }
    render();
  }

  async function toggleUser(id) {
    const user = users.find(u => u.id === id);
    if (!user || pending.has(id)) return;

    const next = !user.available;
    // optimistic UI update
    user.available = next;
    pending.add(id);
    render();

    try {
      const result = await storage.set('avail:' + id, JSON.stringify(user));
      if (!result) throw new Error('write returned null');
    } catch (e) {
      console.error('Storage write failed, reverting', e);
      user.available = !next; // revert on failure
    } finally {
      pending.delete(id);
      render();
    }
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function render() {
    if (users === null) {
      root.innerHTML = `
        <div class="board">
          <p class="eyebrow">Team status</p>
          <h1>Who's around</h1>
          <div class="list">
            ${[1,2,3,4].map(() => `
              <div class="skeleton">
                <div class="sk-block" style="width:9px;height:9px;border-radius:50%;"></div>
                <div class="sk-block" style="width:34px;height:34px;"></div>
                <div style="flex:1;">
                  <div class="sk-block" style="width:120px;height:12px;margin-bottom:6px;"></div>
                  <div class="sk-block" style="width:80px;height:10px;"></div>
                </div>
                <div class="sk-block" style="width:40px;height:22px;border-radius:999px;"></div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      return;
    }

    const filtered = users.filter(u =>
      u.name.toLowerCase().includes(query.toLowerCase()) ||
      u.role.toLowerCase().includes(query.toLowerCase())
    );

    const availableCount = users.filter(u => u.available).length;

    root.innerHTML = `
      <div class="board">
        <p class="eyebrow">Team status</p>
        <h1>Who's around</h1>
        <div class="summary">
          <span><span class="count">${availableCount}</span> available</span>
          <span class="sep">/</span>
          <span>${users.length} total</span>
        </div>
        <div class="search-wrap">
          <input type="text" id="search" placeholder="Search by name or role..." value="${escapeHtml(query)}" />
        </div>
        <div class="list">
          ${filtered.length === 0
            ? `<div class="empty">No one matches "${escapeHtml(query)}".</div>`
            : filtered.map(u => `
              <div class="row">
                <span class="led ${u.available ? 'on' : ''}"></span>
                <span class="avatar">${initials(u.name)}</span>
                <span class="who">
                  <div class="name">${escapeHtml(u.name)}</div>
                  <div class="role">${escapeHtml(u.role)}</div>
                </span>
                <span class="status-label ${u.available ? 'on' : 'off'}">${u.available ? 'Available' : 'Away'}</span>
                <button
                  class="switch ${u.available ? 'on' : ''}"
                  data-id="${u.id}"
                  ${pending.has(u.id) ? 'disabled' : ''}
                  aria-label="Toggle availability for ${escapeHtml(u.name)}"
                  aria-pressed="${u.available}"
                >
                  <span class="knob"></span>
                </button>
              </div>
            `).join('')
          }
        </div>
        <p class="footnote">Toggle availability — changes are saved instantly.</p>
      </div>
    `;

    const searchEl = document.getElementById('search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        query = e.target.value;
        render();
        // restore focus + caret since we re-render the DOM
        const el = document.getElementById('search');
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      });
    }

    root.querySelectorAll('.switch').forEach(btn => {
      btn.addEventListener('click', () => toggleUser(btn.dataset.id));
    });
  }

  render();
  loadUsers();
})();
