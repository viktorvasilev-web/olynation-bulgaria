const form = document.querySelector('form');
const button = form.querySelector('button:not([type])');
const statusMessage = form.querySelector('[role=status]');
const destination = '/viktorvasilev';
const registrationKey = 'oly-info-registered';
const endpoint = 'https://script.google.com/macros/s/AKfycbykZyGaWdLvG5A2b0si3fjSkng9I84b0nLLsWo9jzF0mtU_w8im2MftD7aJNR_4CNShIg/exec';

try {
  if (localStorage.getItem(registrationKey)) location.replace(destination);
} catch { /* Storage may be disabled in private browsing. */ }

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  const data = new URLSearchParams(new FormData(form));
  const phone = data.get('phone').replace(/[\s()-]/g, '');
  if (data.get('phone').trim() && !/^\+?\d{7,15}$/.test(phone)) {
    statusMessage.textContent = 'Провери телефона или остави полето празно.';
    form.elements.phone.focus();
    return;
  }
  data.set('phone', phone);
  data.set('form', 'info');
  data.set('source', 'https://www.oly.bg/info');
  data.set('partner', 'viktor');
  data.set('interest', 'Партньорство с OlyLife');
  button.disabled = true;
  statusMessage.textContent = 'Изпращане…';
  try {
    const response = await fetch(endpoint, { method: 'POST', body: data, signal: AbortSignal.timeout(30000) });
    const result = await response.json();
    if (!response.ok || result.ok !== true || (result.form !== undefined && result.form !== 'info')) throw new Error();
  } catch {
    statusMessage.textContent = 'Не успяхме да потвърдим регистрацията. Провери данните и опитай отново.';
    button.disabled = false;
    return;
  }
  try {
    localStorage.setItem(registrationKey, '1');
  } catch { /* Continue even if storage is unavailable. */ }
  window.dispatchEvent(new Event("oly:registered"));
  location.replace(destination);
});
button.disabled = false;
