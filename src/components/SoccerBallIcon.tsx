import React from 'react';

interface SoccerBallIconProps {
  size?: number | string;
  className?: string;
  strokeWidth?: number | string;
  style?: React.CSSProperties;
  variant?: 'monochrome' | 'classic';
}

export const SoccerBallIcon: React.FC<SoccerBallIconProps> = ({
  size = 24,
  className = '',
  strokeWidth = 1.8,
  style,
  variant = 'monochrome',
}) => {
  const clipId = React.useId();

  if (variant === 'classic') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={style}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="10.2" />
          </clipPath>
        </defs>

        {/* White ball base */}
        <circle cx="12" cy="12" r="10.2" fill="#FFFFFF" />

        {/* Classic black pentagons and panel seams clipped inside sphere */}
        <g clipPath={`url(#${clipId})`}>
          {/* Radiating panel seams */}
          <line x1="12" y1="7.8" x2="12" y2="1.5" stroke="#09090B" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="16" y1="10.7" x2="22" y2="8.8" stroke="#09090B" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="14.5" y1="15.4" x2="18.2" y2="20.6" stroke="#09090B" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="9.5" y1="15.4" x2="5.8" y2="20.6" stroke="#09090B" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="8" y1="10.7" x2="2" y2="8.8" stroke="#09090B" strokeWidth="1.5" strokeLinecap="round" />

          {/* Central black pentagon */}
          <polygon points="12,7.6 16.2,10.6 14.6,15.5 9.4,15.5 7.8,10.6" fill="#09090B" />

          {/* 5 perimeter black pentagon panels */}
          <polygon points="12,4.2 15.2,2.1 13.8,-0.5 10.2,-0.5 8.8,2.1" fill="#09090B" />
          <polygon points="19.4,9.6 22.3,12.1 24.4,9.8 23.1,6.2 19.6,6.8" fill="#09090B" />
          <polygon points="16.6,18.3 15.6,22.1 18.8,23.5 21.5,20.8 19.9,17.5" fill="#09090B" />
          <polygon points="7.4,18.3 4.1,17.5 2.5,20.8 5.2,23.5 8.4,22.1" fill="#09090B" />
          <polygon points="4.6,9.6 4.4,6.8 0.9,6.2 -0.4,9.8 1.7,12.1" fill="#09090B" />
        </g>

        {/* Outer sphere border */}
        <circle cx="12" cy="12" r="10.2" stroke="#09090B" strokeWidth="1.6" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="10" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Radiating seams */}
        <line x1="12" y1="7.8" x2="12" y2="1.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="16" y1="10.7" x2="21.8" y2="8.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="14.5" y1="15.4" x2="18.1" y2="20.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="9.5" y1="15.4" x2="5.9" y2="20.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="8" y1="10.7" x2="2.2" y2="8.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />

        {/* Central pentagon */}
        <polygon points="12,7.8 16,10.7 14.5,15.4 9.5,15.4 8,10.7" fill="currentColor" />

        {/* 5 perimeter pentagons */}
        <polygon points="12,4.4 15,2.4 13.6,0 10.4,0 9,2.4" fill="currentColor" />
        <polygon points="19.2,9.7 21.9,12 24,9.8 22.8,6.5 19.4,7" fill="currentColor" />
        <polygon points="16.4,18.1 15.5,21.7 18.6,23 21.2,20.5 19.6,17.4" fill="currentColor" />
        <polygon points="7.6,18.1 4.4,17.4 2.8,20.5 5.4,23 8.5,21.7" fill="currentColor" />
        <polygon points="4.8,9.7 4.6,7 1.2,6.5 0,9.8 2.1,12" fill="currentColor" />
      </g>

      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={strokeWidth} />
    </svg>
  );
};
