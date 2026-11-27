import { addDays } from '../models/helpers.js';

const workingDay = (clinic, staff, offset) => {
  const step = offset < 0 ? -1 : 1;
  let d = addDays(clinic.now, offset);
  while (!staff.workDays.includes(new Date(`${d}T00:00`).getDay())) d = addDays(`${d}T00:00`, step);
  return d;
};

export function seedClinic(clinic) {
  const day = { workDays: [1, 2, 3, 4, 5], startTime: '08:00', endTime: '17:00' };
  const reyes = clinic.addPersonnel('Doctor', { name: 'Maria Reyes', age: 41, sex: 'Female', phone: '0917 555 0101', specialization: 'General Medicine', licenseNo: 'PRC-0412345', consultationFee: 500, ...day });
  const santos = clinic.addPersonnel('Doctor', { name: 'Jose Santos', age: 47, sex: 'Male', phone: '0917 555 0102', specialization: 'Pediatrics', licenseNo: 'PRC-0398122', consultationFee: 700, workDays: [1, 3, 5], startTime: '09:00', endTime: '15:00' });
  const cruz = clinic.addPersonnel('Doctor', { name: 'Ana Cruz', age: 38, sex: 'Female', phone: '0917 555 0103', specialization: 'Dermatology', licenseNo: 'PRC-0455671', consultationFee: 800, workDays: [2, 4, 6], startTime: '10:00', endTime: '16:00' });
  const lim = clinic.addPersonnel('Nurse', { name: 'Paolo Lim', age: 29, sex: 'Male', phone: '0917 555 0201', assignedArea: 'Triage & vitals', ...day });
  clinic.addPersonnel('Nurse', { name: 'Carla Mendoza', age: 31, sex: 'Female', phone: '0917 555 0202', assignedArea: 'Immunization', workDays: [1, 2, 3, 4, 5], startTime: '08:00', endTime: '16:00' });

  const people = [
    ['Juan Dela Cruz', 34, 'Male', '0918 222 1001', 'Brgy. Poblacion, Nagcarlan, Laguna'],
    ['Liza Garcia', 28, 'Female', '0918 222 1002', 'Brgy. Banago, Nagcarlan, Laguna'],
    ['Mark Villanueva', 9, 'Male', '0918 222 1003', 'Brgy. Sulsuguin, Nagcarlan, Laguna'],
    ['Elena Torres', 62, 'Female', '0918 222 1004', 'Brgy. Bambang, Nagcarlan, Laguna'],
    ['Ramon Bautista', 51, 'Male', '0918 222 1005', 'Brgy. Oples, Nagcarlan, Laguna'],
    ['Sofia Ramos', 23, 'Female', '0918 222 1006', 'Brgy. Poblacion, Nagcarlan, Laguna'],
  ];
  const [juan, liza, mark, elena, ramon, sofia] = people.map(([name, age, sex, phone, address]) =>
    clinic.registerPatient({ name, age, sex, phone, address }));

  const book = (patient, staff, type, offset, time, reason) =>
    clinic.scheduleAppointment({ patientId: patient.id, personnelId: staff.id, type, date: workingDay(clinic, staff, offset), time, reason }, { force: true });

  const past = [
    [juan, reyes, 'Consultation', -9, '09:00', 'Persistent cough', 'Acute bronchitis', 'Rest, fluids, prescribed antibiotics'],
    [elena, reyes, 'Check-up', -6, '10:00', 'Annual physical examination', 'Mild hypertension', 'Low-salt diet, monthly BP monitoring'],
    [mark, santos, 'Consultation', -5, '09:30', 'Fever and sore throat', 'Tonsillitis', 'Paracetamol and amoxicillin for 7 days'],
    [sofia, cruz, 'Consultation', -4, '11:00', 'Skin rash on arms', 'Contact dermatitis', 'Topical corticosteroid cream'],
  ];
  for (const [p, s, type, off, time, reason, diagnosis, treatment] of past) {
    const a = book(p, s, type, off, time, reason);
    clinic.completeAppointment(a.id, { diagnosis, treatment });
  }
  const cancelled = book(ramon, reyes, 'Follow-up', -3, '14:00', 'Blood pressure follow-up');
  clinic.cancelAppointment(cancelled.id, 'Patient was out of town');
  const followUp = book(juan, reyes, 'Follow-up', -2, '09:00', 'Cough follow-up');
  clinic.completeAppointment(followUp.id, { diagnosis: 'Recovered, lungs clear', treatment: 'No further medication needed' });

  book(elena, reyes, 'Follow-up', 0, '15:30', 'Blood pressure follow-up');
  book(liza, reyes, 'Consultation', 1, '09:00', 'Headache and dizziness');
  book(mark, santos, 'Follow-up', 2, '10:00', 'Tonsillitis follow-up');
  book(ramon, lim, 'Check-up', 2, '08:30', 'Blood pressure and blood sugar check');
  book(sofia, cruz, 'Follow-up', 3, '11:00', 'Rash follow-up');
  book(juan, lim, 'Check-up', 4, '13:00', 'Pre-employment vitals');
}
