import { MedicalPersonnel } from './MedicalPersonnel.js';
import { cleanText, throwIfInvalid } from './helpers.js';

export class Nurse extends MedicalPersonnel {
  static FLAT_FEE = 150;

  #assignedArea;

  constructor(id, data) {
    super(id, data);
    const area = cleanText(data.assignedArea);
    if (!area) throwIfInvalid({ assignedArea: 'Assigned area is required.' });
    this.#assignedArea = area;
  }

  get assignedArea() { return this.#assignedArea; }
  getRole() { return 'Nurse'; }
  getTitle() { return `Nurse ${this.name}`; }
  getSpecialty() { return this.#assignedArea; }
  getBaseFee() { return Nurse.FLAT_FEE; }
  canHandle(type) { return type === 'Check-up'; } 

  calculateFee(type) {
    return Nurse.FLAT_FEE + (type === 'Check-up' ? MedicalPersonnel.LAB_CHARGE : 0);
  }

  toJSON() {
    return { ...super.toJSON(), role: 'Nurse', assignedArea: this.#assignedArea };
  }
}
