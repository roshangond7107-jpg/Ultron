/** Browser capability checks. Detection never requests permission. */
export function detectCapabilities(env = globalThis) {
  const nav = env.navigator || {};
  return Object.freeze({
    secureContext: Boolean(env.isSecureContext),
    microphone: Boolean(nav.mediaDevices?.getUserMedia),
    camera: Boolean(nav.mediaDevices?.getUserMedia),
    geolocation: Boolean(nav.geolocation),
    notifications: Boolean(env.Notification),
    bluetooth: Boolean(nav.bluetooth),
    usb: Boolean(nav.usb),
    serial: Boolean(nav.serial),
    speechRecognition: Boolean(env.SpeechRecognition || env.webkitSpeechRecognition),
    speechSynthesis: Boolean(env.speechSynthesis)
  });
}

/** Must be called directly from a user gesture. Stops tracks after capture. */
export async function captureCameraFrame(env = globalThis) {
  const mediaDevices = env.navigator?.mediaDevices;
  if (!mediaDevices?.getUserMedia) throw new Error("Camera is not available in this browser or context.");
  const stream = await mediaDevices.getUserMedia({ video: true, audio: false });
  try {
    const video = env.document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    const canvas = env.document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    stream.getTracks().forEach(track => track.stop());
  }
}

export async function requestNotificationPermission(env = globalThis) {
  if (!env.Notification) throw new Error("Notifications are not supported here.");
  if (env.Notification.permission === "granted") return "granted";
  if (env.Notification.permission === "denied") return "denied";
  return await env.Notification.requestPermission();
}
