<script lang="ts">
  import { onMount } from 'svelte';

  interface Meta {
    baseUrl: string;
    defaultLocale: string;
    locales: string[];
  }

  interface Day {
    date: string;
    title: string;
    allTitles?: string[];
    rank: string;
    fasting: string;
    fastingLabel: string;
    iconSlug: string;
    category?: string;
    note?: string;
    imageUrl?: string;
    iconPageUrl?: string;
    sourceUrl?: string;
    iconUrl: string;
  }

  let meta = $state<Meta | null>(null);
  let days = $state<Day[]>([]);
  let currentLocale = $state<string>('ro');
  let selectedDate = $state<string>('');
  let isMajorFeed = $state<boolean>(false);
  let copied = $state<boolean>(false);

  // Load meta
  onMount(async () => {
    try {
      const res = await fetch('./data/meta.json');
      meta = await res.json();
      currentLocale = meta?.defaultLocale || 'ro';
    } catch {
      meta = { baseUrl: '', defaultLocale: 'ro', locales: ['ro'] };
      currentLocale = 'ro';
    }
  });

  // Load days when locale changes
  $effect(() => {
    if (!currentLocale) return;
    fetch(`./data/${currentLocale}.json`)
      .then(res => res.json())
      .then(data => {
        days = data;
        initDate();
      })
      .catch(() => {
        days = [];
      });
  });

  function initDate() {
    const hash = window.location.hash.replace('#', '');
    if (hash && /^\d{4}-\d{2}-\d{2}$/.test(hash) && days.some(d => d.date === hash)) {
      selectedDate = hash;
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    if (days.some(d => d.date === today)) {
      selectedDate = today;
    } else if (days.length > 0) {
      selectedDate = days[0].date;
    }
  }

  onMount(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash && /^\d{4}-\d{2}-\d{2}$/.test(hash) && days.some(d => d.date === hash)) {
        selectedDate = hash;
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  });

  function changeDate(delta: number) {
    const idx = days.findIndex(d => d.date === selectedDate);
    if (idx !== -1) {
      const newIdx = Math.max(0, Math.min(days.length - 1, idx + delta));
      selectedDate = days[newIdx].date;
      window.location.hash = selectedDate;
    }
  }

  function handleDateInput(e: Event) {
    const val = (e.target as HTMLInputElement).value;
    if (val && days.some(d => d.date === val)) {
      selectedDate = val;
      window.location.hash = selectedDate;
    }
  }

  const currentDay = $derived(days.find(d => d.date === selectedDate) || days[0]);

  function formatDisplayDate(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      const formatter = new Intl.DateTimeFormat(currentLocale === 'ro' ? 'ro-RO' : 'en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      return formatter.format(date);
    } catch {
      return dateStr;
    }
  }

  function getRankBadge(rank: string): { html: string; class: string } {
    if (rank === 'red-cross') return { html: '<span class="cross-glyph cross-red" title="Sărbătoare mare">✚</span>', class: 'badge red' };
    if (rank === 'black-cross') return { html: '<span class="cross-glyph cross-black" title="Sărbătoare">†</span>', class: 'badge black' };
    return { html: '', class: '' };
  }

  function getFastingLabel(fasting: string): string {
    switch (fasting) {
      case 'strict': return '🌿 Zi de post';
      case 'fish': return '🐟 Dezlegare la pește';
      case 'oil-wine': return '🍷 Dezlegare la ulei și vin';
      case 'dairy': return '🧀 Dezlegare la ouă, lapte și brânză';
      case 'fast-free': return '✨ Harți';
      default: return '';
    }
  }

  function getFastingIcon(fasting: string): string {
    switch (fasting) {
      case 'strict': return '🌿';
      case 'fish': return '🐟';
      case 'oil-wine': return '🍷';
      case 'dairy': return '🧀';
      case 'fast-free': return '✨';
      default: return '';
    }
  }

  const icsFilename = $derived(isMajorFeed ? `${currentLocale}-major.ics` : `${currentLocale}.ics`);
  const webcalUrl = $derived(`webcal://${meta?.baseUrl ? new URL(meta.baseUrl).host + new URL(meta.baseUrl).pathname : ''}/feeds/${icsFilename}`);
  const gcalUrl = $derived(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent((meta?.baseUrl || '') + '/feeds/' + icsFilename)}`);
  const icsDownloadUrl = $derived(`./feeds/${icsFilename}`);

  function copyIcsLink() {
    const fullUrl = (meta?.baseUrl || window.location.origin) + '/feeds/' + icsFilename;
    navigator.clipboard.writeText(fullUrl).then(() => {
      copied = true;
      setTimeout(() => copied = false, 2000);
    });
  }

  const upcomingFeasts = $derived(() => {
    if (!selectedDate || days.length === 0) return [];
    const idx = days.findIndex(d => d.date === selectedDate);
    const sliceDays = idx !== -1 ? days.slice(idx + 1) : days;
    return sliceDays
      .filter(d => d.rank === 'red-cross' || d.rank === 'black-cross')
      .slice(0, 8);
  });

  const yearsList = $derived(() => {
    if (!days.length) return [new Date().getFullYear()];
    const years = new Set(days.map(d => d.date.split('-')[0]));
    return Array.from(years).sort();
  });
</script>

<main class="container">
  <header class="header">
    <div class="title-row">
      <h1>✝️ Calendar Ortodox</h1>
      {#if meta && meta.locales.length > 1}
        <select bind:value={currentLocale} class="locale-select">
          {#each meta.locales as loc}
            <option value={loc}>{loc.toUpperCase()}</option>
          {/each}
        </select>
      {/if}
    </div>
  </header>

  {#if currentDay}
    <section class="card saint-card">
      <div class="saint-header">
        <img 
          src={currentDay.iconUrl} 
          alt={currentDay.title} 
          class="saint-icon" 
          onerror={(e) => {(e.target as HTMLImageElement).src = './icons/default.svg';}}
        />
        <div class="date-controls">
          <div class="formatted-date">{formatDisplayDate(selectedDate)}</div>
          <div class="nav-buttons">
            <button onclick={() => changeDate(-1)}>‹ Ieri</button>
            <button onclick={() => { selectedDate = new Date().toISOString().split('T')[0]; window.location.hash = selectedDate; }}>Azi</button>
            <button onclick={() => changeDate(1)}>Mâine ›</button>
            <input type="date" value={selectedDate} onchange={handleDateInput} class="date-picker" />
          </div>
        </div>
      </div>

      {#if getRankBadge(currentDay.rank).html || getFastingLabel(currentDay.fasting)}
      <div class="badges">
        {#if currentDay.rank === 'red-cross'}
          <span class="badge red"><span class="cross-glyph cross-red" title="Sărbătoare mare">✚</span></span>
        {:else if currentDay.rank === 'black-cross'}
          <span class="badge black"><span class="cross-glyph cross-black" title="Sărbătoare">†</span></span>
        {/if}
        {#if getFastingLabel(currentDay.fasting)}
          <span class="badge fasting">{getFastingLabel(currentDay.fasting)}</span>
        {/if}
      </div>
      {/if}

      <div class="saint-details">
        <h2>{currentDay.title}</h2>
        {#if currentDay.allTitles && currentDay.allTitles.length > 1}
          <p class="sub-titles">{currentDay.allTitles.join(' • ')}</p>
        {/if}
        {#if currentDay.note}
          <p class="note">{currentDay.note}</p>
        {/if}

        <div class="external-links">
          {#if currentDay.iconPageUrl}
            <a href={currentDay.iconPageUrl} target="_blank" rel="noopener">Icoană (icoanepangar.ro) →</a>
          {/if}
          {#if currentDay.sourceUrl}
            <a href={currentDay.sourceUrl} target="_blank" rel="noopener">Sinaxar (patriarhia.ro) →</a>
          {/if}
        </div>
      </div>
    </section>
  {/if}

  <section class="card subscribe-card">
    <h3>📅 Abonează-te și Sincronizează</h3>
    
    <div class="feed-toggle">
      <label>
        <input type="radio" bind:group={isMajorFeed} value={false} />
        Toate zilele (sfinți + posturi)
      </label>
      <label>
        <input type="radio" bind:group={isMajorFeed} value={true} />
        ✚ Doar sărbători mari
      </label>
    </div>

    <div class="action-buttons">
      <a href={webcalUrl} class="btn primary">Abonează-te (iPhone / Mac)</a>
      <a href={gcalUrl} target="_blank" rel="noopener" class="btn secondary">Android / Google Calendar</a>
      <button onclick={copyIcsLink} class="btn outline">{copied ? 'Copiat! ✓' : 'Copiază link .ics'}</button>
      <a href={icsDownloadUrl} download class="btn outline">Descarcă .ics (general)</a>
    </div>

    <div class="per-year-downloads">
      <span>Ani individuali:</span>
      {#each yearsList() as yr}
        <a href="./feeds/{currentLocale}-{yr}.ics" download>{yr}</a>
      {/each}
    </div>

    <div class="qr-container">
      <div class="qr-box">
        <img src="./qr/{currentLocale}-{isMajorFeed ? 'major-' : ''}ios.svg" alt="QR iOS" />
        <span>Scanează pe iPhone / Mac</span>
      </div>
      <div class="qr-box">
        <img src="./qr/{currentLocale}-{isMajorFeed ? 'major-' : ''}android.svg" alt="QR Android" />
        <span>Scanează pe Android</span>
      </div>
    </div>

    <div class="emoji-legend">
      <span><span class="cross-red">✚</span> Sărbătoare mare</span>
      <span><span class="cross-black">†</span> Sărbătoare</span>
      <span>🌿 Post</span>
      <span>🐟 Pește</span>
      <span>🍷 Ulei și vin</span>
      <span>🧀 Brânză/ouă</span>
      <span>✨ Harți</span>
    </div>
  </section>

  <section class="card upcoming-card">
    <h3>Sărbători Majore Următoare</h3>
    <ul class="upcoming-list">
      {#each upcomingFeasts() as feast}
        <li>
          <button onclick={() => { selectedDate = feast.date; window.location.hash = selectedDate; window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <span class="feast-date">{feast.date}</span>
            <span class="feast-badge">{#if feast.rank === 'red-cross'}<span class="cross-red">✚</span>{:else}<span class="cross-black">†</span>{/if}</span>
            <span class="feast-title">{feast.title}</span>
            {#if getFastingIcon(feast.fasting)}<span class="feast-fasting">{getFastingIcon(feast.fasting)}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  </section>
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    background-color: #faf6f0;
    color: #2c2c2c;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  .container {
    max-width: 800px;
    margin: 0 auto;
    padding: 1rem;
  }

  .header {
    margin-bottom: 1.5rem;
  }

  .title-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  h1 {
    font-size: 1.75rem;
    color: #6b1d2a;
    margin: 0;
  }

  .locale-select {
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    border: 1px solid #c59b27;
    background: #fff;
    font-weight: bold;
    color: #6b1d2a;
  }

  .card {
    background: #ffffff;
    border-radius: 12px;
    padding: 1.5rem;
    margin-bottom: 1.5rem;
    box-shadow: 0 2px 8px rgba(107, 29, 42, 0.08);
    border: 1px solid rgba(197, 155, 39, 0.2);
  }

  .saint-header {
    display: flex;
    gap: 1.25rem;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .saint-icon {
    width: 96px;
    height: 120px;
    object-fit: cover;
    border-radius: 8px;
    border: 2px solid #c59b27;
    background: #fdfbf7;
  }

  .date-controls {
    flex: 1;
    min-width: 250px;
  }

  .formatted-date {
    font-size: 1.15rem;
    font-weight: 600;
    color: #6b1d2a;
    margin-bottom: 0.75rem;
  }

  .nav-buttons {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    align-items: center;
  }

  .nav-buttons button, .date-picker {
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    border: 1px solid #c59b27;
    background: #faf6f0;
    color: #2c2c2c;
    font-size: 0.9rem;
    cursor: pointer;
    font-weight: 500;
  }

  .nav-buttons button:hover {
    background: #f0e6d6;
  }

  .badges {
    display: flex;
    gap: 0.5rem;
    margin-top: 1rem;
    flex-wrap: wrap;
  }

  .badge {
    padding: 0.25rem 0.75rem;
    border-radius: 20px;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .cross-glyph.cross-red {
    color: #c81e1e;
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1;
  }

  .cross-glyph.cross-black {
    color: #1f1f1f;
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1;
  }

  .badge.black {
    background: #eceff1;
    color: #37474f;
    border: 1px solid #cfd8dc;
  }

  .badge.fasting {
    background: #e8f5e9;
    color: #2e7d32;
    border: 1px solid #c8e6c9;
  }

  .saint-details h2 {
    margin: 1rem 0 0.5rem 0;
    font-size: 1.4rem;
    color: #2c2c2c;
  }

  .sub-titles {
    font-size: 0.95rem;
    color: #666;
    margin: 0 0 0.5rem 0;
  }

  .note {
    font-size: 0.95rem;
    color: #444;
    line-height: 1.4;
  }

  .external-links {
    margin-top: 1rem;
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .external-links a {
    color: #6b1d2a;
    text-decoration: none;
    font-size: 0.9rem;
    font-weight: 500;
  }

  .external-links a:hover {
    text-decoration: underline;
  }

  .feed-toggle {
    display: flex;
    gap: 1.5rem;
    margin-bottom: 1rem;
    font-weight: 500;
    font-size: 0.95rem;
  }

  .action-buttons {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .btn {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-size: 0.9rem;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    border: 1px solid transparent;
  }

  .btn.primary {
    background: #6b1d2a;
    color: #fff;
  }

  .btn.secondary {
    background: #c59b27;
    color: #fff;
  }

  .btn.outline {
    background: transparent;
    border-color: #c59b27;
    color: #6b1d2a;
  }

  .per-year-downloads {
    font-size: 0.85rem;
    color: #666;
    margin-bottom: 1rem;
    display: flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
  }

  .per-year-downloads a {
    color: #6b1d2a;
    text-decoration: underline;
  }

  .qr-container {
    display: flex;
    gap: 2rem;
    justify-content: center;
    margin: 1.5rem 0;
    flex-wrap: wrap;
  }

  .qr-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    font-size: 0.85rem;
    color: #555;
  }

  .qr-box img {
    width: 120px;
    height: 120px;
    margin-bottom: 0.5rem;
    border: 1px solid #ddd;
    border-radius: 4px;
  }

  .emoji-legend {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    font-size: 0.8rem;
    color: #666;
    border-top: 1px solid #eee;
    padding-top: 1rem;
  }

  .upcoming-card h3 {
    margin-top: 0;
    color: #6b1d2a;
  }

  .upcoming-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .upcoming-list button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    background: #faf6f0;
    border: 1px solid #eee;
    padding: 0.5rem 0.75rem;
    border-radius: 6px;
    cursor: pointer;
    text-align: left;
    font-size: 0.9rem;
  }

  .upcoming-list button:hover {
    background: #f0e6d6;
    border-color: #c59b27;
  }

  .feast-date {
    font-weight: 600;
    color: #6b1d2a;
    min-width: 85px;
  }

  .feast-title {
    flex: 1;
    color: #2c2c2c;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .feast-fasting {
    font-size: 0.85rem;
    color: #666;
  }
</style>
