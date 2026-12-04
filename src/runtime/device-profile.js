/**
 * Device profile for cross-device ORACLE planning.
 * Detection is passive: it never requests camera, microphone, location,
 * Bluetooth, USB or notification permissions and creates no device identifier.
 */
export function createDeviceProfile(env = globalThis) {
  const nav = env.navigator || {};
  const ua = String(nav.userAgent || "");
  const width = Number((env.screen || {}).width) || 0;
  const height = Number((env.screen || {}).height) || 0;
  const hasViewport = width > 0 && height > 0;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (Number(nav.maxTouchPoints) > 1 && hasViewport && Math.min(width, height) < 700);
  const platform = /Android/i.test(ua) ? "android"
    : /iPhone|iPad|iPod/i.test(ua) ? "ios"
    : /Windows/i.test(ua) ? "windows"
    : /Macintosh|Mac OS/i.test(ua) ? "mac"
    : /Linux/i.test(ua) ? "linux"
    : "unknown";
  const formFactor = mobile ? "mobile"
    : hasViewport && Math.max(width, height) >= 1200 ? "desktop"
    : hasViewport ? "tablet" : "unknown";
  const capabilities = {
    secureContext: Boolean(env.isSecureContext),
    touch: Number(nav.maxTouchPoints) > 0,
    camera: Boolean(nav.mediaDevices?.getUserMedia),
    microphone: Boolean(nav.mediaDevices?.getUserMedia),
    speechRecognition: Boolean(env.SpeechRecognition || env.webkitSpeechRecognition),
    speechSynthesis: Boolean(env.speechSynthesis),
    bluetooth: Boolean(nav.bluetooth),
    usb: Boolean(nav.usb),
    serial: Boolean(nav.serial),
    notifications: Boolean(env.Notification)
  };
  const roles = formFactor === "mobile" ? ["companion", "capture", "notifications"]
    : formFactor === "desktop" ? ["primary-runtime", "orchestration", "workspace"]
    : formFactor === "tablet" ? ["companion", "workspace"] : ["workspace"];
  return Object.freeze({
    platform, formFactor,
    viewport: Object.freeze({ width, height }),
    capabilities: Object.freeze(capabilities),
    roles: Object.freeze(roles)
  });
}
