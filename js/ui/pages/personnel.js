import {
  $, esc, icon, pageHead, empty, initials, openModal, closeModal,
  confirmModal, bindForm, fieldError, selectHtml, modalShell, peso, plural,
} from '../dom.js';
import { SEXES } from '../../models/helpers.js';
import { Clinic } from '../../services/Clinic.js';
import { DAYS } from '../../models/MedicalPersonnel.js';

export function openPersonnelForm(app, member = null) {
  const c = app.clinic;
  const editing = !!member;
  const role = member?.getRole() ?? 'Doctor';
  const days = member?.workDays ?? [1, 2, 3, 4, 5];

  const doctorFields = `<div data-role="Doctor" class="form-grid full-span">
      <div class="form-group"><label for="f-spec">Specialization *</label><input class="field" id="f-spec" name="specialization" value="${esc(member?.specialization ?? '')}" autocomplete="off">${fieldError('specialization')}</div>
      <div class="form-group"><label for="f-lic">License number *</label><input class="field" id="f-lic" name="licenseNo" value="${esc(member?.licenseNo ?? '')}" autocomplete="off">${fieldError('licenseNo')}</div>
      <div class="form-group"><label for="f-fee">Consultation fee (₱) *</label><input class="field" id="f-fee" name="consultationFee" type="number" min="0" step="1" value="${member?.consultationFee ?? ''}">${fieldError('consultationFee')}</div></div>`;
  const nurseFields = `<div data-role="Nurse" class="form-grid full-span">
      <div class="form-group"><label for="f-area">Assigned area *</label><input class="field" id="f-area" name="assignedArea" value="${esc(member?.assignedArea ?? '')}" placeholder="e.g. Triage & vitals" autocomplete="off">${fieldError('assignedArea')}</div></div>`;

  const body = `<div class="form-grid">
    <div class="form-group"><label for="f-role">Role *</label>${editing ? `<input class="field" value="${role}" readonly>` : selectHtml('role', Clinic.roles(), role, 'f-role')}</div>
    <div class="form-group"><label for="f-name">Full name *</label><input class="field" id="f-name" name="name" value="${esc(member?.name ?? '')}" autocomplete="off">${fieldError('name')}</div>
    <div class="form-group"><label for="f-age">Age *</label><input class="field" id="f-age" name="age" type="number" min="0" max="120" value="${member?.age ?? ''}">${fieldError('age')}</div>
    <div class="form-group"><label for="f-sex">Sex</label>${selectHtml('sex', SEXES, member?.sex ?? 'Female', 'f-sex')}${fieldError('sex')}</div>
    <div class="form-group full"><label for="f-phone">Phone</label><input class="field" id="f-phone" name="phone" value="${esc(member?.phone ?? '')}" autocomplete="off">${fieldError('phone')}</div>
    ${doctorFields}${nurseFields}
    <div class="form-group full"><label>Working days *</label>
      <div class="level-chips">${DAYS.map((d, i) => `<label class="chip lvl"><input type="checkbox" name="workDays" value="${i}" ${days.includes(i) ? 'checked' : ''}> ${d}</label>`).join('')}</div>${fieldError('workDays')}</div>
    <div class="form-group"><label for="f-start">Starts *</label><input class="field" id="f-start" name="startTime" type="time" value="${member?.startTime ?? '08:00'}">${fieldError('startTime')}</div>
    <div class="form-group"><label for="f-end">Ends *</label><input class="field" id="f-end" name="endTime" type="time" value="${member?.endTime ?? '17:00'}">${fieldError('endTime')}</div>
  </div>`;

  openModal(
    `<form id="personnelForm" novalidate style="display:contents">${modalShell(
      editing ? `Update ${role.toLowerCase()}` : 'Add medical personnel',
      body,
      `<button type="button" class="btn secondary" data-close>Cancel</button><button class="btn" type="submit">${editing ? 'Save changes' : 'Add to staff'}</button>`,
    )}</form>`,
    {
      onMount: backdrop => {
        const form = $('#personnelForm', backdrop);
        const showRole = r => form.querySelectorAll('[data-role]').forEach(el => { el.hidden = el.dataset.role !== r; });
        showRole(role);
        form.elements.role?.addEventListener('change', e => showRole(e.target.value));
        bindForm(form, async () => {
          const fd = new FormData(form);
          const data = Object.fromEntries(fd);
          data.workDays = fd.getAll('workDays');
          const chosen = editing ? role : data.role;
          const result = editing ? c.updatePersonnel(member.id, data) : c.addPersonnel(chosen, data);
          closeModal();
          app.newRow = result.id;
          await app.attempt(() => result, editing ? 'Details updated.' : `${result.getTitle()} added (${result.id}).`);
        });
      },
    },
  );
}

export function personnelPage(app) {
  const view = { query: '', role: 'All' };

  function tableHtml() {
    const c = app.clinic;
    let list = c.listStaff(view.query);
    if (view.role !== 'All') list = list.filter(m => m.getRole() === view.role);
    list.sort((a, b) => a.getRole().localeCompare(b.getRole()) || a.name.localeCompare(b.name));
    const newId = app.newRow;
    app.newRow = null;
    $('#tableFoot') && ($('#tableFoot').textContent = `Showing ${list.length} of ${plural(c.staffCount, 'staff member')}`);
    if (!list.length) return empty('No matching staff', 'Try a different search or add medical personnel.', `<button class="btn" data-action="add">${icon('plus')}Add personnel</button>`);
    return `<table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Specialty / area</th><th>Schedule</th><th>Fee</th><th><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${list.map((m, i) => `<tr style="--i:${Math.min(i, 10)}" class="${m.id === newId ? 'row-new' : ''}">
      <td data-label=""><div class="patient-cell"><div class="patient-avatar">${initials(m.name)}</div><div><strong>${esc(m.getTitle())}</strong><div class="muted">${esc(m.id)}</div></div></div></td>
      <td data-label="Role"><span class="chip">${esc(m.getRole())}</span></td>
      <td data-label="Specialty">${esc(m.getSpecialty())}</td>
      <td data-label="Schedule">${esc(m.workingHoursLabel())}</td>
      <td data-label="Fee">${peso(m.getBaseFee())}</td>
      <td data-label=""><div class="row-actions">
        <button class="icon-btn" data-action="edit" data-id="${esc(m.id)}" aria-label="Edit ${esc(m.name)}" title="Edit">${icon('edit')}</button>
        <button class="icon-btn del" data-action="delete" data-id="${esc(m.id)}" aria-label="Remove ${esc(m.name)}" title="Remove">${icon('trash')}</button>
      </div></td></tr>`).join('')}</tbody></table>`;
  }

  const refreshTable = () => { $('#staffTable').innerHTML = tableHtml(); };

  return {
    title: 'Medical personnel',
    render() {
      return `${pageHead('Medical personnel', 'Manage the doctors and nurses who attend appointments.', `<button class="btn" data-action="add">${icon('plus')}Add personnel</button>`)}
      <div class="table-card"><div class="toolbar">
        <div class="search">${icon('search')}<input class="field" data-input="search" type="search" aria-label="Search personnel" placeholder="Search name, ID, role or specialty" value="${esc(view.query)}"></div>
        <select class="field filter-select" data-change="role" aria-label="Filter by role">${['All', ...Clinic.roles()].map(r => `<option value="${r}" ${view.role === r ? 'selected' : ''}>${r === 'All' ? 'All roles' : r + 's'}</option>`).join('')}</select>
      </div><div class="table-wrap" id="staffTable"></div><div class="table-foot" id="tableFoot"></div></div>`;
    },
    mount: refreshTable,
    inputs: { search(el) { view.query = el.value; refreshTable(); } },
    changes: { role(el) { view.role = el.value; refreshTable(); } },
    actions: {
      add: () => openPersonnelForm(app),
      edit: el => openPersonnelForm(app, app.clinic.getStaff(el.dataset.id)),
      async delete(el) {
        const c = app.clinic;
        const m = c.getStaff(el.dataset.id);
        if (!m) return;
        const ok = await confirmModal({
          title: 'Remove from staff?',
          body: `<b>${esc(m.getTitle())}</b> (${esc(m.id)}) will be removed. Past appointment records are kept.`,
          confirmText: 'Remove',
          danger: true,
        });
        if (ok) await app.attempt(() => c.removePersonnel(m.id), 'Staff member removed.');
      },
    },
  };
}
