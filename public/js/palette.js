// Colour helpers: part groups and per-category themes.

export const GROUP_COLORS = {
  机身: '#4b5563',
  动力: '#c0392b',
  航电: '#16a34a',
  载荷: '#7c3aed',
  起落架: '#374151',
  气动面: '#0ea5e9',
};

export const CATEGORY_THEME = {
  multirotor: { sky: '#dbeafe', accent: '#2563eb' },
  fixedwing: { sky: '#e0f2fe', accent: '#0284c7' },
  vtol: { sky: '#ede9fe', accent: '#7c3aed' },
  fpv: { sky: '#fee2e2', accent: '#dc2626' },
  hexacopter: { sky: '#dcfce7', accent: '#16a34a' },
};

export const HIGHLIGHT = '#ff8a00';

export function themeFor(categoryId) {
  return CATEGORY_THEME[categoryId] || CATEGORY_THEME.multirotor;
}

export function groupColor(group) {
  return GROUP_COLORS[group] || '#6b7280';
}
