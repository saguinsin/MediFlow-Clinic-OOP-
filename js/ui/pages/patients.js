import {
  $, esc, icon, pageHead, empty, initials, fmtShort, openModal, closeModal,
  confirmModal, bindForm, fieldError, selectHtml, modalShell, plural,
} from '../dom.js';
import { SEXES } from '../../models/helpers.js';
import { openAppointmentForm } from './appointments.js';

export function openPatientForm(app, patient = null) {
  const c = app.clinic;
  const editing = !!patient;
  const body = `<div class="form-grid">
    <div class="form-group full"><label for="f-name">Full name *</label>
      <input class="field" id="f-name" name="name" value="${esc(patient?.name ?? '')}" placeholder="Patient name" autocomplete="off">${fieldError('name')}</div>
    <div class="form-group"><label for="f-age">Age *</label>
      <input class="field" id="f-age" name="age" type="number" min="0" max="120" step="1" value="${patient?.age ?? ''}" placeholder="0–120">${fieldError('age')}</div>
    <div class="form-group"><label for="f-sex">Sex</label>${selectHtml('sex', SEXES, patient?.sex ?? 'Female', 'f-sex')}${fieldError('sex')}</div>
    <div class="form-group"><label for="f-phone">Phone</label>
      <input class="field" id="f-phone" name="phone" value="${esc(patient?.phone ?? '')}" placeholder="0917 000 0000" autocomplete="off">${fieldError('phone')}</div>
    <div class="form-group"><label for="f-address">Address</label>
      <input class="field" id="f-address" name="address" value="${esc(patient?.address ?? '')}" placeholder="Barangay, town" autocomplete="off">${fieldError('address')}</div>
  </div>
  ${editing ? `<p class="muted form-note">Patient ID: ${esc(patient.id)}</p>` : '<p class="muted form-note">A patient ID is assigned automatically.</p>'}`;

  openModal(
    `<form id="patientForm" novalidate style="display:contents">${modalShell(
      editing ? 'Update patient' : 'Register new patient',
      body,
      `<button type="button" class="btn secondary" data-close>Cancel</button><button class="btn" type="submit">${editing ? 'Save changes' : 'Register patient'}</button>`,
    )}</form>`,
    {
      onMount: backdrop => {
        bindForm($('#patientForm', backdrop), async data => {
          const result = editing ? c.updatePatient(patient.id, data) : c.registerPatient(data);
          closeModal();
          app.newRow = result.id;
          await app.attempt(() => result, editing ? 'Patient updated.' : `${result.name} registered (${result.id}).`);
        });
      },
    },
  );
}

export function patientsPage(app) {
  const view = { query: '' };

  function tableHtml() {
    const c = app.clinic;
    const list = c.listPatients(view.query).sort((a, b) => a.name.localeCompare(b.name));
    const newId = app.newRow;
    app.newRow = null;
    $('#tableFoot') && ($('#tableFoot').textContent = `Showing ${list.length} of ${plural(c.patientCount, 'patient')}`);
    if (!list.length) {
      return c.patientCount
        ? empty('No matching patients', 'Try a different search term.', '<button class="btn secondary small" data-action="clear">Clear search</button>')
        : empty('No patients yet', 'Register your first patient to start scheduling appointments.', `<button class="btn" data-action="register">${icon('plus')}Register patient</button>`);
    }
    return `<table class="data-table"><thead><tr><th>Patient</th><th>Age / Sex</th><th>Contact</th><th>Appointments</th><th>Registered</th><th><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${list.map((p, i) => {
      const open = c.scheduledFor(p.id).length;
      return `<tr style="--i:${Math.min(i, 10)}" class="${p.id === newId ? 'row-new' : ''}">
        <td data-label=""><div class="patient-cell"><div class="patient-avatar">${initials(p.name)}</div><div><strong>${esc(p.name)}</strong><div class="muted">${esc(p.id)}</div></div></div></td>
        <td data-label="Age / Sex">${p.age} · ${esc(p.sex)}</td>
        <td data-label="Contact">${esc(p.phone || '—')}<div class="muted">${esc(p.address || '')}</div></td>
        <td data-label="Appointments">${open ? `<span class="chip">${open} scheduled</span>` : '<span class="muted">None scheduled</span>'}</td>
        <td data-label="Registered">${fmtShort(p.registeredAt)}</td>
        <td data-label=""><div class="row-actions">
          <button class="icon-btn" data-action="book" data-id="${esc(p.id)}" aria-label="Schedule appointment for ${esc(p.name)}" title="Schedule appointment">${icon('clock')}</button>
          <button class="icon-btn" data-action="records" data-id="${esc(p.id)}" aria-label="Records of ${esc(p.name)}" title="Appointment records">${icon('file')}</button>
          <button class="icon-btn" data-action="edit" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.name)}" title="Edit">${icon('edit')}</button>
          <button class="icon-btn del" data-action="delete" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}" title="Delete">${icon('trash')}</button>
        </div></td></tr>`;
    }).join('')}</tbody></table>`;
  }

  const refreshTable = () => { $('#patientTable').innerHTML = tableHtml(); };

  return {
    title: 'Patients',
    render() {
      return `${pageHead('Patient registration', 'Register, search, update and remove patient information.', `<button class="btn" data-action="register">${icon('plus')}Register patient</button>`)}
      <div class="table-card"><div class="toolbar">
        <div class="search">${icon('search')}<input class="field" data-input="search" type="search" aria-label="Search patients" placeholder="Search name, ID, phone or address" value="${esc(view.query)}"></div>
      </div><div class="table-wrap" id="patientTable"></div><div class="table-foot" id="tableFoot"></div></div>`;
    },
    mount: refreshTable,
    inputs: { search(el) { view.query = el.value; refreshTable(); } },
    actions: {
      register: () => openPatientForm(app),
      clear() { view.query = ''; app.rerender(); },
      edit: el => openPatientForm(app, app.clinic.getPatient(el.dataset.id)),
      book: el => openAppointmentForm(app, { patientId: el.dataset.id }),
      records: el => app.navigate('records', el.dataset.id),
      async delete(el) {
        const c = app.clinic;
        const p = c.getPatient(el.dataset.id);
        if (!p) return;
        const ok = await confirmModal({
          title: 'Delete patient?',
          body: `<b>${esc(p.name)}</b> (${esc(p.id)}) will be removed from the patient list. Their past appointment records are kept.`,
          confirmText: 'Delete patient',
          danger: true,
        });
        if (ok) await app.attempt(() => c.deletePatient(p.id), 'Patient deleted.');
      },
    },
  };
}
