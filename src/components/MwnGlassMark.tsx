import { useEffect, useRef } from 'react';

type Props = { className?: string };

/**
 * MWN lit-glass emblem extracted from the HorizonX Glow optical mark.
 * Renders only the MWN glass petals (no typography) on a transparent canvas.
 */
const MWN_FACETS = [
  { id:"M-L-STEM", petalOrder:0.0, dispersionHue:194, secondaryHue:216, bevelAngle:-0.35, depthBias:0.85,
    points:[[-450,150],[-450,-150],[-384,-150],[-384,112],[-417,150]],
    innerBevel:[[-438,132],[-438,-138],[-396,-138],[-396,104],[-417,132]],
    ridgeLine:[[-438,-138],[-396,104]] as [[number,number],[number,number]] },
  { id:"M-L-DIAG", petalOrder:0.14, dispersionHue:202, secondaryHue:218, bevelAngle:0.72, depthBias:1.0,
    points:[[-450,-150],[-376,-150],[-300,-12],[-300,76],[-384,-72]],
    innerBevel:[[-432,-138],[-382,-138],[-308,-4],[-308,54],[-384,-84]],
    ridgeLine:[[-432,-138],[-308,54]] as [[number,number],[number,number]] },
  { id:"M-R-DIAG", petalOrder:0.28, dispersionHue:214, secondaryHue:192, bevelAngle:-0.72, depthBias:0.96,
    points:[[-300,76],[-300,-12],[-224,-150],[-150,-150],[-216,-72]],
    innerBevel:[[-292,54],[-292,-4],[-218,-138],[-168,-138],[-216,-84]],
    ridgeLine:[[-168,-138],[-292,54]] as [[number,number],[number,number]] },
  { id:"M-R-STEM", petalOrder:0.42, dispersionHue:198, secondaryHue:216, bevelAngle:0.35, depthBias:0.88,
    points:[[-216,-150],[-150,-150],[-150,150],[-183,150],[-216,112]],
    innerBevel:[[-204,-138],[-162,-138],[-162,132],[-183,132],[-204,104]],
    ridgeLine:[[-162,-138],[-204,104]] as [[number,number],[number,number]] },
  { id:"W-L-BLADE", petalOrder:0.85, dispersionHue:212, secondaryHue:196, bevelAngle:0.48, depthBias:0.92,
    points:[[-116,-150],[-50,-150],[-24,58],[-56,150],[-84,150]],
    innerBevel:[[-104,-138],[-60,-138],[-36,54],[-60,132],[-76,132]],
    ridgeLine:[[-104,-138],[-60,132]] as [[number,number],[number,number]] },
  { id:"W-L-APEX", petalOrder:1.0, dispersionHue:195, secondaryHue:215, bevelAngle:-0.66, depthBias:1.04,
    points:[[-84,150],[-36,24],[0,-56],[0,32],[-46,150]],
    innerBevel:[[-72,134],[-34,34],[-6,-34],[-6,24],[-52,134]],
    ridgeLine:[[-6,-34],[-72,134]] as [[number,number],[number,number]] },
  { id:"W-R-APEX", petalOrder:1.15, dispersionHue:201, secondaryHue:192, bevelAngle:0.66, depthBias:1.04,
    points:[[0,32],[0,-56],[36,24],[84,150],[46,150]],
    innerBevel:[[6,24],[6,-34],[34,34],[72,134],[52,134]],
    ridgeLine:[[6,-34],[72,134]] as [[number,number],[number,number]] },
  { id:"W-R-BLADE", petalOrder:1.30, dispersionHue:216, secondaryHue:198, bevelAngle:-0.48, depthBias:0.92,
    points:[[50,-150],[116,-150],[84,150],[56,150],[24,58]],
    innerBevel:[[60,-138],[104,-138],[76,132],[60,132],[36,54]],
    ridgeLine:[[104,-138],[60,132]] as [[number,number],[number,number]] },
  { id:"N-L-PILLAR", petalOrder:1.72, dispersionHue:194, secondaryHue:214, bevelAngle:-0.32, depthBias:0.9,
    points:[[152,150],[152,-150],[218,-150],[218,114],[185,150]],
    innerBevel:[[164,132],[164,-138],[206,-138],[206,106],[185,132]],
    ridgeLine:[[164,-138],[206,106]] as [[number,number],[number,number]] },
  { id:"N-DIAG-BEAM", petalOrder:1.88, dispersionHue:202, secondaryHue:192, bevelAngle:0.84, depthBias:1.08,
    points:[[152,-150],[224,-150],[448,150],[376,150]],
    innerBevel:[[172,-138],[218,-138],[428,138],[382,138]],
    ridgeLine:[[172,-138],[428,138]] as [[number,number],[number,number]] },
  { id:"N-R-PILLAR", petalOrder:2.04, dispersionHue:215, secondaryHue:196, bevelAngle:0.32, depthBias:0.92,
    points:[[382,-114],[415,-150],[448,-150],[448,150],[382,150]],
    innerBevel:[[394,-106],[415,-132],[436,-138],[436,138],[394,138]],
    ridgeLine:[[436,-138],[394,138]] as [[number,number],[number,number]] },
].map((f) => {
  let cx = 0, cy = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of f.points) { cx += x; cy += y; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  return { ...f, centroid: [cx / f.points.length, cy / f.points.length] as [number, number], bounds: { minX, maxX, minY, maxY } };
});

function tracePolygon(ctx: CanvasRenderingContext2D, pts: number[][]) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) { const [x, y] = pts[i]; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.closePath();
}

export default function MwnGlassMark({ className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let elapsed = 0;
    let last: number | null = null;
    let dpr = Math.min(window.devicePixelRatio || 1, 3);

    const bloom = document.createElement('canvas');
    const bctx = bloom.getContext('2d');
    const glass = document.createElement('canvas');
    const gctx = glass.getContext('2d');
    if (!bctx || !gctx) return;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        glass.width = w; glass.height = h;
        bloom.width = Math.max(1, Math.round(w * 0.5)); bloom.height = Math.max(1, Math.round(h * 0.5));
      }
    };

    const render = (t: number) => {
      const w = canvas.width, h = canvas.height;
      if (!w || !h) return;
      const scale = Math.min(w / 960, h / 460); // fit MWN mark + typography
      const cx0 = w * 0.5, cy0 = h * 0.42;
      const angle = ((t / 5.4) * Math.PI * 2);
      const sweepX = Math.sin(angle - 0.52) * 520;
      const petalWave = 0.85 + Math.sin(angle - 0.52) * 1.25;
      const beamAngle = -0.44 + Math.sin(angle) * 0.14;
      const dirX = Math.cos(beamAngle), dirY = Math.sin(beamAngle);
      const glow = 1, rimLight = 1;

      ctx.clearRect(0, 0, w, h);

      gctx.save();
      gctx.clearRect(0, 0, w, h);
      gctx.translate(cx0, cy0);
      gctx.scale(scale, scale);

      const ordered = [...MWN_FACETS].sort((a, b) => a.depthBias - b.depthBias);
      for (const f of ordered) {
        const [fcx, fcy] = f.centroid;
        const spatialHit = Math.exp(-Math.pow(Math.abs(fcx - sweepX) / 310, 2) * 1.35);
        const petalHit = Math.exp(-Math.pow(Math.abs(f.petalOrder - petalWave), 2) * 2.2);
        const energy = Math.min(1, 0.14 + 0.56 * spatialHit + 0.52 * petalHit);
        const hard = Math.pow(energy, 2.35);

        tracePolygon(gctx, f.points);
        const body = gctx.createLinearGradient(fcx - dirX * 190, fcy - dirY * 190, fcx + dirX * 190, fcy + dirY * 190);
        body.addColorStop(0, `hsla(${f.dispersionHue},96%,${14 + energy * 22}%,${0.72 + energy * 0.22})`);
        body.addColorStop(0.45, `rgba(2,27,77,${0.82 - energy * 0.1})`);
        body.addColorStop(0.82, `hsla(${f.secondaryHue},94%,${12 + energy * 18}%,0.78)`);
        body.addColorStop(1, `hsla(${f.dispersionHue},100%,${18 + energy * 24}%,${0.75 + energy * 0.2})`);
        gctx.fillStyle = body;
        gctx.fill();

        gctx.save();
        tracePolygon(gctx, f.points); gctx.clip();
        const bladeCenter = sweepX + (f.petalOrder - 1.0) * 35;
        const sweep = gctx.createLinearGradient(bladeCenter - 145, -170, bladeCenter + 145, 170);
        sweep.addColorStop(0, 'rgba(0,102,255,0)');
        sweep.addColorStop(0.34, `rgba(0,163,255,${0.08 + hard * 0.28})`);
        sweep.addColorStop(0.5, `rgba(224,247,255,${0.15 + hard * 0.68})`);
        sweep.addColorStop(0.66, `rgba(0,229,255,${0.08 + hard * 0.26})`);
        sweep.addColorStop(1, 'rgba(0,102,255,0)');
        gctx.globalCompositeOperation = 'screen';
        gctx.fillStyle = sweep; gctx.fillRect(-520, -210, 1040, 420);

        tracePolygon(gctx, f.innerBevel);
        const inner = gctx.createLinearGradient(f.bounds.minX, f.bounds.minY, f.bounds.maxX, f.bounds.maxY);
        inner.addColorStop(0, `rgba(224,247,255,${0.04 + hard * 0.2})`);
        inner.addColorStop(0.5, 'rgba(2,27,77,0.34)');
        inner.addColorStop(1, `rgba(0,229,255,${0.07 + hard * 0.26})`);
        gctx.fillStyle = inner; gctx.fill();

        const [[rx1, ry1], [rx2, ry2]] = f.ridgeLine;
        const ridge = gctx.createLinearGradient(rx1, ry1, rx2, ry2);
        ridge.addColorStop(0, `rgba(224,247,255,${0.1 + hard * 0.6})`);
        ridge.addColorStop(0.5, `rgba(0,229,255,${0.18 + hard * 0.72})`);
        ridge.addColorStop(1, `rgba(56,189,248,${0.06 + hard * 0.42})`);
        gctx.strokeStyle = ridge; gctx.lineWidth = 1.65; gctx.beginPath(); gctx.moveTo(rx1, ry1); gctx.lineTo(rx2, ry2); gctx.stroke();
        gctx.restore();

        if (rimLight > 0) {
          tracePolygon(gctx, f.points);
          const rim = gctx.createLinearGradient(f.bounds.minX - 20, f.bounds.minY - 20, f.bounds.maxX + 20, f.bounds.maxY + 20);
          const rp = Math.min(1, (0.34 + energy * 0.66) * rimLight);
          const rm = Math.min(1, (0.18 + energy * 0.48) * rimLight);
          rim.addColorStop(0, `rgba(0,229,255,${rp})`);
          rim.addColorStop(0.35, `rgba(0,102,255,${rm})`);
          rim.addColorStop(0.68, `rgba(56,189,248,${rm})`);
          rim.addColorStop(1, `rgba(0,163,255,${rp})`);
          gctx.save(); gctx.strokeStyle = rim; gctx.lineWidth = 2.75; gctx.lineJoin = 'miter'; gctx.miterLimit = 3; gctx.stroke(); gctx.restore();
        }

        tracePolygon(gctx, f.points);
        const spec = gctx.createLinearGradient(sweepX - 180, -160, sweepX + 180, 160);
        const sa = Math.min(1, 0.16 + hard * 0.84);
        spec.addColorStop(0, 'rgba(0,163,255,0.08)');
        spec.addColorStop(0.45, `rgba(56,189,248,${sa * 0.78})`);
        spec.addColorStop(0.5, `rgba(224,247,255,${sa})`);
        spec.addColorStop(0.55, `rgba(0,229,255,${sa * 0.78})`);
        spec.addColorStop(1, 'rgba(0,102,255,0.08)');
        gctx.save(); gctx.strokeStyle = spec; gctx.lineWidth = 1.3; gctx.stroke(); gctx.restore();
      }

      // Typography lockup
      gctx.save();
      gctx.textAlign = 'center';
      gctx.textBaseline = 'middle';
      const primaryText = 'MAISON DU WEB NUM?RIQUE';
      const secondaryText = '? VOTRE SERVICE';
      gctx.font = '700 33px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif';
      try { (gctx as any).letterSpacing = '7.5px'; } catch {}
      const bodyGrad1 = gctx.createLinearGradient(-440, 194, 440, 230);
      bodyGrad1.addColorStop(0, 'rgba(2,27,77,0.88)'); bodyGrad1.addColorStop(0.28, 'rgba(0,102,255,0.72)');
      bodyGrad1.addColorStop(0.5, 'rgba(0,163,255,0.82)'); bodyGrad1.addColorStop(0.72, 'rgba(0,102,255,0.72)');
      bodyGrad1.addColorStop(1, 'rgba(2,27,77,0.88)');
      gctx.fillStyle = bodyGrad1; gctx.fillText(primaryText, 3.5, 212);
      const sweepGrad1 = gctx.createLinearGradient(sweepX - 230, 196, sweepX + 230, 228);
      sweepGrad1.addColorStop(0, 'rgba(0,102,255,0)'); sweepGrad1.addColorStop(0.32, 'rgba(0,163,255,0.38)');
      sweepGrad1.addColorStop(0.5, 'rgba(224,247,255,0.96)'); sweepGrad1.addColorStop(0.68, 'rgba(0,229,255,0.42)');
      sweepGrad1.addColorStop(1, 'rgba(0,102,255,0)');
      gctx.save(); gctx.globalCompositeOperation = 'screen'; gctx.fillStyle = sweepGrad1; gctx.fillText(primaryText, 3.5, 212); gctx.restore();
      if (rimLight > 0) {
        const rimGrad1 = gctx.createLinearGradient(sweepX - 280, 198, sweepX + 280, 226);
        const ra = Math.min(1, 0.78 * rimLight);
        rimGrad1.addColorStop(0, `rgba(0,102,255,${ra * 0.55})`); rimGrad1.addColorStop(0.42, `rgba(0,229,255,${ra})`);
        rimGrad1.addColorStop(0.5, `rgba(224,247,255,${ra})`); rimGrad1.addColorStop(0.58, `rgba(56,189,248,${ra})`);
        rimGrad1.addColorStop(1, `rgba(0,102,255,${ra * 0.55})`);
        gctx.strokeStyle = rimGrad1; gctx.lineWidth = 1.35; gctx.lineJoin = 'round'; gctx.strokeText(primaryText, 3.5, 212);
      }
      gctx.font = '600 18.5px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif';
      try { (gctx as any).letterSpacing = '9.5px'; } catch {}
      const leftRule = gctx.createLinearGradient(-340, 258, -178, 258);
      leftRule.addColorStop(0, 'rgba(0,102,255,0)'); leftRule.addColorStop(0.65, 'rgba(0,163,255,0.45)'); leftRule.addColorStop(1, 'rgba(0,229,255,0.85)');
      gctx.strokeStyle = leftRule; gctx.lineWidth = 1.25; gctx.beginPath(); gctx.moveTo(-340, 258); gctx.lineTo(-178, 258); gctx.stroke();
      const rightRule = gctx.createLinearGradient(178, 258, 340, 258);
      rightRule.addColorStop(0, 'rgba(0,229,255,0.85)'); rightRule.addColorStop(0.35, 'rgba(0,163,255,0.45)'); rightRule.addColorStop(1, 'rgba(0,102,255,0)');
      gctx.strokeStyle = rightRule; gctx.beginPath(); gctx.moveTo(178, 258); gctx.lineTo(340, 258); gctx.stroke();
      const bodyGrad2 = gctx.createLinearGradient(-220, 248, 220, 268);
      bodyGrad2.addColorStop(0, 'rgba(0,102,255,0.68)'); bodyGrad2.addColorStop(0.5, 'rgba(56,189,248,0.86)'); bodyGrad2.addColorStop(1, 'rgba(0,102,255,0.68)');
      gctx.fillStyle = bodyGrad2; gctx.fillText(secondaryText, 4.5, 258);
      const subSweepX = sweepX * 0.85;
      const sweepGrad2 = gctx.createLinearGradient(subSweepX - 175, 248, subSweepX + 175, 268);
      sweepGrad2.addColorStop(0, 'rgba(0,102,255,0)'); sweepGrad2.addColorStop(0.35, 'rgba(0,229,255,0.45)');
      sweepGrad2.addColorStop(0.5, 'rgba(224,247,255,0.95)'); sweepGrad2.addColorStop(0.65, 'rgba(0,163,255,0.45)');
      sweepGrad2.addColorStop(1, 'rgba(0,102,255,0)');
      gctx.save(); gctx.globalCompositeOperation = 'screen'; gctx.fillStyle = sweepGrad2; gctx.fillText(secondaryText, 4.5, 258); gctx.restore();
      if (rimLight > 0) { gctx.strokeStyle = `rgba(0,229,255,${Math.min(1, 0.65 * rimLight)})`; gctx.lineWidth = 0.85; gctx.strokeText(secondaryText, 4.5, 258); }
      try { (gctx as any).letterSpacing = '0px'; } catch {}
      gctx.restore();

      gctx.restore();

      if (glow > 0 && bctx) {
        bctx.clearRect(0, 0, bloom.width, bloom.height);
        bctx.drawImage(glass, 0, 0, bloom.width, bloom.height);
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        ctx.filter = `blur(${Math.round(10 * dpr)}px)`; ctx.globalAlpha = 0.55; ctx.drawImage(bloom, 0, 0, w, h);
        ctx.filter = `blur(${Math.round(3 * dpr)}px)`; ctx.globalAlpha = 0.45; ctx.drawImage(bloom, 0, 0, w, h);
        ctx.restore();
      }
      ctx.drawImage(glass, 0, 0);
    };

    const tick = (now: number) => {
      if (last === null) last = now;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!reduced) {
        elapsed += dt;
        render(elapsed);
        raf = requestAnimationFrame(tick);
      } else {
        render(0);
      }
    };

    resize();
    const ro = new ResizeObserver(() => { resize(); render(elapsed); });
    ro.observe(canvas);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={canvasRef} className={`block h-full w-full ${className}`} aria-hidden />;
}