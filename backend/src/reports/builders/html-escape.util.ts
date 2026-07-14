/**
 * Report HTML is rendered by a real browser (Puppeteer) rather than drawn as glyphs like the
 * old pdfkit output, so any unescaped user-controlled string (member name, event title, email)
 * would be interpreted as markup — escape everything that isn't a literal we wrote ourselves.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
