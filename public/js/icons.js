// Simple line icons, drawn for this page. Use icon('metro') inside HTML. They are decoration, so always keep the words too.
const SHAPES = {
  metro: '<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12M9 14h.01M15 14h.01M9 17l-2 4M15 17l2 4"/>',
  bus: '<rect x="4" y="5" width="16" height="12" rx="2"/><path d="M4 11h16M12 5v6"/><circle cx="8" cy="18" r="1.5"/><circle cx="16" cy="18" r="1.5"/>',
  food: '<path d="M6 3v6a3 3 0 0 0 6 0V3M9 3v18M17 21V3c-3 2-3 8 0 10"/>',
  cafe: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2.5 2.5 0 0 1 0 5h-2M9 3v3M12 3v3"/>',
  grocery: '<path d="M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9 14v3M15 14v3"/>',
  shopping: '<path d="M6 8h12l1 12H5zM9 11V7a3 3 0 0 1 6 0v4"/>',
  nightlife: '<path d="M5 4h14l-7 8zM12 12v8M8 20h8"/>',
  gym: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  park: '<path d="M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4"/>',
  health: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  school: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5"/>',
  work: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  friend: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 2-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.500c2 1 3 2.500 3 5.500"/>',
  ok: '<path d="M5 12l5 5 9-10"/>',
  warn: '<path d="M12 4l9 16H3zM12 10v4M12 17v.01"/>',
  up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 4v15M6 13l6 6 6-6"/>',
};
export const icon = name => `<svg class="icon ${name}" viewBox="0 0 24 24" aria-hidden="true">${SHAPES[name] || ''}</svg>`;
