import React, { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  z: number;
  pz: number;
  baseSize: number;
  brightness: number;
  color: string;
  glowColor: string;
  twinklePhase: number;
  twinkleSpeed: number;
  hasFlare: boolean;
}

interface AmbientStar {
  nx: number;
  ny: number;
  radius: number;
  alpha: number;
  color: string;
  phase: number;
  speed: number;
}

const STAR_PALETTE = [
  { color: '#ffffff', glow: 'rgba(255, 255, 255, 0.85)' },
  { color: '#e0f7ff', glow: 'rgba(56, 189, 248, 0.85)' },
  { color: '#a5f3fc', glow: 'rgba(34, 211, 238, 0.88)' },
  { color: '#bae6fd', glow: 'rgba(96, 165, 250, 0.82)' },
  { color: '#ede9fe', glow: 'rgba(167, 139, 250, 0.82)' },
];

function spawnStar(initialSpread = false): Star {
  const angle = Math.random() * Math.PI * 2;
  // Concentrate more stars near inner radial lanes so the outward expansion feels dense & continuous
  const dist = 0.018 + Math.pow(Math.random(), 1.15) * 0.92;
  const z = initialSpread ? 0.05 + Math.random() * 1.15 : 1.05 + Math.random() * 0.2;
  const palette = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
  const sizeRoll = Math.random();

  // Varied star sizes: lots of crisp small/medium stars plus ~14% noticeably larger bright stars
  const baseSize =
    sizeRoll > 0.93 ? 2.8 : sizeRoll > 0.82 ? 2.0 : sizeRoll > 0.45 ? 1.35 : 0.9;

  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    z,
    pz: z,
    baseSize,
    brightness: 0.72 + Math.random() * 0.28,
    color: palette.color,
    glowColor: palette.glow,
    twinklePhase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.5 + Math.random() * 2.8,
    hasFlare: sizeRoll > 0.91,
  };
}

function spawnAmbientStar(): AmbientStar {
  const palette = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
  const big = Math.random() > 0.88;
  return {
    nx: Math.random(),
    ny: Math.random(),
    radius: big ? 1.35 : 0.55 + Math.random() * 0.6,
    alpha: big ? 0.65 + Math.random() * 0.25 : 0.3 + Math.random() * 0.45,
    color: palette.color,
    phase: Math.random() * Math.PI * 2,
    speed: 0.8 + Math.random() * 2.0,
  };
}

function buildNebulaLayer(width: number, height: number): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = Math.max(1, Math.floor(width));
  offscreen.height = Math.max(1, Math.floor(height));
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  // Deep cosmic void base
  const baseGrad = ctx.createRadialGradient(
    width * 0.66,
    height * 0.48,
    0,
    width * 0.66,
    height * 0.48,
    Math.max(width, height) * 0.95
  );
  baseGrad.addColorStop(0, 'rgba(13, 27, 68, 0.76)');
  baseGrad.addColorStop(0.5, 'rgba(7, 13, 36, 0.9)');
  baseGrad.addColorStop(1, 'rgba(5, 8, 22, 0.98)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle cyan-blue nebula glow
  const cyanCloud = ctx.createRadialGradient(
    width * 0.72,
    height * 0.38,
    0,
    width * 0.72,
    height * 0.38,
    Math.max(width, height) * 0.48
  );
  cyanCloud.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
  cyanCloud.addColorStop(0.45, 'rgba(37, 99, 235, 0.09)');
  cyanCloud.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = cyanCloud;
  ctx.fillRect(0, 0, width, height);

  // Subtle violet cosmic nebula
  const violetCloud = ctx.createRadialGradient(
    width * 0.52,
    height * 0.68,
    0,
    width * 0.52,
    height * 0.68,
    Math.max(width, height) * 0.5
  );
  violetCloud.addColorStop(0, 'rgba(139, 92, 246, 0.16)');
  violetCloud.addColorStop(0.5, 'rgba(79, 70, 229, 0.08)');
  violetCloud.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = violetCloud;
  ctx.fillRect(0, 0, width, height);

  // Deep sapphire atmospheric veil
  const blueCloud = ctx.createRadialGradient(
    width * 0.28,
    height * 0.2,
    0,
    width * 0.28,
    height * 0.2,
    Math.max(width, height) * 0.44
  );
  blueCloud.addColorStop(0, 'rgba(29, 78, 216, 0.12)');
  blueCloud.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = blueCloud;
  ctx.fillRect(0, 0, width, height);

  return offscreen;
}

function drawDistantPlanets(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number
) {
  const isWide = width >= 768;

  ctx.save();
  ctx.globalAlpha = 0.65;

  // Planet 1: Small, distant cyan-sapphire world tucked in far upper-right background
  const p1x = (isWide ? 0.89 : 0.88) * width + Math.sin(elapsed * 0.16) * 1.5;
  const p1y = (isWide ? 0.21 : 0.16) * height + Math.cos(elapsed * 0.12) * 1.2;
  const p1r = isWide ? 11.5 : 8.5;

  const p1Halo = ctx.createRadialGradient(p1x, p1y, p1r * 0.6, p1x, p1y, p1r * 3.0);
  p1Halo.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  p1Halo.addColorStop(0.55, 'rgba(59, 130, 246, 0.06)');
  p1Halo.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = p1Halo;
  ctx.beginPath();
  ctx.arc(p1x, p1y, p1r * 3.0, 0, Math.PI * 2);
  ctx.fill();

  // Back half of delicate faint ring
  ctx.save();
  ctx.translate(p1x, p1y);
  ctx.rotate(-0.34);
  ctx.beginPath();
  ctx.ellipse(0, 0, p1r * 1.85, p1r * 0.4, 0, Math.PI, Math.PI * 2);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const p1Body = ctx.createRadialGradient(
    p1x - p1r * 0.42,
    p1y - p1r * 0.38,
    p1r * 0.08,
    p1x + p1r * 0.2,
    p1y + p1r * 0.2,
    p1r * 1.15
  );
  p1Body.addColorStop(0, 'rgba(165, 243, 252, 0.78)');
  p1Body.addColorStop(0.38, 'rgba(56, 189, 248, 0.45)');
  p1Body.addColorStop(0.76, 'rgba(30, 58, 138, 0.65)');
  p1Body.addColorStop(1, 'rgba(6, 10, 29, 0.94)');

  ctx.beginPath();
  ctx.arc(p1x, p1y, p1r, 0, Math.PI * 2);
  ctx.fillStyle = p1Body;
  ctx.fill();

  // Front half of delicate faint ring
  ctx.save();
  ctx.translate(p1x, p1y);
  ctx.rotate(-0.34);
  ctx.beginPath();
  ctx.ellipse(0, 0, p1r * 1.85, p1r * 0.4, 0, 0, Math.PI);
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Planet 2: Tiny, far-distance violet exoplanet in lower-right open depth
  const p2x = (isWide ? 0.8 : 0.92) * width + Math.cos(elapsed * 0.14) * 1.2;
  const p2y = (isWide ? 0.82 : 0.76) * height + Math.sin(elapsed * 0.15) * 1.2;
  const p2r = isWide ? 6.8 : 5.2;

  const p2Halo = ctx.createRadialGradient(p2x, p2y, p2r * 0.5, p2x, p2y, p2r * 3.2);
  p2Halo.addColorStop(0, 'rgba(167, 139, 250, 0.2)');
  p2Halo.addColorStop(0.55, 'rgba(139, 92, 246, 0.06)');
  p2Halo.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = p2Halo;
  ctx.beginPath();
  ctx.arc(p2x, p2y, p2r * 3.2, 0, Math.PI * 2);
  ctx.fill();

  const p2Body = ctx.createRadialGradient(
    p2x - p2r * 0.4,
    p2y - p2r * 0.4,
    p2r * 0.08,
    p2x + p2r * 0.2,
    p2y + p2r * 0.2,
    p2r * 1.1
  );
  p2Body.addColorStop(0, 'rgba(221, 214, 254, 0.72)');
  p2Body.addColorStop(0.42, 'rgba(139, 92, 246, 0.44)');
  p2Body.addColorStop(0.8, 'rgba(49, 46, 129, 0.68)');
  p2Body.addColorStop(1, 'rgba(6, 10, 29, 0.95)');

  ctx.beginPath();
  ctx.arc(p2x, p2y, p2r, 0, Math.PI * 2);
  ctx.fillStyle = p2Body;
  ctx.fill();

  ctx.restore();
}

export const DeepSpaceScene: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    let width = container.clientWidth || 800;
    let height = container.clientHeight || 320;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nebulaLayer = buildNebulaLayer(width, height);

    const isWideInit = width >= 900;
    const ambientStars: AmbientStar[] = Array.from(
      { length: isWideInit ? 280 : 180 },
      spawnAmbientStar
    );
    const warpStars: Star[] = Array.from(
      { length: isWideInit ? 460 : 300 },
      () => spawnStar(true)
    );

    let rafId: number | null = null;
    let isVisible = true;
    let lastTs = performance.now();
    let elapsed = 0;

    const resizeCanvas = () => {
      const nextW = Math.max(1, container.clientWidth);
      const nextH = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = nextW;
      height = nextH;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nebulaLayer = buildNebulaLayer(width, height);
    };

    resizeCanvas();

    const drawFrame = (dt: number) => {
      elapsed += dt;
      ctx.clearRect(0, 0, width, height);

      // 1. Deep-space base + subtle cyan/blue/violet nebulae
      ctx.drawImage(nebulaLayer, 0, 0, width, height);

      const centerX = width >= 1024 ? width * 0.65 : width * 0.56;
      const centerY = width >= 1024 ? height * 0.49 : height * 0.42;

      // Subtle breathing cosmic depth center
      const pulse = 0.065 + Math.sin(elapsed * 0.5) * 0.025;
      const coreGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        Math.max(width, height) * 0.42
      );
      coreGlow.addColorStop(0, `rgba(56, 189, 248, ${pulse})`);
      coreGlow.addColorStop(0.5, `rgba(139, 92, 246, ${pulse * 0.65})`);
      coreGlow.addColorStop(1, 'rgba(5, 8, 22, 0)');
      ctx.fillStyle = coreGlow;
      ctx.fillRect(0, 0, width, height);

      // 2. Distant small glowing planets in far background
      drawDistantPlanets(ctx, width, height, elapsed);

      // 3. Deep ambient background star layer (dense twinkling cosmos)
      for (let i = 0; i < ambientStars.length; i++) {
        const a = ambientStars[i];
        const twinkle = 0.72 + 0.28 * Math.sin(elapsed * a.speed + a.phase);
        ctx.globalAlpha = a.alpha * twinkle;
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(a.nx * width, a.ny * height, a.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Multi-depth expanding warp starfield moving toward viewer
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const fov = Math.max(width, height) * 0.78;
      const speed = 0.255; // Pronounced, smooth outward expansion

      for (let i = 0; i < warpStars.length; i++) {
        const s = warpStars[i];
        if (!prefersReducedMotion && dt > 0) {
          s.pz = s.z;
          // Accelerate gently as stars approach the viewer
          s.z -= speed * dt * (1.35 - Math.min(0.95, s.z * 0.55));
        }

        if (s.z <= 0.022) {
          warpStars[i] = spawnStar(false);
          continue;
        }

        const sx = centerX + (s.x / s.z) * fov;
        const sy = centerY + (s.y / s.z) * fov;

        if (sx < -50 || sx > width + 50 || sy < -50 || sy > height + 50) {
          warpStars[i] = spawnStar(false);
          continue;
        }

        // Normalize depth: 0 at z=1.25 (far), 1 at z=0.02 (very near)
        const depthFactor = Math.max(0, Math.min(1, (1.25 - s.z) / 1.23));
        const fadeIn = Math.min(1, (1.22 - s.z) * 4.5);
        const twinkle = 0.82 + 0.18 * Math.sin(elapsed * s.twinkleSpeed + s.twinklePhase);
        const alpha = Math.min(
          1,
          (0.28 + Math.pow(depthFactor, 0.72) * 0.72) * s.brightness * fadeIn * twinkle
        );

        // Noticeable growth in star size as it approaches the viewer
        const radius = Math.max(0.65, s.baseSize * (0.42 + Math.pow(depthFactor, 1.35) * 1.95));

        // Crisp radial travel trail reinforcing outward expansion
        if (!prefersReducedMotion && s.pz > s.z && depthFactor > 0.14) {
          const px = centerX + (s.x / s.pz) * fov;
          const py = centerY + (s.y / s.pz) * fov;
          const dx = sx - px;
          const dy = sy - py;
          if (dx * dx + dy * dy > 0.08) {
            const trailMult = 1.6 + depthFactor * 2.2;
            ctx.beginPath();
            ctx.moveTo(sx - dx * trailMult, sy - dy * trailMult);
            ctx.lineTo(sx, sy);
            ctx.strokeStyle = s.glowColor;
            ctx.globalAlpha = alpha * 0.45;
            ctx.lineWidth = Math.max(0.85, radius * 0.82);
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }

        // Luminous radial halo around mid/near bright stars
        if (radius > 1.15) {
          ctx.globalAlpha = alpha * 0.28;
          ctx.fillStyle = s.glowColor;
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 3.0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp bright star core
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();

        // Pure white hot pinpoint center on larger stars
        if (radius > 1.9) {
          ctx.globalAlpha = Math.min(1, alpha * 1.05);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sparkling 4-point diffraction flare on prominent stars
        if (s.hasFlare && depthFactor > 0.28) {
          const flareLen = radius * (4.2 + Math.sin(elapsed * 2.4 + s.twinklePhase) * 1.2);
          ctx.globalAlpha = alpha * 0.65;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(sx - flareLen, sy);
          ctx.lineTo(sx + flareLen, sy);
          ctx.moveTo(sx, sy - flareLen);
          ctx.lineTo(sx, sy + flareLen);
          ctx.stroke();
        }
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      drawFrame(dt);
      if (isVisible && !prefersReducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawFrame(0);
        return;
      }
      if (rafId === null && isVisible && !document.hidden) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
      if (prefersReducedMotion) {
        drawFrame(0);
      }
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      stopLoop();
      startLoop();
    };
    reducedMotionQuery.addEventListener('change', onMotionChange);

    startLoop();

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      {/* Light directional contrast scrim behind left text & controls so stars shine brightly across the scene */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#050816]/72 via-[#050816]/28 to-transparent lg:via-[#050816]/18" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#050816]/40 via-transparent to-[#050816]/15" />
    </div>
  );
};
