export function getNetworkStatus({ isOnline = true, networkMode = "auto" } = {}) {
  if (!isOnline) {
    return { state: "offline", label: "OFFLINE", message: "Browser reports no connection. Local features remain available." };
  }
  if (String(networkMode).toLowerCase() === "offline") {
    return { state: "restricted", label: "STAY OFFLINE", message: "ORACLE is avoiding network requests. Local features remain available." };
  }
  return { state: "online", label: "ONLINE", message: "Browser reports a connection. Saved data remains on this device." };
}
