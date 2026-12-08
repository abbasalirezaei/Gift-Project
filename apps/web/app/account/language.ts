export function translator(locale: string) {
  return (persian: string, english: string) => locale === 'en-US' ? english : persian;
}
