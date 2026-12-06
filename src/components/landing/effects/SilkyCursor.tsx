import { useEffect } from 'react';

/**
 * Silk Ribbon cursor, adapted from Cursors by HorizonX.
 * https://horizonx.so/cursors/silky
 * Copyright (c) 2026 HorizonX.
 * Commercial license per member subscription; not for resale/redistribution as standalone source/template.
 * https://horizonx.so/terms
 */

export default function SilkyCursor() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const host = document.body;
    const opts: any = { fixed: true };

    function hxCursorKit(hostEl: HTMLElement, options: any) {
      options = options || {};
      const doc = hostEl.ownerDocument || document;
      const win: any = doc.defaultView || window;
      const fixed = !!options.fixed || hostEl === doc.body || hostEl === doc.documentElement;
      const hotSel = options.hot || '[data-cursor-hot], a[href], button, [role="button"], label, select, input, textarea, summary';
      const ac = new AbortController();
      const undo: Array<() => void> = [];
      const loops: Array<(dt: number, t: number) => boolean | void> = [];
      let raf = 0;
      let last = 0;
      let dead = false;
      let root: HTMLDivElement | null = null;
      let away = false;
      let sleeping = false;
      let woke = false;
      let lastDt = 1 / 60;
      let measured = false;
      const tag = 'c' + Math.random().toString(36).slice(2, 9);
      const hadAttr = hostEl.getAttribute('data-hxc');
      hostEl.setAttribute('data-hxc', tag);

      const pointer: any = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, speed: 0, inside: false, down: false, seen: false, hot: null, type: 'mouse' };

      function origin() {
        if (fixed) return { left: 0, top: 0 };
        const r = hostEl.getBoundingClientRect();
        return { left: r.left + hostEl.clientLeft, top: r.top + hostEl.clientTop };
      }
      function place(e: PointerEvent) {
        const o = origin();
        pointer.x = e.clientX - o.left;
        pointer.y = e.clientY - o.top;
        pointer.type = e.pointerType || 'mouse';
        if (!pointer.seen) { pointer.seen = true; pointer.px = pointer.x; pointer.py = pointer.y; }
      }
      function hotOf(t: EventTarget | null) {
        const el = t as HTMLElement | null;
        if (!el || !el.closest) return null;
        const h = el.closest(hotSel) as HTMLElement | null;
        return h && hostEl.contains(h) && h !== hostEl ? h : null;
      }

      const kit: any = {
        host: hostEl, fixed, signal: ac.signal, pointer,
        reduced: !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches),
        dpr: Math.min(win.devicePixelRatio || 1, 2),
        sel: '[data-hxc="' + tag + '"]',
        lerp: (a: number, b: number, t: number) => a + (b - a) * t,
        clamp: (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v),
        rand: (lo: number, hi: number) => lo + Math.random() * (hi - lo),
        ease: (k: number, dt: number) => 1 - Math.pow(1 - Math.min(Math.max(k, 0), 1), dt * 60),
        size: () => (fixed ? { w: win.innerWidth, h: win.innerHeight } : { w: hostEl.clientWidth, h: hostEl.clientHeight }),
        on: (target: any, type: string, fn: any, o?: any) => {
          const opt: any = { signal: ac.signal };
          if (o) for (const k in o) opt[k] = o[k];
          target.addEventListener(type, function (this: any, e: Event) { fn.call(this, e); wake(); }, opt);
        },
        after: (fn: () => void) => { undo.push(fn); },
        timer: (fn: () => void, ms: number) => { const id = win.setTimeout(() => { if (!dead) { fn(); wake(); } }, ms); undo.push(() => win.clearTimeout(id)); return id; },
        every: (fn: () => void, ms: number) => { const id = win.setInterval(() => { if (!dead) { fn(); wake(); } }, ms); undo.push(() => win.clearInterval(id)); return id; },
        root: () => {
          if (root) return root;
          if (!fixed && win.getComputedStyle(hostEl).position === 'static') {
            const was = hostEl.style.position;
            hostEl.style.position = 'relative';
            undo.push(() => { hostEl.style.position = was; });
          }
          root = doc.createElement('div');
          root.setAttribute('aria-hidden', 'true');
          root.style.cssText = (fixed ? 'position:fixed;' : 'position:absolute;') + 'left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:' + (options.z || 2147483000) + ';';
          hostEl.appendChild(root);
          return root;
        },
        el: (tagName: string, css: string, parent?: HTMLElement) => {
          const n = doc.createElement(tagName || 'div');
          if (css) n.style.cssText = css;
          (parent || kit.root()).appendChild(n);
          if (parent && !kit.root().contains(parent)) undo.push(() => { n.remove(); });
          return n;
        },
        svg: (markup: string, css: string, parent?: HTMLElement) => { const box = kit.el('div', css, parent); box.innerHTML = markup; return box; },
        feedback: () => {},
        canvas: (onResize?: (cv: any) => void) => {
          const c = kit.el('canvas', 'position:absolute;left:0;top:0;width:100%;height:100%;') as HTMLCanvasElement;
          const ctx = c.getContext('2d')!;
          const cv: any = { el: c, ctx, w: 0, h: 0, dpr: kit.dpr };
          function fit() {
            const s = kit.size();
            if (s.w === cv.w && s.h === cv.h) return;
            cv.w = s.w; cv.h = s.h;
            c.width = Math.max(1, Math.round(s.w * cv.dpr));
            c.height = Math.max(1, Math.round(s.h * cv.dpr));
            ctx.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
            if (onResize) onResize(cv);
            wake();
          }
          fit();
          if (fixed || typeof ResizeObserver === 'undefined') {
            kit.on(win, 'resize', fit);
          } else {
            const ro = new ResizeObserver(fit);
            ro.observe(hostEl);
            undo.push(() => ro.disconnect());
          }
          cv.fit = fit;
          return cv;
        },
        style: (css: string) => { const s = doc.createElement('style'); s.textContent = css; doc.head.appendChild(s); undo.push(() => s.remove()); return s; },
        hideCursor: () => kit.style(kit.sel + ',' + kit.sel + ' *{cursor:none !important}'),
        frame: (fn: (dt: number, t: number) => boolean | void) => { loops.push(fn); if (!raf && !dead && !away) { last = 0; sleeping = false; raf = win.requestAnimationFrame(tick); } },
        paint: (pt: any) => { if (!pt || typeof pt === 'string') return pt || '#ffffff'; return pt.on ? 'linear-gradient(' + (pt.angle == null ? 90 : pt.angle) + 'deg,' + pt.a + ',' + pt.b + ')' : pt.a; },
        mix: (pt: any, t: number, alpha?: number) => {
          const a = typeof pt === 'string' ? pt : pt.a;
          const b = typeof pt === 'string' || !pt.on ? a : pt.b;
          const A = kit.rgb(a), B = kit.rgb(b);
          t = kit.clamp(t || 0, 0, 1);
          const r = Math.round(A[0] + (B[0] - A[0]) * t), g = Math.round(A[1] + (B[1] - A[1]) * t), bl = Math.round(A[2] + (B[2] - A[2]) * t);
          return alpha == null ? 'rgb(' + r + ',' + g + ',' + bl + ')' : 'rgba(' + r + ',' + g + ',' + bl + ',' + kit.clamp(alpha, 0, 1) + ')';
        },
        rgb: (hex: string) => {
          let h = String(hex || '#fff').replace('#', '');
          if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
          let n = parseInt(h.slice(0, 6), 16);
          if (isNaN(n)) n = 0xffffff;
          return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        },
        rgba: (hex: string, alpha?: number) => kit.mix(hex, 0, alpha == null ? 1 : alpha),
        dispose: () => {
          if (dead) return;
          dead = true;
          if (raf) win.cancelAnimationFrame(raf);
          raf = 0;
          loops.length = 0;
          ac.abort();
          for (let i = undo.length - 1; i >= 0; i--) { try { undo[i](); } catch { /* keep tearing down */ } }
          undo.length = 0;
          if (root) root.remove();
          root = null;
          if (hadAttr == null) hostEl.removeAttribute('data-hxc'); else hostEl.setAttribute('data-hxc', hadAttr);
        }
      };

      function tick(now: number) {
        if (dead) return;
        let dt = last ? Math.min((now - last) / 1000, 0.05) : woke ? lastDt : 1 / 60;
        if (last) { lastDt = dt; measured = true; }
        last = now;
        woke = false;
        pointer.vx = pointer.x - pointer.px;
        pointer.vy = pointer.y - pointer.py;
        pointer.speed = Math.sqrt(pointer.vx * pointer.vx + pointer.vy * pointer.vy);
        if (pointer.hot && !pointer.hot.isConnected) pointer.hot = null;
        let settled = pointer.vx === 0 && pointer.vy === 0;
        for (let i = 0; i < loops.length; i++) if (loops[i](dt, now / 1000) !== true) settled = false;
        pointer.px = pointer.x;
        pointer.py = pointer.y;
        if (dead || away) return;
        if (settled && measured && loops.length) { raf = 0; sleeping = true; return; }
        raf = win.requestAnimationFrame(tick);
      }
      function wake() {
        if (!sleeping || dead || away) return;
        sleeping = false;
        last = 0;
        woke = true;
        raf = win.requestAnimationFrame(tick);
      }

      let offView = false;
      function pause() {
        const v = !!doc.hidden || offView;
        if (v === away || dead) return;
        away = v;
        if (away) { if (raf) win.cancelAnimationFrame(raf); raf = 0; }
        else if (loops.length && !raf) { last = 0; sleeping = false; raf = win.requestAnimationFrame(tick); }
      }
      kit.on(doc, 'visibilitychange', pause);
      if (!fixed && typeof IntersectionObserver !== 'undefined') {
        const io = new IntersectionObserver((list) => { offView = !list[list.length - 1].isIntersecting; pause(); });
        io.observe(hostEl);
        undo.push(() => io.disconnect());
      }
      pause();

      ['input', 'change', 'click', 'keydown', 'pointerdown', 'pointerup', 'wheel', 'scroll'].forEach((type) => {
        kit.on(doc, type, wake, { capture: true, passive: true });
      });

      const src: any = fixed ? win : hostEl;
      kit.on(src, 'pointermove', (e: PointerEvent) => { place(e); pointer.inside = true; }, { passive: true });
      kit.on(src, 'pointerdown', (e: PointerEvent) => { place(e); pointer.down = true; }, { passive: true });
      kit.on(win, 'pointerup', () => { pointer.down = false; }, { passive: true });
      kit.on(win, 'pointercancel', () => { pointer.down = false; }, { passive: true });
      kit.on(hostEl, 'pointerover', (e: PointerEvent) => { pointer.hot = hotOf(e.target); }, { passive: true });
      if (fixed) {
        kit.on(doc, 'pointerout', (e: PointerEvent) => { if (!e.relatedTarget) { pointer.inside = false; pointer.hot = null; } }, { passive: true });
      } else {
        kit.on(hostEl, 'pointerenter', (e: PointerEvent) => { place(e); pointer.inside = true; }, { passive: true });
        kit.on(hostEl, 'pointerleave', () => { pointer.inside = false; pointer.hot = null; pointer.down = false; }, { passive: true });
      }
      return kit;
    }

    function hxMountCursor(create: any, hostEl: HTMLElement, params: any, mountOpts: any) {
      mountOpts = mountOpts || {};
      const win: any = (hostEl.ownerDocument || document).defaultView || window;
      if (!mountOpts.anyPointer && !(win.matchMedia && win.matchMedia('(pointer: fine)').matches)) return () => {};
      const kit = hxCursorKit(hostEl, mountOpts);
      let extra: any;
      try { extra = create(kit, params); }
      catch (err) { kit.dispose(); throw err; }
      let done = false;
      return () => {
        if (done) return;
        done = true;
        if (typeof extra === 'function') { try { extra(); } catch { /* still dispose */ } }
        kit.dispose();
      };
    }

    const create = function (kit: any, p: any) {
      const cv = kit.canvas();
      const ctx = cv.ctx;
      const MAX = 90;
      const xs = new Float32Array(MAX), ys = new Float32Array(MAX);
      const D = MAX * 8 + 1;
      const cx = new Float32Array(D), cy = new Float32Array(D), cs = new Float32Array(D);
      const nx = new Float32Array(D), ny = new Float32Array(D), hw = new Float32Array(D);
      const B = 24, BI = new Int32Array(B + 1);
      const LAYERS = 4, WF = [3.6, 2, 1.05, 0.24], FILL: string[] = new Array(LAYERS * B);
      const GS = 0.2;
      const doc = kit.host.ownerDocument;
      const flare = doc.createElement('canvas'); const FS = 96;
      flare.width = flare.height = FS;
      const gbufEl = doc.createElement('canvas');
      let gbuf: HTMLCanvasElement | null = gbufEl;
      let gctx: CanvasRenderingContext2D | null = gbufEl.getContext('2d');
      let gw = 0, gh = 0;
      let vis = 0, started = false, shownA = -1;
      let ka: any = null, kb: any = null, kon: any = null, kg = -1;
      kit.after(() => { flare.width = flare.height = 0; if (gbuf) { gbuf.width = gbuf.height = 0; } gbuf = gctx = null; });

      function build(c: any, glow: number) {
        const A = kit.rgb(typeof c === 'string' ? c : c.a);
        const Bc = typeof c === 'string' || !c.on ? A : kit.rgb(c.b);
        for (let b = 0; b < B; b++) {
          const u = (b + 0.5) / B;
          const fade = 1 - 0.55 * u;
          for (let l = 0; l < LAYERS; l++) {
            const al = l === LAYERS - 1 ? 0.95 * (1 - 0.35 * u) : [0.07, 0.12, 0.26][l] * (0.25 + 0.75 * glow) * fade;
            const warm = l < LAYERS - 1 ? Math.min(1, u + 0.35 * (LAYERS - 1 - l) / (LAYERS - 1)) : u;
            const hot = l === LAYERS - 1 ? 0.6 * (1 - u * 0.6) : 0;
            const rr = A[0] + (Bc[0] - A[0]) * warm, gg = A[1] + (Bc[1] - A[1]) * warm, bb = A[2] + (Bc[2] - A[2]) * warm;
            FILL[l * B + b] = 'rgba(' + Math.round(rr + (255 - rr) * hot) + ',' + Math.round(gg + (255 - gg) * hot) + ',' + Math.round(bb + (255 - bb) * hot) + ',' + al.toFixed(4) + ')';
          }
        }
        const f = flare.getContext('2d')!;
        f.clearRect(0, 0, FS, FS);
        const h = FS / 2, grd = f.createRadialGradient(h, h, 0, h, h, h);
        grd.addColorStop(0, 'rgba(255,255,255,0.95)');
        grd.addColorStop(0.1, 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',0.55)');
        grd.addColorStop(0.32, 'rgba(' + Bc[0] + ',' + Bc[1] + ',' + Bc[2] + ',' + (0.12 * (0.3 + 0.7 * glow)).toFixed(3) + ')');
        grd.addColorStop(1, 'rgba(' + Bc[0] + ',' + Bc[1] + ',' + Bc[2] + ',0)');
        f.fillStyle = grd;
        f.fillRect(0, 0, FS, FS);
      }

      function snap() { for (let i = 0; i < MAX; i++) { xs[i] = kit.pointer.x; ys[i] = kit.pointer.y; } started = true; }

      kit.frame(function (dt: number) {
        const ptr = kit.pointer;
        const on = ptr.seen && ptr.inside;
        if (on && (!started || vis < 0.02)) snap();
        const vis0 = vis;
        vis += ((on ? 1 : 0) - vis) * kit.ease(on ? 0.25 : 0.08, dt);
        if (Math.abs((on ? 1 : 0) - vis) < 0.001) vis = on ? 1 : 0;
        ctx.clearRect(0, 0, cv.w, cv.h);
        if (!started) return true;

        let n = Math.round(kit.clamp(+p.length || 56, 3, MAX));
        let sm = kit.clamp(+p.smooth || 0.3, 0.01, 1);
        if (kit.reduced) { n = Math.max(6, Math.round(n / 3)); sm = Math.max(sm, 0.5); }
        const k = kit.ease(sm, dt);
        let moved = false;
        for (let i = 0; i < MAX; i++) {
          const tx0 = i ? xs[i - 1] : ptr.x, ty0 = i ? ys[i - 1] : ptr.y;
          const ddx = tx0 - xs[i], ddy = ty0 - ys[i];
          if (ddx * ddx + ddy * ddy < 0.0004) { xs[i] = tx0; ys[i] = ty0; continue; }
          xs[i] += ddx * k; ys[i] += ddy * k;
          moved = true;
        }
        const rest = !moved && vis === vis0;
        if (vis < 0.003) return rest || !on;

        const c = p.color || '#F6F3EE';
        const ca = typeof c === 'object' ? c.a : c, cb = typeof c === 'object' ? c.b : null, con = typeof c === 'object' ? !!c.on : false;
        const glow = kit.clamp(p.glow == null ? 0.6 : +p.glow || 0, 0, 1);
        if (ca !== ka || cb !== kb || con !== kon || glow !== kg) { ka = ca; kb = cb; kon = con; kg = glow; build(c, glow); }

        let m = 0;
        for (let j = 0; j < n - 1; j++) {
          const i0 = j > 0 ? j - 1 : 0, i3 = j + 2 < n ? j + 2 : n - 1;
          const sx = xs[j + 1] - xs[j], sy = ys[j + 1] - ys[j];
          const sub = Math.min(8, Math.max(1, Math.ceil(Math.sqrt(sx * sx + sy * sy) / 5)));
          for (let u = 0; u < sub; u++) {
            const f = u / sub, f2 = f * f, f3 = f2 * f;
            const b0 = -0.5 * f3 + f2 - 0.5 * f, b1 = 1.5 * f3 - 2.5 * f2 + 1;
            const b2 = -1.5 * f3 + 2 * f2 + 0.5 * f, b3 = 0.5 * f3 - 0.5 * f2;
            cx[m] = b0 * xs[i0] + b1 * xs[j] + b2 * xs[j + 1] + b3 * xs[i3];
            cy[m] = b0 * ys[i0] + b1 * ys[j] + b2 * ys[j + 1] + b3 * ys[i3];
            m++;
          }
        }
        cx[m] = xs[n - 1]; cy[m] = ys[n - 1]; m++;
        cs[0] = 0;
        for (let q = 1; q < m; q++) { const qx = cx[q] - cx[q - 1], qy = cy[q] - cy[q - 1]; cs[q] = cs[q - 1] + Math.sqrt(qx * qx + qy * qy); }
        const L = cs[m - 1];
        if (L < 1 || m < 3) return rest;

        const W = kit.clamp(+p.width || 16, 1, 200);
        const short = Math.min(1, L / (W * 4));
        let vx = 0, vy = 0;
        for (let e = 0; e < m; e++) {
          const a2 = e > 0 ? e - 1 : 0, b2i = e < m - 1 ? e + 1 : m - 1;
          const tx = cx[b2i] - cx[a2], ty = cy[b2i] - cy[a2];
          const tl = Math.sqrt(tx * tx + ty * ty);
          if (tl > 0.0001) { vx = -ty / tl; vy = tx / tl; }
          nx[e] = vx; ny[e] = vy;
          const uu = cs[e] / L;
          const cap = Math.min(1, cs[e] / (W * 0.6) + 0.15), tcap = Math.min(1, (L - cs[e]) / (W * 0.8) + 0.1);
          hw[e] = W * 0.5 * short * (1 - 0.6 * uu) * Math.sqrt(cap) * Math.sqrt(tcap);
        }
        BI[0] = 0;
        let bi = 1;
        for (let z = 1; z < m && bi < B; z++) { while (bi < B && cs[z] >= L * bi / B) BI[bi++] = z; }
        while (bi <= B) BI[bi++] = m - 1;

        let al = kit.clamp((p.alpha == null ? 0.9 : +p.alpha || 0.1) * vis, 0, 1);
        al = Math.round(al * 500) / 500;
        if (al !== shownA) { shownA = al; cv.el.style.opacity = String(al); }
        if (!gbuf || !gctx) return false;
        const bw = Math.ceil(cv.w * GS) + 1, bh = Math.ceil(cv.h * GS) + 1;
        if (bw !== gw || bh !== gh) { gw = gbuf.width = bw; gh = gbuf.height = bh; }
        gctx.setTransform(1, 0, 0, 1, 0, 0);
        gctx.clearRect(0, 0, gw, gh);
        gctx.setTransform(GS, 0, 0, GS, 0, 0);
        gctx.globalCompositeOperation = 'lighter';
        ctx.globalCompositeOperation = 'lighter';
        for (let l = glow > 0 ? 0 : LAYERS - 1; l < LAYERS; l++) {
          const wf = WF[l], g: any = l === LAYERS - 1 ? ctx : gctx;
          for (let bb = 0; bb < B; bb++) {
            const s0 = BI[bb], s1 = BI[bb + 1];
            if (s1 <= s0) continue;
            g.fillStyle = FILL[l * B + bb];
            g.beginPath();
            g.moveTo(cx[s0] + nx[s0] * hw[s0] * wf, cy[s0] + ny[s0] * hw[s0] * wf);
            for (let g1 = s0 + 1; g1 <= s1; g1++) g.lineTo(cx[g1] + nx[g1] * hw[g1] * wf, cy[g1] + ny[g1] * hw[g1] * wf);
            for (let g2 = s1; g2 >= s0; g2--) g.lineTo(cx[g2] - nx[g2] * hw[g2] * wf, cy[g2] - ny[g2] * hw[g2] * wf);
            g.closePath();
            g.fill();
          }
          if (l === LAYERS - 2) ctx.drawImage(gbuf, 0, 0, gw, gh, 0, 0, gw / GS, gh / GS);
        }
        const fr = W * 1.8 * (0.6 + 0.4 * short);
        ctx.globalAlpha = short;
        ctx.drawImage(flare, cx[0] - fr, cy[0] - fr, fr * 2, fr * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        return false;
      });
    };

    const params = {
      length: 56,
      width: 16,
      smooth: 0.3,
      glow: 0.6,
      alpha: 0.9,
      color: { a: '#F6F3EE', b: '#FFB547', on: true, angle: 90 },
    };

    const dispose = hxMountCursor(create, host, params, opts);
    return () => { try { dispose(); } catch { /* ignore */ } };
  }, []);

  return null;
}
