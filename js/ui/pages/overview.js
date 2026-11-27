import { $$, esc, icon, pageHead, fmtDay, fmtTime, peso, REDUCED } from '../dom.js';
import { openPatientForm } from './patients.js';
import { openAppointmentForm } from './appointments.js';

function countUp(root) {
  $$('[data-count]', root).forEach(el => {
    const to = +el.dataset.count;
    if (REDUCED.matches || to === 0) {
      el.textContent = to;
      return;
    }
    const t0 = performance.now();
    const tick = t => {
      const k = Math.min(1, (t - t0) / 650);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function overviewPage(app) {
  return {
    title: 'Overview',
    render() {
      const c = app.clinic;
      const s = c.stats();
      const hr = new Date().getHours();
      const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
      const cards = [
        ['Registered patients', 'users', s.patients, 'In the clinic’s records', 'patients'],
        ['Medical personnel', 'user-check', s.doctors + s.nurses, `${s.doctors} doctors · ${s.nurses} nurses`, 'personnel'],
        ['Today’s appointments', 'clock', s.today, 'Still scheduled for today', 'appointments'],
        ['Completed', 'check-circle', s.completed, `${peso(s.revenue)} billed`, 'records'],
      ];
      const upcoming = c.upcoming().slice(0, 5);
      const staffRows = c.listStaff().slice(0, 5);
      setTimeout(() => countUp(document.getElementById('pageContent')), 0);
      return `${pageHead(`${greet}, Administrator`, 'Here is what is happening at the clinic.', `<button class="btn secondary" data-action="book">${icon('clock', 'sm')}Schedule appointment</button><button class="btn" data-action="register">${icon('plus')}Register patient</button>`)}
      <div class="stats-grid fx-stagger">${cards
        .map(([t, i, v, n, go], k) => `<button class="card stat-card" style="--i:${k}" data-action="goto" data-page="${go}"><div class="stat-top">${t}<span class="stat-icon">${icon(i)}</span></div><div class="stat-value" data-count="${v}">0</div><div class="stat-note">${n}</div></button>`)
        .join('')}</div>
      <div class="dashboard-grid">
        <section class="panel"><div class="panel-head"><h3>Upcoming appointments</h3><button class="btn secondary small" data-action="goto" data-page="appointments">View all ${icon('arrow', 'sm')}</button></div>
          ${upcoming.map(a => {
            const p = c.getPatient(a.patientId);
            const st = c.getStaff(a.personnelId);
            return `<div class="queue-preview"><div class="queue-number">${esc(fmtTime(a.time))}</div><div><b>${esc(p?.name ?? a.patientId)}</b><small>${fmtDay(a.date)} · ${esc(a.type)} with ${esc(st?.getTitle() ?? a.personnelId)}</small></div></div>`;
          }).join('') || '<div class="empty inline">No upcoming appointments.</div>'}
        </section>
        <section class="panel"><div class="panel-head"><h3>Medical personnel</h3><button class="btn secondary small" data-action="goto" data-page="personnel">View all ${icon('arrow', 'sm')}</button></div>
          ${staffRows.map(m => `<div class="queue-preview"><div class="queue-number">${m.getRole() === 'Doctor' ? 'MD' : 'RN'}</div><div><b>${esc(m.getTitle())}</b><small>${esc(m.getSpecialty())} · ${esc(m.workingHoursLabel())}</small></div></div>`).join('') || '<div class="empty inline">No medical personnel yet.</div>'}
        </section>
      </div>`;
    },
    actions: {
      register: () => openPatientForm(app),
      book: () => openAppointmentForm(app),
      goto: el => app.navigate(el.dataset.page),
    },
  };
}
