import { MedicalPersonnel } from './MedicalPersonnel.js';
import { cleanText, throwIfInvalid } from './helpers.js';

export class Doctor extends MedicalPersonnel {
  #specialization;
  #licenseNo;
  #consultationFee;

  constructor(id, data) {
    super(id, data);
    const errors = {};
    this.#specialization = cleanText(data.specialization);
    if (!this.#specialization) errors.specialization = 'Specialization is required.';
    this.#licenseNo = cleanText(data.licenseNo);
    if (!this.#licenseNo) errors.licenseNo = 'License number is required.';
    const fee = Number(data.consultationFee);
    if (data.consultationFee === '' || data.consultationFee == null || !Number.isFinite(fee) || fee < 0 || fee > 100000) {
      errors.consultationFee = 'Enter a consultation fee between 0 and 100,000.';
    }
    throwIfInvalid(errors);
    this.#consultationFee = fee;
  }

  get specialization() { return this.#specialization; }
  get licenseNo() { return this.#licenseNo; }
  get consultationFee() { return this.#consultationFee; }
  getRole() { return 'Doctor'; }
  getTitle() { return `Dr. ${this.name}`; }
  getSpecialty() { return this.#specialization; }
  getBaseFee() { return this.#consultationFee; }
  canHandle() { return true; } 

  calculateFee(type) {
    if (type === 'Follow-up') return this.#consultationFee * 0.5;
    if (type === 'Check-up') return this.#consultationFee + MedicalPersonnel.LAB_CHARGE;
    return this.#consultationFee;
  }

  toJSON() {
    return {
      ...super.toJSON(), role: 'Doctor', specialization: this.#specialization,
      licenseNo: this.#licenseNo, consultationFee: this.#consultationFee,
    };
  }
}
