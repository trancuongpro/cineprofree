import { getOrderedTrackIds, inferTrackKind } from '../data/presets';
import {
  AspectRatio,
  KeyframePoint,
  MediaAsset,
  PerformanceConfig,
  StickerConfig,
  TextFontFamily,
  TextOverlayConfig,
  TimelineClip,
  TrackId,
  TrackState,
  TransitionType,
} from '../types/editor';

export function getCrossPlatformFontStack(fontFamily: TextFontFamily): string {
  switch (fontFamily) {
    case 'System UI':
      return '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    case 'Playfair Display':
    case 'Lora':
    case 'Merriweather':
      return `"${fontFamily}", Georgia, "Times New Roman", "Noto Serif", serif`;
    case 'Dancing Script':
    case 'Pacifico':
      return `"${fontFamily}", "Apple Chancery", "Segoe Script", cursive, sans-serif`;
    case 'JetBrains Mono':
      return '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", monospace';
    case 'Anton':
    case 'Archivo Black':
    case 'Oswald':
      return `"${fontFamily}", Impact, "Arial Black", "Helvetica Neue", Roboto, sans-serif`;
    default:
      return `"${fontFamily}", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
  }
}

export class MediaElementCache {
  private images: Map<string, HTMLImageElement> = new Map();
  private videos: Map<string, HTMLVideoElement> = new Map();
  private lastVideoFrames: Map<string, HTMLCanvasElement> = new Map();

  public getImage(url: string): HTMLImageElement | null {
    if (!url || url.startsWith('synth://')) return null;
    let img = this.images.get(url);
    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      this.images.set(url, img);
    }
    if (img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  public getVideo(url: string): HTMLVideoElement | null {
    if (!url || url.startsWith('synth://')) return null;
    let vid = this.videos.get(url);
    if (!vid) {
      vid = document.createElement('video');
      vid.crossOrigin = 'anonymous';
      vid.src = url;
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      this.videos.set(url, vid);
    }
    return vid;
  }

  public captureVideoFrame(url: string, vid: HTMLVideoElement): HTMLCanvasElement | null {
    if (!vid || vid.readyState < 2 || vid.videoWidth <= 0 || vid.videoHeight <= 0) return null;
    let frameCanvas = this.lastVideoFrames.get(url);
    if (!frameCanvas) {
      frameCanvas = document.createElement('canvas');
      this.lastVideoFrames.set(url, frameCanvas);
    }
    if (frameCanvas.width !== vid.videoWidth || frameCanvas.height !== vid.videoHeight) {
      frameCanvas.width = vid.videoWidth;
      frameCanvas.height = vid.videoHeight;
    }
    const fCtx = frameCanvas.getContext('2d');
    if (fCtx) {
      fCtx.drawImage(vid, 0, 0, frameCanvas.width, frameCanvas.height);
    }
    return frameCanvas;
  }

  public getLastVideoFrame(url: string): HTMLCanvasElement | null {
    const c = this.lastVideoFrames.get(url);
    return c && c.width > 0 && c.height > 0 ? c : null;
  }

  public syncPlaybackVideos(activeUrls: Set<string>, isPlaying: boolean): void {
    for (const [url, vid] of this.videos.entries()) {
      if (!isPlaying || !activeUrls.has(url)) {
        if (!vid.paused) {
          try {
            vid.pause();
          } catch {
            // Ignore pause errors
          }
        }
      }
    }
  }

  public async waitVideoReady(vid: HTMLVideoElement, targetTime: number): Promise<void> {
    if (Math.abs(vid.currentTime - targetTime) < 0.04 && vid.readyState >= 2) {
      return;
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        vid.removeEventListener('seeked', finish);
        resolve();
      };
      vid.addEventListener('seeked', finish);
      try {
        vid.currentTime = Math.max(0, Math.min(targetTime, Math.max(0.1, vid.duration || targetTime)));
      } catch {
        finish();
      }
      setTimeout(finish, 180);
    });
  }

  public clearCache(): void {
    for (const vid of this.videos.values()) {
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.videos.clear();
    this.images.clear();
    this.lastVideoFrames.clear();
    chromaCanvas = null;
    chromaCtx = null;
    transitionCanvas = null;
    transitionCtx = null;
    pixelScratchCanvas = null;
    pixelScratchCtx = null;
  }
}

export const mediaCache = new MediaElementCache();

// Reusable scratch buffers to eliminate per-frame GC allocation & keep mobile CPU cool
let chromaCanvas: HTMLCanvasElement | null = null;
let chromaCtx: CanvasRenderingContext2D | null = null;
let transitionCanvas: HTMLCanvasElement | null = null;
let transitionCtx: CanvasRenderingContext2D | null = null;
let pixelScratchCanvas: HTMLCanvasElement | null = null;
let pixelScratchCtx: CanvasRenderingContext2D | null = null;

function getChromaScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!chromaCanvas) {
    chromaCanvas = document.createElement('canvas');
    chromaCtx = chromaCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (chromaCanvas.width !== w || chromaCanvas.height !== h) {
    chromaCanvas.width = w;
    chromaCanvas.height = h;
  }
  return { canvas: chromaCanvas, ctx: chromaCtx! };
}

function getTransitionScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!transitionCanvas) {
    transitionCanvas = document.createElement('canvas');
    transitionCtx = transitionCanvas.getContext('2d');
  }
  if (transitionCanvas.width !== w || transitionCanvas.height !== h) {
    transitionCanvas.width = w;
    transitionCanvas.height = h;
  }
  return { canvas: transitionCanvas, ctx: transitionCtx! };
}

function getPixelScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!pixelScratchCanvas) {
    pixelScratchCanvas = document.createElement('canvas');
    pixelScratchCtx = pixelScratchCanvas.getContext('2d');
  }
  if (pixelScratchCanvas.width !== w || pixelScratchCanvas.height !== h) {
    pixelScratchCanvas.width = w;
    pixelScratchCanvas.height = h;
  }
  return { canvas: pixelScratchCanvas, ctx: pixelScratchCtx! };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function interpolateTransform(clip: TimelineClip, elapsed: number) {
  const base = {
    x: clip.transform.x,
    y: clip.transform.y,
    scale: clip.transform.scale,
    rotation: clip.transform.rotation,
    opacity: clip.transform.opacity,
  };

  if (clip.keyframes && clip.keyframes.length > 0) {
    const sorted = [...clip.keyframes].sort((a, b) => a.timeOffset - b.timeOffset);
    if (elapsed <= sorted[0].timeOffset) {
      const k = sorted[0];
      return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
    }
    if (elapsed >= sorted[sorted.length - 1].timeOffset) {
      const k = sorted[sorted.length - 1];
      return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
    }
    for (let i = 0; i < sorted.length - 1; i++) {
      const a: KeyframePoint = sorted[i];
      const b: KeyframePoint = sorted[i + 1];
      if (elapsed >= a.timeOffset && elapsed <= b.timeOffset) {
        const span = Math.max(0.001, b.timeOffset - a.timeOffset);
        const t = (elapsed - a.timeOffset) / span;
        const ease = t * t * (3 - 2 * t);
        return {
          x: a.x + (b.x - a.x) * ease,
          y: a.y + (b.y - a.y) * ease,
          scale: a.scale + (b.scale - a.scale) * ease,
          rotation: a.rotation + (b.rotation - a.rotation) * ease,
          opacity: a.opacity + (b.opacity - a.opacity) * ease,
        };
      }
    }
  }

  return base;
}

function buildFilterString(clip: TimelineClip, isExport: boolean, ecoThermal: boolean): string {
  const c = clip.color;
  const parts: string[] = [];
  if (c.brightness !== 0) parts.push(`brightness(${100 + c.brightness}%)`);
  if (c.contrast !== 0) parts.push(`contrast(${100 + c.contrast}%)`);
  if (c.saturation !== 0) parts.push(`saturate(${100 + c.saturation}%)`);
  if (c.temperature > 0) parts.push(`sepia(${Math.min(60, c.temperature * 0.9)}%)`);
  if (c.temperature < 0) parts.push(`hue-rotate(${c.temperature * 0.6}deg)`);
  if (c.blur > 0 && (!ecoThermal || isExport)) parts.push(`blur(${c.blur * (isExport ? 1.5 : 0.7)}px)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function drawVisualSource(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  asset: MediaAsset | undefined,
  canvasW: number,
  canvasH: number,
  playheadTime: number,
  isExport: boolean,
  ecoThermal: boolean,
  isPlaying = false,
  exportVideos?: Map<string, HTMLVideoElement>
) {
  if (!asset) return;
  let sourceEl: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null = null;
  let srcW = 1920;
  let srcH = 1080;

  const rawElapsed = Math.max(0, playheadTime - clip.startTime);
  const effectiveElapsed = clip.reversed ? Math.max(0, clip.duration - rawElapsed) : rawElapsed;
  const progress = Math.max(0, Math.min(1, effectiveElapsed / Math.max(0.01, clip.duration)));

  if (asset.kind === 'image') {
    const img = mediaCache.getImage(asset.url);
    if (!img) return;
    sourceEl = img;
    srcW = img.naturalWidth || 1920;
    srcH = img.naturalHeight || 1080;
  } else if (asset.kind === 'video') {
    const vid = (isExport && exportVideos ? exportVideos.get(asset.url) : null) || mediaCache.getVideo(asset.url);
    if (!vid) return;

    const maxMediaTime = Math.max(0.05, (Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : asset.duration) - 0.02);
    const rawMediaTime = clip.reversed
      ? Math.max(0, clip.inPoint + clip.duration * clip.speed - rawElapsed * clip.speed)
      : clip.inPoint + rawElapsed * clip.speed;
    const targetMediaTime = Math.max(0, Math.min(rawMediaTime, maxMediaTime));

    if (!isExport) {
      if (isPlaying && !clip.reversed) {
        const rate = Math.max(0.25, Math.min(4, clip.speed || 1));
        if (Math.abs(vid.playbackRate - rate) > 0.02) {
          vid.playbackRate = rate;
        }
        if (vid.paused && vid.readyState >= 1) {
          void vid.play().catch(() => {});
        }
        if (!vid.seeking && Math.abs(vid.currentTime - targetMediaTime) > 0.35) {
          try {
            vid.currentTime = targetMediaTime;
          } catch {
            // Ignore seek error
          }
        }
      } else {
        if (!vid.paused) {
          try {
            vid.pause();
          } catch {
            // Ignore pause error
          }
        }
        const seekThreshold = clip.reversed ? 0.04 : 0.08;
        if (!vid.seeking && Math.abs(vid.currentTime - targetMediaTime) > seekThreshold) {
          try {
            vid.currentTime = targetMediaTime;
          } catch {
            // Ignore seek error
          }
        }
      }
    }

    if (vid.readyState >= 2 && vid.videoWidth > 0 && !vid.seeking) {
      if (!isExport) {
        mediaCache.captureVideoFrame(asset.url, vid);
      }
      sourceEl = vid;
      srcW = vid.videoWidth;
      srcH = vid.videoHeight;
    } else {
      const heldFrame = !isExport ? mediaCache.getLastVideoFrame(asset.url) : null;
      if (heldFrame) {
        sourceEl = heldFrame;
        srcW = heldFrame.width;
        srcH = heldFrame.height;
      } else if (vid.readyState >= 2 && vid.videoWidth > 0) {
        sourceEl = vid;
        srcW = vid.videoWidth;
        srcH = vid.videoHeight;
      }
    }
  }

  if (!sourceEl) return;

  const tr = interpolateTransform(clip, effectiveElapsed);

  let kbScale = 1;
  let kbX = 0;
  let kbY = 0;
  if (clip.transform.kenBurns === 'zoomIn') kbScale = 1 + progress * 0.14;
  else if (clip.transform.kenBurns === 'zoomOut') kbScale = 1.14 - progress * 0.14;
  else if (clip.transform.kenBurns === 'panLeft') {
    kbScale = 1.12;
    kbX = (0.5 - progress) * 0.08 * canvasW;
  } else if (clip.transform.kenBurns === 'panRight') {
    kbScale = 1.12;
    kbX = (progress - 0.5) * 0.08 * canvasW;
  }

  const coverRatio = Math.max(canvasW / srcW, canvasH / srcH);
  const drawW = srcW * coverRatio;
  const drawH = srcH * coverRatio;

  let drawable: CanvasImageSource = sourceEl;
  if (clip.chromaKey.enabled) {
    const maxChromaDim = isExport ? 1280 : ecoThermal ? 360 : 540;
    const scaleDown = Math.min(1, maxChromaDim / Math.max(canvasW, canvasH));
    const cw = Math.max(64, Math.round(canvasW * scaleDown));
    const ch = Math.max(64, Math.round(canvasH * scaleDown));
    const scratch = getChromaScratch(cw, ch);
    scratch.ctx.clearRect(0, 0, cw, ch);
    const sCover = Math.max(cw / srcW, ch / srcH);
    const sw = srcW * sCover;
    const sh = srcH * sCover;
    scratch.ctx.drawImage(sourceEl, (cw - sw) / 2, (ch - sh) / 2, sw, sh);

    const frame = scratch.ctx.getImageData(0, 0, cw, ch);
    const d = frame.data;
    const [kr, kg, kb] = hexToRgb(clip.chromaKey.color);
    const tol = clip.chromaKey.tolerance;
    const feather = Math.max(1, clip.chromaKey.feather);
    const spill = clip.chromaKey.spillReduction / 100;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const dist = Math.sqrt((r - kr) * (r - kr) + (g - kg) * (g - kg) + (b - kb) * (b - kb));
      if (dist < tol) {
        d[i + 3] = 0;
      } else if (dist < tol + feather * 2.5) {
        const alphaRatio = (dist - tol) / (feather * 2.5);
        d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, alphaRatio)));
        if (spill > 0 && kg > kr && kg > kb) {
          d[i + 1] = Math.min(g, Math.round((r + b) * 0.5 + (g - (r + b) * 0.5) * (1 - spill)));
        }
      }
    }
    scratch.ctx.putImageData(frame, 0, 0);
    drawable = scratch.canvas;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, tr.opacity));
  ctx.globalCompositeOperation = clip.transform.blendMode || 'source-over';
  ctx.filter = buildFilterString(clip, isExport, ecoThermal);

  const cx = canvasW / 2 + (tr.x / 100) * (canvasW / 2) + kbX;
  const cy = canvasH / 2 + (tr.y / 100) * (canvasH / 2) + kbY;
  ctx.translate(cx, cy);
  ctx.rotate((tr.rotation * Math.PI) / 180);
  ctx.scale(
    tr.scale * kbScale * (clip.transform.flipH ? -1 : 1),
    tr.scale * kbScale * (clip.transform.flipV ? -1 : 1)
  );

  if (clip.chromaKey.enabled) {
    ctx.drawImage(drawable, -canvasW / 2, -canvasH / 2, canvasW, canvasH);
  } else {
    ctx.drawImage(drawable, -drawW / 2, -drawH / 2, drawW, drawH);
  }
  ctx.restore();

  if (clip.color.vignette > 0) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      canvasW / 2,
      canvasH / 2,
      canvasW * 0.25,
      canvasW / 2,
      canvasH / 2,
      Math.max(canvasW, canvasH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, clip.color.vignette / 100)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.restore();
  }
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  textCfg: TextOverlayConfig,
  canvasW: number,
  canvasH: number,
  playheadTime: number
) {
  const rawElapsed = Math.max(0, playheadTime - clip.startTime);
  const elapsed = clip.reversed ? Math.max(0, clip.duration - rawElapsed) : rawElapsed;
  const tr = interpolateTransform(clip, elapsed);
  const scaleFactor = canvasH / 720;

  let animAlpha = 1;
  let animScale = 1;
  let animOffsetY = 0;
  let displayedText = textCfg.text;

  const enterDur = Math.min(0.65, clip.duration * 0.4);
  const p = Math.min(1, elapsed / Math.max(0.05, enterDur));

  if (textCfg.animation === 'fade') {
    animAlpha = p;
  } else if (textCfg.animation === 'pop') {
    animAlpha = Math.min(1, p * 2);
    animScale = p < 1 ? 0.65 + Math.sin(p * Math.PI * 0.7) * 0.42 : 1;
  } else if (textCfg.animation === 'slideUp') {
    animAlpha = p;
    animOffsetY = (1 - p * (2 - p)) * 45 * scaleFactor;
  } else if (textCfg.animation === 'typewriter') {
    const charCount = Math.max(1, Math.floor(textCfg.text.length * Math.min(1, elapsed / Math.min(1.6, clip.duration * 0.65))));
    displayedText = textCfg.text.slice(0, charCount);
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, tr.opacity * animAlpha));

  const cx = canvasW / 2 + (tr.x / 100) * (canvasW / 2);
  const cy = canvasH / 2 + (tr.y / 100) * (canvasH / 2) + animOffsetY;

  ctx.translate(cx, cy);
  ctx.rotate((tr.rotation * Math.PI) / 180);
  ctx.scale(tr.scale * animScale, tr.scale * animScale);

  const fontPx = Math.round(textCfg.fontSize * scaleFactor);
  const fontStack = getCrossPlatformFontStack(textCfg.fontFamily);
  ctx.font = `700 ${fontPx}px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(displayedText || ' ');
  const subFontPx = Math.round(fontPx * 0.44);
  const hasSub = Boolean(textCfg.subtitle?.trim());

  if (textCfg.style === 'lowerThird') {
    const padX = 28 * scaleFactor;
    const boxW = Math.max(metrics.width + padX * 2, 240 * scaleFactor);
    const boxH = (hasSub ? fontPx + subFontPx + 28 : fontPx + 24) * scaleFactor * 0.95;

    ctx.fillStyle = `${textCfg.bgColor}E6`;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 10 * scaleFactor);
    ctx.fill();

    ctx.fillStyle = textCfg.color;
    ctx.fillText(displayedText, 0, hasSub ? -subFontPx * 0.48 : 0);

    if (hasSub) {
      ctx.font = `500 ${subFontPx}px ${fontStack}`;
      ctx.fillStyle = 'rgba(241,245,249,0.92)';
      ctx.fillText(textCfg.subtitle, 0, fontPx * 0.56);
    }
  } else if (textCfg.style === 'subtitleBox') {
    const padX = 24 * scaleFactor;
    const boxW = metrics.width + padX * 2;
    const boxH = fontPx + 20 * scaleFactor;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 8 * scaleFactor);
    ctx.fill();
    ctx.fillStyle = textCfg.color;
    ctx.fillText(displayedText, 0, 0);
  } else if (textCfg.style === 'cinematic') {
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 18 * scaleFactor;
    ctx.fillStyle = textCfg.color;
    ctx.fillText(displayedText, 0, hasSub ? -subFontPx * 0.55 : 0);
    if (hasSub) {
      ctx.font = `600 ${Math.round(subFontPx * 0.85)}px ${fontStack}`;
      ctx.fillStyle = 'rgba(226,232,240,0.88)';
      ctx.fillText(textCfg.subtitle.toUpperCase(), 0, fontPx * 0.65);
    }
  } else if (textCfg.style === 'neon') {
    ctx.shadowColor = textCfg.color;
    ctx.shadowBlur = 22 * scaleFactor;
    ctx.lineWidth = 4 * scaleFactor;
    ctx.strokeStyle = textCfg.strokeColor;
    ctx.strokeText(displayedText, 0, hasSub ? -subFontPx * 0.5 : 0);
    ctx.fillStyle = textCfg.color;
    ctx.fillText(displayedText, 0, hasSub ? -subFontPx * 0.5 : 0);
    if (hasSub) {
      ctx.shadowBlur = 8 * scaleFactor;
      ctx.font = `600 ${subFontPx}px ${fontStack}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(textCfg.subtitle, 0, fontPx * 0.62);
    }
  } else {
    ctx.lineWidth = 3 * scaleFactor;
    ctx.strokeStyle = textCfg.strokeColor;
    ctx.strokeText(displayedText, 0, 0);
    ctx.fillStyle = textCfg.color;
    ctx.fillText(displayedText, 0, 0);
  }

  ctx.restore();
}

function drawStickerOverlay(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  sticker: StickerConfig,
  canvasW: number,
  canvasH: number,
  playheadTime: number
) {
  const rawElapsed = Math.max(0, playheadTime - clip.startTime);
  const elapsed = clip.reversed ? Math.max(0, clip.duration - rawElapsed) : rawElapsed;
  const tr = interpolateTransform(clip, elapsed);
  const s = canvasH / 720;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, tr.opacity));
  ctx.translate(canvasW / 2 + (tr.x / 100) * (canvasW / 2), canvasH / 2 + (tr.y / 100) * (canvasH / 2));
  ctx.rotate((tr.rotation * Math.PI) / 180);
  ctx.scale(tr.scale * s, tr.scale * s);

  if (sticker.kind === 'subscribe' || sticker.kind === 'like' || sticker.kind === 'fire') {
    const w = 210;
    const h = 58;
    ctx.fillStyle = sticker.color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 14);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const prefix = sticker.kind === 'like' ? '♥ ' : sticker.kind === 'fire' ? '★ ' : '▶ ';
    ctx.fillText(`${prefix}${sticker.label || 'SUBSCRIBE'}`, 0, 1);
  } else if (sticker.kind === 'rec') {
    const w = 180;
    const h = 54;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();
    ctx.stroke();

    const blink = Math.floor(elapsed * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-56, 0, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sticker.label || 'REC 4K', 16, 1);
  } else if (sticker.kind === 'star') {
    ctx.fillStyle = sticker.color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 52 : 24;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (sticker.kind === 'arrow') {
    ctx.fillStyle = sticker.color;
    ctx.beginPath();
    ctx.moveTo(-60, -14);
    ctx.lineTo(20, -14);
    ctx.lineTo(20, -34);
    ctx.lineTo(68, 0);
    ctx.lineTo(20, 34);
    ctx.lineTo(20, 14);
    ctx.lineTo(-60, 14);
    ctx.closePath();
    ctx.fill();
  } else if (sticker.kind === 'frame') {
    ctx.strokeStyle = sticker.color;
    ctx.lineWidth = 4;
    const fw = 320;
    const fh = 180;
    const corner = 28;
    ctx.beginPath();
    ctx.moveTo(-fw / 2, -fh / 2 + corner);
    ctx.lineTo(-fw / 2, -fh / 2);
    ctx.lineTo(-fw / 2 + corner, -fh / 2);
    ctx.moveTo(fw / 2 - corner, -fh / 2);
    ctx.lineTo(fw / 2, -fh / 2);
    ctx.lineTo(fw / 2, -fh / 2 + corner);
    ctx.moveTo(-fw / 2, fh / 2 - corner);
    ctx.lineTo(-fw / 2, fh / 2);
    ctx.lineTo(-fw / 2 + corner, fh / 2);
    ctx.moveTo(fw / 2 - corner, fh / 2);
    ctx.lineTo(fw / 2, fh / 2);
    ctx.lineTo(fw / 2, fh / 2 - corner);
    ctx.stroke();
  }

  ctx.restore();
}

export interface OverlaySelectionBox {
  cx: number;
  cy: number;
  boxW: number;
  boxH: number;
  rotationRad: number;
  handleX: number;
  handleY: number;
  handleRadius: number;
}

export function getOverlaySelectionBox(
  clip: TimelineClip,
  width: number,
  height: number,
  playheadTime: number,
  measureCtx?: CanvasRenderingContext2D | null
): OverlaySelectionBox {
  const rawElapsed = Math.max(0, playheadTime - clip.startTime);
  const elapsed = clip.reversed ? Math.max(0, clip.duration - rawElapsed) : rawElapsed;
  const tr = interpolateTransform(clip, elapsed);
  const cx = width / 2 + (tr.x / 100) * (width / 2);
  const cy = height / 2 + (tr.y / 100) * (height / 2);
  const s = height / 720;

  let rawW = 220;
  let rawH = 110;

  if (clip.kind === 'text' && clip.text) {
    const fontPx = Math.round(clip.text.fontSize * s);
    let measuredTextW = Math.max(140 * s, (clip.text.text.length || 4) * fontPx * 0.56);
    if (measureCtx) {
      measureCtx.save();
      measureCtx.font = `700 ${fontPx}px ${getCrossPlatformFontStack(clip.text.fontFamily)}`;
      measuredTextW = Math.max(measureCtx.measureText(clip.text.text || ' ').width, 90 * s);
      if (clip.text.subtitle?.trim()) {
        const subPx = Math.round(fontPx * 0.44);
        measureCtx.font = `600 ${subPx}px ${getCrossPlatformFontStack(clip.text.fontFamily)}`;
        measuredTextW = Math.max(measuredTextW, measureCtx.measureText(clip.text.subtitle).width);
      }
      measureCtx.restore();
    }
    const hasSub = Boolean(clip.text.subtitle?.trim());
    const padX = 36 * s;
    const baseW = (measuredTextW + padX * 2) / Math.max(0.01, s);
    const baseH = clip.text.fontSize * (hasSub ? 2.15 : 1.55) + 24;
    rawW = Math.max(180, baseW);
    rawH = Math.max(68, baseH);
  }

  const boxW = rawW * s * tr.scale;
  const boxH = rawH * s * tr.scale;
  const rotationRad = (tr.rotation * Math.PI) / 180;
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);
  const lx = boxW / 2;
  const ly = boxH / 2;

  return {
    cx,
    cy,
    boxW,
    boxH,
    rotationRad,
    handleX: cx + lx * cos - ly * sin,
    handleY: cy + lx * sin + ly * cos,
    handleRadius: Math.max(11, 13 * s),
  };
}

export interface RenderFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  playheadTime: number;
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  aspectRatio: AspectRatio;
  perf: PerformanceConfig;
  selectedClipId?: string | null;
  isExport?: boolean;
  isPlaying?: boolean;
  showSafeGrid?: boolean;
  exportVideos?: Map<string, HTMLVideoElement>;
}

function applyTransitionComposite(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  transType: TransitionType,
  t: number,
  width: number,
  height: number,
  isOutro = false
): void {
  const ease = t * t * (3 - 2 * t);
  const dirSign = isOutro ? -1 : 1;

  ctx.save();
  if (transType === 'crossfade') {
    ctx.globalAlpha = ease;
    ctx.drawImage(sourceCanvas, 0, 0);
  } else if (transType === 'fadeBlack') {
    if (t < 0.5) {
      ctx.fillStyle = `rgba(0, 0, 0, ${isOutro ? 1 - t * 2 : t * 2})`;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = (t - 0.5) * 2;
      ctx.drawImage(sourceCanvas, 0, 0);
    }
  } else if (transType === 'slideLeft') {
    ctx.drawImage(sourceCanvas, dirSign * (1 - ease) * width, 0);
  } else if (transType === 'slideRight') {
    ctx.drawImage(sourceCanvas, -dirSign * (1 - ease) * width, 0);
  } else if (transType === 'slideUp') {
    ctx.drawImage(sourceCanvas, 0, dirSign * (1 - ease) * height);
  } else if (transType === 'slideDown') {
    ctx.drawImage(sourceCanvas, 0, -dirSign * (1 - ease) * height);
  } else if (transType === 'wipeLeft') {
    const sliceW = Math.max(1, width * ease);
    ctx.drawImage(sourceCanvas, width - sliceW, 0, sliceW, height, width - sliceW, 0, sliceW, height);
  } else if (transType === 'wipeRight') {
    const sliceW = Math.max(1, width * ease);
    ctx.drawImage(sourceCanvas, 0, 0, sliceW, height, 0, 0, sliceW, height);
  } else if (transType === 'wipeUp') {
    const sliceH = Math.max(1, height * ease);
    ctx.drawImage(sourceCanvas, 0, height - sliceH, width, sliceH, 0, height - sliceH, width, sliceH);
  } else if (transType === 'wipeDown') {
    const sliceH = Math.max(1, height * ease);
    ctx.drawImage(sourceCanvas, 0, 0, width, sliceH, 0, 0, width, sliceH);
  } else if (transType === 'zoomIn') {
    const z = 0.45 + 0.55 * ease;
    ctx.globalAlpha = ease;
    ctx.translate(width / 2, height / 2);
    ctx.scale(z, z);
    ctx.drawImage(sourceCanvas, -width / 2, -height / 2);
  } else if (transType === 'zoomOut') {
    const z = 1.65 - 0.65 * ease;
    ctx.globalAlpha = ease;
    ctx.translate(width / 2, height / 2);
    ctx.scale(z, z);
    ctx.drawImage(sourceCanvas, -width / 2, -height / 2);
  } else if (transType === 'whipBlur') {
    ctx.filter = `blur(${Math.round((1 - ease) * 18)}px)`;
    ctx.drawImage(sourceCanvas, dirSign * (1 - ease) * width * 0.45, 0);
  } else if (transType === 'spinRotate') {
    const angle = dirSign * (1 - ease) * Math.PI * 0.65;
    const sc = 0.5 + 0.5 * ease;
    ctx.globalAlpha = ease;
    ctx.translate(width / 2, height / 2);
    ctx.rotate(angle);
    ctx.scale(sc, sc);
    ctx.drawImage(sourceCanvas, -width / 2, -height / 2);
  } else if (transType === 'radialSpin') {
    const angle = dirSign * (1 - ease) * Math.PI * 1.4;
    const sc = 0.25 + 0.75 * ease;
    ctx.globalAlpha = Math.min(1, ease * 1.1);
    ctx.translate(width / 2, height / 2);
    ctx.rotate(angle);
    ctx.scale(sc, sc);
    ctx.drawImage(sourceCanvas, -width / 2, -height / 2);
  } else if (transType === 'splitHorizontal') {
    const sliceW = Math.max(1, width * ease);
    const sx = (width - sliceW) / 2;
    ctx.drawImage(sourceCanvas, sx, 0, sliceW, height, sx, 0, sliceW, height);
  } else if (transType === 'splitVertical') {
    const sliceH = Math.max(1, height * ease);
    const sy = (height - sliceH) / 2;
    ctx.drawImage(sourceCanvas, 0, sy, width, sliceH, 0, sy, width, sliceH);
  } else if (transType === 'curtainOpen') {
    const halfW = width / 2;
    const openW = halfW * ease;
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.fillStyle = '#07090D';
    ctx.fillRect(0, 0, Math.max(0, halfW - openW), height);
    ctx.fillRect(halfW + openW, 0, Math.max(0, halfW - openW), height);
  } else if (transType === 'diamondWipe') {
    const rx = width * 0.95 * ease;
    const ry = height * 0.95 * ease;
    const cx = width / 2;
    const cy = height / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(sourceCanvas, 0, 0);
  } else if (transType === 'pixelate') {
    const block = Math.max(1, Math.round((1 - ease) * 28));
    const pw = Math.max(16, Math.round(width / block));
    const ph = Math.max(9, Math.round(height / block));
    const px = getPixelScratch(pw, ph);
    px.ctx.drawImage(sourceCanvas, 0, 0, pw, ph);
    ctx.globalAlpha = Math.min(1, ease * 1.15);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(px.canvas, 0, 0, pw, ph, 0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
  } else if (transType === 'flashWhite') {
    ctx.globalAlpha = ease;
    ctx.drawImage(sourceCanvas, 0, 0);
    const flash = Math.sin(t * Math.PI);
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.9})`;
    ctx.fillRect(0, 0, width, height);
  } else if (transType === 'glitch') {
    ctx.globalAlpha = ease;
    const jitter = Math.sin(t * 45) * 18 * (1 - t);
    ctx.drawImage(sourceCanvas, jitter, 0);
    ctx.fillStyle = `rgba(56, 189, 248, ${(1 - t) * 0.25})`;
    ctx.fillRect(0, Math.random() * height, width, 16);
  } else if (transType === 'rgbSplit') {
    const shift = Math.round((1 - ease) * 32);
    ctx.globalAlpha = ease * 0.65;
    ctx.drawImage(sourceCanvas, -shift, 0);
    ctx.drawImage(sourceCanvas, shift, 0);
    ctx.globalAlpha = ease;
    ctx.drawImage(sourceCanvas, 0, 0);
  } else if (transType === 'iris') {
    const maxR = Math.hypot(width, height) / 2;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, maxR * ease, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(sourceCanvas, 0, 0);
  } else if (transType === 'filmBurn') {
    ctx.globalAlpha = ease;
    ctx.drawImage(sourceCanvas, 0, 0);
    const flash = Math.sin(t * Math.PI);
    const grad = ctx.createRadialGradient(width * 0.3, height * 0.3, 10, width * 0.5, height * 0.5, width * 0.9);
    grad.addColorStop(0, `rgba(255, 196, 107, ${flash * 0.85})`);
    grad.addColorStop(1, `rgba(234, 88, 12, ${flash * 0.35})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

export function renderTimelineFrame(opts: RenderFrameOptions): void {
  const {
    ctx,
    width,
    height,
    playheadTime,
    clips,
    assets,
    tracks,
    perf,
    selectedClipId,
    isExport = false,
    isPlaying = false,
    showSafeGrid = false,
    exportVideos,
  } = opts;
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  if (!isExport) {
    const activeVideoUrls = new Set<string>();
    for (const c of clips) {
      if (
        c.kind === 'video' &&
        !c.reversed &&
        c.assetId &&
        !tracks[c.trackId]?.hidden &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
      ) {
        const ast = assetMap.get(c.assetId);
        if (ast?.url) activeVideoUrls.add(ast.url);
      }
    }
    mediaCache.syncPlaybackVideos(activeVideoUrls, isPlaying);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = isExport || !perf.ecoThermalMode ? 'high' : 'medium';
  ctx.fillStyle = '#07090D';
  ctx.fillRect(0, 0, width, height);

  // Composite all visible layers strictly in bottom-to-top timeline track order
  const orderedTopToBottom = getOrderedTrackIds(tracks, clips);
  const orderedBottomToTop = [...orderedTopToBottom].reverse();

  for (const tid of orderedBottomToTop) {
    if (tracks[tid]?.hidden) continue;
    const kind = inferTrackKind(tid, tracks[tid]);
    if (kind === 'audio') continue;

    // Visual clips (video & image) on ANY non-audio track support Intro & Outro transitions, chroma key & transforms
    const trackVisualClips = clips
      .filter((c) => c.trackId === tid && (c.kind === 'video' || c.kind === 'image'))
      .sort((a, b) => a.startTime - b.startTime);

    for (let idx = 0; idx < trackVisualClips.length; idx++) {
      const activeClip = trackVisualClips[idx];
      if (playheadTime < activeClip.startTime || playheadTime >= activeClip.startTime + activeClip.duration) {
        continue;
      }

      const elapsed = playheadTime - activeClip.startTime;
      const remaining = activeClip.startTime + activeClip.duration - playheadTime;

      const transIn = activeClip.transitionIn;
      const transOut = activeClip.transitionOut;

      const inTransition = transIn.type !== 'none' && elapsed < transIn.duration;
      const outTransition =
        !inTransition && transOut && transOut.type !== 'none' && remaining <= transOut.duration;

      const prevClip = idx > 0 ? trackVisualClips[idx - 1] : null;
      const nextClip = idx < trackVisualClips.length - 1 ? trackVisualClips[idx + 1] : null;

      if (inTransition) {
        const t = Math.max(0, Math.min(1, elapsed / Math.max(0.05, transIn.duration)));

        if (prevClip && Math.abs(prevClip.startTime + prevClip.duration - activeClip.startTime) < 0.25) {
          drawVisualSource(
            ctx,
            prevClip,
            prevClip.assetId ? assetMap.get(prevClip.assetId) : undefined,
            width,
            height,
            prevClip.startTime + prevClip.duration - 0.02,
            isExport,
            perf.ecoThermalMode,
            false,
            exportVideos
          );
        }

        const scratch = getTransitionScratch(width, height);
        scratch.ctx.clearRect(0, 0, width, height);
        scratch.ctx.imageSmoothingEnabled = true;
        scratch.ctx.imageSmoothingQuality = isExport || !perf.ecoThermalMode ? 'high' : 'medium';
        drawVisualSource(
          scratch.ctx,
          activeClip,
          activeClip.assetId ? assetMap.get(activeClip.assetId) : undefined,
          width,
          height,
          playheadTime,
          isExport,
          perf.ecoThermalMode,
          isPlaying,
          exportVideos
        );

        applyTransitionComposite(ctx, scratch.canvas, transIn.type, t, width, height, false);
      } else if (outTransition && transOut) {
        const tExit = Math.max(0, Math.min(1, remaining / Math.max(0.05, transOut.duration)));

        if (nextClip && Math.abs(activeClip.startTime + activeClip.duration - nextClip.startTime) < 0.25) {
          drawVisualSource(
            ctx,
            nextClip,
            nextClip.assetId ? assetMap.get(nextClip.assetId) : undefined,
            width,
            height,
            nextClip.startTime + 0.02,
            isExport,
            perf.ecoThermalMode,
            false,
            exportVideos
          );
        }

        const scratch = getTransitionScratch(width, height);
        scratch.ctx.clearRect(0, 0, width, height);
        scratch.ctx.imageSmoothingEnabled = true;
        scratch.ctx.imageSmoothingQuality = isExport || !perf.ecoThermalMode ? 'high' : 'medium';
        drawVisualSource(
          scratch.ctx,
          activeClip,
          activeClip.assetId ? assetMap.get(activeClip.assetId) : undefined,
          width,
          height,
          playheadTime,
          isExport,
          perf.ecoThermalMode,
          isPlaying,
          exportVideos
        );

        applyTransitionComposite(ctx, scratch.canvas, transOut.type, tExit, width, height, true);
      } else {
        drawVisualSource(
          ctx,
          activeClip,
          activeClip.assetId ? assetMap.get(activeClip.assetId) : undefined,
          width,
          height,
          playheadTime,
          isExport,
          perf.ecoThermalMode,
          isPlaying,
          exportVideos
        );
      }
    }

    // Text & Sticker clips on ANY non-audio track
    const overlayClips = clips.filter(
      (c) =>
        c.trackId === tid &&
        (c.kind === 'text' || c.kind === 'sticker') &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    );
    for (const clip of overlayClips) {
      if (clip.kind === 'text' && clip.text) {
        drawTextOverlay(ctx, clip, clip.text, width, height, playheadTime);
      } else if (clip.kind === 'sticker' && clip.sticker) {
        drawStickerOverlay(ctx, clip, clip.sticker, width, height, playheadTime);
      }
    }
  }

  // Interactive selection frame + bottom-right diagonal zoom button on Preview Monitor (when paused)
  if (!isExport && !isPlaying && selectedClipId) {
    const sel = clips.find(
      (c) =>
        c.id === selectedClipId &&
        (c.kind === 'text' || c.kind === 'sticker') &&
        !tracks[c.trackId]?.hidden &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    );
    if (sel) {
      const box = getOverlaySelectionBox(sel, width, height, playheadTime, ctx);
      const s = height / 720;

      ctx.save();
      ctx.translate(box.cx, box.cy);
      ctx.rotate(box.rotationRad);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.strokeRect(-box.boxW / 2, -box.boxH / 2, box.boxW, box.boxH);
      ctx.setLineDash([]);

      // Three corner anchor dots (TL, TR, BL)
      ctx.fillStyle = '#38BDF8';
      const dotR = Math.max(4, 4.5 * s);
      for (const [hx, hy] of [
        [-box.boxW / 2, -box.boxH / 2],
        [box.boxW / 2, -box.boxH / 2],
        [-box.boxW / 2, box.boxH / 2],
      ]) {
        ctx.beginPath();
        ctx.arc(hx, hy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bottom-right diagonal double-arrow Zoom/Resize Handle
      const rx = box.boxW / 2;
      const ry = box.boxH / 2;
      const hr = box.handleRadius;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = '#0EA5E9';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.8, 2 * s);
      ctx.beginPath();
      ctx.arc(0, 0, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw crisp ↖↘ diagonal double-arrow icon inside the handle
      const arm = hr * 0.48;
      const tip = hr * 0.25;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.6, 1.8 * s);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // Main diagonal line
      ctx.moveTo(-arm, -arm);
      ctx.lineTo(arm, arm);
      // Top-left arrowhead (↖)
      ctx.moveTo(-arm, -arm + tip);
      ctx.lineTo(-arm, -arm);
      ctx.lineTo(-arm + tip, -arm);
      // Bottom-right arrowhead (↘)
      ctx.moveTo(arm - tip, arm);
      ctx.lineTo(arm, arm);
      ctx.lineTo(arm, arm - tip);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }
  }

  // Optional Safe Area & Rule of Thirds Grid (Preview only)
  if (showSafeGrid && !isExport) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width / 3, 0);
    ctx.lineTo(width / 3, height);
    ctx.moveTo((width * 2) / 3, 0);
    ctx.lineTo((width * 2) / 3, height);
    ctx.moveTo(0, height / 3);
    ctx.lineTo(width, height / 3);
    ctx.moveTo(0, (height * 2) / 3);
    ctx.lineTo(width, (height * 2) / 3);
    ctx.stroke();

    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.strokeRect(width * 0.05, height * 0.05, width * 0.9, height * 0.9);
    ctx.restore();
  }

  ctx.restore();
}
