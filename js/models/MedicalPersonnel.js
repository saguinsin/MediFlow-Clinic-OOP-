import { Person } from './Person.js';
import { cleanText, throwIfInvalid } from './helpers.js';

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];


export class MedicalPersonnel extends Person {
  static LAB_CHARGE = 300; 

  #workDays;
  #startTime;
  #endTime;

  constructor(id, data) {
    if (new.target === MedicalPersonnel) throw new TypeError('MedicalPersonnel is abstract and cannot be instantiated.');
    super(id, data);
    const days = [].concat(data.workDays ?? [1, 2, 3, 4, 5]).map(Number).filter(d => d >= 0 && d <= 6);
    const start = cleanText(data.startTime) || '08:00';
    const end = cleanText(data.endTime) || '17:00';
    const errors = {};
    if (!days.length) errors.workDays = 'Choose at least one working day.';
    if (!/^\d{2}:\d{2}$/.test(start)) errors.startTime = 'Enter a start time.';
    if (!/^\d{2}:\d{2}$/.test(end)) errors.endTime = 'Enter an end time.';
    else if (end <= start) errors.endTime = 'End time must be after the start time.';
    throwIfInvalid(errors);
    this.#workDays = [...new Set(days)].sort();
    this.#startTime = start;
    this.#endTime = end;
  }

  get workDays() { return [...this.#workDays]; }
  get startTime() { return this.#startTime; }
  get endTime() { return this.#endTime; }

  workingHoursLabel() {
    return `${this.#workDays.map(d => DAYS[d]).join(', ')} · ${this.#startTime}–${this.#endTime}`;
  }

  isWorkingAt(dateStr, startTime, endTime) {
    const day = new Date(`${dateStr}T00:00`).getDay();
    return this.#workDays.includes(day) && startTime >= this.#startTime && endTime <= this.#endTime;
  }

  
  getTitle() { throw new Error(`${this.constructor.name} must implement getTitle().`); }
  getSpecialty() { throw new Error(`${this.constructor.name} must implement getSpecialty().`); }
  getBaseFee() { throw new Error(`${this.constructor.name} must implement getBaseFee().`); }
  canHandle() { throw new Error(`${this.constructor.name} must implement canHandle().`); }
  calculateFee() { throw new Error(`${this.constructor.name} must implement calculateFee().`); }

  toJSON() {
    return { ...super.toJSON(), workDays: this.#workDays, startTime: this.#startTime, endTime: this.#endTime };
  }
}
