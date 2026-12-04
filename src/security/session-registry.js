/** In-memory session handles that can be revoked together by the emergency lock. */
export function createSessionRegistry() {
  const activeSessions = new Set();
  let revoked = false;

  return Object.freeze({
    open() {
      if (revoked) throw new Error("New sessions are disabled by the emergency lock.");
      const session = Object.freeze(Object.create(null));
      activeSessions.add(session);
      return session;
    },
    isActive(session) {
      return activeSessions.has(session);
    },
    activeCount() {
      return activeSessions.size;
    },
    revokeAll() {
      if (revoked) return 0;
      revoked = true;
      const count = activeSessions.size;
      activeSessions.clear();
      return count;
    },
    isRevoked() {
      return revoked;
    }
  });
}
