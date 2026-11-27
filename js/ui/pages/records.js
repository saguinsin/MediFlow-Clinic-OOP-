import { $, esc, icon, pageHead, empty, statusBadge, fmtDay, fmtTime, fmtShort, peso, plural } from '../dom.js';
import { STATUS } from '../../models/Appointment.js';

export function recordsPage(app) {
  const view = { query: '', outcome: 'All', patientId: null };

  function tableHtml() {
    const c = app.clinic;
    const q = view.query.toLowerCase();
    const all = c.records();
    const list = all.filter(r =>
      (view.outcome === 'All' || r.status === view.outcome)
      && (!view.patientId || r.patientId === view.patientId)
      && `${r.id} ${r.patientName} ${r.personnelName} ${r.diagnosis} ${r.reason}`.toLowerCase().includes(q));
    $('#tableFoot') && ($('#tableFoot').textContent = `Showing ${list.length} of ${plural(all.length, 'record')}`);
    if (!list.length) return empty('No records found', 'Completed and cancelled appointments appear here.');
    return `<table class="data-table"><thead><tr><th>Appointment</th><th>Patient</th><th>With</th><th>Outcome</th><th>Diagnosis / notes</th><th>Fee</th></tr></thead>
    <tbody>${list.map((r, i) => `<tr style="--i:${Math.min(i, 10)}">
      <td data-label="Appointment"><strong>${fmtDay(r.date)}</strong><div class="muted">${fmtTime(r.time)} · <span class="chip">${esc(r.type)}</span></div></td>
      <td data-label="Patient"><strong>${esc(r.patientName)}</strong><div class="muted">${esc(r.patientId)} · ${esc(r.reason)}</div></td>
      <td data-label="With">${esc(r.personnelName)}</td>
      <td data-label="Outcome">${statusBadge(r.status)}<div class="muted">${fmtShort(r.closedAt)}</div></td>
      <td data-label="Diagnosis">${r.diagnosis ? `<strong>${esc(r.diagnosis)}</strong>` : ''}${r.treatment ? `<div class="muted">Treatment: ${esc(r.treatment)}</div>` : ''}${r.notes ? `<div class="muted">${esc(r.notes)}</div>` : ''}${!r.diagnosis && !r.notes ? '<span class="muted">—</span>' : ''}</td>
      <td data-label="Fee">${r.status === STATUS.COMPLETED ? peso(r.fee) : '—'}</td></tr>`).join('')}</tbody></table>`;
  }

  const refreshTable = () => { $('#recordTable').innerHTML = tableHtml(); };

  return {
    title: 'Appointment records',
    render(args) {
      if (args?.[0]) view.patientId = args[0];
      const p = view.patientId ? app.clinic.getPatient(view.patientId) : null;
      const filterNote = view.patientId
        ? `<div class="toolbar"><span class="chip">Showing records for ${esc(p?.name ?? view.patientId)}</span><button class="btn secondary small" data-action="clearPatient">${icon('x', 'sm')}Show all</button></div>` : '';
      return `${pageHead('Appointment records', 'The permanent history of completed and cancelled appointments.')}
      <div class="table-card">${filterNote}<div class="toolbar">
        <div class="search">${icon('search')}<input class="field" data-input="search" type="search" aria-label="Search records" placeholder="Search patient, staff or diagnosis" value="${esc(view.query)}"></div>
        <select class="field filter-select" data-change="outcome" aria-label="Filter by outcome">${['All', STATUS.COMPLETED, STATUS.CANCELLED].map(x => `<option value="${x}" ${view.outcome === x ? 'selected' : ''}>${x === 'All' ? 'All outcomes' : x}</option>`).join('')}</select>
      </div><div class="table-wrap" id="recordTable"></div><div class="table-foot" id="tableFoot"></div></div>`;
    },
    mount: refreshTable,
    inputs: { search(el) { view.query = el.value; refreshTable(); } },
    changes: { outcome(el) { view.outcome = el.value; refreshTable(); } },
    actions: {
      clearPatient() {
        view.patientId = null;
        app.navigate('records');
      },
    },
  };
}
