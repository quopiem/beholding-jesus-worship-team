export function monthDays(year: number, month: number) {
  const offset = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const slots = Math.ceil((offset + days) / 7) * 7;
  const prefix = year + '-' + String(month + 1).padStart(2, '0') + '-';
  return Array.from({ length: slots }, (_, i) => {
    const day = i - offset + 1;
    return day < 1 || day > days ? null : { day, date: prefix + String(day).padStart(2, '0') };
  });
}
