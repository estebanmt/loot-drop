/**
 * Fills `{name}` placeholders: `format("Sala {room}", { room: 3 })` → "Sala 3". Unknown names stay as written.
 * A module of its own so client components can use it without importing the dictionaries (step 26); `@/i18n`
 * re-exports it for the server.
 */
export function format(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}
