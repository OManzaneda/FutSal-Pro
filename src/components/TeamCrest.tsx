import React, { useState, useMemo } from 'react';
import { Team } from '../types';
import { generateHeraldicCrestPng } from '../utils/crestCanvasGenerator';

interface TeamCrestProps {
  team?: Team;
  name?: string;
  size?: number;
  className?: string;
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ 
  team, 
  name, 
  size = 44,
  className = '' 
}) => {
  const [imgError, setImgError] = useState(false);
  const pColor = team?.primaryColor || '#1e40af';
  const sColor = team?.secondaryColor || '#3b82f6';
  const teamName = name || team?.name || 'FUTSAL';
  const cleanInitials = teamName
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase() || 'FC';

  const height = Math.round(size * 1.14);

  // Generate crisp 3x PNG data URL for heraldic shield
  const heraldicPngUrl = useMemo(() => {
    return generateHeraldicCrestPng(pColor, sColor, cleanInitials, size, height);
  }, [pColor, sColor, cleanInitials, size, height]);

  // If team has a valid logo image, render it inside a clean border box
  if (team?.logoUrl && team.logoUrl.trim() !== '' && !imgError) {
    return (
      <div 
        data-team-crest="true"
        data-logo-url={team.logoUrl}
        className={`shrink-0 flex items-center justify-center ${className}`}
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        <img 
          src={team.logoUrl} 
          alt={teamName}
          className="w-full h-full object-contain block drop-shadow-sm" 
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  // Pre-rendered 3x High-Resolution Heraldic Club Shield
  // Rendered as an inlined PNG data URL to ensure 100% flawless compatibility with Canvas, html-to-image, and PDF exports
  return (
    <div 
      data-team-crest="true"
      data-logo-url=""
      data-is-svg="false"
      data-p-color={pColor}
      data-s-color={sColor}
      data-initials={cleanInitials}
      className={`shrink-0 flex items-center justify-center select-none ${className}`}
      style={{ width: `${size}px`, height: `${height}px` }}
    >
      <img 
        src={heraldicPngUrl} 
        alt={`Escudo ${teamName}`}
        className="w-full h-full object-contain block"
        style={{ width: `${size}px`, height: `${height}px` }}
        draggable={false}
      />
    </div>
  );
};

