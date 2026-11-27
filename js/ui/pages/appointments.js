import {
  $, esc, icon, pageHead, empty, statusBadge, fmtDay, fmtTime, peso, openModal, closeModal,
  confirmModal, bindForm, fieldError, selectHtml, modalShell, plural,
} from '../dom.js';
import { Appointment, STATUS } from '../../models/Appointment.js';

export function openAppointmentForm(app, preset = {}) {
  const c = app.clinic;
  if (!c.patientCount) return app.fail(new Error('Register a patient before scheduling an appointment.'));
  if (!c.staffCount) return app.fail(new Error('Add medical personnel before scheduling an appointment.'));
  const type = preset.type ?? Appointment.types()[0];

  const body = `<div class="form-grid">
    <div class="form-group"><label for="a-patient">Patient *</label>${selectHtml('patientId', c.listPatients().map(p => [p.id, `${p.name} (${p.id})`]), preset.patientId, 'a-patient')}${fieldError('patientId')}</div>
    <div class="form-group"><label for="a-type">Appointment type *</label>${selectHtml('type', Appointment.types(), type, 'a-type')}${fieldError('type')}</div>
    <div class="form-group full"><label for="a-staff">Doctor / nurse *</label><select class="field" name="personnelId" id="a-staff"></select>${fieldError('personnelId')}</div>
    <div class="form-group"><label for="a-date">Date *</label><input class="field" id="a-date" name="date" type="date" min="${c.today}" value="${preset.date ?? c.today}">${fieldError('date')}</div>
    <div class="form-group"><label for="a-time">Time *</label><input class="field" id="a-time" name="time" type="time" step="900" value="${preset.time ?? '09:00'}">${fieldError('time')}</div>
    <div class="form-group full"><label for="a-reason">Reason for visit *</label><input class="field" id="a-reason" name="reason" autocomplete="off" placeholder="e.g. Fever and cough">${fieldError('reason')}</div>
    <div class="fee-quote" id="feeQuote"></div>
  </div>`;

  openModal(
    `<form id="apptForm" novalidate style="display:contents">${modalShell('Schedule appointment', body,
      `<button type="button" class="btn secondary" data-close>Cancel</button><button class="btn" type="submit">Schedule</button>`)}</form>`,
    {
      onMount: backdrop => {
        const form = $('#apptForm', backdrop);
        const staffSelect = form.elements.personnelId;
        const refreshStaff = () => {
          const t = form.elements.type.value;
          const options = c.staffFor(t);
          const keep = staffSelect.value;
          staffSelect.innerHTML = options.map(m => `<option value="${esc(m.id)}">${esc(m.getTitle())} — ${esc(m.getSpecialty())}</option>`).join('');
          if (options.some(m => m.id === keep)) staffSelect.value = keep;
          else if (preset.personnelId && options.some(m => m.id === preset.personnelId)) staffSelect.value = preset.personnelId;
          refreshQuote();
        };
        const refreshQuote = () => {
          const t = form.elements.type.value;
          const fee = c.feeFor(t, staffSelect.value);
          const len = Appointment.TYPES[t];
          $('#feeQuote', form).innerHTML = fee == null
            ? 'No available staff can handle this appointment type.'
            : `${esc(t)} · <b>${len} minutes</b> · estimated fee <b>${peso(fee)}</b>`;
        };
        form.elements.type.addEventListener('change', refreshStaff);
        staffSelect.addEventListener('change', refreshQuote);
        refreshStaff();
        bindForm(form, async data => {
          const appt = c.scheduleAppointment(data);
          closeModal();
          app.newRow = appt.id;
          await app.attempt(() => appt, `Appointment ${appt.id} scheduled for ${fmtDay(appt.date)}, ${fmtTime(appt.time)}.`);
        });
      },
    },
  );
}

function openCompleteForm(app, appt) {
  const c = app.clinic;
  const p = c.getPatient(appt.patientId);
  const body = `<div class="form-grid">
    <div class="form-group full"><label for="c-dx">Diagnosis / outcome *</label><input class="field" id="c-dx" name="diagnosis" autocomplete="off">${fieldError('diagnosis')}</div>
    <div class="form-group full"><label for="c-tx">Treatment</label><input class="field" id="c-tx" name="treatment" autocomplete="off">${fieldError('treatment')}</div>
    <div class="form-group full"><label for="c-notes">Notes</label><textarea class="field" id="c-notes" name="notes" rows="2"></textarea></div>
  </div>`;
  openModal(
    `<form id="completeForm" novalidate style="display:contents">${modalShell(`Complete ${appt.id} — ${p?.name ?? ''}`, body,
      `<button type="button" class="btn secondary" data-close>Cancel</button><button class="btn" type="submit">Complete appointment</button>`)}</form>`,
    {
      onMount: backdrop => {
        bindForm($('#completeForm', backdrop), async data => {
          const record = c.completeAppointment(appt.id, data);
          closeModal();
          await app.attempt(() => record, `Completed. ${peso(record.fee)} billed and saved to the records.`);
        });
      },
    },
  );
}

export function appointmentsPage(app) {
  const view = { query: '', status: 'All', type: 'All' };

  function tableHtml() {
    const c = app.clinic;
    const q = view.query.toLowerCase();
    const list = c.listAppointments().filter(a => {
      const p = c.getPatient(a.patientId);
      const s = c.getStaff(a.personnelId);
      const text = `${a.id} ${p?.name ?? ''} ${s?.name ?? ''} ${a.reason}`.toLowerCase();
      return (view.status === 'All' || a.status === view.status) && (view.type === 'All' || a.type === view.type) && text.includes(q);
    });
    if (view.status === 'All' || view.status === STATUS.SCHEDULED) list.sort((a, b) => (b.isScheduled - a.isScheduled) || (a.isScheduled ? a.startsAt() - b.startsAt() : b.startsAt() - a.startsAt()));
    const newId = app.newRow;
    app.newRow = null;
    $('#tableFoot') && ($('#tableFoot').textContent = `Showing ${list.length} of ${plural(c.appointmentCount, 'appointment')}`);
    if (!list.length) {
      return c.appointmentCount
        ? empty('No matching appointments', 'Try a different search or filter.', '<button class="btn secondary small" data-action="clear">Clear filters</button>')
        : empty('No appointments yet', 'Schedule the first appointment.', `<button class="btn" data-action="book">${icon('plus')}Schedule appointment</button>`);
    }
    return `<table class="data-table"><thead><tr><th>When</th><th>Patient</th><th>With</th><th>Type</th><th>Fee</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${list.map((a, i) => {
      const p = c.getPatient(a.patientId);
      const s = c.getStaff(a.personnelId);
      const fee = s ? s.calculateFee(a.type) : a.fee;
      return `<tr style="--i:${Math.min(i, 10)}" class="${a.id === newId ? 'row-new' : ''}">
        <td data-label="When"><strong>${fmtDay(a.date)}</strong><div class="muted">${fmtTime(a.time)} – ${fmtTime(a.endTime)} · ${esc(a.id)}</div></td>
        <td data-label="Patient"><strong>${esc(p?.name ?? (a.patientName || a.patientId))}</strong><div class="muted">${esc(a.reason)}</div></td>
        <td data-label="With">${esc(s?.getTitle() ?? (a.personnelName || a.personnelId))}</td>
        <td data-label="Type"><span class="chip">${esc(a.type)}</span><div class="muted">${a.durationMinutes} min</div></td>
        <td data-label="Fee">${peso(fee)}</td>
        <td data-label="Status">${statusBadge(a.status)}</td>
        <td data-label=""><div class="row-actions">${a.isScheduled ? `
          <button class="icon-btn" data-action="complete" data-id="${esc(a.id)}" aria-label="Complete ${esc(a.id)}" title="Complete">${icon('check-circle')}</button>
          <button class="icon-btn del" data-action="cancel" data-id="${esc(a.id)}" aria-label="Cancel ${esc(a.id)}" title="Cancel">${icon('x')}</button>` : ''}</div></td></tr>`;
    }).join('')}</tbody></table>`;
  }

  const refreshTable = () => { $('#apptTable').innerHTML = tableHtml(); };
  const opt = (list, cur, all) => ['All', ...list].map(x => `<option value="${x}" ${cur === x ? 'selected' : ''}>${x === 'All' ? all : x}</option>`).join('');

  return {
    title: 'Appointments',
    render() {
      return `${pageHead('Appointment scheduling', 'Book, complete and cancel appointments. Conflicts are checked automatically.', `<button class="btn" data-action="book">${icon('plus')}Schedule appointment</button>`)}
      <div class="table-card"><div class="toolbar">
        <div class="search">${icon('search')}<input class="field" data-input="search" type="search" aria-label="Search appointments" placeholder="Search patient, staff, reason or ID" value="${esc(view.query)}"></div>
        <select class="field filter-select" data-change="status" aria-label="Filter by status">${opt(Object.values(STATUS), view.status, 'All statuses')}</select>
        <select class="field filter-select" data-change="type" aria-label="Filter by type">${opt(Appointment.types(), view.type, 'All types')}</select>
      </div><div class="table-wrap" id="apptTable"></div><div class="table-foot" id="tableFoot"></div></div>`;
    },
    mount: refreshTable,
    inputs: { search(el) { view.query = el.value; refreshTable(); } },
    changes: {
      status(el) { view.status = el.value; refreshTable(); },
      type(el) { view.type = el.value; refreshTable(); },
    },
    actions: {
      book: () => openAppointmentForm(app),
      clear() { Object.assign(view, { query: '', status: 'All', type: 'All' }); app.rerender(); },
      complete: el => openCompleteForm(app, app.clinic.getAppointment(el.dataset.id)),
      async cancel(el) {
        const c = app.clinic;
        const a = c.getAppointment(el.dataset.id);
        if (!a) return;
        const ok = await confirmModal({
          title: 'Cancel appointment?',
          body: `${esc(a.type)} on <b>${fmtDay(a.date)}, ${fmtTime(a.time)}</b> (${esc(a.id)}) will be cancelled and written to the records.`,
          confirmText: 'Cancel appointment',
          danger: true,
        });
        if (ok) await app.attempt(() => c.cancelAppointment(a.id), 'Appointment cancelled.');
      },
    },
  };
}
