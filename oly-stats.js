(() => {
  const page = location.pathname.replace(/\/(index\.html)?$/, '');
  if (!['/info', '/viktorvasilev'].includes(page) || !['oly.bg','www.oly.bg'].includes(location.hostname)) return;
  const key = 'oly-analytics-choice';
  let choice;
  try { choice = localStorage.getItem(key); } catch { return; }
  let visitor;
  let viewed = false;
  function track(event, extra = {}) {
    if (!visitor || localStorage.getItem(key) !== visitor) return;
    const properties = {
      $current_url: location.origin + page, $pathname: page, $host: location.hostname,
      $process_person_profile: false, $screen_width: screen.width, ...extra
    };
    fetch('https://eu.i.posthog.com/i/v0/e/', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      body: JSON.stringify({api_key: 'phc_t6Rr5oD6e3NpLxHBPGRUD6awJ5jtBc8TqauPDLemNnJn', distinct_id: visitor, event, properties, timestamp: new Date().toISOString()})
    }).catch(() => {});
  }

  if (page === '/info' && localStorage.getItem('oly-info-registered')) return;
  const panel = document.createElement('div');
  panel.style.cssText = 'background:#10372e;color:#fff;padding:12px 16px;font:14px/1.4 system-ui;text-align:center;border-radius:12px;margin:10px auto;max-width:560px';
  panel.innerHTML = 'С твое съгласие PostHog отчита посещения, кликове и гледане на видеа чрез случаен идентификатор в браузъра. <a style="color:#ffda92" href="https://posthog.com/privacy" target="_blank" rel="noreferrer">Поверителност</a><br><button type="button">Приемам</button><button type="button">Отказвам</button>';
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.textContent = 'Настройки за статистика';
  settings.style.cssText = 'display:block;width:auto;margin:8px auto;padding:10px;min-height:0;background:transparent;color:#bfd2c9;font:13px system-ui;text-decoration:underline;border:0;cursor:pointer';
  const container = page === '/info' ? document.querySelector('form') : document.body;
  panel.id = "oly-statistics";
  panel.hidden = true;
  settings.setAttribute("aria-controls", panel.id);
  settings.setAttribute("aria-expanded", "false");
  container.append(settings, panel);
  settings.onclick = () => {
    panel.hidden = !panel.hidden;
    settings.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) panel.scrollIntoView({block:"nearest"});
  };
  function apply(value) {
    visitor = value && value !== 'no' ? value : null;
    if (visitor && !viewed) {
      viewed = true;
      track('$pageview');
    }
  }
  panel.querySelectorAll('button').forEach((btn, i) => {
    btn.style.cssText = 'width:auto;min-height:44px;margin:8px 4px 0;padding:8px 16px;display:inline-block;background:#ffda92;color:#08251d;border:0;border-radius:8px;cursor:pointer;font:600 14px system-ui';
    btn.onclick = () => {
      const value = i ? 'no' : visitor || crypto.randomUUID();
      localStorage.setItem(key, value);
      apply(value);
      settings.click();
      settings.focus();
    };
  });
  apply(choice);
  if (page === '/info') {
    container.addEventListener('input', () => track('signup_started'), {once:true});
    container.addEventListener('submit', () => track('signup_attempted'));
    window.addEventListener('oly:registered', () => track('signup_confirmed'));
    return;
  }
  const milestones = [25, 50, 75, 90];
  window.addEventListener('scroll', () => {
    if (!visitor || !milestones.length) return;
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
