const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa testo da inserire in HTML (contenuto o attributi tra virgolette). */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** Escapa e converte gli a-capo in <br/>. */
export function escapeHtmlMultiline(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

/** Accetta solo URL http(s); altrimenti restituisce '#'. Il risultato è già escapato. */
export function safeHref(url: unknown): string {
  const str = String(url ?? '').trim();
  return /^https?:\/\//i.test(str) ? escapeHtml(str) : '#';
}
