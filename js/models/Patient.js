import { Person } from './Person.js';
import { cleanText, throwIfInvalid } from './helpers.js';


export class Patient extends Person {
  #address;
  #registeredAt;

  constructor(id, data, registeredAt = Date.now()) {
    super(id, data);
    this.#address = Patient.#cleanAddress(data.address);
    this.#registeredAt = registeredAt;
  }

  static #cleanAddress(value) {
    const address = cleanText(value);
    if (address.length > 120) throwIfInvalid({ address: 'Keep the address under 120 characters.' });
    return address;
  }

  get address() { return this.#address; }
  get registeredAt() { return this.#registeredAt; }

  set address(value) { this.#address = Patient.#cleanAddress(value); }

  
  update(data) {
    new Patient(this.id, data); 
    this.name = data.name;
    this.age = data.age;
    this.sex = data.sex;
    this.phone = data.phone;
    this.address = data.address;
  }

  getRole() { return 'Patient'; }

  toJSON() {
    return { ...super.toJSON(), address: this.#address, registeredAt: this.#registeredAt };
  }

  static fromJSON(d) {
    return new Patient(d.id, d, d.registeredAt);
  }
}
