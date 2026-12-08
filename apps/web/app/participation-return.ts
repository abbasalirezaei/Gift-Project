export function participationReturn(value: unknown) {
  return typeof value === 'string' && /^\/c\/[a-z\d_-]{1,120}\/(?:gift\/suggest|vote|contribute)$/i.test(value)
    ? value
    : undefined;
}

export function participationLogin(path: string) {
  const destination = participationReturn(path);
  return destination ? `/login?returnTo=${encodeURIComponent(destination)}` : '/login';
}
