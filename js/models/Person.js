import { validatePerson, throwIfInvalid } from './helpers.js';


export class Person {
  #id;
  #name;
  #age;
  #sex;
  #phone;

  constructor(id, data) {
    if (new.target === Person) throw new TypeError('Person is abstract and cannot be instantiated.');
    const { out, errors } = validatePerson(data);
    throwIfInvalid(errors);
    this.#id = id;
    this.#name = out.name;
    this.#age = out.age;
    this.#sex = out.sex;
    this.#phone = out.phone;
  }

  get id() { return this.#id; }
  get name() { return this.#name; }
  get age() { return this.#age; }
  get sex() { return this.#sex; }
  get phone() { return this.#phone; }

  set name(value) { this.#change({ name: value }); }
  set age(value) { this.#change({ age: value }); }
  set sex(value) { this.#change({ sex: value }); }
  set phone(value) { this.#change({ phone: value }); }
  #change(changes) {
    const { out, errors } = validatePerson({ name: this.#name, age: this.#age, sex: this.#sex, phone: this.#phone, ...changes });
    throwIfInvalid(errors);
    this.#name = out.name;
    this.#age = out.age;
    this.#sex = out.sex;
    this.#phone = out.phone;
  }

  
  getRole() {
    throw new Error(`${this.constructor.name} must implement getRole().`);
  }

  toJSON() {
    return { id: this.#id, name: this.#name, age: this.#age, sex: this.#sex, phone: this.#phone };
  }
}
