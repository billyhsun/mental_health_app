export function ageFromBirthDate(value, today = new Date()) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  const [year, month, day] = value.split('-').map(Number);
  const birthdayPending = today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day);
  return today.getFullYear() - year - Number(birthdayPending);
}

export function regionFromEthnicity(value) {
  const ethnicity = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (['east asian', 'southeast asian', 'south asian'].includes(ethnicity)) return 'East';
  if (['caucasian', 'white', 'latino or hispanic'].includes(ethnicity)) return 'West';
  return 'Other';
}
