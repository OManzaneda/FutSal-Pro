import React, { useEffect, useRef, useId } from 'react';

interface SubstitutionLineProps {
  fromId: string;
  toId: string;
  teamColor?: string;
  showArrows?: boolean;
}

export const SubstitutionLine: React.FC<SubstitutionLineProps> = ({ 
  fromId, 
  toId, 
  teamColor = '#f97316',
  showArrows = true
}) => {
  const lineRef = useRef<SVGLineElement>(null);
  const haloLineRef = useRef<SVGLineElement>(null);
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9]/g, '');

  const markerIdEnd = `arrow-end-${safeId}`;
  const markerIdStart = `arrow-start-${safeId}`;

  useEffect(() => {
    let animationFrameId: number;

    const isElementVisible = (el: HTMLElement | null): el is HTMLElement => {
      if (!el) return false;
      // Skip elements that are inside unmounted, closed, or backdrop-hidden dialogs
      if (el.closest('[role="dialog"], [aria-modal="true"], .modal, [data-state="closed"], [aria-hidden="true"]')) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      // Must be visible inside the viewport with a small buffer
      const buffer = 5;
      if (rect.bottom < -buffer || rect.top > window.innerHeight + buffer || rect.right < -buffer || rect.left > window.innerWidth + buffer) {
        return false;
      }
      return true;
    };

    const findTargetElement = (id: string | null | undefined): HTMLElement | null => {
      if (!id || typeof id !== 'string') return null;

      // 1. View C player IDs (pitch, bench, gk) - Most common in Live View
      let el = document.getElementById(`c-pitch-${id}`) ||
               document.getElementById(`c-bench-${id}`) ||
               document.getElementById(`c-gk-${id}`);
      if (isElementVisible(el)) return el;

      // 2. Tactical position slots (e.g. POS_0, POS_1, etc.)
      if (id.startsWith('POS_')) {
        const idx = parseInt(id.replace('POS_', ''), 10);
        const posAnchorMap: Record<number, string> = { 0: 'GK', 1: '1-2', 2: '0-1', 3: '2-1', 4: '1-0' };
        const mappedAnchor = posAnchorMap[idx];
        el = (mappedAnchor ? document.getElementById(`anchor-${mappedAnchor}`) : null) ||
             document.getElementById(`anchor-${id}`);
        if (isElementVisible(el)) return el;
      }

      // 3. Fallback: direct player ID
      el = document.getElementById(`player-${id}`);
      if (isElementVisible(el)) return el;

      return null;
    };

    let lastCoordsStr = '';

    const updateCoords = () => {
      const el1 = findTargetElement(fromId);
      const el2 = findTargetElement(toId);
      const line = lineRef.current;
      const haloLine = haloLineRef.current;

      if (el1 && el2 && line) {
        const rect1 = el1.getBoundingClientRect();
        const rect2 = el2.getBoundingClientRect();

        if (rect1.width > 0 && rect2.width > 0) {
          const centerX1 = rect1.left + rect1.width / 2;
          const centerY1 = rect1.top + rect1.height / 2;
          const centerX2 = rect2.left + rect2.width / 2;
          const centerY2 = rect2.top + rect2.height / 2;

          const coordsStr = `${centerX1},${centerY1},${centerX2},${centerY2}`;
          if (coordsStr === lastCoordsStr) return;
          lastCoordsStr = coordsStr;

          const maxDist = Math.max(window.innerWidth, window.innerHeight) * 2;
          const dist = Math.hypot(centerX2 - centerX1, centerY2 - centerY1);

          if (Number.isFinite(centerX1) && Number.isFinite(centerY1) && 
              Number.isFinite(centerX2) && Number.isFinite(centerY2) &&
              dist > 5 && dist < maxDist) {
            const angle = Math.atan2(centerY2 - centerY1, centerX2 - centerX1);
            const radius1 = Math.min(rect1.width, rect1.height) / 2;
            const radius2 = Math.min(rect2.width, rect2.height) / 2;

            const x1 = centerX1 + Math.cos(angle) * (radius1 + 4);
            const y1 = centerY1 + Math.sin(angle) * (radius1 + 4);
            const x2 = centerX2 - Math.cos(angle) * (radius2 + 4);
            const y2 = centerY2 - Math.sin(angle) * (radius2 + 4);

            if (Number.isFinite(x1) && Number.isFinite(y1) && Number.isFinite(x2) && Number.isFinite(y2)) {
              line.setAttribute('x1', x1.toFixed(1));
              line.setAttribute('y1', y1.toFixed(1));
              line.setAttribute('x2', x2.toFixed(1));
              line.setAttribute('y2', y2.toFixed(1));
              line.style.opacity = '1';

              if (haloLine) {
                haloLine.setAttribute('x1', x1.toFixed(1));
                haloLine.setAttribute('y1', y1.toFixed(1));
                haloLine.setAttribute('x2', x2.toFixed(1));
                haloLine.setAttribute('y2', y2.toFixed(1));
                haloLine.style.opacity = '0.5';
              }
              return;
            }
          }
        }
      }

      if (line && line.style.opacity !== '0') {
        line.style.opacity = '0';
        if (haloLine) haloLine.style.opacity = '0';
      }
    };

    // Use a slightly throttled tick or just on events
    const tick = () => {
      updateCoords();
      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    const handleScrollOrResize = () => {
      updateCoords();
    };

    window.addEventListener('scroll', handleScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('scroll', handleScrollOrResize, { capture: true });
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [fromId, toId]);

  return (
    <svg className="fixed inset-0 pointer-events-none z-[110] w-full h-full overflow-visible">
      <defs>
        <marker
          id={markerIdEnd}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={teamColor} />
        </marker>
        <marker
          id={markerIdStart}
          viewBox="0 0 10 10"
          refX="3"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 8 1.5 L 0 5 L 8 8.5 z" fill={teamColor} />
        </marker>
      </defs>
      {/* High-contrast halo background line */}
      <line
        ref={haloLineRef}
        stroke="#000000"
        strokeWidth="6"
        strokeLinecap="round"
        style={{ opacity: 0 }}
      />
      {/* Foreground vibrant dashed substitution line */}
      <line
        ref={lineRef}
        stroke={teamColor}
        strokeWidth="3.5"
        strokeDasharray="8 5"
        strokeLinecap="round"
        markerEnd={showArrows ? `url(#${markerIdEnd})` : undefined}
        markerStart={showArrows ? `url(#${markerIdStart})` : undefined}
        className="drop-shadow-[0_0_10px_rgba(249,115,22,0.8)] animate-pulse"
        style={{ opacity: 0 }}
      />
    </svg>
  );
};
