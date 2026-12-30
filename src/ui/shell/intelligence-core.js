const VALID_STATES = new Set(["idle", "listening", "thinking", "speaking", "executing", "locked"]);
const VALID_IDLE_PRESETS = new Set(["ambient", "universe", "standby", "reactor"]);

/** Derives deterministic, state-driven animation parameters for the core visualizer. */
export function computeCoreVisualParams({
  state = "idle",
  mode = "oracle",
  idlePreset = "ambient"
} = {}) {
  const safeState = VALID_STATES.has(state) ? state : "idle";
  const safeMode = String(mode).toLowerCase() === "ultron" ? "ultron" : "oracle";
  const safeIdle = VALID_IDLE_PRESETS.has(idlePreset) ? idlePreset : "ambient";

  const palette = safeMode === "ultron"
    ? { primary: "255, 36, 54", secondary: "255, 107, 26", core: "255, 210, 214" }
    : { primary: "56, 226, 255", secondary: "79, 156, 255", core: "238, 250, 255" };

  if (safeState === "locked") {
    return {
      state: safeState,
      mode: safeMode,
      idlePreset: safeIdle,
      rotationSpeed: 0,
      pulseAmplitude: 0,
      waveformAmplitude: 0,
      ringCount: 2,
      pathwayDensity: 0.25,
      palette
    };
  }

  const stateConfigs = {
    idle: {
      rotationSpeed: safeIdle === "reactor" ? 0.42 : safeIdle === "universe" ? 0.24 : 0.18,
      pulseAmplitude: safeIdle === "ambient" ? 0.04 : 0.07,
      waveformAmplitude: 0,
      ringCount: safeIdle === "reactor" || safeIdle === "standby" ? 3 : 2,
      pathwayDensity: safeIdle === "universe" ? 0.85 : 0.45
    },
    listening: {
      rotationSpeed: 0.48,
      pulseAmplitude: 0.14,
      waveformAmplitude: 0.24,
      ringCount: 3,
      pathwayDensity: 0.72
    },
    thinking: {
      rotationSpeed: 0.86,
      pulseAmplitude: 0.16,
      waveformAmplitude: 0.08,
      ringCount: 3,
      pathwayDensity: 1.0
    },
    speaking: {
      rotationSpeed: 0.56,
      pulseAmplitude: 0.22,
      waveformAmplitude: 0.28,
      ringCount: 3,
      pathwayDensity: 0.78
    },
    executing: {
      rotationSpeed: 0.72,
      pulseAmplitude: 0.15,
      waveformAmplitude: 0.1,
      ringCount: 4,
      pathwayDensity: 0.9
    }
  };

  return {
    state: safeState,
    mode: safeMode,
    idlePreset: safeIdle,
    ...stateConfigs[safeState],
    palette
  };
}

function createSpherePoints(count = 36) {
  const points = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    points.push({
      x: Math.cos(theta) * radius,
      y,
      z: Math.sin(theta) * radius
    });
  }
  return points;
}

/**
 * Mounts the performance-bounded 3D neural sphere + mechanical reactor behind the HUD.
 * Automatically pauses rendering when hidden, under reduced-motion, or in low-power mode.
 */
export function mountLivingIntelligenceCore({
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  host = null,
  requestFrame = windowRef?.requestAnimationFrame?.bind(windowRef) || null,
  cancelFrame = windowRef?.cancelAnimationFrame?.bind(windowRef) || null
} = {}) {
  if (!documentRef) return null;

  const existing = documentRef.getElementById("oracleCoreBackdrop");
  if (existing) existing.remove();

  const backdrop = documentRef.createElement("div");
  backdrop.id = "oracleCoreBackdrop";
  backdrop.className = "oracle-core-backdrop";
  backdrop.setAttribute("aria-hidden", "true");

  const aura = documentRef.createElement("div");
  aura.className = "oracle-core-aura";

  const canvas = documentRef.createElement("canvas");
  canvas.id = "oracleCoreCanvas";
  canvas.className = "oracle-core-canvas";
  backdrop.append(aura, canvas);

  const targetHost = host || documentRef.body;
  if (targetHost?.prepend) targetHost.prepend(backdrop);
  else targetHost?.appendChild?.(backdrop);

  const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  const spherePoints = createSpherePoints(34);
  const particles = Array.from({ length: 18 }, (_, i) => ({
    angle: (i / 18) * Math.PI * 2,
    orbit: 1.24 + (i % 3) * 0.16,
    speed: 0.14 + (i % 4) * 0.05
  }));

  let state = "idle";
  let mode = documentRef.documentElement?.dataset?.assistantMode || "oracle";
  let idlePreset = "ambient";
  let lowPower = Boolean(documentRef.documentElement?.classList?.contains?.("low-power-ui"));
  let reducedMotion = Boolean(windowRef?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  let rafId = null;
  let angle = 0;
  let lastDrawAt = 0;
  let destroyed = false;

  function resize() {
    if (!ctx || !windowRef) return;
    const width = Math.max(320, Math.min(1920, Number(windowRef.innerWidth) || 1024));
    const height = Math.max(320, Math.min(1200, Number(windowRef.innerHeight) || 768));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function drawFrame(nowMs = Date.now()) {
    const params = computeCoreVisualParams({ state, mode, idlePreset });
    backdrop.dataset.coreState = params.state;
    backdrop.dataset.coreMode = params.mode;
    backdrop.dataset.idlePreset = params.idlePreset;
    if (!ctx) return;

    resize();
    const width = canvas.width || 800;
    const height = canvas.height || 600;
    const cx = width * 0.5;
    const cy = width < 700 ? height * 0.25 : height * 0.34;
    const baseRadius = Math.min(width, height) * (width < 700 ? 0.17 : 0.19);
    const pulse = 1 + Math.sin(nowMs * 0.003) * params.pulseAmplitude;
    const radius = baseRadius * pulse;

    ctx.clearRect(0, 0, width, height);

    // Volumetric core glow + subtle orbital podium halo
    if (typeof ctx.createRadialGradient === "function") {
      const auraGrad = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius * 2.15);
      auraGrad.addColorStop(0, `rgba(${params.palette.core}, 0.34)`);
      auraGrad.addColorStop(0.38, `rgba(${params.palette.primary}, 0.19)`);
      auraGrad.addColorStop(0.7, `rgba(${params.palette.secondary}, 0.08)`);
      auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.beginPath();
      ctx.fillStyle = auraGrad;
      ctx.arc(cx, cy, radius * 2.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luminous background eclipse rim behind the glass UI.
    if (typeof ctx.arc === "function") {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${params.palette.primary}, ${params.mode === "ultron" ? 0.34 : 0.28})`;
      ctx.lineWidth = params.mode === "ultron" ? 2.4 : 2;
      ctx.arc(cx, cy, radius * 1.02, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (typeof ctx.ellipse === "function") {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${params.palette.primary}, 0.22)`;
      ctx.lineWidth = 1.2;
      ctx.ellipse(cx, cy + radius * 1.48, radius * 1.18, radius * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sweeping cosmic light ribbons behind the neural sphere (feature-checked for minimal test ctx).
    if (typeof ctx.bezierCurveTo === "function" && typeof ctx.createLinearGradient === "function") {
      const waveShift = Math.sin(nowMs * 0.00055) * height * 0.03;
      const drawRibbon = (yOffset, colorA, colorB, thickness, alpha) => {
        const grad = ctx.createLinearGradient(0, cy + yOffset, width, cy - yOffset);
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(0.28, `rgba(${colorA}, ${alpha})`);
        grad.addColorStop(0.55, `rgba(${colorB}, ${alpha * 1.15})`);
        grad.addColorStop(0.82, `rgba(${colorA}, ${alpha * 0.7})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.beginPath();
        ctx.strokeStyle = grad;
        ctx.lineWidth = thickness;
        ctx.moveTo(-width * 0.05, cy + yOffset + waveShift);
        ctx.bezierCurveTo(
          width * 0.28, cy + yOffset * 0.15 - radius * 0.85,
          width * 0.68, cy - yOffset * 0.18 + radius * 0.9,
          width * 1.05, cy - yOffset * 0.55 - waveShift
        );
        ctx.stroke();
      };
      const ribbonA = params.palette.primary;
      const ribbonB = params.mode === "ultron" ? params.palette.secondary : "138, 108, 255";
      drawRibbon(height * 0.22, ribbonA, ribbonB, 2.2, 0.24);
      drawRibbon(-height * 0.12, ribbonB, ribbonA, 1.4, 0.16);
    }

    // Mechanical reactor rings (ORACLE precision rings vs ULTRON armored plates)
    const ultronMode = params.mode === "ultron";
    if (typeof ctx.moveTo === "function" && typeof ctx.lineTo === "function") {
      const tickCount = ultronMode ? 36 : 48;
      const tickInner = radius * 1.56;
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${params.palette.primary}, ${ultronMode ? 0.24 : 0.18})`;
      ctx.lineWidth = 1;
      for (let t = 0; t < tickCount; t++) {
        const theta = (t / tickCount) * Math.PI * 2 + angle * 0.12;
        const tickLen = t % 6 === 0 ? 11 : 5;
        ctx.moveTo(cx + Math.cos(theta) * tickInner, cy + Math.sin(theta) * tickInner);
        ctx.lineTo(cx + Math.cos(theta) * (tickInner + tickLen), cy + Math.sin(theta) * (tickInner + tickLen));
      }
      ctx.stroke();
    }
    for (let r = 0; r < params.ringCount; r++) {
      const ringRadius = radius * (1.12 + r * 0.16);
      const dir = r % 2 === 0 ? 1 : -1;
      const offset = angle * dir * (0.7 + r * 0.3);
      if (ultronMode) {
        const segments = 6 + r * 2;
        const arcSpan = (Math.PI * 2) / segments;
        for (let s = 0; s < segments; s++) {
          const a0 = offset + s * arcSpan + 0.06;
          const a1 = offset + (s + 1) * arcSpan - 0.08;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(${s % 2 === 0 ? params.palette.primary : params.palette.secondary}, ${0.34 - r * 0.05})`;
          ctx.lineWidth = r === 0 ? 3.2 : 2;
          ctx.arc(cx, cy, ringRadius, a0, a1);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${r % 2 === 0 ? params.palette.primary : params.palette.secondary}, ${0.24 - r * 0.04})`;
        ctx.lineWidth = r === 0 ? 1.5 : 1;
        ctx.arc(cx, cy, ringRadius, offset, offset + Math.PI * 1.42);
        ctx.stroke();
      }
    }

    // Audio / Voice state waveform halo when listening or speaking
    if (params.waveformAmplitude > 0) {
      ctx.beginPath();
      const waveRadius = radius * 1.38;
      for (let step = 0; step <= 48; step++) {
        const theta = (step / 48) * Math.PI * 2;
        const ripple = Math.sin(theta * 6 + nowMs * 0.012) * (radius * params.waveformAmplitude * 0.28);
        const px = cx + Math.cos(theta) * (waveRadius + ripple);
        const py = cy + Math.sin(theta) * (waveRadius + ripple);
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${params.palette.primary}, 0.34)`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Project 3D Fibonacci neural sphere nodes
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const projected = [];
    for (let i = 0; i < spherePoints.length; i++) {
      const p = spherePoints[i];
      const rx = p.x * cosA - p.z * sinA;
      const rz = p.x * sinA + p.z * cosA;
      const depth = (rz + 1.5) / 2.5;
      projected.push({
        x: cx + rx * radius,
        y: cy + p.y * radius * 0.92,
        alpha: 0.16 + depth * 0.45,
        size: 1.2 + depth * 1.6
      });
    }

    // Neural pathways between adjacent nodes
    const stepLimit = Math.max(1, Math.round((1 - params.pathwayDensity * 0.5) * 2));
    ctx.lineWidth = 0.8;
    for (let i = 0; i < projected.length; i += stepLimit) {
      const a = projected[i];
      const b = projected[(i + 5) % projected.length];
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${params.palette.secondary}, ${(a.alpha + b.alpha) * 0.18})`;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    for (const node of projected) {
      ctx.beginPath();
      ctx.fillStyle = `rgba(${params.palette.core}, ${node.alpha})`;
      ctx.arc(node.x, node.y, node.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outward neural dendrites / circuit pathways
    const dendriteCount = ultronMode ? 12 : 16;
    for (let d = 0; d < dendriteCount; d++) {
      const theta = (d / dendriteCount) * Math.PI * 2 + angle * 0.22;
      const innerR = radius * 0.96;
      const outerR = radius * (1.58 + (d % 3) * 0.24);
      const sx = cx + Math.cos(theta) * innerR;
      const sy = cy + Math.sin(theta) * innerR * 0.92;
      const ex = cx + Math.cos(theta + Math.sin(nowMs * 0.0012 + d) * 0.12) * outerR;
      const ey = cy + Math.sin(theta + Math.cos(nowMs * 0.0012 + d) * 0.12) * outerR * 0.88;
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${params.palette.primary}, ${0.18 * params.pathwayDensity})`;
      ctx.lineWidth = ultronMode ? 1.1 : 0.75;
      ctx.moveTo(sx, sy);
      if (!ultronMode && typeof ctx.quadraticCurveTo === "function") {
        const mx = (sx + ex) * 0.5 + Math.cos(theta + 1.2) * (radius * 0.18);
        const my = (sy + ey) * 0.5 + Math.sin(theta + 1.2) * (radius * 0.18);
        ctx.quadraticCurveTo(mx, my, ex, ey);
      } else {
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
    }

    // Outer ambient particle field
    for (const particle of particles) {
      const theta = particle.angle + angle * particle.speed;
      const pr = radius * particle.orbit;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${params.palette.primary}, 0.28)`;
      ctx.arc(cx + Math.cos(theta) * pr, cy + Math.sin(theta * 0.92) * pr * 0.72, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function stopLoop() {
    if (rafId !== null && typeof cancelFrame === "function") {
      cancelFrame(rafId);
    }
    rafId = null;
  }

  function shouldAnimate() {
    return !destroyed && !documentRef.hidden && !reducedMotion && !lowPower && state !== "locked" && typeof requestFrame === "function" && Boolean(ctx);
  }

  function step(nowMs) {
    rafId = null;
    if (!shouldAnimate()) return;
    if (nowMs - lastDrawAt >= 32) {
      const params = computeCoreVisualParams({ state, mode, idlePreset });
      angle += params.rotationSpeed * 0.045;
      lastDrawAt = nowMs;
      drawFrame(nowMs);
    }
    rafId = requestFrame(step);
  }

  function syncLoop() {
    drawFrame();
    if (shouldAnimate()) {
      if (rafId === null) rafId = requestFrame(step);
    } else {
      stopLoop();
    }
  }

  const onVisibility = () => syncLoop();
  documentRef.addEventListener?.("visibilitychange", onVisibility);

  syncLoop();

  return Object.freeze({
    backdrop,
    canvas,
    setState(nextState) {
      state = VALID_STATES.has(nextState) ? nextState : "idle";
      syncLoop();
    },
    setMode(nextMode) {
      mode = String(nextMode).toLowerCase() === "ultron" ? "ultron" : "oracle";
      syncLoop();
    },
    setIdlePreset(nextPreset) {
      idlePreset = VALID_IDLE_PRESETS.has(nextPreset) ? nextPreset : "ambient";
      syncLoop();
    },
    setLowPower(enabled) {
      lowPower = Boolean(enabled);
      documentRef.documentElement?.classList?.toggle?.("low-power-ui", lowPower);
      syncLoop();
    },
    isAnimating() {
      return rafId !== null;
    },
    getVisualState() {
      return computeCoreVisualParams({ state, mode, idlePreset });
    },
    destroy() {
      destroyed = true;
      stopLoop();
      documentRef.removeEventListener?.("visibilitychange", onVisibility);
      backdrop.remove();
    }
  });
}
