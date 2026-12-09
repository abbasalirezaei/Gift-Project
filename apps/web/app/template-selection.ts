export function selectedCardTheme(value: unknown) {
  return value === 'HELLO_BABY' || value === 'TAZHIB' || value === 'HAFT_RANG' || value === 'GOL_MORGH' ? value : undefined;
}

export function selectedDisplayMode(value: unknown) {
  return value === 'CARD' || value === 'BOARD' ? value : undefined;
}

export function selectedTemplateSlug(value: unknown) {
  return typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : undefined;
}

export function creationIntent(create: unknown, theme: unknown, mode?: unknown, template?: unknown) {
  const selected = selectedCardTheme(theme);
  const displayMode = selectedDisplayMode(mode);
  if (!selected && !displayMode && create !== '1') return;
  const params = new URLSearchParams();
  if (selected) params.set('theme', selected);
  if (displayMode) params.set('mode', displayMode);
  const slug = selected && selectedTemplateSlug(template);
  if (slug) params.set('template', slug);
  const destination = params.size ? `/create?${params}` : '/create';
  const authQuery = params.size ? `create=1&${params}` : 'create=1';
  return { destination, authQuery };
}
