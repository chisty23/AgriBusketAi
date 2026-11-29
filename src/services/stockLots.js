function parseExpiryDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const calendarDate = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== value) return false;
  // Keep the lot valid through the end of its expiry date in Bangladesh (UTC+06:00).
  return new Date(`${value}T23:59:59.999+06:00`);
}

module.exports = { parseExpiryDate };
