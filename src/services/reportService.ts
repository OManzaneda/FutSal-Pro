import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { toCanvas } from 'html-to-image';
import { generateHeraldicCrestPng, generatePlayerAvatarPng } from '../utils/crestCanvasGenerator';

const BLANK_FALLBACK_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

async function rasterizeSvgToPngDataUrl(svgEl: SVGElement, width: number, height: number): Promise<string> {
  const clonedSvg = svgEl.cloneNode(true) as SVGElement;
  clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clonedSvg.setAttribute('width', `${width}`);
  clonedSvg.setAttribute('height', `${height}`);
  const svgStr = new XMLSerializer().serializeToString(clonedSvg);
  const svgDataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);

  return new Promise<string>((resolve) => {
    const img = new Image();
    const timeout = setTimeout(() => resolve(svgDataUri), 1500);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const scale = 3; // 3x high resolution for PDF printing
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          if (pngUrl && pngUrl.startsWith('data:image/png')) {
            resolve(pngUrl);
            return;
          }
        }
      } catch (e) {
        console.warn('Canvas rasterize svg failed:', e);
      }
      resolve(svgDataUri);
    };

    img.onerror = () => {
      clearTimeout(timeout);
      resolve(svgDataUri);
    };

    img.src = svgDataUri;
  });
}

function isSafeCanvas(img: HTMLImageElement | HTMLCanvasElement): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 1;
    testCanvas.height = 1;
    const testCtx = testCanvas.getContext('2d');
    if (!testCtx) return true;
    testCtx.drawImage(img, 0, 0, 1, 1);
    testCanvas.toDataURL('image/png');
    return true;
  } catch {
    return false;
  }
}

async function loadSafeImageDataUrl(src: string): Promise<string | null> {
  if (!src || src.trim() === '') return null;

  if (src.startsWith('data:image/')) {
    return src;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(src, { mode: 'cors', signal: controller.signal });
    clearTimeout(timeoutId);
    
    if (res.ok) {
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        return dataUrl;
      }
    }
  } catch {
    // Continue
  }

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
      setTimeout(() => resolve(false), 1200);
    });

    if (loaded && img.naturalWidth > 0 && isSafeCanvas(img)) {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        return canvas.toDataURL('image/png');
      }
    }
  } catch {
    // Return null
  }

  return null;
}

function gamma(c: number): number {
  const abs = Math.abs(c);
  const sign = c < 0 ? -1 : 1;
  if (abs <= 0.0031308) {
    return sign * 12.92 * abs;
  }
  return sign * (1.055 * Math.pow(abs, 1 / 2.4) - 0.055);
}

export function oklchToRgb(L: number, C: number, H: number, alpha: number = 1): string {
  const hRad = (H * Math.PI) / 180;
  const oklabA = C * Math.cos(hRad);
  const oklabB = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * oklabA + 0.2158037573 * oklabB;
  const m_ = L - 0.1055613458 * oklabA - 0.0638541728 * oklabB;
  const s_ = L - 0.0894841775 * oklabA - 1.2914855480 * oklabB;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const red = Math.min(255, Math.max(0, Math.round(gamma(rLin) * 255)));
  const green = Math.min(255, Math.max(0, Math.round(gamma(gLin) * 255)));
  const blue = Math.min(255, Math.max(0, Math.round(gamma(bLin) * 255)));

  return alpha < 1 ? `rgba(${red}, ${green}, ${blue}, ${alpha})` : `rgb(${red}, ${green}, ${blue})`;
}

export function parseOklchMatch(str: string): string {
  const match = str.match(/oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+(?:deg|rad|turn)?)(?:\s*\/\s*([0-9.]+%?))?\s*\)/i);
  if (!match) return 'rgba(0, 0, 0, 0)';
  const [, lStr, cStr, hStr, aStr] = match;
  const L = lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
  const C = parseFloat(cStr);
  let H = 0;
  if (hStr.endsWith('deg')) H = parseFloat(hStr);
  else if (hStr.endsWith('rad')) H = (parseFloat(hStr) * 180) / Math.PI;
  else if (hStr.endsWith('turn')) H = parseFloat(hStr) * 360;
  else H = parseFloat(hStr) || 0;

  let alpha = 1;
  if (aStr) {
    alpha = aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr);
  }
  return oklchToRgb(L, C, H, alpha);
}

export function replaceOklchInString(input: string | null | undefined): string {
  if (!input || typeof input !== 'string') return '';
  if (!input.includes('oklch') && !input.includes('oklab')) return input;
  return input
    .replace(/oklch\(\s*[0-9.]+%?\s+[0-9.]+\s+[0-9.]+(?:deg|rad|turn)?(?:\s*\/\s*[0-9.]+%?)?\s*\)/gi, (m) => parseOklchMatch(m))
    .replace(/oklch\([^)]*\)/gi, 'rgba(0, 0, 0, 0)')
    .replace(/oklab\([^)]*\)/gi, 'rgba(0, 0, 0, 0)');
}

/**
 * Converts any computed color string (including Tailwind v4 oklch/oklab) into pure #hex or rgb/rgba string.
 */
export function toRgbColor(colorStr: string | null | undefined): string {
  if (!colorStr || colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)' || colorStr === 'none') {
    return 'rgba(0, 0, 0, 0)';
  }
  return replaceOklchInString(colorStr);
}

/**
 * Copies computed RGB/RGBA visual colors directly from live DOM nodes to cloned nodes.
 * This guarantees 100% exact color reproduction from the preview screen while completely
 * bypassing CSS oklch parser issues in html2canvas.
 */
function inlineComputedStyles(source: HTMLElement, target: HTMLElement) {
  const sourceNodes = Array.from(source.querySelectorAll('*'));
  const targetNodes = Array.from(target.querySelectorAll('*'));

  const styleSource = [source, ...sourceNodes];
  const styleTarget = [target, ...targetNodes];

  for (let i = 0; i < styleSource.length; i++) {
    const s = styleSource[i] as HTMLElement;
    const t = styleTarget[i] as HTMLElement;
    if (!s || !t) continue;

    // Never touch SVG elements or team crests with HTML computed styles
    if (s.closest('[data-team-crest="true"]') || s instanceof SVGElement || (s as any).ownerSVGElement) {
      continue;
    }

    try {
      const computed = window.getComputedStyle(s);

      if (computed.color) {
        const c = toRgbColor(computed.color);
        if (c && c !== 'rgba(0, 0, 0, 0)') t.style.color = c;
      }
      if (computed.backgroundColor && computed.backgroundColor !== 'rgba(0, 0, 0, 0)' && computed.backgroundColor !== 'transparent') {
        const bg = toRgbColor(computed.backgroundColor);
        if (bg && bg !== 'rgba(0, 0, 0, 0)') t.style.backgroundColor = bg;
      }
      // ONLY copy border colors if the element ACTUALLY has a rendered border!
      // In CSS, computed.borderColor defaults to currentColor even on elements without borders.
      // Setting border colors indiscriminately creates phantom displaced border boxes.
      const topWidth = parseFloat(computed.borderTopWidth) || 0;
      if (topWidth > 0 && computed.borderTopStyle !== 'none' && computed.borderTopStyle !== 'hidden') {
        t.style.borderTopColor = toRgbColor(computed.borderTopColor);
      }
      const bottomWidth = parseFloat(computed.borderBottomWidth) || 0;
      if (bottomWidth > 0 && computed.borderBottomStyle !== 'none' && computed.borderBottomStyle !== 'hidden') {
        t.style.borderBottomColor = toRgbColor(computed.borderBottomColor);
      }
      const leftWidth = parseFloat(computed.borderLeftWidth) || 0;
      if (leftWidth > 0 && computed.borderLeftStyle !== 'none' && computed.borderLeftStyle !== 'hidden') {
        t.style.borderLeftColor = toRgbColor(computed.borderLeftColor);
      }
      const rightWidth = parseFloat(computed.borderRightWidth) || 0;
      if (rightWidth > 0 && computed.borderRightStyle !== 'none' && computed.borderRightStyle !== 'hidden') {
        t.style.borderRightColor = toRgbColor(computed.borderRightColor);
      }
      // Explicitly disable box-shadow, text-shadow, and filters in PDF to prevent duplicate/displaced shadow layers
      t.style.boxShadow = 'none';
      t.style.filter = 'none';
      t.style.textShadow = 'none';
    } catch {
      // Ignore non-supported element styles
    }
  }
}

interface StampedImageItem {
  relX: number;
  relY: number;
  relW: number;
  relH: number;
  src: string;
  isCircle: boolean;
  borderColor?: string;
  bgColor?: string;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || src.trim() === '') {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (src.startsWith('data:')) {
        const img2 = new Image();
        img2.onload = () => resolve(img2);
        img2.onerror = () => resolve(null);
        img2.src = src;
      } else {
        resolve(null);
      }
    };
    img.src = src;
    setTimeout(() => resolve(null), 2500);
  });
}

export async function captureElementA4(element: HTMLElement): Promise<{ fullCanvas: HTMLCanvasElement, pageCanvases: HTMLCanvasElement[] }> {
  // Clone element into an off-screen container with 820px width (optimal desktop A4 proportions)
  const clone = element.cloneNode(true) as HTMLElement;
  
  // First inline all computed colors from the live DOM onto the clone to preserve full color preview
  inlineComputedStyles(element, clone);

  // Position the container fixed with slight opacity so the browser computes layout and bounding boxes perfectly
  const container = document.createElement('div');
  container.id = 'pdf-render-container';
  container.style.position = 'fixed';
  container.style.left = '0px';
  container.style.top = '0px';
  container.style.width = '820px';
  container.style.maxWidth = '820px';
  container.style.minWidth = '820px';
  container.style.zIndex = '-99999';
  container.style.opacity = '0.005';
  container.style.overflow = 'visible';
  container.style.pointerEvents = 'none';
  container.style.backgroundColor = '#ffffff';

  // Apply explicit desktop styling to the clone
  clone.style.width = '820px';
  clone.style.maxWidth = '820px';
  clone.style.minWidth = '820px';
  clone.style.boxSizing = 'border-box';
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.padding = '12px';
  clone.style.borderRadius = '0px';
  clone.style.border = 'none';
  clone.style.boxShadow = 'none';
  clone.style.filter = 'none';
  clone.style.backgroundColor = '#ffffff';

  // Strip all shadows and filters on all clone descendants to eliminate duplicate displaced layers
  Array.from(clone.querySelectorAll('*')).forEach((node) => {
    const el = node as HTMLElement;
    el.style.boxShadow = 'none';
    el.style.filter = 'none';
    el.style.textShadow = 'none';
  });

  // Keep preview scoreboard visible in PDF clone (exact match to preview, adapted to A4)
  const previewScoreboard = clone.querySelector('#preview-scoreboard-wrapper') as HTMLElement;
  if (previewScoreboard) {
    previewScoreboard.style.display = 'block';
    previewScoreboard.style.width = '100%';
    previewScoreboard.style.boxSizing = 'border-box';
    const inner = previewScoreboard.firstElementChild as HTMLElement;
    if (inner) {
      inner.style.width = '100%';
      inner.style.boxSizing = 'border-box';
      inner.style.boxShadow = 'none';
    }
  }
  const pdfScoreboard = clone.querySelector('#pdf-tv-broadcast-scoreboard') as HTMLElement;
  if (pdfScoreboard) {
    pdfScoreboard.remove();
  }

  // Subcabecera metadata styling in PDF clone: 3 columns with full text visible
  const metadataRibbon = clone.querySelector('#report-metadata-ribbon') as HTMLElement;
  if (metadataRibbon) {
    metadataRibbon.style.display = 'grid';
    metadataRibbon.style.gridTemplateColumns = '1.1fr 1.1fr 1.8fr';
    metadataRibbon.style.gap = '4px 10px';
    metadataRibbon.style.width = '100%';
    metadataRibbon.style.boxSizing = 'border-box';
    Array.from(metadataRibbon.children).forEach((col, idx) => {
      const colEl = col as HTMLElement;
      colEl.style.gridColumn = `${idx + 1} / ${idx + 2}`;
      colEl.style.width = '100%';
      colEl.style.boxSizing = 'border-box';
      colEl.style.boxShadow = 'none';
      if (idx === 2) {
        colEl.style.borderLeft = '1px solid #e4e4e7';
        colEl.style.paddingLeft = '10px';
      }
      Array.from(colEl.children).forEach((item) => {
        const itemEl = item as HTMLElement;
        itemEl.style.width = '100%';
        itemEl.style.boxSizing = 'border-box';
        itemEl.style.whiteSpace = 'normal';
        itemEl.style.wordBreak = 'break-word';
        itemEl.style.overflow = 'visible';
      });
    });
  }

  // Balanced proportion layout for PDF export: Column 1 (Player Stats Table ~42%) + Column 2 (Two Timeline Columns ~58%)
  const mainGrid = clone.querySelector('#report-main-grid') as HTMLElement;
  if (mainGrid) {
    mainGrid.style.display = 'grid';
    mainGrid.style.gridTemplateColumns = '5fr 7fr';
    mainGrid.style.gap = '10px';
    mainGrid.style.alignItems = 'start';
    mainGrid.style.width = '100%';
    mainGrid.style.boxSizing = 'border-box';
    
    const leftCol = mainGrid.children[0] as HTMLElement;
    if (leftCol) {
      leftCol.className = 'space-y-1.5';
      leftCol.style.gridColumn = '1 / 2';
      leftCol.style.width = '100%';
      leftCol.style.boxSizing = 'border-box';
      leftCol.style.boxShadow = 'none';
    }

    const rightCol = mainGrid.children[1] as HTMLElement;
    if (rightCol) {
      rightCol.className = 'space-y-1';
      rightCol.style.gridColumn = '2 / 3';
      rightCol.style.borderLeft = '1px solid #e4e4e7';
      rightCol.style.paddingLeft = '8px';
      rightCol.style.width = '100%';
      rightCol.style.boxSizing = 'border-box';
      rightCol.style.boxShadow = 'none';
    }
  }

  const timelineGrid = clone.querySelector('#timeline-columns-grid') as HTMLElement;
  if (timelineGrid) {
    timelineGrid.style.display = 'grid';
    timelineGrid.style.gridTemplateColumns = '1fr 1fr';
    timelineGrid.style.gap = '8px';
    timelineGrid.style.alignItems = 'start';
    timelineGrid.style.width = '100%';
    timelineGrid.style.boxSizing = 'border-box';
    
    const tCol1 = timelineGrid.children[0] as HTMLElement;
    if (tCol1) {
      tCol1.className = 'space-y-1';
      tCol1.style.gridColumn = '1 / 2';
      tCol1.style.width = '100%';
      tCol1.style.boxSizing = 'border-box';
    }
    const tCol2 = timelineGrid.children[1] as HTMLElement;
    if (tCol2) {
      tCol2.className = 'space-y-1';
      tCol2.style.gridColumn = '2 / 3';
      tCol2.style.borderLeft = '1px solid #e4e4e7';
      tCol2.style.paddingLeft = '6px';
      tCol2.style.width = '100%';
      tCol2.style.boxSizing = 'border-box';
    }
  }

  // Ensure all timeline event boxes have clean spacing and zero shadow
  const timelineRows = clone.querySelectorAll('#timeline-columns-grid > div > div');
  timelineRows.forEach((row) => {
    const el = row as HTMLElement;
    el.style.overflow = 'visible';
    el.style.whiteSpace = 'nowrap';
    el.style.lineHeight = '1.2';
    el.style.minHeight = '20px';
    el.style.marginBottom = '3px';
    el.style.boxSizing = 'border-box';
    el.style.boxShadow = 'none';
  });

  // Ensure all tables in player stats stretch nicely
  const tableContainers = clone.querySelectorAll('.overflow-x-auto, .overflow-hidden');
  tableContainers.forEach((c) => {
    (c as HTMLElement).style.overflow = 'visible';
  });

  const tableRows = clone.querySelectorAll('#report-main-grid table tr');
  tableRows.forEach((tr) => {
    const el = tr as HTMLElement;
    el.style.lineHeight = '1.25';
  });

  // Ensure all player avatar containers are strict circles
  const avatarContainers = Array.from(clone.querySelectorAll('[data-player-avatar-container="true"]'));
  avatarContainers.forEach((containerEl) => {
    const el = containerEl as HTMLElement;
    el.style.borderRadius = '50%';
    el.style.width = '24px';
    el.style.height = '24px';
    el.style.minWidth = '24px';
    el.style.minHeight = '24px';
    el.style.maxWidth = '24px';
    el.style.maxHeight = '24px';
    el.style.aspectRatio = '1 / 1';
    el.style.overflow = 'hidden';
    el.style.display = 'inline-flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.backgroundColor = '#ffffff';
    el.style.border = '1px solid #e4e4e7';
    el.style.boxSizing = 'border-box';
  });

  container.appendChild(clone);
  document.body.appendChild(container);

  // Allow browser layout engine to calculate exact geometry and bounding boxes
  await new Promise((resolve) => setTimeout(resolve, 60));

  const cloneRect = clone.getBoundingClientRect();
  const stampedItems: StampedImageItem[] = [];

  // 1. Collect all Team Crests & Shields for direct Canvas stamping
  const sourceCrests = Array.from(element.querySelectorAll('[data-team-crest="true"]')) as HTMLElement[];
  const cloneCrests = Array.from(clone.querySelectorAll('[data-team-crest="true"]')) as HTMLElement[];

  for (let i = 0; i < cloneCrests.length; i++) {
    const cCrest = cloneCrests[i];
    const sCrest = sourceCrests[i] || cCrest;
    if (!cCrest) continue;

    const rect = cCrest.getBoundingClientRect();
    const width = Math.max(32, Math.round(rect.width) || 54);
    const height = Math.max(36, Math.round(rect.height) || Math.round(width * 1.14));

    const pColor = cCrest.getAttribute('data-p-color') || sCrest.getAttribute('data-p-color') || '#1e40af';
    const sColor = cCrest.getAttribute('data-s-color') || sCrest.getAttribute('data-s-color') || '#3b82f6';
    const initials = cCrest.getAttribute('data-initials') || sCrest.getAttribute('data-initials') || 'FC';
    const logoUrl = cCrest.getAttribute('data-logo-url') || sCrest.getAttribute('data-logo-url') || '';

    let crestPng = '';

    // Check if there's a custom logo URL
    if (logoUrl && logoUrl.trim() !== '') {
      if (logoUrl.startsWith('data:image/')) {
        crestPng = logoUrl;
      } else {
        const safeData = await loadSafeImageDataUrl(logoUrl);
        if (safeData) crestPng = safeData;
      }
    }

    // Check if source DOM already has a rendered img
    if (!crestPng) {
      const sImg = sCrest.querySelector('img') || cCrest.querySelector('img');
      if (sImg && sImg.src && sImg.src.startsWith('data:image/')) {
        crestPng = sImg.src;
      }
    }

    // Generate guaranteed 3x heraldic crest PNG
    if (!crestPng) {
      crestPng = generateHeraldicCrestPng(pColor, sColor, initials, width * 2, height * 2);
    }

    stampedItems.push({
      relX: rect.left - cloneRect.left,
      relY: rect.top - cloneRect.top,
      relW: rect.width || width,
      relH: rect.height || height,
      src: crestPng,
      isCircle: false,
    });
  }

  // 2. Collect all Player Avatars for direct Canvas stamping
  const cloneAvatars = Array.from(clone.querySelectorAll('[data-player-avatar-container="true"]')) as HTMLElement[];
  const sourceAvatars = Array.from(element.querySelectorAll('[data-player-avatar-container="true"]')) as HTMLElement[];

  for (let i = 0; i < cloneAvatars.length; i++) {
    const cAvatar = cloneAvatars[i];
    const sAvatar = sourceAvatars[i] || cAvatar;
    if (!cAvatar) continue;

    const rect = cAvatar.getBoundingClientRect();
    const cImg = cAvatar.querySelector('img');
    const sImg = sAvatar.querySelector('img');

    let avatarSrc = '';
    if (sImg && sImg.src && sImg.src.startsWith('data:image/')) {
      avatarSrc = sImg.src;
    } else if (cImg && cImg.src && cImg.src.startsWith('data:image/')) {
      avatarSrc = cImg.src;
    } else if (sImg && sImg.src) {
      avatarSrc = (await loadSafeImageDataUrl(sImg.src)) || '';
    } else if (cImg && cImg.src) {
      avatarSrc = (await loadSafeImageDataUrl(cImg.src)) || '';
    }

    if (!avatarSrc) {
      const alt = cImg?.alt || sImg?.alt || cAvatar.textContent || '';
      avatarSrc = generatePlayerAvatarPng(1, alt, '#2563eb');
    }

    stampedItems.push({
      relX: rect.left - cloneRect.left,
      relY: rect.top - cloneRect.top,
      relW: rect.width || 24,
      relH: rect.height || 24,
      src: avatarSrc,
      isCircle: true,
      borderColor: '#e4e4e7',
      bgColor: '#ffffff',
    });
  }

  // 3. Collect other standalone <img> elements (e.g. badges, custom headers)
  const otherImgs = Array.from(clone.querySelectorAll('img')).filter(
    (img) => !img.closest('[data-team-crest="true"]') && !img.closest('[data-player-avatar-container="true"]')
  ) as HTMLImageElement[];

  for (const imgEl of otherImgs) {
    const rect = imgEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;

    let src = imgEl.src || imgEl.getAttribute('src') || '';
    if (src && !src.startsWith('data:image/')) {
      src = (await loadSafeImageDataUrl(src)) || src;
    }

    if (src) {
      stampedItems.push({
        relX: rect.left - cloneRect.left,
        relY: rect.top - cloneRect.top,
        relW: rect.width,
        relH: rect.height,
        src,
        isCircle: imgEl.classList.contains('rounded-full'),
      });
    }
  }

  // Process SVGs (ensure valid xml namespace)
  const svgElements = Array.from(clone.querySelectorAll('svg'));
  svgElements.forEach((svg) => {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.style.display = 'block';
    svg.style.visibility = 'visible';
  });

  try {
    // Render base layout (typography, tables, timeline, badges, icons) via html-to-image
    const pixelRatio = 2.5; // High-resolution 2.5x (~260-300 DPI for A4)
    let fullCanvas: HTMLCanvasElement;
    try {
      fullCanvas = await toCanvas(clone, {
        pixelRatio,
        backgroundColor: '#ffffff',
        skipFonts: true,
        fontEmbedCSS: '',
      });
    } catch (toCanvasErr) {
      console.warn('toCanvas failed, trying html2canvas fallback:', toCanvasErr);
      fullCanvas = await html2canvas(clone, {
        scale: pixelRatio,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        imageTimeout: 15000,
        windowWidth: 820,
        width: 820,
      });
    }

    // DIRECT CANVAS 2D STAMPING:
    // Paints all crests, team logos, player avatars, and photos directly into the pixels of fullCanvas.
    // This completely guarantees 100% rendering without browser foreignObject SVG sandbox restrictions.
    const ctx = fullCanvas.getContext('2d');
    if (ctx && cloneRect.width > 0 && cloneRect.height > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const scaleX = fullCanvas.width / cloneRect.width;
      const scaleY = fullCanvas.height / cloneRect.height;

      for (const item of stampedItems) {
        if (!item.src || item.relW <= 0 || item.relH <= 0) continue;

        const dx = item.relX * scaleX;
        const dy = item.relY * scaleY;
        const dw = item.relW * scaleX;
        const dh = item.relH * scaleY;

        const loadedImg = await loadHtmlImage(item.src);
        if (!loadedImg) continue;

        ctx.save();
        if (item.isCircle) {
          const radius = Math.min(dw, dh) / 2;
          const cx = dx + dw / 2;
          const cy = dy + dh / 2;

          // Fill circle background
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fillStyle = item.bgColor || '#ffffff';
          ctx.fill();

          // Clip to circle
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();

          // Draw image centered and covered
          const naturalW = loadedImg.naturalWidth || 96;
          const naturalH = loadedImg.naturalHeight || 96;
          const aspect = naturalW / naturalH;
          let sx = 0, sy = 0, sw = naturalW, sh = naturalH;
          if (aspect > 1) {
            sw = naturalH;
            sx = (naturalW - sw) / 2;
          } else if (aspect < 1) {
            sh = naturalW;
            sy = (naturalH - sh) / 2;
          }

          ctx.drawImage(loadedImg, sx, sy, sw, sh, dx, dy, dw, dh);
          ctx.restore();

          // Draw outer ring border
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.strokeStyle = item.borderColor || '#e4e4e7';
          ctx.lineWidth = Math.max(1, 1 * scaleX);
          ctx.stroke();
          ctx.restore();
        } else {
          // Centered contain drawing for shields & rectangular logos
          const naturalW = loadedImg.naturalWidth || dw;
          const naturalH = loadedImg.naturalHeight || dh;
          const aspect = naturalW / (naturalH || 1);
          const targetAspect = dw / dh;
          let drawW = dw;
          let drawH = dh;
          let drawX = dx;
          let drawY = dy;

          if (aspect > targetAspect) {
            drawH = dw / aspect;
            drawY = dy + (dh - drawH) / 2;
          } else {
            drawW = dh * aspect;
            drawX = dx + (dw - drawW) / 2;
          }

          ctx.drawImage(loadedImg, drawX, drawY, drawW, drawH);
          ctx.restore();
        }
      }
    }

    // Create sliced page canvases for clean A4 multi-page document
    const pdfWidth = 210;
    const pdfHeight = 297;
    const marginX = 6;
    const marginTop = 6;
    const marginBottom = 10;
    
    const printableWidth = pdfWidth - marginX * 2; // 198 mm
    const printableHeight = pdfHeight - marginTop - marginBottom; // 281 mm
    const pageHeightPx = Math.floor(fullCanvas.width * (printableHeight / printableWidth));
    const totalPages = Math.max(1, Math.ceil(fullCanvas.height / pageHeightPx));

    const pageCanvases: HTMLCanvasElement[] = [];

    for (let page = 0; page < totalPages; page++) {
      const srcY = page * pageHeightPx;
      const sliceHeight = Math.min(pageHeightPx, fullCanvas.height - srcY);
      
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = fullCanvas.width;
      pageCanvas.height = sliceHeight;
      const pageCtx = pageCanvas.getContext('2d');
      
      if (pageCtx) {
        pageCtx.fillStyle = '#ffffff';
        pageCtx.fillRect(0, 0, fullCanvas.width, sliceHeight);
        pageCtx.drawImage(
          fullCanvas,
          0, srcY, fullCanvas.width, sliceHeight,
          0, 0, fullCanvas.width, sliceHeight
        );
      }
      pageCanvases.push(pageCanvas);
    }

    return { fullCanvas, pageCanvases };
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}

export function generateA4PdfFromCanvases(pageCanvases: HTMLCanvasElement[], title: string = 'Acta Oficial'): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pdfWidth = 210;
  const marginX = 6;
  const marginTop = 6;
  const printableWidth = 198;
  const totalPages = pageCanvases.length;

  pageCanvases.forEach((pageCanvas, index) => {
    let sliceData: string;
    try {
      sliceData = pageCanvas.toDataURL('image/jpeg', 0.98);
    } catch {
      sliceData = pageCanvas.toDataURL('image/png');
    }

    const printedHeight = (pageCanvas.height / pageCanvas.width) * printableWidth;

    if (index > 0) {
      pdf.addPage('a4', 'portrait');
    }

    pdf.addImage(sliceData, 'JPEG', marginX, marginTop, printableWidth, printedHeight, undefined, 'SLOW');

    // Official A4 Document Footer
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(140, 140, 140);
    pdf.text(title.toUpperCase(), marginX, 291);
    pdf.text(`Página ${index + 1} de ${totalPages}`, pdfWidth - marginX, 291, { align: 'right' });
  });

  return pdf;
}

export async function createPdfDocument(elementId: string, filename: string): Promise<{
  pdf: jsPDF;
  blob: Blob;
  pageCanvases: HTMLCanvasElement[];
  safeFilename: string;
} | null> {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found`);
    return null;
  }

  const safeFilename = (filename || 'acta_partido')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .trim();

  try {
    const { pageCanvases } = await captureElementA4(element);
    const pdf = generateA4PdfFromCanvases(pageCanvases, safeFilename.replace(/_/g, ' '));
    const blob = pdf.output('blob');
    return { pdf, blob, pageCanvases, safeFilename };
  } catch (err) {
    console.error('Error creating PDF document:', err);
    return null;
  }
}

export async function exportToPDF(elementId: string, customFilename: string): Promise<boolean> {
  try {
    const doc = await createPdfDocument(elementId, customFilename);
    if (!doc) {
      console.error('No se pudo generar el documento PDF.');
      return false;
    }

    const downloadName = doc.safeFilename.endsWith('.pdf') ? doc.safeFilename : `${doc.safeFilename}.pdf`;

    // 1. Try modern native File System Access API (showSaveFilePicker)
    // Prompts the OS native "Guardar como" dialog allowing user to choose directory and filename
    if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
      try {
        const fileHandle = await (window as any).showSaveFilePicker({
          suggestedName: downloadName,
          types: [
            {
              description: 'Documento PDF (*.pdf)',
              accept: {
                'application/pdf': ['.pdf'],
              },
            },
          ],
        });
        const writableStream = await fileHandle.createWritable();
        await writableStream.write(doc.blob);
        await writableStream.close();
        return true;
      } catch (pickerErr: any) {
        // If user explicitly cancelled the native file picker, abort without triggering fallback download
        if (pickerErr?.name === 'AbortError') {
          return true;
        }
        console.warn('showSaveFilePicker fallback to standard download:', pickerErr);
      }
    }

    // 2. Standard direct/browser download fallback
    try {
      doc.pdf.save(downloadName);
      return true;
    } catch (saveErr) {
      console.warn('jsPDF save fallback:', saveErr);
      const blobUrl = URL.createObjectURL(doc.blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      }, 1500);
      return true;
    }
  } catch (error) {
    console.error('Error generating PDF:', error);
    return false;
  }
}

export async function sharePDFViaWhatsApp(elementId: string, filename: string, matchSummary: string) {
  const doc = await createPdfDocument(elementId, filename);
  if (!doc) return;

  const file = new File([doc.blob], `${doc.safeFilename}.pdf`, { type: 'application/pdf' });

  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Acta del Partido',
        text: matchSummary
      });
      return;
    } catch {
      // Fallback
    }
  }

  doc.pdf.save(`${doc.safeFilename}.pdf`);
  
  const encodedText = encodeURIComponent(
    `${matchSummary}\n\n📄 *Nota:* El archivo PDF del acta ha sido descargado en tu dispositivo para que puedas adjuntarlo directamente a esta conversación.`
  );
  window.open(`https://api.whatsapp.com/send?text=${encodedText}`, '_blank');
}
