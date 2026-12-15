(() => {
  const page = location.pathname.replace(/\/(index\.html)?$/, '');
  if (!['/info', '/viktorvasilev'].includes(page) || !['oly.bg','www.oly.bg'].includes(location.hostname)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  let visitor;
  try {
    const choice = localStorage.getItem('oly-analytics-choice');
    if (choice === 'no') return;
    if (page === '/info' && localStorage.getItem('oly-info-registered')) return;
    // Earlier opt-ins already have a browser UUID. Keep it separate from the choice.
    const key = 'oly-visitor-id';
    const existing = localStorage.getItem(key) || choice;
    if (/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(existing)) {
      visitor = existing;
    } else {
      visitor = crypto.randomUUID();
      localStorage.setItem(key, visitor);
    }
  } catch { return; }
  function track(event, extra = {}) {
    const properties = {
      $current_url: location.origin + page, $pathname: page, $host: location.hostname,
      $process_person_profile: false, $geoip_disable: true, ...extra
    };
    fetch('https://eu.i.posthog.com/i/v0/e/', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      body: JSON.stringify({api_key: 'phc_t6Rr5oD6e3NpLxHBPGRUD6awJ5jtBc8TqauPDLemNnJn', distinct_id: visitor, event, properties, timestamp: new Date().toISOString()})
    }).catch(() => {});
  }

  track('$pageview');
  const container = document.querySelector('form');
  if (page === '/info') {
    container.addEventListener('input', () => track('signup_started'), {once:true});
    container.addEventListener('submit', () => track('signup_attempted'));
    window.addEventListener('oly:registered', () => track('signup_confirmed'));
    return;
  }
  const milestones = [25, 50, 75, 90];
  window.addEventListener('scroll', () => {
    if (!milestones.length) return;
    const depth = 100 * (window.scrollY + innerHeight) / document.documentElement.scrollHeight;
    while (milestones.length && depth >= milestones[0]) {
      track('scroll_depth', {percent: milestones.shift()});
    }
  }, {passive:true});
  const controls = {
    '[data-open-order]':'order_open', '.quiz-next':'quiz_next', '.quiz-back':'quiz_back',
    '[data-company-next]':'banner_next', '[data-company-prev]':'banner_previous',
    '[data-company-dot]':'banner_select', '.order-submit':'order_submit', '.quiz-actions [type=submit]':'quiz_submit'
  };
  document.addEventListener('click', e => {
    for (const [selector, control] of Object.entries(controls)) {
      if (e.target.closest(selector)) { track('control_clicked', {control}); break; }
    }
  });
  document.querySelectorAll('mux-player').forEach(player => {
    const video = player.getAttribute('metadata-video-title');
    player.addEventListener('playing', () => track('video_started', {video}), {once:true});
    player.addEventListener('ended', () => track('video_ended', {video}), {once:true});
  });
})();
