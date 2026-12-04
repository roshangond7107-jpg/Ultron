const TASK_ID = /^task-[a-z0-9-]{1,48}$/i;
const EVENT_TYPE = /^(created|started|approval-required|approval-granted|approval-denied|step-started|step-completed|step-failed|pause-requested|paused|resumed|cancel-requested|cancelled|completed|denied|failed)$/;

export function createTaskEventClient({ fetchImpl = globalThis.fetch } = {}) {
  let queue = Promise.resolve();
  return Object.freeze({
    async append(event) {
      if (typeof fetchImpl !== "function" || !event || typeof event !== "object" ||
          !TASK_ID.test(event.taskId || "") || !EVENT_TYPE.test(event.type || "") || typeof event.status !== "string") {
        return Object.freeze({ ok: false });
      }
      const payload = { type: event.type, status: event.status };
      if (Number.isInteger(event.step)) payload.step = event.step;
      if (Number.isInteger(event.totalSteps)) payload.totalSteps = event.totalSteps;
      if (typeof event.tool === "string" && /^[a-z][a-z0-9._-]{1,48}$/i.test(event.tool)) payload.tool = event.tool;
      const send = async () => {
        try {
          const response = await fetchImpl("/api/tasks/" + encodeURIComponent(event.taskId) + "/events", {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify(payload)
          });
          return Object.freeze({ ok: response?.ok === true });
        } catch { return Object.freeze({ ok: false }); }
      };
      const result = queue.then(send, send);
      queue = result.then(() => undefined, () => undefined);
      return result;
    }
  });
}
