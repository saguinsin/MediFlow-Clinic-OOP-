import { Clinic, STORAGE_KEY } from '../services/Clinic.js';
import { $, $$, toast, closeModal, isModalOpen, icon } from './dom.js';
import { overviewPage } from './pages/overview.js';
import { patientsPage } from './pages/patients.js';
import { personnelPage } from './pages/personnel.js';
import { appointmentsPage } from './pages/appointments.js';
import { recordsPage } from './pages/records.js';

const PAGES = [
  { id: 'overview', label: 'Overview', icon: 'grid', make: overviewPage },
  { id: 'patients', label: 'Patients', icon: 'users', make: patientsPage },
  { id: 'personnel', label: 'Medical personnel', icon: 'user-check', make: personnelPage },
  { id: 'appointments', label: 'Appointments', icon: 'clock', make: appointmentsPage, badge: true },
  { id: 'records', label: 'Appointment records', icon: 'file', make: recordsPage },
];

export function start() {
  const clinic = new Clinic();
  const content = $('#pageContent');
  let current = { id: 'overview', args: [] };

  const app = {
    clinic,
    newRow: null,
    get route() { return current; },
    navigate,
    rerender: () => render(false),
    async attempt(action, successMessage) {
      try {
        const result = await action();
        const message = typeof successMessage === 'function' ? successMessage(result) : successMessage;
        if (message) toast(message);
        render(false);
        if (clinic.saveFailed) toast('Changes could not be saved in this browser (storage is full or blocked).', 'error');
        return result;
      } catch (err) {
        fail(err);
        return undefined;
      }
    },
    fail,
  };

  function fail(err) {
    if (err instanceof TypeError || err instanceof ReferenceError || err instanceof RangeError) console.error(err);
    toast(err?.message || 'Something went wrong.', 'error');
  }

  const pages = Object.fromEntries(PAGES.map(p => [p.id, p.make(app)]));

  $('#navigation').innerHTML = PAGES.map(
    p => `<button class="nav-item" data-page="${p.id}">${icon(p.icon)}<span>${p.label}</span>${p.badge ? '<em id="scheduledNavCount">0</em>' : ''}</button>`,
  ).join('');
  $('#navigation').addEventListener('click', e => {
    const b = e.target.closest('[data-page]');
    if (b) navigate(b.dataset.page);
  });

  function navigate(id, ...args) {
    const hash = '#' + [id, ...args].map(encodeURIComponent).join('/');
    if (location.hash === hash) applyRoute();
    else location.hash = hash;
  }

  function applyRoute() {
    const [name, ...args] = location.hash.slice(1).split('/').map(decodeURIComponent);
    current = { id: pages[name] ? name : 'overview', args: pages[name] ? args : [] };
    closeModal();
    closeMenu();
    render(true);
    scrollTo({ top: 0 });
  }
  window.addEventListener('hashchange', applyRoute);

  function render(enter) {
    const page = pages[current.id];
    $$('.nav-item').forEach(b => {
      const on = b.dataset.page === current.id;
      b.classList.toggle('active', on);
      on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    });
    $('#pageTitle').textContent = page.title;
    document.title = `${page.title} | MediFlow Clinic`;
    content.innerHTML = page.render(current.args);
    if (enter) {
      content.classList.remove('page-enter');
      void content.offsetWidth;
      content.classList.add('page-enter');
    }
    page.mount?.(current.args);
    const badge = $('#scheduledNavCount');
    if (badge) badge.textContent = clinic.stats().upcoming;
  }

  const closeMenu = () => {
    $('#sidebar').classList.remove('open');
    $('#scrim').classList.remove('show');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
  };
  $('#menuBtn').addEventListener('click', () => {
    const open = $('#sidebar').classList.toggle('open');
    $('#scrim').classList.toggle('show', open);
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  });
  $('#scrim').addEventListener('click', closeMenu);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !isModalOpen()) closeMenu();
  });
  $('#today').textContent = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Restore the sample data? Everything you added will be removed.')) return;
    app.attempt(() => clinic.resetData(), 'Sample data restored.');
  });

  const dispatch = (handlers, el, event) => {
    const fn = handlers?.[el.dataset.action ?? el.dataset.input ?? el.dataset.change];
    if (fn) Promise.resolve(fn(el, event)).catch(fail);
  };
  content.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (el && !el.disabled) dispatch(pages[current.id].actions, el, e);
  });
  content.addEventListener('input', e => {
    const el = e.target.closest('[data-input]');
    if (el) dispatch(pages[current.id].inputs, el, e);
  });
  content.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (el) dispatch(pages[current.id].changes, el, e);
  });

  window.addEventListener('storage', e => {
    if (e.key !== STORAGE_KEY || isModalOpen()) return;
    clinic.reload();
    render(false);
    toast('Data was updated in another tab.', 'info');
  });

  applyRoute();
}
