import type { LocaleConfig, CalendarDay } from './types.ts';

export interface SiteBuildInput {
  locales: Array<{
    locale: LocaleConfig;
    years: number[];
    days: CalendarDay[];
    iconUrls: Record<string, string>;
  }>;
  baseUrl: string;
  defaultLocale: string;
}

export function renderIndexHtml(input: SiteBuildInput): string {
  const { locales, baseUrl, defaultLocale } = input;
  const hasMultipleLocales = locales.length > 1;

  // Serialize locales data for client JS consumption
  const clientData = locales.map(item => ({
    code: item.locale.code,
    name: item.locale.nativeName || item.locale.name,
    labels: item.locale.labels,
    years: item.years,
    days: item.days,
    iconUrls: item.iconUrls
  }));

  return `<!DOCTYPE html>
<html lang="${defaultLocale}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Calendar Ortodox</title>
  <style>
    :root {
      --bg-color: #f7f4ec;
      --card-bg: #fffdf9;
      --text-main: #2b2621;
      --text-muted: #6b635b;
      --burgundy: #7a1c22;
      --burgundy-dark: #5c1419;
      --gold: #c59b27;
      --gold-light: #fdf8e6;
      --border-color: #e3dcd1;
      --red-feast: #b31414;
      --black-feast: #2b2621;
      --radius: 12px;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: var(--bg-color);
      color: var(--text-main);
      line-height: 1.5;
      padding: 1rem;
    }
    .container {
      max-width: 680px;
      margin: 0 auto;
      padding-bottom: 3rem;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
      border-bottom: 2px solid var(--border-color);
      padding-bottom: 0.75rem;
    }
    h1 {
      font-size: 1.5rem;
      color: var(--burgundy);
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .locale-select {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      padding: 0.35rem 0.75rem;
      border-radius: 6px;
      font-size: 0.9rem;
      color: var(--text-main);
      cursor: pointer;
    }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      border-radius: var(--radius);
      padding: 1.5rem;
      margin-bottom: 1.5rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.03);
    }
    /* Saint Card */
    #saint-card {
      text-align: center;
    }
    .saint-header {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .saint-avatar {
      width: 96px;
      height: 96px;
      border-radius: 50%;
      object-fit: cover;
      border: 3px solid var(--gold);
      background: var(--gold-light);
    }
    .date-display {
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    .rank-badge {
      display: inline-block;
      font-size: 0.85rem;
      font-weight: 700;
      padding: 0.2rem 0.6rem;
      border-radius: 20px;
      margin-bottom: 0.5rem;
    }
    .rank-red-cross {
      background-color: #fde8e8;
      color: var(--red-feast);
      border: 1px solid #f8b4b4;
    }
    .rank-black-cross {
      background-color: #f3f0ea;
      color: var(--black-feast);
      border: 1px solid var(--border-color);
    }
    .rank-simple {
      background-color: #f0f4f8;
      color: var(--text-muted);
      border: 1px solid #d9e2ec;
    }
    .saint-title {
      font-size: 1.35rem;
      font-weight: 700;
      color: var(--burgundy);
      margin-bottom: 0.5rem;
      line-height: 1.3;
    }
    .all-titles {
      font-size: 0.95rem;
      color: var(--text-muted);
      margin-bottom: 1rem;
      white-space: pre-line;
    }
    .fasting-badge {
      display: inline-block;
      background: var(--gold-light);
      color: #8f6b10;
      border: 1px solid #e6d394;
      padding: 0.25rem 0.75rem;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 1rem;
    }
    .saint-note {
      font-size: 0.9rem;
      color: var(--text-muted);
      font-style: italic;
      margin-bottom: 1.25rem;
      background: #faf8f5;
      padding: 0.75rem;
      border-radius: 8px;
    }
    .nav-buttons {
      display: flex;
      justify-content: center;
      gap: 0.5rem;
    }
    .btn {
      background: var(--burgundy);
      color: white;
      border: none;
      padding: 0.5rem 1rem;
      border-radius: 6px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      transition: background 0.2s;
    }
    .btn:hover {
      background: var(--burgundy-dark);
    }
    .btn-secondary {
      background: var(--card-bg);
      color: var(--burgundy);
      border: 1px solid var(--burgundy);
    }
    .btn-secondary:hover {
      background: #faf2f2;
    }
    /* Subscribe & Download Card */
    h2.section-title {
      font-size: 1.1rem;
      color: var(--burgundy);
      margin-bottom: 1rem;
      font-weight: 700;
    }
    .toggle-group {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1rem;
      background: #eee8dc;
      padding: 4px;
      border-radius: 8px;
    }
    .toggle-btn {
      flex: 1;
      background: transparent;
      border: none;
      padding: 0.4rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-muted);
      border-radius: 6px;
      cursor: pointer;
    }
    .toggle-btn.active {
      background: var(--card-bg);
      color: var(--burgundy);
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .sub-buttons {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      margin-bottom: 1rem;
    }
    .year-links {
      font-size: 0.85rem;
      color: var(--text-muted);
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border-color);
    }
    .year-links a {
      color: var(--burgundy);
      text-decoration: none;
      font-weight: 600;
    }
    .year-links a:hover {
      text-decoration: underline;
    }
    /* Upcoming List */
    .upcoming-list {
      list-style: none;
    }
    .upcoming-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.6rem 0.75rem;
      border-bottom: 1px solid var(--border-color);
      cursor: pointer;
      border-radius: 6px;
      transition: background 0.15s;
    }
    .upcoming-item:last-child { border-bottom: none; }
    .upcoming-item:hover { background: #f3efe6; }
    .upcoming-date {
      font-size: 0.85rem;
      color: var(--text-muted);
      font-weight: 600;
      min-width: 90px;
    }
    .upcoming-title {
      font-size: 0.9rem;
      color: var(--text-main);
      font-weight: 500;
      flex: 1;
      margin: 0 0.75rem;
    }
    .toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%) translateY(100px);
      background: #2b2621;
      color: white;
      padding: 0.5rem 1rem;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      transition: transform 0.3s ease;
      z-index: 1000;
    }
    .toast.show {
      transform: translateX(-50%) translateY(0);
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>Calendar Ortodox</h1>
      ${hasMultipleLocales ? `
        <select id="locale-selector" class="locale-select" aria-label="Select Locale">
          ${locales.map(l => `<option value="${l.locale.code}">${l.locale.nativeName || l.locale.name}</option>`).join('')}
        </select>
      ` : ''}
    </header>

    <!-- Saint Card -->
    <div id="saint-card" class="card">
      <div class="saint-header">
        <img id="saint-img" class="saint-avatar" src="" alt="Saint Icon" />
        <div id="saint-date" class="date-display">--</div>
        <div id="saint-rank-badge" class="rank-badge">--</div>
      </div>
      <div id="saint-title" class="saint-title">--</div>
      <div id="saint-all-titles" class="all-titles" style="display:none;"></div>
      <div id="saint-fasting" class="fasting-badge">--</div>
      <div id="saint-note" class="saint-note" style="display:none;"></div>
      <div class="nav-buttons">
        <button id="btn-yesterday" class="btn btn-secondary">&lt; Ieri</button>
        <button id="btn-today" class="btn">Azi</button>
        <button id="btn-tomorrow" class="btn btn-secondary">Mâine &gt;</button>
      </div>
    </div>

    <!-- Subscribe & Download Card -->
    <div class="card">
      <h2 id="lbl-sub-title" class="section-title">Abonare și Descărcare Calendar</h2>
      <div class="toggle-group">
        <button id="toggle-all" class="toggle-btn active">Toate sărbătorile</button>
        <button id="toggle-major" class="toggle-btn">Doar sărbători cu cruce</button>
      </div>
      <div class="sub-buttons">
        <a id="btn-webcal" href="#" class="btn">📅 Abonează-te (iPhone / Mac)</a>
        <a id="btn-gcal" href="#" class="btn btn-secondary" target="_blank" rel="noopener">🗓️ Google Calendar (Android)</a>
        <button id="btn-copy" class="btn btn-secondary">📋 Copiază link .ics</button>
        <button id="btn-download" class="btn btn-secondary">💾 Descarcă .ics</button>
      </div>
      <div id="year-links" class="year-links">
        <span>Per an:</span>
        <!-- Populated by JS -->
      </div>
    </div>

    <!-- Upcoming Feasts -->
    <div class="card">
      <h2 id="lbl-upcoming-title" class="section-title">Sărbători importante următoare</h2>
      <ul id="upcoming-list" class="upcoming-list">
        <!-- Populated by JS -->
      </ul>
    </div>
  </div>

  <div id="toast" class="toast">Copiat!</div>

  <script>
    const embeddedData = ${JSON.stringify(clientData)};
    const baseUrl = ${JSON.stringify(baseUrl)};

    let currentLocaleCode = embeddedData[0].code;
    let feedMode = 'all'; // 'all' or 'major'
    let currentDateStr = '';

    function getLocalTodayISO() {
      const d = new Date();
      const yr = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, '0');
      const da = String(d.getDate()).padStart(2, '0');
      return \`\${yr}-\${mo}-\${da}\`;
    }

    function getCurrentLocaleData() {
      return embeddedData.find(l => l.code === currentLocaleCode) || embeddedData[0];
    }

    function init() {
      const localeSelector = document.getElementById('locale-selector');
      if (localeSelector) {
        localeSelector.addEventListener('change', (e) => {
          currentLocaleCode = e.target.value;
          updateView();
        });
      }

      document.getElementById('btn-yesterday').addEventListener('click', () => shiftDays(-1));
      document.getElementById('btn-today').addEventListener('click', () => goToDate(getLocalTodayISO()));
      document.getElementById('btn-tomorrow').addEventListener('click', () => shiftDays(1));

      document.getElementById('toggle-all').addEventListener('click', () => setFeedMode('all'));
      document.getElementById('toggle-major').addEventListener('click', () => setFeedMode('major'));

      document.getElementById('btn-copy').addEventListener('click', copyFeedLink);
      document.getElementById('btn-download').addEventListener('click', downloadFeed);

      window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '');
        if (/^\\d{4}-\\d{2}-\\d{2}$/.test(hash)) {
          goToDate(hash, false);
        }
      });

      // Initial date from hash or today
      const initialHash = window.location.hash.replace('#', '');
      if (/^\\d{4}-\\d{2}-\\d{2}$/.test(initialHash)) {
        currentDateStr = initialHash;
      } else {
        currentDateStr = getLocalTodayISO();
      }

      updateView();
    }

    function setFeedMode(mode) {
      feedMode = mode;
      document.getElementById('toggle-all').classList.toggle('active', mode === 'all');
      document.getElementById('toggle-major').classList.toggle('active', mode === 'major');
      updateFeedLinks();
    }

    function updateView() {
      const data = getCurrentLocaleData();
      
      // Ensure current date exists in current locale days, fallback to first available or today
      let dayObj = data.days.find(d => d.date === currentDateStr);
      if (!dayObj && data.days.length > 0) {
        dayObj = data.days[0];
        currentDateStr = dayObj.date;
      }

      if (dayObj) {
        renderSaintCard(dayObj, data);
        renderUpcoming(data);
      }

      updateFeedLinks();
      updateYearLinks(data);
    }

    function renderSaintCard(day, data) {
      const imgEl = document.getElementById('saint-img');
      let iconUrl = day.imageUrl;
      if (!iconUrl && day.iconSlug) {
        iconUrl = data.iconUrls[day.iconSlug] || data.iconUrls['default'] || '';
      }
      imgEl.src = iconUrl || '';
      imgEl.style.display = iconUrl ? 'block' : 'none';

      // Format date nicely
      const [yr, mo, da] = day.date.split('-');
      const dateObj = new Date(Number(yr), Number(mo) - 1, Number(da));
      const formattedDate = dateObj.toLocaleDateString(currentLocaleCode, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      document.getElementById('saint-date').textContent = formattedDate;

      // Rank Badge
      const rankBadge = document.getElementById('saint-rank-badge');
      if (day.rank === 'red-cross') {
        rankBadge.textContent = data.labels.redCross || 'Cruce roșie';
        rankBadge.className = 'rank-badge rank-red-cross';
        rankBadge.style.display = 'inline-block';
      } else if (day.rank === 'black-cross') {
        rankBadge.textContent = data.labels.blackCross || 'Cruce neagră';
        rankBadge.className = 'rank-badge rank-black-cross';
        rankBadge.style.display = 'inline-block';
      } else {
        rankBadge.style.display = 'none';
      }

      document.getElementById('saint-title').textContent = day.title;

      const allTitlesEl = document.getElementById('saint-all-titles');
      if (day.allTitles && day.allTitles.length > 1) {
        allTitlesEl.textContent = day.allTitles.join('\\n');
        allTitlesEl.style.display = 'block';
      } else {
        allTitlesEl.style.display = 'none';
      }

      const fastingEl = document.getElementById('saint-fasting');
      if (day.fastingLabel) {
        fastingEl.textContent = '🍽️ ' + day.fastingLabel;
        fastingEl.style.display = 'inline-block';
      } else {
        fastingEl.style.display = 'none';
      }

      const noteEl = document.getElementById('saint-note');
      if (day.note) {
        noteEl.textContent = day.note;
        noteEl.style.display = 'block';
      } else {
        noteEl.style.display = 'none';
      }
    }

    function renderUpcoming(data) {
      const listEl = document.getElementById('upcoming-list');
      const upcoming = data.days.filter(d => d.date >= currentDateStr && (d.rank === 'red-cross' || d.rank === 'black-cross')).slice(0, 8);
      
      listEl.innerHTML = upcoming.map(d => {
        const [yr, mo, da] = d.date.split('-');
        const dateObj = new Date(Number(yr), Number(mo) - 1, Number(da));
        const dateStrShort = dateObj.toLocaleDateString(currentLocaleCode, { month: 'short', day: 'numeric' });
        const rankColor = d.rank === 'red-cross' ? 'color: var(--red-feast);' : '';
        return \`<li class="upcoming-item" onclick="goToDate('\${d.date}')">
          <span class="upcoming-date">\${dateStrShort}</span>
          <span class="upcoming-title" style="\${rankColor}">\${d.title}</span>
          <span style="font-size: 0.8rem; color: var(--text-muted);">→</span>
        \</li>\`;
      }).join('');
    }

    function updateFeedLinks() {
      const feedFileName = feedMode === 'major' ? \`feeds/\${currentLocaleCode}-major.ics\` : \`feeds/\${currentLocaleCode}.ics\`;
      const origin = window.location.protocol.startsWith('http') ? window.location.origin + window.location.pathname.replace(/\\/[^\\/]*$/, '/') : baseUrl + '/';
      const httpsUrl = new URL(feedFileName, origin).href;
      const webcalUrl = httpsUrl.replace(/^https?:\\/\\//, 'webcal://');

      document.getElementById('btn-webcal').href = webcalUrl;
      document.getElementById('btn-gcal').href = \`https://calendar.google.com/calendar/r?cid=\${encodeURIComponent(webcalUrl)}\`;
    }

    function updateYearLinks(data) {
      const container = document.getElementById('year-links');
      const years = data.years || [];
      const linksHtml = years.map(yr => \`<a href="feeds/\${currentLocaleCode}-\${yr}.ics" download>\${yr}</a>\`).join(' • ');
      container.innerHTML = \`<span>Per an:</span> \${linksHtml}\`;
    }

    function goToDate(dateStr, updateHash = true) {
      currentDateStr = dateStr;
      if (updateHash) {
        window.location.hash = dateStr;
      }
      updateView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function shiftDays(delta) {
      const [yr, mo, da] = currentDateStr.split('-').map(Number);
      const d = new Date(Date.UTC(yr, mo - 1, da + delta));
      goToDate(d.toISOString().slice(0, 10));
    }

    function getActiveFeedHttpsUrl() {
      const feedFileName = feedMode === 'major' ? \`feeds/\${currentLocaleCode}-major.ics\` : \`feeds/\${currentLocaleCode}.ics\`;
      const origin = window.location.protocol.startsWith('http') ? window.location.origin + window.location.pathname.replace(/\\/[^\\/]*$/, '/') : baseUrl + '/';
      return new URL(feedFileName, origin).href;
    }

    function copyFeedLink() {
      const url = getActiveFeedHttpsUrl();
      navigator.clipboard.writeText(url).then(() => {
        showToast('Link copiat!');
      }).catch(() => {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('Link copiat!');
      });
    }

    function downloadFeed() {
      const url = getActiveFeedHttpsUrl();
      const a = document.createElement('a');
      a.href = url;
      a.download = \`\${currentLocaleCode}-\${feedMode}.ics\`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      toast.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2000);
    }

    document.addEventListener('DOMContentLoaded', init);
  </script>
</body>
</html>`;
}
