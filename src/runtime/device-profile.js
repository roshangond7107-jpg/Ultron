/**
 * Device profile for cross-device ORACLE planning.
 * Detection is passive: it never requests camera, microphone, location,
 * Bluetooth, USB or notification permissions and creates no device identifier.
 */
export function createDeviceProfile(env = globalThis) {
  const nav = env.navigator || {};
  const ua = String(nav.userAgent || "");
  const width = Number((env.screen || {}).width) || 0;\n  const height = Number((env.screen || {}).height) || 0;\n  const hasViewport = width > 0 && height > 0;\n  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (Number(nav.maxTouchPoints) > 1 && hasViewport && Math.min(width, height) < 700);
  const platform = /Android/i.test(ua) ? "android"
    : /Windows/i.test(ua) ? "windows"
    : /Macintosh|Mac OS/i.test(ua) ? "mac"
    : /Linux/i.test(ua) ? "linux"
    : /iPhone|iPad|iPod/i.test(ua) ? "ios"
    : "unknown";
  const screen = env.screen || {};
  const width = Number(screen.width) || 0;
  const height = Number(screen.height) || 0;
  const formFactor = mobile || Math.min(width, height) < 700 ? "mobile"
    : Math.max(width, height) >= 1200 ? "desktop" : "tablet";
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
  return Object.freeze({
    platform, formFactor,
    viewport: Object.freeze({ width, height }),
    capabilities: Object.freeze(capabilities),
    roles: Object.freeze(formFactor === "mobile"
      ? ["companion", "capture", "notifications"]
      : formFactor === "desktop"
        ? ["primary-runtime", "orchestration", "workspace"]
         : formFactor === "tablet" ? ["companion", "workspace"] : ["workspace"])
  });
}
