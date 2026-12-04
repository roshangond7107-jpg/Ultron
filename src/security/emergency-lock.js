/** Permanently closes the tool registry and revokes every active runtime session. */
export function createEmergencyLock({ registry, sessions } = {}) {
  if (!registry || typeof registry.lock !== "function" || typeof registry.isLocked !== "function") {
    throw new TypeError("A lockable tool registry is required.");
  }
  if (!sessions || typeof sessions.revokeAll !== "function") {
    throw new TypeError("A revocable session registry is required.");
  }

  let result = null;
  return Object.freeze({
    engage() {
      if (result) return result;
      registry.lock();
      const revokedSessions = sessions.revokeAll();
      result = Object.freeze({ locked: true, revokedSessions });
      return result;
    },
    isLocked() {
      return registry.isLocked();
    }
  });
}
