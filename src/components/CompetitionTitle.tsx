import React from 'react';

export function renderCompetitionTitle(name?: string) {
  if (!name) return '';
  const parts = name.split('-');
  if (parts.length <= 1) return name;
  const mainTitle = parts[0].trim();
  const subTitle = parts.slice(1).join('-').trim();
  return (
    <span className="block">
      <span className="block">{mainTitle}</span>
      {subTitle && (
        <span className="block text-xs sm:text-sm font-semibold text-blue-300 mt-0.5 tracking-tight">
          - {subTitle}
        </span>
      )}
    </span>
  );
}
