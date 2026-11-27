import { cleanText, throwIfInvalid, toMinutes, fromMinutes, isValidDate } from './helpers.js';

export const STATUS = Object.freeze({ SCHEDULED: 'Scheduled', COMPLETED: 'Completed', CANCELLED: 'Cancelled' });


export class Appointment {
  static TYPES = Object.freeze({ Consultation: 30, 'Follow-up': 20, 'Check-up': 45 }); 

  static types() { return Object.keys(Appointment.TYPES); }

  #id;
  #patientId;
  #personnelId;
  #type;
  #date;
  #time;
  #reason;
  #status;
  #createdAt;
  #outcome = null; 

  constructor(id, data) {
    const errors = {};
    const patientId = cleanText(data.patientId);
    const personnelId = cleanText(data.personnelId);
    const type = cleanText(data.type);
    const date = cleanText(data.date);
    const time = cleanText(data.time);
    const reason = cleanText(data.reason);
    const status = data.status ?? STATUS.SCHEDULED;
    if (!patientId) errors.patientId = 'Choose a patient.';
    if (!personnelId) errors.personnelId = 'Choose a doctor or nurse.';
    if (!Object.hasOwn(Appointment.TYPES, type)) errors.type = 'Choose an appointment type.';
    if (!isValidDate(date)) errors.date = 'Choose the appointment date.';
    if (!/^\d{2}:\d{2}$/.test(time)) errors.time = 'Choose the appointment time.';
    if (reason.length < 2) errors.reason = 'Enter the reason for the appointment.';
    else if (reason.length > 200) errors.reason = 'Keep the reason under 200 characters.';
    if (!Object.values(STATUS).includes(status)) errors.status = 'Invalid status.';
    throwIfInvalid(errors);
    this.#id = id;
    this.#patientId = patientId;
    this.#personnelId = personnelId;
    this.#type = type;
    this.#date = date;
    this.#time = time;
    this.#reason = reason;
    this.#status = status;
    this.#createdAt = data.createdAt ?? Date.now();
    if (status !== STATUS.SCHEDULED) this.#outcome = Appointment.#makeOutcome(data); 
  }

  static #makeOutcome(d) {
    return Object.freeze({
      diagnosis: cleanText(d.diagnosis), treatment: cleanText(d.treatment), notes: String(d.notes ?? '').trim(),
      fee: Number(d.fee) || 0, closedAt: d.closedAt ?? Date.now(),
      patientName: d.patientName ?? '', personnelName: d.personnelName ?? '',
    });
  }

  get id() { return this.#id; }
  get patientId() { return this.#patientId; }
  get personnelId() { return this.#personnelId; }
  get type() { return this.#type; }
  get date() { return this.#date; }
  get time() { return this.#time; }
  get reason() { return this.#reason; }
  get status() { return this.#status; }
  get createdAt() { return this.#createdAt; }
  get isScheduled() { return this.#status === STATUS.SCHEDULED; }
  get durationMinutes() { return Appointment.TYPES[this.#type]; }
  get endTime() { return fromMinutes(toMinutes(this.#time) + this.durationMinutes); }
  get diagnosis() { return this.#outcome?.diagnosis ?? ''; }
  get treatment() { return this.#outcome?.treatment ?? ''; }
  get notes() { return this.#outcome?.notes ?? ''; }
  get fee() { return this.#outcome?.fee ?? 0; }
  get closedAt() { return this.#outcome?.closedAt ?? null; }
  get patientName() { return this.#outcome?.patientName ?? ''; }
  get personnelName() { return this.#outcome?.personnelName ?? ''; }

  overlaps(other) {
    if (this.#date !== other.date) return false;
    return toMinutes(this.#time) < toMinutes(other.endTime) && toMinutes(other.time) < toMinutes(this.endTime);
  }

  startsAt() {
    return new Date(`${this.#date}T${this.#time}`).getTime();
  }
  complete(details) { this.#close(STATUS.COMPLETED, details); }
  cancel(details = {}) { this.#close(STATUS.CANCELLED, { ...details, fee: 0 }); }

  #close(status, details) {
    if (!this.isScheduled) {
      const action = status === STATUS.COMPLETED ? 'completed' : 'cancelled';
      throw new Error(`Only a scheduled appointment can be ${action} (this one is ${this.#status.toLowerCase()}).`);
    }
    this.#status = status;
    this.#outcome = Appointment.#makeOutcome(details);
  }

  toJSON() {
    return {
      id: this.#id, type: this.#type, patientId: this.#patientId, personnelId: this.#personnelId,
      date: this.#date, time: this.#time, reason: this.#reason, status: this.#status, createdAt: this.#createdAt,
      ...(this.#outcome ?? {}),
    };
  }
}
