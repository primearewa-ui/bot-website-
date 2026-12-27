(() => {
  const byId = (id) => document.getElementById(id);
  const grid = byId('botGrid');
  const filters = byId('categoryFilters');
  const search = byId('search');
  const savedFilter = byId('savedFilter');
  const storageKey = 'botStudioSavedBots';
  let activeCategory = 'all';
  let savedOnly = false;
  let storedLocally = true;
  let saved = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) saved = new Set(stored.filter((key) => typeof key === 'string'));
  } catch {
    storedLocally = false;
  }

  const telegramUsername = /^[a-z][a-z0-9_]{3,31}[a-z0-9]$/i;
  function telegramLink(value) {
    try {
      const url = new URL(value);
      if (url.origin !== 'https://t.me' || url.username || url.password) return null;
      const name = url.pathname.replace(/^\/|\/$/g, '');
      return telegramUsername.test(name) ? { url, key: name.toLowerCase() } : null;
    } catch {
      return null;
    }
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function installCardActions() {
    for (const card of grid.querySelectorAll('.bot-card')) {
      const launch = card.querySelector('a');
      const target = telegramLink(launch.href);
      if (!target) continue;
      card.dataset.botKey = target.key;
      if (!card.querySelector('.preview')) {
        const preview = element('button', 'Details', 'btn preview');
        preview.type = 'button';
        card.querySelector('.card-actions').append(preview);
      }
      if (!card.querySelector('.save-bot')) {
        const save = element('button', '☆', 'btn save-bot');
        save.type = 'button';
        card.querySelector('.card-actions').append(save);
      }
    }
  }

  function updateDirectory() {
    const keywords = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const cards = Array.from(grid.querySelectorAll('.bot-card'));
    const listedSaved = new Set(cards.map((card) => card.dataset.botKey).filter((key) => saved.has(key))).size;
    let visible = 0;
    for (const card of cards) {
      const isSaved = saved.has(card.dataset.botKey);
      const text = `${card.dataset.search || ''} ${card.querySelector('h3').textContent} ${card.querySelector('p').textContent} ${card.dataset.category}`.toLowerCase();
      card.hidden = (savedOnly && !isSaved) ||
        (activeCategory !== 'all' && card.dataset.category.toLowerCase() !== activeCategory) ||
        !keywords.every((term) => text.includes(term));
      if (!card.hidden) visible++;
      const button = card.querySelector('.save-bot');
      if (button) {
        const name = card.querySelector('h3').textContent;
        button.setAttribute('aria-pressed', String(isSaved));
        button.setAttribute('aria-label', `Save ${name}`);
        button.title = isSaved ? 'Remove from saved bots' : 'Save this bot';
        button.textContent = isSaved ? '★' : '☆';
      }
    }
    for (const button of filters.querySelectorAll('[data-filter]')) {
      const selected = button.dataset.filter.toLowerCase() === activeCategory;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('active', selected);
    }
    savedFilter.setAttribute('aria-pressed', String(savedOnly));
    savedFilter.classList.toggle('active', savedOnly);
    byId('savedCount').textContent = listedSaved;
    byId('directoryStatus').textContent = `Showing ${visible} of ${savedOnly ? listedSaved : cards.length} bots${savedOnly || listedSaved ? (storedLocally ? ' · Saved in this browser' : ' · Saved for this visit') : ''}`;
    byId('directoryEmpty').hidden = visible > 0;
    byId('noResults').textContent = !cards.length ? 'No bots are listed right now. Check back soon.'
      : savedOnly && !listedSaved
      ? 'No saved bots yet. Use the star on a bot to save it.'
      : 'No bots match these filters.';
  }

  function resetDirectory(category = 'all', showSaved = false) {
    search.value = '';
    activeCategory = category;
    savedOnly = showSaved;
    updateDirectory();
  }

  const preview = byId('botPreview');
  grid.addEventListener('click', (event) => {
    const button = event.target.closest('.save-bot, .preview');
    if (!button) return;
    const card = button.closest('.bot-card');
    const name = card.querySelector('h3').textContent;
    if (button.matches('.save-bot')) {
      const { botKey } = card.dataset;
      if (saved.has(botKey)) saved.delete(botKey);
      else saved.add(botKey);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...saved]));
        storedLocally = true;
      } catch {
        storedLocally = false;
      }
      updateDirectory();
      if (card.hidden) savedFilter.focus();
      return;
    }
    const target = telegramLink(card.querySelector('a').href);
    if (!target) return;
    byId('previewTitle').textContent = name;
    byId('previewDescription').textContent = card.querySelector('p').textContent;
    byId('previewExample').hidden = !button.dataset.me;
    byId('previewPrompt').textContent = button.dataset.me || '';
    byId('previewReply').textContent = button.dataset.bot || '';
    byId('previewLaunch').href = target.url.href;
    preview.showModal();
  });

  search.addEventListener('input', updateDirectory);
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    activeCategory = button.dataset.filter.toLowerCase();
    updateDirectory();
  });
  savedFilter.addEventListener('click', () => resetDirectory('all', !savedOnly));
  byId('resetFilters').addEventListener('click', () => {
    resetDirectory();
    search.focus();
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-jump-filter]');
    if (!link) return;
    const category = link.dataset.jumpFilter.toLowerCase();
    resetDirectory(category === 'saved' ? 'all' : category, category === 'saved');
    search.focus({ preventScroll: true });
  });
  installCardActions();
  filters.hidden = false;
  savedFilter.hidden = false;
  updateDirectory();

  const initialPreviews = new Map(Array.from(grid.querySelectorAll('.bot-card'), (card) => [
    card.dataset.botKey, { ...card.querySelector('.preview').dataset }
  ]));
  async function loadManagedBots() {
    try {
      const config = await fetch('/api/config').then((response) => response.json());
      if (!config.supabaseUrl || !config.supabaseAnonKey) return;
      const url = new URL('/rest/v1/bots', config.supabaseUrl);
      url.search = new URLSearchParams({ select: '*', status: 'eq.active', order: 'created_at.asc' });
      const headers = { apikey: config.supabaseAnonKey };
      if (config.supabaseAnonKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.supabaseAnonKey}`;
      const response = await fetch(url, { headers });
      if (!response.ok) return;
      const bots = await response.json();
      if (!Array.isArray(bots)) return;
      const validBots = bots.map((bot) => ({ bot, target: telegramLink(bot.telegram_url) }))
        .filter(({ target }) => target);
      validBots.sort((first, second) => Number(second.bot.sponsored === true) - Number(first.bot.sponsored === true));
      const categories = new Set(Array.from(filters.querySelectorAll('[data-filter]'),
        (button) => button.dataset.filter.toLowerCase()));
      const cards = validBots.map(({ bot, target }) => {
        const card = element('article', '', 'bot-card');
        card.dataset.category = bot.category?.trim() || 'Other';
        if (!categories.has(card.dataset.category.toLowerCase())) {
          categories.add(card.dataset.category.toLowerCase());
          const category = element('button', card.dataset.category, 'filter-chip');
          category.type = 'button';
          category.dataset.filter = card.dataset.category;
          filters.append(category);
        }
        const category = element('span', card.dataset.category, 'tag');
        const icon = element('div', bot.icon || '🤖', 'bot-icon');
        icon.setAttribute('aria-hidden', 'true');
        card.append(category, icon, element('h3', bot.name));
        if (bot.sponsored === true) card.append(element('span', 'Sponsored', 'tag sponsor-tag'));
        card.append(element('p', bot.description || 'Find this bot on Telegram.'));
        const actions = element('div', '', 'card-actions');
        const launch = element('a', 'Open bot', 'btn btn-primary');
        launch.href = target.url.href;
        launch.target = '_blank';
        launch.rel = 'noopener' + (bot.sponsored === true ? ' sponsored' : '');
        actions.append(launch);
        if (initialPreviews.has(target.key)) {
          const previewButton = element('button', 'Preview', 'btn preview');
          previewButton.type = 'button';
          Object.assign(previewButton.dataset, initialPreviews.get(target.key));
          actions.append(previewButton);
        }
        card.append(actions);
        return card;
      });
      grid.replaceChildren(...cards);
      installCardActions();
      updateDirectory();
    } catch {
      // Available even on static hosting: keep the built-in directory.
    }
  }
  loadManagedBots();

  const form = byId('telegramLinkForm');
  const output = byId('telegramResult');
  const status = byId('telegramStatus');
  const copy = byId('copyTelegramLink');
  form.addEventListener('input', () => {
    output.hidden = true;
    output.removeAttribute('href');
    copy.disabled = true;
    status.textContent = '';
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = byId('telegramUsername').value.trim().replace(/^@/, '');
    if (!telegramUsername.test(name)) {
      status.textContent = 'Enter a Telegram username of 5 to 32 letters, numbers, or underscores. Start with a letter and end with a letter or number.';
      return;
    }
    const url = new URL(name, 'https://t.me/');
    const draft = byId('telegramDraft').value.trim();
    if (draft) url.searchParams.set('text', draft);
    output.href = url.href;
    output.textContent = url.href;
    output.hidden = false;
    copy.disabled = false;
    status.textContent = 'Your link is ready.';
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.href);
      status.textContent = 'Link copied.';
    } catch {
      status.textContent = 'Could not copy automatically. Select the link text to copy it.';
    }
  });
})();
