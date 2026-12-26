export function formatEffort(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  const text = hours.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return `${text} ${hours === 1 ? 'hour' : 'hours'}`;
}
