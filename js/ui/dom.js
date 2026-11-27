export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

export const REDUCED = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
export const wait = ms => new Promise(r => setTimeout(r, REDUCED.matches ? Math.min(ms, 20) : ms));

export const fmtDateTime = t => new Date(t).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const fmtDate = t => new Date(t).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
export const fmtShort = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  if (m < 43200) return `${Math.round(m / 1440)} d ago`;
  return fmtDate(t);
};
export const initials = n => esc(String(n).split(' ').map(x => x[0]).slice(0, 2).join(''));
export const toLocalInput = t => {
  const d = new Date(t - new Date(t).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};
export const peso = n => `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const fmtDay = d => new Date(`${d}T00:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
export const fmtTime = t => new Date(`2000-01-01T${t}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const pageHead = (title, subtitle, actions = '') =>
  `<div class="page-head"><div><h2>${title}</h2><p>${subtitle}</p></div><div class="head-actions">${actions}</div></div>`;

const emptyArt = `<svg class="art" viewBox="0 0 96 80" fill="none" aria-hidden="true"><rect x="22" y="8" width="52" height="64" rx="6" fill="#fff" stroke="#c3ced8" stroke-width="2"/><rect x="34" y="4" width="28" height="10" rx="3" fill="#e2f3f1" stroke="#0e8c82" stroke-width="2"/><path d="M33 34h30M33 44h30M33 54h18" stroke="#d3dce5" stroke-width="3" stroke-linecap="round"/><circle cx="68" cy="56" r="13" fill="#e2f3f1" stroke="#0e8c82" stroke-width="2"/><path d="m64 56 3 3 6-7" stroke="#0e8c82" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const empty = (title, text, action = '') => `<div class="empty">${emptyArt}<b>${title}</b><span>${text}</span>${action}</div>`;
export const statusBadge = s => `<span class="badge status ${esc(s)}"><i></i>${esc(s.replace('-', ' '))}</span>`;

export function toast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check-circle')}<span>${esc(message)}</span>`;
  const root = $('#toastRoot');
  root.append(el);
  while (root.children.length > 3) root.firstChild.remove();
  const dismiss = () => {
    if (el.classList.contains('out')) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), REDUCED.matches ? 0 : 220);
  };
  el.addEventListener('click', dismiss);
  setTimeout(dismiss, type === 'error' ? 5200 : 3600);
}

let lastFocus = null;
let modalResolve = null;

export function openModal(html, { size = '', onMount } = {}) {
  lastFocus = document.activeElement;
  $('#modalRoot').innerHTML = `<div class="modal-backdrop"><div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modalTitle">${html}</div></div>`;
  const backdrop = $('.modal-backdrop');
  backdrop.addEventListener('mousedown', e => {
    if (e.target === backdrop) closeModal();
  });
  $$('[data-close]', backdrop).forEach(x => x.addEventListener('click', closeModal));
  onMount?.(backdrop);
  $('input:not([readonly]):not([type=hidden]),select,textarea,.btn:last-child', backdrop)?.focus();
}

export function closeModal() {
  const backdrop = $('.modal-backdrop');
  if (!backdrop || backdrop.classList.contains('closing')) return;
  modalResolve?.(false);
  modalResolve = null;
  backdrop.classList.add('closing');
  setTimeout(() => {
    $('#modalRoot').innerHTML = '';
    lastFocus?.focus?.();
  }, REDUCED.matches ? 0 : 160);
}
export const isModalOpen = () => !!$('.modal-backdrop');

document.addEventListener('keydown', e => {
  const backdrop = $('.modal-backdrop');
  if (e.key === 'Escape' && backdrop) closeModal();
  if (e.key === 'Tab' && backdrop) {
    const f = $$('input,select,textarea,button', backdrop).filter(x => !x.disabled && !x.readOnly && x.type !== 'hidden');
    if (!f.length) return;
    const first = f[0];
    const last = f.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

export function confirmModal({ title, body, confirmText = 'Confirm', danger = false }) {
  return new Promise(resolve => {
    openModal(
      `<div class="modal-head"><h3 id="modalTitle">${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
       <div class="modal-body"><p>${body}</p></div>
       <div class="modal-foot"><button type="button" class="btn secondary" data-close>Cancel</button><button type="button" class="btn ${danger ? 'danger' : ''}" data-ok>${esc(confirmText)}</button></div>`,
      {
        size: 'sm',
        onMount: backdrop => {
          modalResolve = resolve;
          $('[data-ok]', backdrop).addEventListener('click', () => {
            modalResolve = null;
            resolve(true);
            closeModal();
          });
        },
      },
    );
  });
}

export const fieldError = name => `<small class="field-error" data-err="${name}"></small>`;

export const selectHtml = (name, options, current, id = '') =>
  `<select name="${name}" ${id ? `id="${id}"` : ''} class="field">${options
    .map(o => {
      const [value, label] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(value)}" ${String(current) === String(value) ? 'selected' : ''}>${esc(label)}</option>`;
    })
    .join('')}</select>`;

export function bindForm(form, submit) {
  const setError = (name, message) => {
    const el = $(`[data-err="${name}"]`, form);
    if (el) el.textContent = message || '';
    form.elements[name]?.classList?.toggle('invalid', !!message);
  };
  const banner = $('.form-error-banner', form);
  const clearAll = () => {
    $$('[data-err]', form).forEach(el => setError(el.dataset.err, ''));
    if (banner) banner.hidden = true;
  };
  form.addEventListener('input', e => {
    if (e.target.name) setError(e.target.name, '');
    if (banner) banner.hidden = true;
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearAll();
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } catch (err) {
      const fields = err.errors ?? null;
      let shown = false;
      if (fields) {
        for (const [name, msg] of Object.entries(fields)) {
          if ($(`[data-err="${name}"]`, form)) {
            setError(name, msg);
            shown = true;
          }
        }
        if (shown) form.querySelector('.invalid')?.focus();
      }
      if (!shown && banner) {
        banner.textContent = err.message;
        banner.hidden = false;
      }
    }
  });
  return { setError };
}

export const modalShell = (title, body, footer) =>
  `<div class="modal-head"><h3 id="modalTitle">${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
   <div class="modal-body"><div class="form-error-banner" hidden></div>${body}</div>
   <div class="modal-foot">${footer}</div>`;
