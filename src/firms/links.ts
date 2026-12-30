/** Links to other sites. Only https, and always shown with the name of the site, so nobody presses one without knowing where it goes. */
export function https(s: string): string | null {
  const t = s.trim();
  if (!/^https:\/\//i.test(t) || /\s/.test(t)) return null;
  try { const u = new URL(t); return u.protocol === 'https:' && u.hostname.includes('.') && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export const site = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
