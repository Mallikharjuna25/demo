/**
 * Custom Light Droplets animation — luminous streaks of light falling like rain.
 * Designed for static HTML/JS sites with reduced-motion, DPR, and visibility throttling.
 */
(function (global) {
  'use strict';

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function parseHexRgb(hex, fallback) {
    if (typeof hex !== 'string') return fallback;
    const clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16)
      ];
    }
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
    }
    return fallback;
  }

  /**
   * Initializes a falling light-droplets canvas animation inside `container`.
   */
  function createLightDroplets(container, canvas, options = {}) {
    if (!container || !canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    let settings = normalizeOptions(options);
    const reduceMotion = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

    function normalizeOptions(opts) {
      const primary = opts.color || '#43C265';
      const secondary = opts.secondaryColor || '#00873A';
      const highlight = opts.highlightColor || '#C5FFC8';
      return {
        primaryRgb: parseHexRgb(primary, [67, 194, 101]),
        secondaryRgb: parseHexRgb(secondary, [0, 135, 58]),
        highlightRgb: parseHexRgb(highlight, [197, 255, 200]),
        speed: clamp(opts.speed ?? 0.3, 0.05, 3),
        density: clamp(opts.density ?? 1, 0.25, 2.5),
        maxDevicePixelRatio: clamp(opts.maxDevicePixelRatio ?? 2, 1, 3),
        enabled: opts.enabled ?? true
      };
    }

    let width = 1;
    let height = 1;
    let dpr = 1;
    let drops = [];
    let ripples = [];
    let raf = 0;
    let lastTime = 0;
    let alive = true;
    let visible = true;

    function spawnDrop(randomY) {
      // Three depth layers (0 = far/subtle, 1 = mid, 2 = near/bright)
      const layerRoll = Math.random();
      const layer = layerRoll < 0.5 ? 0 : layerRoll < 0.85 ? 1 : 2;
      const depthScale = layer === 0 ? 0.55 : layer === 1 ? 0.85 : 1.25;
      const length = (38 + Math.random() * 88) * depthScale;
      const velocity = (260 + Math.random() * 240) * depthScale;
      const thickness = layer === 0 ? 1 : layer === 1 ? 1.4 : 2;
      const alpha = layer === 0 ? 0.22 + Math.random() * 0.16 : layer === 1 ? 0.38 + Math.random() * 0.2 : 0.6 + Math.random() * 0.28;

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * (height + length) - length : -length - Math.random() * 140,
        length,
        velocity,
        thickness,
        alpha,
        layer,
        drift: (Math.random() - 0.5) * 8
      };
    }

    function syncPool() {
      const targetCount = Math.max(18, Math.round((width / 26) * settings.density));
      while (drops.length < targetCount) drops.push(spawnDrop(true));
      if (drops.length > targetCount) drops.length = targetCount;
    }

    function resize() {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, settings.maxDevicePixelRatio);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      syncPool();
    }

    function drawFrame(dt) {
      ctx.clearRect(0, 0, width, height);
      if (!settings.enabled) return;

      const [pr, pg, pb] = settings.primaryRgb;
      const [sr, sg, sb] = settings.secondaryRgb;
      const [hr, hg, hb] = settings.highlightRgb;
      const speedFactor = settings.speed / 0.3;

      for (let i = 0; i < drops.length; i++) {
        const drop = drops[i];
        if (!reduceMotion) {
          drop.y += drop.velocity * speedFactor * dt;
          drop.x += drop.drift * speedFactor * dt;
        }

        if (drop.y - drop.length > height + 16) {
          if (drop.layer === 2 && Math.random() < 0.45) {
            ripples.push({
              x: drop.x,
              y: height - 6 - Math.random() * 18,
              radius: 1,
              maxRadius: 10 + Math.random() * 10,
              alpha: 0.42
            });
          }
          drops[i] = spawnDrop(false);
          continue;
        }

        const tailY = drop.y - drop.length;
        const grad = ctx.createLinearGradient(drop.x, tailY, drop.x, drop.y);
        grad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        grad.addColorStop(0.55, `rgba(${pr}, ${pg}, ${pb}, ${drop.alpha * 0.55})`);
        grad.addColorStop(0.92, `rgba(${pr}, ${pg}, ${pb}, ${drop.alpha})`);
        grad.addColorStop(1, `rgba(${hr}, ${hg}, ${hb}, ${Math.min(1, drop.alpha * 1.15)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = drop.thickness;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(drop.x, tailY);
        ctx.lineTo(drop.x, drop.y);
        ctx.stroke();

        // Luminous droplet head on foreground/mid streaks
        if (drop.layer >= 1) {
          const glowRadius = drop.layer === 2 ? 4.5 : 2.8;
          const headGrad = ctx.createRadialGradient(drop.x, drop.y, 0, drop.x, drop.y, glowRadius * 2);
          headGrad.addColorStop(0, `rgba(${hr}, ${hg}, ${hb}, ${drop.alpha * 0.9})`);
          headGrad.addColorStop(0.45, `rgba(${pr}, ${pg}, ${pb}, ${drop.alpha * 0.35})`);
          headGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
          ctx.fillStyle = headGrad;
          ctx.beginPath();
          ctx.arc(drop.x, drop.y, glowRadius * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Subtle bottom impact ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.radius += 26 * speedFactor * dt;
        rp.alpha -= 0.9 * dt;
        if (rp.alpha <= 0 || rp.radius >= rp.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${rp.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.radius, rp.radius * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function tick(now) {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      drawFrame(dt);
      if (!reduceMotion && settings.enabled) {
        raf = requestAnimationFrame(tick);
      }
    }

    function wake() {
      if (!raf && alive && visible && !document.hidden) {
        if (reduceMotion) {
          drawFrame(0);
        } else {
          raf = requestAnimationFrame(tick);
        }
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      resize();
      wake();
    });
    resizeObserver.observe(container);

    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) {
        lastTime = 0;
        wake();
      }
    });
    intersection.observe(container);

    const onVisibility = () => {
      lastTime = 0;
      wake();
    };
    document.addEventListener('visibilitychange', onVisibility);

    resize();
    wake();

    return {
      update(nextOptions) {
        settings = normalizeOptions(Object.assign({}, settings, nextOptions));
        syncPool();
        wake();
      },
      destroy() {
        alive = false;
        cancelAnimationFrame(raf);
        resizeObserver.disconnect();
        intersection.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        ctx.clearRect(0, 0, width, height);
      }
    };
  }

  global.createLightDroplets = createLightDroplets;
})(window);
