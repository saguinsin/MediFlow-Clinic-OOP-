import { Patient } from '../models/Patient.js';
import { Doctor } from '../models/Doctor.js';
import { Nurse } from '../models/Nurse.js';
import { Appointment, STATUS } from '../models/Appointment.js';
import { cleanText, throwIfInvalid, dateStr } from '../models/helpers.js';
import { seedClinic } from './seed.js';

export const STORAGE_KEY = 'clinic-oop-v2';

const STAFF_TYPES = { Doctor, Nurse };
const ID_PREFIX = { Doctor: 'DR-', Nurse: 'RN-' };

const nextId = (map, prefix) => {
  let max = 0;
  for (const id of map.keys()) max = Math.max(max, parseInt(id.slice(prefix.length), 10) || 0);
  return `${prefix}${max + 1}`;
};

const matches = (text, query) => String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean).every(w => text.toLowerCase().includes(w));
const pickStorage = () => {
  try {
    const s = globalThis.localStorage;
    s.getItem(STORAGE_KEY);
    return s;
  } catch {
    const mem = new Map();
    return { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  }
};


export class Clinic {
  #patients = new Map();
  #staff = new Map();
  #appointments = new Map();
  #storage;
  #clock;
  saveFailed = false;

  constructor({ storage = pickStorage(), clock = () => Date.now() } = {}) {
    this.#storage = storage;
    this.#clock = clock;
    this.#load();
  }

  static roles() { return Object.keys(STAFF_TYPES); }

  get now() { return this.#clock(); }
  get today() { return dateStr(this.#clock()); }
  get patientCount() { return this.#patients.size; }
  get staffCount() { return this.#staff.size; }
  get appointmentCount() { return this.#appointments.size; }
  registerPatient(data) {
    const patient = new Patient(nextId(this.#patients, 'P-'), data, this.now);
    this.#patients.set(patient.id, patient);
    this.#save();
    return patient;
  }

  updatePatient(id, data) {
    const patient = this.#need(this.#patients, id, 'Patient not found.');
    patient.update(data);
    this.#save();
    return patient;
  }

  deletePatient(id) {
    const patient = this.#need(this.#patients, id, 'Patient not found.');
    const open = this.scheduledFor(id).length;
    if (open) throw new Error(`${patient.name} still has ${open} scheduled appointment${open > 1 ? 's' : ''}. Cancel them first.`);
    this.#patients.delete(id);
    this.#save();
    return patient;
  }

  getPatient(id) { return this.#patients.get(id) ?? null; }

  listPatients(query = '') {
    return [...this.#patients.values()].filter(p => matches(`${p.id} ${p.name} ${p.phone} ${p.address}`, query));
  }
  addPersonnel(role, data) {
    const Type = STAFF_TYPES[role];
    if (!Type) throwIfInvalid({ role: 'Choose Doctor or Nurse.' });
    const person = new Type(nextId(this.#staff, ID_PREFIX[role]), data);
    this.#staff.set(person.id, person);
    this.#save();
    return person;
  }

  updatePersonnel(id, data) {
    const current = this.#need(this.#staff, id, 'Medical personnel not found.');
    const updated = new STAFF_TYPES[current.getRole()](id, data); 
    this.#staff.set(id, updated);
    this.#save();
    return updated;
  }

  removePersonnel(id) {
    const person = this.#need(this.#staff, id, 'Medical personnel not found.');
    const open = this.#openAppointments(a => a.personnelId === id).length;
    if (open) throw new Error(`${person.getTitle()} still has ${open} scheduled appointment${open > 1 ? 's' : ''}. Cancel them first.`);
    this.#staff.delete(id);
    this.#save();
    return person;
  }

  getStaff(id) { return this.#staff.get(id) ?? null; }

  listStaff(query = '') {
    return [...this.#staff.values()].filter(s => matches(`${s.id} ${s.name} ${s.getRole()} ${s.getSpecialty()}`, query));
  }

  
  staffFor(type) { return [...this.#staff.values()].filter(s => s.canHandle(type)); }
  scheduleAppointment(data, { force = false } = {}) {
    const patient = this.#need(this.#patients, data.patientId, 'Patient not found.', 'patientId');
    const staff = this.#need(this.#staff, data.personnelId, 'Medical personnel not found.', 'personnelId');
    const appt = new Appointment(nextId(this.#appointments, 'APT-'), data);

    if (!staff.canHandle(appt.type)) {
      throwIfInvalid({ personnelId: `${staff.getTitle()} cannot handle ${appt.type.toLowerCase()} appointments.` });
    }
    if (!force) {
      if (appt.startsAt() < this.now) throwIfInvalid({ date: 'Choose a date and time that has not passed yet.' });
      if (!staff.isWorkingAt(appt.date, appt.time, appt.endTime)) {
        throwIfInvalid({ time: `${staff.getTitle()} works ${staff.workingHoursLabel()}. This ${appt.durationMinutes}-minute slot falls outside it.` });
      }
    }
    const clash = this.#openAppointments(a => a.overlaps(appt) && (a.personnelId === appt.personnelId || a.patientId === appt.patientId))[0];
    if (clash) {
      const who = clash.personnelId === appt.personnelId ? `${staff.getTitle()} is` : `${patient.name} is`;
      throwIfInvalid({ time: `${who} already booked ${clash.time}–${clash.endTime} on that day (${clash.id}).` });
    }
    this.#appointments.set(appt.id, appt);
    this.#save();
    return appt;
  }

  cancelAppointment(id, reason = '') {
    const appt = this.#need(this.#appointments, id, 'Appointment not found.');
    appt.cancel({ notes: cleanText(reason), closedAt: this.now, ...this.#namesOf(appt) });
    this.#save();
    return appt;
  }

  completeAppointment(id, { diagnosis, treatment = '', notes = '' } = {}) {
    const appt = this.#need(this.#appointments, id, 'Appointment not found.');
    const dx = cleanText(diagnosis);
    if (dx.length < 2) throwIfInvalid({ diagnosis: 'Enter the diagnosis or outcome of the appointment.' });
    if (dx.length > 120) throwIfInvalid({ diagnosis: 'Keep the diagnosis under 120 characters.' });
    if (cleanText(treatment).length > 300) throwIfInvalid({ treatment: 'Keep the treatment under 300 characters.' });
    const staff = this.#need(this.#staff, appt.personnelId, 'Medical personnel not found.');
    appt.complete({ diagnosis: dx, treatment, notes, fee: staff.calculateFee(appt.type), closedAt: this.now, ...this.#namesOf(appt) });
    this.#save();
    return appt;
  }

  getAppointment(id) { return this.#appointments.get(id) ?? null; }

  
  listAppointments() {
    return [...this.#appointments.values()].sort((a, b) => a.startsAt() - b.startsAt());
  }

  scheduledFor(patientId) { return this.#openAppointments(a => a.patientId === patientId); }

  upcoming() { return this.#openAppointments().sort((a, b) => a.startsAt() - b.startsAt()); }

  
  records() {
    return [...this.#appointments.values()].filter(a => !a.isScheduled).sort((a, b) => b.closedAt - a.closedAt);
  }

  feeFor(type, personnelId) {
    return this.getStaff(personnelId)?.calculateFee(type) ?? null;
  }

  stats() {
    const done = this.records().filter(a => a.status === STATUS.COMPLETED);
    const upcoming = this.upcoming();
    const staff = [...this.#staff.values()];
    return {
      patients: this.#patients.size,
      doctors: staff.filter(s => s.getRole() === 'Doctor').length,
      nurses: staff.filter(s => s.getRole() === 'Nurse').length,
      today: upcoming.filter(a => a.date === this.today).length,
      upcoming: upcoming.length,
      completed: done.length,
      cancelled: this.records().length - done.length,
      revenue: done.reduce((sum, a) => sum + a.fee, 0),
    };
  }

  resetData() {
    try { this.#storage.removeItem(STORAGE_KEY); } catch {  }
    this.#clearAll();
    seedClinic(this);
    this.#save();
  }

  reload() { this.#load(); }
  #need(map, id, message, field = 'id') {
    const item = map.get(id);
    if (!item) throwIfInvalid({ [field]: message });
    return item;
  }

  #openAppointments(test = () => true) {
    return [...this.#appointments.values()].filter(a => a.isScheduled && test(a));
  }
  #namesOf(appt) {
    return {
      patientName: this.#patients.get(appt.patientId)?.name ?? appt.patientId,
      personnelName: this.#staff.get(appt.personnelId)?.getTitle() ?? appt.personnelId,
    };
  }

  #clearAll() {
    this.#patients.clear();
    this.#staff.clear();
    this.#appointments.clear();
  }

  #load() {
    this.#clearAll();
    let data = null;
    try {
      const raw = this.#storage.getItem(STORAGE_KEY);
      data = raw == null ? null : JSON.parse(raw);
    } catch {  }
    if (!data) {
      seedClinic(this);
      return;
    }
    const restore = (map, list, make) => {
      for (const d of list ?? []) {
        try {
          const item = make(d);
          map.set(item.id, item);
        } catch {  }
      }
    };
    restore(this.#patients, data.patients, d => Patient.fromJSON(d));
    restore(this.#staff, data.personnel, d => new STAFF_TYPES[d.role](d.id, d));
    restore(this.#appointments, data.appointments, d => new Appointment(d.id, d));
  }

  #save() {
    try {
      this.#storage.setItem(STORAGE_KEY, JSON.stringify({
        version: 2,
        patients: [...this.#patients.values()],
        personnel: [...this.#staff.values()],
        appointments: [...this.#appointments.values()],
      }));
      this.saveFailed = false;
    } catch {
      this.saveFailed = true;
    }
  }
}
