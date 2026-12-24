import React, { useState } from 'react';
import { cn } from '../lib/utils';
import { Sparkles, Eye, RotateCw } from 'lucide-react';

interface AnimatedFutSalAppLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  showSampleToggle?: boolean;
}

export const AnimatedFutSalAppLogo: React.FC<AnimatedFutSalAppLogoProps> = ({
  className,
  size = 'md',
  showTagline = false,
  interactive = true,
  onClick,
  showSampleToggle = false
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isTurbo, setIsTurbo] = useState(false);
  const [showSample, setShowSample] = useState(false);

  // Trigger temporary turbo speed on click
  const handleClick = (e: React.MouseEvent) => {
    if (onClick) onClick();
    if (!interactive) return;
    setIsTurbo(true);
    setTimeout(() => setIsTurbo(false), 2400);
  };

  // Dimensions based on size
  const sizeConfig = {
    sm: {
      container: 'h-11 px-2.5 py-1',
      fontSize: 'text-base sm:text-lg',
      ballSize: 18,
      orbitRx: 54,
      orbitRy: 15,
      svgWidth: 156,
      svgHeight: 50,
      appBadge: 'text-[9px] px-1.5 py-0.5',
      appMargin: 'ml-2.5 sm:ml-3',
      taglineSize: 'text-[8px]'
    },
    md: {
      container: 'h-16 sm:h-18 px-4 py-2',
      fontSize: 'text-2xl sm:text-3xl',
      ballSize: 26,
      orbitRx: 86,
      orbitRy: 22,
      svgWidth: 245,
      svgHeight: 74,
      appBadge: 'text-[11px] px-2.5 py-0.5',
      appMargin: 'ml-3.5 sm:ml-4',
      taglineSize: 'text-[10px]'
    },
    lg: {
      container: 'h-24 sm:h-28 px-6 py-3',
      fontSize: 'text-4xl sm:text-5xl',
      ballSize: 38,
      orbitRx: 126,
      orbitRy: 30,
      svgWidth: 355,
      svgHeight: 104,
      appBadge: 'text-xs sm:text-sm px-3 py-1',
      appMargin: 'ml-4.5 sm:ml-5',
      taglineSize: 'text-xs'
    },
    xl: {
      container: 'h-32 sm:h-36 px-8 py-4',
      fontSize: 'text-5xl sm:text-6xl',
      ballSize: 48,
      orbitRx: 158,
      orbitRy: 38,
      svgWidth: 440,
      svgHeight: 128,
      appBadge: 'text-sm sm:text-base px-3.5 py-1.5',
      appMargin: 'ml-5 sm:ml-6',
      taglineSize: 'text-sm'
    }
  }[size];

  // If user toggles to inspect the static backed-up sample
  if (showSample) {
    return (
      <div className={cn("flex flex-col items-center gap-2", className)}>
        <div className="relative group rounded-2xl overflow-hidden border border-emerald-500/30 shadow-xl bg-zinc-950 p-2">
          <img
            src="/futsal_icon_option2.jpg"
            alt="FutSalApp Muestra Original"
            className={cn(
              "object-cover rounded-xl transition-all",
              size === 'sm' && "w-16 h-16",
              size === 'md' && "w-28 h-28",
              size === 'lg' && "w-40 h-40",
              size === 'xl' && "w-52 h-52"
            )}
          />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="text-[10px] font-bold text-white bg-black/70 px-2 py-1 rounded-md">
              Muestra Guardada
            </span>
          </div>
        </div>
        {showSampleToggle && (
          <button
            type="button"
            onClick={() => setShowSample(false)}
            className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 transition-all hover:bg-emerald-500/20"
          >
            <RotateCw className="w-3 h-3" />
            <span>Ver animación 3D</span>
          </button>
        )}
      </div>
    );
  }

  const animDuration = isTurbo ? '1.2s' : isHovered ? '2.4s' : '4s';

  return (
    <div
      className={cn(
        "relative select-none flex flex-col items-center justify-center transition-all",
        interactive && "cursor-pointer group",
        sizeConfig.container,
        className
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
      title={interactive ? "¡Haz clic para acelerar el balón o interactuar!" : "FutSalApp"}
    >
      <style>{`
        @keyframes fsa-orbit-track {
          0% {
            stroke-dashoffset: 0;
          }
          100% {
            stroke-dashoffset: -120;
          }
        }

        @keyframes fsa-ball-orbit {
          0% {
            transform: translate3d(-${sizeConfig.orbitRx}px, 0px, 0) scale(0.72);
            z-index: 5;
            filter: drop-shadow(0 0 4px rgba(16,185,129,0.3)) brightness(0.85);
            opacity: 0.85;
          }
          25% {
            transform: translate3d(0px, ${sizeConfig.orbitRy}px, 0) scale(1.22);
            z-index: 35;
            filter: drop-shadow(0 10px 18px rgba(16,185,129,0.85)) drop-shadow(0 0 12px rgba(52,211,153,0.7)) brightness(1.25);
            opacity: 1;
          }
          50% {
            transform: translate3d(${sizeConfig.orbitRx}px, 0px, 0) scale(0.95);
            z-index: 35;
            filter: drop-shadow(0 4px 8px rgba(16,185,129,0.5)) brightness(1);
            opacity: 0.95;
          }
          75% {
            transform: translate3d(0px, -${sizeConfig.orbitRy}px, 0) scale(0.65);
            z-index: 5;
            filter: drop-shadow(0 0 2px rgba(16,185,129,0.2)) brightness(0.75);
            opacity: 0.7;
          }
          100% {
            transform: translate3d(-${sizeConfig.orbitRx}px, 0px, 0) scale(0.72);
            z-index: 5;
            filter: drop-shadow(0 0 4px rgba(16,185,129,0.3)) brightness(0.85);
            opacity: 0.85;
          }
        }

        @keyframes fsa-ball-spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes fsa-text-shimmer {
          0%, 100% {
            background-position: -200% 0;
          }
          50% {
            background-position: 200% 0;
          }
        }

        @keyframes fsa-pulse-sal {
          0%, 100% {
            transform: translateY(0) scale(1);
            filter: drop-shadow(0 0 8px rgba(16,185,129,0.4));
          }
          50% {
            transform: translateY(-2px) scale(1.04);
            filter: drop-shadow(0 0 16px rgba(16,185,129,0.85)) drop-shadow(0 0 28px rgba(52,211,153,0.5));
          }
        }

        @keyframes fsa-float-fut {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
          }
          50% {
            transform: translateY(-1.5px) rotate(-0.5deg);
          }
        }

        @keyframes fsa-float-app {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
          }
          50% {
            transform: translateY(1.5px) rotate(1deg);
          }
        }

        @keyframes fsa-glow-ring {
          0%, 100% {
            opacity: 0.35;
            transform: scale(0.98);
          }
          50% {
            opacity: 0.75;
            transform: scale(1.02);
          }
        }
      `}</style>

      {/* Ambient background glow */}
      <div 
        className={cn(
          "absolute inset-0 rounded-3xl pointer-events-none transition-all duration-500",
          isHovered || isTurbo 
            ? "bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-emerald-500/20 blur-xl scale-110" 
            : "bg-emerald-500/5 blur-lg scale-95"
        )} 
      />

      {/* Main Orbit Canvas Area */}
      <div className="relative flex items-center justify-center">
        {/* Orbital Ellipse Trail SVG */}
        <svg
          className="absolute pointer-events-none overflow-visible"
          width={sizeConfig.svgWidth}
          height={sizeConfig.svgHeight}
          viewBox={`0 0 ${sizeConfig.svgWidth} ${sizeConfig.svgHeight}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="orbitGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.8" />
              <stop offset="50%" stopColor="#34D399" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.7" />
            </linearGradient>
            <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Background orbital ring with neon glow */}
          <ellipse
            cx={sizeConfig.svgWidth / 2}
            cy={sizeConfig.svgHeight / 2}
            rx={sizeConfig.orbitRx}
            ry={sizeConfig.orbitRy}
            stroke="url(#orbitGradient)"
            strokeWidth={size === 'sm' ? "1.5" : "2"}
            strokeDasharray="6 8"
            style={{
              animation: `fsa-orbit-track ${isTurbo ? '1.5s' : '4s'} linear infinite`,
              filter: isHovered || isTurbo ? 'url(#neonGlow)' : 'none'
            }}
            opacity={isHovered || isTurbo ? 0.9 : 0.55}
          />

          {/* Secondary subtle halo ring */}
          <ellipse
            cx={sizeConfig.svgWidth / 2}
            cy={sizeConfig.svgHeight / 2}
            rx={sizeConfig.orbitRx * 0.96}
            ry={sizeConfig.orbitRy * 0.94}
            stroke="#10B981"
            strokeWidth="0.75"
            strokeOpacity="0.3"
            style={{
              animation: 'fsa-glow-ring 3s ease-in-out infinite'
            }}
          />
        </svg>

        {/* Orbiting Futsal Ball */}
        <div
          className="absolute pointer-events-none flex items-center justify-center"
          style={{
            animation: `fsa-ball-orbit ${animDuration} ease-in-out infinite`
          }}
        >
          {/* Inner rotating ball container */}
          <div
            style={{
              animation: `fsa-ball-spin ${isTurbo ? '0.6s' : isHovered ? '1.2s' : '2.5s'} linear infinite`
            }}
          >
            {/* Detailed Realistic Futsal Match Ball SVG */}
            <svg
              width={sizeConfig.ballSize}
              height={sizeConfig.ballSize}
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="drop-shadow-lg"
            >
              <defs>
                <radialGradient id="ballShading" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="45%" stopColor="#E2E8F0" />
                  <stop offset="75%" stopColor="#94A3B8" />
                  <stop offset="100%" stopColor="#334155" />
                </radialGradient>
                <radialGradient id="ballGlowSphere" cx="30%" cy="25%" r="65%">
                  <stop offset="0%" stopColor="#34D399" stopOpacity="0.5" />
                  <stop offset="60%" stopColor="#10B981" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#047857" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="panelGreen" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#059669" />
                  <stop offset="50%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
                <linearGradient id="panelDark" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#0F172A" />
                  <stop offset="100%" stopColor="#1E293B" />
                </linearGradient>
              </defs>

              {/* Sphere base with 3D gradient */}
              <circle cx="50" cy="50" r="47" fill="url(#ballShading)" stroke="#0F172A" strokeWidth="2.5" />

              {/* Central Pentagon Panel */}
              <polygon
                points="50,34 65,45 59,62 41,62 35,45"
                fill="url(#panelGreen)"
                stroke="#0F172A"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Radiating lines & neighboring pentagons / panels */}
              {/* Top-Right Panel */}
              <polygon
                points="65,45 80,40 85,55 74,66 59,62"
                fill="url(#panelDark)"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Top Panel */}
              <polygon
                points="50,34 50,18 64,13 74,27 65,45"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Top-Left Panel */}
              <polygon
                points="50,34 35,45 26,27 36,13 50,18"
                fill="url(#panelDark)"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Left Panel */}
              <polygon
                points="35,45 20,40 15,55 26,66 41,62"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Bottom-Left Panel */}
              <polygon
                points="41,62 26,66 33,81 48,84 50,70"
                fill="url(#panelGreen)"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Bottom-Right Panel */}
              <polygon
                points="59,62 74,66 67,81 52,84 50,70"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Futsal Technical Seams Accent */}
              <circle cx="50" cy="50" r="47" fill="url(#ballGlowSphere)" />

              {/* Specular Highlight on Ball */}
              <ellipse cx="36" cy="30" rx="14" ry="8" fill="#FFFFFF" opacity="0.45" transform="rotate(-30 36 30)" />
            </svg>
          </div>
        </div>

        {/* Central Logo Typography ("Fut", "Sal", "App") */}
        <div className="relative z-20 flex items-center font-black">
          
          {/* Word 1: "Fut" */}
          <span
            className={cn(
              "font-black tracking-tight text-white transition-transform duration-300 pr-0.5 sm:pr-1",
              sizeConfig.fontSize
            )}
            style={{
              animation: 'fsa-float-fut 3.2s ease-in-out infinite',
              textShadow: '0 2px 10px rgba(0,0,0,0.6), 0 0 16px rgba(255,255,255,0.2)'
            }}
          >
            Fut
          </span>

          {/* Word 2: "Sal" */}
          <span
            className={cn(
              "font-black tracking-normal italic bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 via-teal-300 to-green-400 transition-all duration-300 pr-1 sm:pr-1.5 inline-block",
              sizeConfig.fontSize
            )}
            style={{
              animation: `fsa-pulse-sal ${isTurbo ? '1.2s' : '2.8s'} ease-in-out infinite`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 0 10px rgba(16,185,129,0.75))'
            }}
          >
            Sal
          </span>

          {/* Word 3: "App" (Separated with clean margin to avoid overlapping with italic Sal) */}
          <div
            className={cn("flex items-center shrink-0", sizeConfig.appMargin)}
            style={{
              animation: 'fsa-float-app 3.6s ease-in-out infinite'
            }}
          >
            <span
              className={cn(
                "font-black uppercase rounded-lg border tracking-wider transition-all duration-300 flex items-center gap-1 shadow-md select-none",
                "bg-gradient-to-r from-emerald-500/20 via-zinc-900/90 to-teal-500/20 text-emerald-300 border-emerald-400/50 shadow-emerald-500/20 backdrop-blur-sm",
                sizeConfig.appBadge,
                (isHovered || isTurbo) && "border-emerald-300 text-white bg-emerald-500/30 scale-105 shadow-emerald-400/40"
              )}
            >
              <span>App</span>
              {size !== 'sm' && (
                <Sparkles className={cn(
                  "text-emerald-400 transition-all",
                  size === 'md' ? "w-2.5 h-2.5" : "w-3 h-3",
                  (isHovered || isTurbo) ? "rotate-45 text-yellow-300 scale-110" : ""
                )} />
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Subtitle / Tagline if enabled */}
      {showTagline && (
        <div className="relative z-20 mt-1 flex items-center gap-1.5 opacity-80">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
          <p className={cn("font-bold tracking-widest uppercase text-zinc-400", sizeConfig.taglineSize)}>
            Pro Match & Club Manager
          </p>
        </div>
      )}

      {/* Optional Sample Comparison Toggle Button */}
      {showSampleToggle && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowSample(true);
          }}
          className="mt-2 text-[10px] font-bold text-zinc-400 hover:text-white flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          title="Ver muestra guardada anterior"
        >
          <Eye className="w-3 h-3 text-emerald-400" />
          <span>Ver imagen estática guardada</span>
        </button>
      )}
    </div>
  );
};
