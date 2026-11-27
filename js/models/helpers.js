
export const SEXES = ['Female', 'Male', 'Other'];

export const cleanText = v => String(v ?? '').trim().replace(/\s+/g, ' ');


export function throwIfInvalid(errors) {
  if (!Object.keys(errors).length) return;
  const err = new Error(Object.values(errors)[0]);
  err.name = 'ValidationError';
  err.errors = errors;
  throw err;
}


export function validatePerson(data) {
  const errors = {};
  const out = {};
  out.name = cleanText(data.name);
  if (!out.name) errors.name = 'Name is required.';
  else if (!/^[\p{L}][\p{L}\p{M}\s.'-]{1,79}$/u.test(out.name)) errors.name = 'Enter a valid name (2–80 letters, spaces, hyphens or apostrophes).';

  const age = cleanText(data.age);
  if (age === '') errors.age = 'Age is required.';
  else if (!/^\d{1,3}$/.test(age) || +age > 120) errors.age = 'Enter a whole number between 0 and 120.';
  out.age = +age;

  out.sex = cleanText(data.sex) || 'Other';
  if (!SEXES.includes(out.sex)) errors.sex = 'Choose a valid option.';

  out.phone = cleanText(data.phone);
  if (out.phone && !/^[+()\d][\d\s()+-]{5,19}$/.test(out.phone)) errors.phone = 'Enter a valid phone number.';
  return { out, errors };
}
export const toMinutes = hhmm => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

export const dateStr = d => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return dateStr(x);
};

export const isValidDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00`)) && dateStr(`${s}T00:00`) === s;
