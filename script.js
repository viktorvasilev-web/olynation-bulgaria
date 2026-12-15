const SHEET_ID = '1S821JtStrzWv9RZFSsOMCvYYuRKT6wL2DYQ-jzbrD_8';
const LANGUAGES_SHEET = 'Езици';

const LANGUAGES = [
  { id: 'english', name: 'Английски' },
  { id: 'french', name: 'Френски' },
  { id: 'spanish-spain', name: 'Испански (Испания)' },
  { id: 'spanish-mexico', name: 'Испански (Мексико)' },
  { id: 'italian', name: 'Италиански' },
  { id: 'portuguese', name: 'Португалски' },
  { id: 'german', name: 'Немски' },
  { id: 'greek', name: 'Гръцки' },
  { id: 'dutch', name: 'Нидерландски' },
  { id: 'russian', name: 'Руски' },
  { id: 'swedish', name: 'Шведски' },
  { id: 'polish', name: 'Полски' },
  { id: 'japanese', name: 'Японски' },
  { id: 'hebrew', name: 'Иврит' },
  { id: 'norwegian', name: 'Норвежки' },
  { id: 'danish', name: 'Датски' },
  { id: 'hungarian', name: 'Унгарски' },
  { id: 'turkish', name: 'Турски' },
];

let languageContents = [];

const SECTIONS = [
  { id: 'backoffice', sheet: 'Бекофис', fallbackSheet: 'Бекофис Видеа', icon: '▶', action: 'Отвори' },
  { id: 'translations', sheet: 'Видеа', icon: '📖', action: 'Отвори' },
  { id: 'events', sheet: 'Събития', fallbackSheet: 'Събития на живо', icon: '🔴', action: 'Виж' },
  { id: 'resources', sheet: 'Ресурси', icon: '📁', action: 'Отвори' },
];

function normalize(value) {
  return String(value || '').trim().toLowerCase();
}

function isVisible(value) {
  const v = normalize(value);
  return !v || v === 'true' || v === 'да' || v === 'yes' || v === '1';
}

function escapeHTML(str) {
  return String(str).replace(/[&<>'"]/g, tag => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[tag]));
}

function loadSheetWithJsonp(sheetName) {
  return new Promise((resolve, reject) => {
    const callbackName = `sheetCallback_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement('script');
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Timeout while loading sheet'));
    }, 12000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = data => {
      cleanup();
      if (!data || data.status === 'error') {
        reject(new Error(data?.errors?.[0]?.detailed_message || 'Sheet error'));
        return;
      }
      resolve(data.table);
    };

    const url = new URL(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq`);
    url.searchParams.set('sheet', sheetName);
    url.searchParams.set('headers', '1');
    url.searchParams.set('tq', 'select *');
    url.searchParams.set('tqx', `responseHandler:${callbackName}`);

    script.onerror = () => {
      cleanup();
      reject(new Error('Could not load Google Sheet script'));
    };

    script.src = url.toString();
    document.body.appendChild(script);
  });
}

function tableToItems(table, isEvent = false) {
  if (!table || !table.cols || !table.rows) return [];

  const headers = table.cols.map(col => normalize(col.label));
  const titleIndex = headers.indexOf('заглавие');
  const linkIndex = headers.indexOf('линк');
  const visibleIndex = headers.indexOf('видим');
  const dateIndex = headers.indexOf('дата');

  if (titleIndex === -1 || linkIndex === -1) return [];

  return table.rows.map(row => {
    const cells = row.c || [];
    const get = index => {
      if (index === -1 || !cells[index]) return '';
      return cells[index].f || cells[index].v || '';
    };

    return {
      title: get(titleIndex),
      link: get(linkIndex),
      visible: visibleIndex === -1 ? true : isVisible(get(visibleIndex)),
      date: dateIndex === -1 ? '' : get(dateIndex),
      isEvent,
    };
  }).filter(item => item.title && item.link && item.visible);
}

function tableToLanguageItems(table) {
  if (!table || !table.cols || !table.rows) return [];

  const headers = table.cols.map(col => normalize(col.label));
  const contentIndex = headers.indexOf('съдържание');

  if (contentIndex === -1) return [];

  return table.rows.map(row => {
    const cells = row.c || [];
    if (!cells[contentIndex]) return '';
    return cells[contentIndex].f || cells[contentIndex].v || '';
  });
}

function loadBanner(now = new Date()) {
  const banner = document.getElementById('promo-banner');
  if (!banner) return;

  // Use the date in Bulgaria, even when the visitor is abroad.
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Sofia', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const value = type => Number(parts.find(part => part.type === type).value);
  const monday = new Date(Date.UTC(value('year'), value('month') - 1, value('day')));
  monday.setUTCDate(monday.getUTCDate() + (8 - monday.getUTCDay()) % 7);

  // Holiday break: skip December 21 and 28, then resume on January 4, 2027.
  const holidayStart = Date.UTC(2026, 11, 21);
  const holidayEnd = Date.UTC(2027, 0, 4);
  if (monday.getTime() >= holidayStart && monday.getTime() < holidayEnd) {
    monday.setTime(holidayEnd);
  }

  const month = new Intl.DateTimeFormat('bg-BG', {
    timeZone: 'UTC', month: 'long',
  }).format(monday).toLocaleUpperCase('bg-BG');
  const date = `${String(monday.getUTCDate()).padStart(2, '0')} ${month}`;
  banner.textContent = `${date} София, ул. Брегалница 53, 19:00-21:00`;
}

async function loadSheet(section) {
  const names = [section.sheet, section.fallbackSheet].filter(Boolean);
  let lastError;

  for (const name of names) {
    try {
      const table = await loadSheetWithJsonp(name);
      return tableToItems(table, section.id === 'events');
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError;
}

async function copyText(button, link) {
  const originalHTML = button.innerHTML;

  try {
    await navigator.clipboard.writeText(link);

    button.classList.add('copied');
    button.textContent = 'Копирано!';

    setTimeout(() => {
      button.classList.remove('copied');
      button.innerHTML = originalHTML;
    }, 1400);
  } catch (err) {
    button.textContent = 'Грешка';

    setTimeout(() => {
      button.innerHTML = originalHTML;
    }, 1400);
  }
}

function setupCopyButtons() {
  document.querySelectorAll('.copy-button[data-link]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();

      const link = button.dataset.link;
      copyText(button, link);
    });
  });
}

function filterSection(input) {
  const id = input.dataset.search;
  const query = normalize(input.value);
  const cards = document.querySelectorAll(`#list-${id} .card`);
  let matches = 0;

  cards.forEach(card => {
    const title = card.querySelector('.card-title').textContent;
    const visible = normalize(title).includes(query);
    card.hidden = !visible;
    if (visible) matches++;
  });

  document.getElementById(`count-${id}`).textContent = query
    ? `${matches} от ${cards.length}`
    : `${cards.length} материала`;
  document.getElementById(`search-empty-${id}`).hidden = !query || matches > 0 || !cards.length;
}

function setupSearch() {
  document.querySelectorAll('[data-search]').forEach(input => {
    const count = document.getElementById(`count-${input.dataset.search}`);
    count.setAttribute('role', 'status');
    count.setAttribute('aria-atomic', 'true');
    input.addEventListener('input', () => filterSection(input));
  });
}

function render(section, items) {
  const list = document.getElementById(`list-${section.id}`);
  const count = document.getElementById(`count-${section.id}`);
  count.textContent = `${items.length} материала`;

  if (!items.length) {
    list.innerHTML = `<div class="empty">Все още няма добавени материали в този раздел.</div>`;
    return;
  }

  list.innerHTML = items.map(item => `
    <a class="card" href="${escapeHTML(item.link)}" target="_blank" rel="noopener noreferrer">
      <div>
        <p class="card-title">${section.icon} ${escapeHTML(item.title)}</p>
        <p class="card-meta">${item.date ? escapeHTML(item.date) + ' · ' : ''}Натисни, за да отвориш</p>
      </div>

      <button
        class="copy-button"
        type="button"
        aria-label="Копирай линка"
        title="Копирай линка"
        data-link="${escapeHTML(item.link)}"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="9" y="9" width="11" height="11" rx="3" stroke="currentColor" stroke-width="2"/>
          <rect x="4" y="4" width="11" height="11" rx="3" stroke="currentColor" stroke-width="2"/>
        </svg>
      </button>
    </a>
  `).join('');

  setupCopyButtons();
  const search = document.querySelector(`[data-search="${section.id}"]`);
  if (search) {
    search.disabled = false;
    filterSection(search);
  }
}

function renderError(section, err) {
  const list = document.getElementById(`list-${section.id}`);
  const count = document.getElementById(`count-${section.id}`);
  count.textContent = '';
  list.innerHTML = `<div class="error">Не мога да заредя този таб. Провери името на таба и дали таблицата е споделена за преглед.</div>`;
  console.error(section.sheet, err);
}

function renderLanguages() {
  const list = document.getElementById('list-languages');
  const count = document.getElementById('count-languages');

  count.textContent = `${LANGUAGES.length} езика`;
  list.innerHTML = LANGUAGES.map((language, index) => {
    const content = getLanguageContent(index);

    return `
      <div class="language-card">
        <span class="language-name">${escapeHTML(language.name)}</span>
        <button
          class="copy-button language-copy-button"
          type="button"
          data-language="${language.id}"
          aria-label="Копирай цялото съдържание за ${escapeHTML(language.name)}"
          title="Копирай цялото съдържание"
          ${content ? '' : 'disabled'}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="3" stroke="currentColor" stroke-width="2"/>
            <rect x="4" y="4" width="11" height="11" rx="3" stroke="currentColor" stroke-width="2"/>
          </svg>
        </button>
      </div>
    `;
  }).join('');

  list.querySelectorAll('.language-copy-button').forEach(button => {
    button.addEventListener('click', () => copyLanguageContent(button));
  });
}

function getLanguageContent(languageIndex) {
  return languageContents[languageIndex] || '';
}

async function copyLanguageContent(button) {
  const languageIndex = LANGUAGES.findIndex(item => item.id === button.dataset.language);
  const content = languageIndex === -1 ? '' : getLanguageContent(languageIndex);
  if (!content) return;
  const originalHTML = button.innerHTML;

  try {
    await navigator.clipboard.writeText(content);
    button.textContent = 'Копирано!';
    button.classList.add('copied');

    setTimeout(() => {
      button.innerHTML = originalHTML;
      button.classList.remove('copied');
    }, 1400);
  } catch (err) {
    button.textContent = 'Грешка';
    setTimeout(() => {
      button.innerHTML = originalHTML;
    }, 1400);
  }
}

async function loadLanguages() {
  try {
    const table = await loadSheetWithJsonp(LANGUAGES_SHEET);
    languageContents = tableToLanguageItems(table);
  } catch (err) {
    languageContents = [];
    console.info('Езиковите категории са готови; табът „Езици“ още не е наличен.');
  }

  renderLanguages();
}

function setupTabs() {
  const tabs = document.querySelectorAll('.tab');
  const sections = document.querySelectorAll('.content-section');

  function showSectionFromUrl() {
    const requested = window.location.hash.slice(1);
    const target = Array.from(tabs).some(tab => tab.dataset.section === requested)
      ? requested
      : 'events';

    tabs.forEach(tab => {
      const active = tab.dataset.section === target;
      tab.classList.toggle('active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    sections.forEach(section => section.classList.toggle('active', section.id === target));
  }

  tabs.forEach(button => {
    button.addEventListener('click', () => {
      const target = button.dataset.section;
      if (window.location.hash !== `#${target}`) {
        // Update the address without jumping down to the section's anchor.
        window.history.pushState(null, '', `#${target}`);
      }
      showSectionFromUrl();
    });
  });

  window.addEventListener('popstate', showSectionFromUrl);
  window.addEventListener('hashchange', showSectionFromUrl);
  showSectionFromUrl();
}

async function init() {
  setupTabs();
  setupSearch();
  loadBanner();
  setInterval(loadBanner, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadBanner();
  });
  await loadLanguages();

  for (const section of SECTIONS) {
    try {
      const items = await loadSheet(section);
      render(section, items);
    } catch (err) {
      renderError(section, err);
    }
  }
}

init();
