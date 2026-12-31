/**
 * Subtle top-left functional status orb for ULTRON × ChatGPT Astra.
 * Lightweight CSS sphere (zero canvas CPU overhead) reflecting live assistant
 * voice state and toggling Live Voice Mode on click.
 */

const VALID_STATES = new Set(["idle", "listening", "speaking", "restarting", "thinking", "locked"]);

export function normalizeOrbState(raw) {
  const value = String(raw || "").trim().toLowerCase();
  return VALID_STATES.has(value) ? value : "idle";
}

export function mountHeaderStatusOrb({
  documentRef = globalThis.document,
  onClick = null
} = {}) {
  if (!documentRef?.createElement) return null;
  const existing = documentRef.getElementById?.("ultronHeaderOrb");
  if (existing) {
    return {
      element: existing,
      setState(next) {
        const state = normalizeOrbState(next);
        existing.dataset.state = state;
        existing.title = `ULTRON · ${state} (click for Live voice)`;
        existing.setAttribute("aria-label", `ULTRON status: ${state}. Open Live voice mode`);
      }
    };
  }

  const brandCluster =
    documentRef.querySelector?.("header .brand-cluster") ||
    documentRef.querySelector?.("header") ||
    null;
  if (!brandCluster) return null;

  const orbEl = documentRef.createElement("div");
  orbEl.id = "ultronHeaderOrb";
  orbEl.className = "header-status-orb";
  orbEl.dataset.state = "idle";
  orbEl.setAttribute("role", "status");
  orbEl.setAttribute("aria-live", "polite");
  orbEl.setAttribute("aria-label", "ULTRON status: idle");
  orbEl.title = "ULTRON · idle";

  const ringOuter = documentRef.createElement("span");
  ringOuter.className = "header-status-orb-ring header-status-orb-ring-outer";
  ringOuter.setAttribute("aria-hidden", "true");

  const ringInner = documentRef.createElement("span");
  ringInner.className = "header-status-orb-ring header-status-orb-ring-inner";
  ringInner.setAttribute("aria-hidden", "true");

  const coreDot = documentRef.createElement("span");
  coreDot.className = "header-status-orb-core";
  coreDot.setAttribute("aria-hidden", "true");
  orbEl.append(ringOuter, ringInner, coreDot);

  if (typeof onClick === "function") {
    orbEl.addEventListener("click", () => {
      onClick();
    });
  }

  if (typeof brandCluster.prepend === "function") brandCluster.prepend(orbEl);
  else if (brandCluster.firstChild && typeof brandCluster.insertBefore === "function") {
    brandCluster.insertBefore(orbEl, brandCluster.firstChild);
  } else {
    brandCluster.appendChild?.(orbEl);
  }

  return {
    element: orbEl,
    setState(next) {
      const state = normalizeOrbState(next);
      orbEl.dataset.state = state;
      orbEl.title = `ULTRON · ${state}`;
      orbEl.setAttribute("aria-label", `ULTRON status: ${state}`);
    }
  };
}
