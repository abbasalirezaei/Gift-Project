const dayMs = 86_400_000;
const persian = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  timeZone: 'Asia/Tehran', year: 'numeric', month: 'numeric', day: 'numeric',
});

function parts(date: Date) {
  const values = Object.fromEntries(persian.formatToParts(date).map(part => [part.type, Number(part.value)]));
  return { year: values.year, month: values.month, day: values.day };
}

export function annualDay(date: Date) {
  return parts(date).day;
}

export function nextAnnualOccasion(date: Date, originalDay: number) {
  const start = parts(date);
  let last: Date | undefined;
  for (let offset = 360; offset <= 371; offset++) {
    const candidate = new Date(+date + offset * dayMs);
    const current = parts(candidate);
    if (current.year !== start.year + 1 || current.month !== start.month || current.day > originalDay) continue;
    last = candidate;
    if (current.day === originalDay) break;
  }
  if (!last) throw new Error('Could not resolve the next Persian occurrence');
  return last;
}
