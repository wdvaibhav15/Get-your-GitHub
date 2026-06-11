
  let currentType = 'users';
  let currentQuery = '';
  let currentPage = 1;
  let debounceTimer;

  // Debounce
  function debounce(fn, delay) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(fn, delay);
  }

  // Input
  document.getElementById('searchInput').addEventListener('input', e => {
    const q = e.target.value.trim();
    document.getElementById('clearBtn').classList.toggle('visible', q.length > 0);
    if (!q) { setEmpty('Search for users or repositories above'); return; }
    currentQuery = q;
    currentPage = 1;
    debounce(() => search(q, currentType, 1), 400);
  });

  document.getElementById('clearBtn').addEventListener('click', () => {
    document.getElementById('searchInput').value = '';
    document.getElementById('clearBtn').classList.remove('visible');
    setEmpty('Search for users or repositories above');
  });

  // Filter
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentType = btn.dataset.type;
      currentPage = 1;
      if (currentQuery) search(currentQuery, currentType, 1);
    });
  });

  // Search
  async function search(q, type, page) {
    setLoading();
    try {
      const perPage = 12;
      const url = `https://api.github.com/search/${type}?q=${encodeURIComponent(q)}&per_page=${perPage}&page=${page}`;
      const res = await fetch(url, { headers: { 'Accept': 'application/vnd.github.v3+json' } });
      if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
      const data = await res.json();
      const total = Math.min(data.total_count, 1000);
      renderResults(data.items, type, total, q, page, perPage);
    } catch (err) {
      setError(err.message.includes('403') ? 'Rate limit reached. Please wait a moment.' : err.message);
    }
  }

  function renderResults(items, type, total, q, page, perPage) {
    const meta = document.getElementById('resultsMeta');
    const grid = document.getElementById('resultsGrid');

    if (!items.length) { setEmpty(`No ${type} found for "${q}"`); return; }

    meta.style.display = 'block';
    meta.textContent = '';
    meta.innerHTML = `Found <strong>${total.toLocaleString()}</strong> ${type} for "<strong>${q}</strong>"`;

    grid.innerHTML = '';
    const container = document.createElement('div');
    container.className = type === 'users' ? 'user-grid' : 'user-grid'; // same grid
    items.forEach(item => {
      container.appendChild(type === 'users' ? makeUserCard(item) : makeRepoCard(item));
    });
    grid.appendChild(container);

    // Pagination
    const totalPages = Math.ceil(total / perPage);
    renderPagination(page, Math.min(totalPages, 10), q, type);
  }

  function makeUserCard(user) {
    const card = document.createElement('a');
    card.className = 'user-card';
    card.href = user.html_url;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.innerHTML = `
      <div class="user-header">
        <img class="user-avatar" src="${user.avatar_url}" alt="${user.login}" loading="lazy"/>
        <div class="user-info">
          <div class="user-login">${user.login}</div>
          <div class="user-type">${user.type}</div>
        </div>
      </div>
      <div class="user-bio">Click to view full GitHub profile</div>
      <div class="user-stats">
        <div class="stat">🔗 <strong>GitHub</strong></div>
        <div class="stat">ID: <strong>${user.id}</strong></div>
      </div>
    `;
    card.addEventListener('click', e => { e.preventDefault(); openUserModal(user.login); });
    return card;
  }

  function makeRepoCard(repo) {
    const card = document.createElement('div');
    card.className = 'repo-card';
    const langColors = { JavaScript:'#f1e05a', TypeScript:'#2b7489', Python:'#3572A5', Java:'#b07219', HTML:'#e34c26', CSS:'#563d7c', Go:'#00ADD8', Rust:'#dea584', C:'#555', 'C++':'#f34b7d' };
    const color = langColors[repo.language] || '#8b949e';
    card.innerHTML = `
      <div class="repo-name"><a href="${repo.html_url}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${repo.full_name}</a></div>
      <div class="repo-desc">${repo.description || 'No description provided.'}</div>
      <div class="repo-meta">
        ${repo.language ? `<div class="repo-lang"><span class="lang-dot" style="background:${color}"></span>${repo.language}</div>` : ''}
        <div class="stat">⭐ <strong>${repo.stargazers_count?.toLocaleString() ?? 0}</strong></div>
        <div class="stat">🍴 <strong>${repo.forks_count?.toLocaleString() ?? 0}</strong></div>
        ${repo.open_issues_count ? `<div class="stat">● <strong>${repo.open_issues_count}</strong> issues</div>` : ''}
      </div>
    `;
    return card;
  }

  function renderPagination(current, total, q, type) {
    const pag = document.getElementById('pagination');
    pag.innerHTML = '';
    if (total <= 1) return;
    for (let i = 1; i <= total; i++) {
      const btn = document.createElement('button');
      btn.className = 'page-btn' + (i === current ? ' active' : '');
      btn.textContent = i;
      btn.addEventListener('click', () => { currentPage = i; search(q, type, i); });
      pag.appendChild(btn);
    }
  }

  // User modal
  async function openUserModal(login) {
    document.getElementById('modalOverlay').classList.add('open');
    document.getElementById('modalContent').innerHTML = '<div style="text-align:center;padding:2rem"><div class="spin" style="margin:0 auto"></div></div>';
    try {
      const res = await fetch(`https://api.github.com/users/${login}`);
      if (!res.ok) throw new Error('User not found');
      const u = await res.json();
      document.getElementById('modalContent').innerHTML = `
        <img class="modal-avatar" src="${u.avatar_url}" alt="${u.login}"/>
        <div class="modal-login">${u.login}</div>
        <div class="modal-name">${u.name || ''}</div>
        <div class="modal-bio">${u.bio || 'No bio provided.'}</div>
        <div class="modal-stats">
          <div class="modal-stat"><div class="modal-stat-num">${u.public_repos}</div><div class="modal-stat-lbl">Repos</div></div>
          <div class="modal-stat"><div class="modal-stat-num">${u.followers?.toLocaleString()}</div><div class="modal-stat-lbl">Followers</div></div>
          <div class="modal-stat"><div class="modal-stat-num">${u.following}</div><div class="modal-stat-lbl">Following</div></div>
        </div>
        ${u.location ? `<p style="color:var(--text-dim);font-size:.85rem;margin-bottom:1rem">📍 ${u.location}</p>` : ''}
        <a class="modal-link" href="${u.html_url}" target="_blank" rel="noopener">View on GitHub →</a>
      `;
    } catch (err) {
      document.getElementById('modalContent').innerHTML = `<p style="color:var(--red)">${err.message}</p>`;
    }
  }

  function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); }
  document.getElementById('modalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  // Helpers
  function setLoading() {
    document.getElementById('resultsMeta').style.display = 'none';
    document.getElementById('pagination').innerHTML = '';
    document.getElementById('resultsGrid').innerHTML = '<div class="spinner"><div class="spin"></div></div>';
  }
  function setEmpty(msg) {
    document.getElementById('resultsMeta').style.display = 'none';
    document.getElementById('pagination').innerHTML = '';
    document.getElementById('resultsGrid').innerHTML = `<div class="empty-state"><div class="icon">🔭</div><h3>Nothing here</h3><p>${msg}</p></div>`;
  }
  function setError(msg) {
    document.getElementById('resultsMeta').style.display = 'none';
    document.getElementById('pagination').innerHTML = '';
    document.getElementById('resultsGrid').innerHTML = `<div class="error-state"><div class="icon">⚠️</div><h3>Something went wrong</h3><p>${msg}</p></div>`;
  }

  // Initial state
  setEmpty('Search for users or repositories above');
