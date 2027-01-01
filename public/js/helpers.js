// Small helpers used across the page.
export const $ = id => document.getElementById(id);

// Use on any text that did not come from our own code, before putting it in HTML.
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export const OLA_CREDIT = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Ola Maps</a>';
