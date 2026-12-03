export const ONBOARDING_STEPS = Object.freeze([
  Object.freeze({ title: "Welcome to ORACLE", body: "ORACLE is your conversational workspace. ULTRON is the concise, action-focused mode. Both share the same saved data and permissions." }),
  Object.freeze({ title: "Talk or type", body: "Use the microphone when your browser supports voice, or type commands in the message box. You can change reply language, voice language and speech speed." }),
  Object.freeze({ title: "Study Hub and Memory", body: "Open PANELS to find Study Hub, saved local information, settings and diagnostics. Your saved data stays in this browser unless you explicitly export it." }),
  Object.freeze({ title: "Review permissions", body: "Sensitive actions should show a clear approval step. Review what an action will do before approving it. You can deny an action instead." }),
  Object.freeze({ title: "Online and offline", body: "The status banner reports browser connectivity and Stay Offline mode. Local features can continue to work offline, even when the internet is unavailable." })
]);

const COMPLETE_KEY = "oracle_onboarding_completed_v1";

export function createOnboardingController({ getStorage = () => globalThis.localStorage } = {}) {
  let index = 0;
  const storage = () => {
    try { return getStorage(); } catch { return null; }
  };
  const isComplete = () => {
    try { return storage()?.getItem(COMPLETE_KEY) === "true"; } catch { return false; }
  };
  const finish = () => {
    try { storage()?.setItem(COMPLETE_KEY, "true"); } catch {}
    return { index, completed: true, total: ONBOARDING_STEPS.length };
  };
  const state = () => ({ index, completed: isComplete(), total: ONBOARDING_STEPS.length, step: ONBOARDING_STEPS[index] });
  return Object.freeze({
    state,
    isComplete,
    next() {
      if (isComplete()) return state();
      if (index >= ONBOARDING_STEPS.length - 1) return finish();
      index += 1;
      return state();
    },
    back() {
      if (!isComplete()) index = Math.max(0, index - 1);
      return state();
    },
    skip: finish,
    finish
  });
}

export function createOnboarding({ documentRef = globalThis.document, getStorage = () => globalThis.localStorage } = {}) {
  const controller = createOnboardingController({ getStorage });
  let dialog = null;
  let nextButton = null;
  let backButton = null;
  let progress = null;
  let heading = null;
  let copy = null;

  function close() {
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }
  function render() {
    const current = controller.state();
    heading.textContent = current.step.title;
    copy.textContent = current.step.body;
    progress.textContent = "STEP " + (current.index + 1) + " OF " + current.total;
    backButton.disabled = current.index === 0;
    nextButton.textContent = current.index === current.total - 1 ? "Finish" : "Next";
  }
  function showIfNeeded() {
    if (!documentRef || controller.isComplete()) return false;
    if (!dialog) {
      dialog = documentRef.createElement("dialog");
      dialog.className = "oracle-onboarding";
      dialog.setAttribute("aria-labelledby", "oracleOnboardingTitle");
      dialog.setAttribute("aria-describedby", "oracleOnboardingCopy");
      const card = documentRef.createElement("div");
      card.className = "oracle-onboarding-card";
      const kicker = documentRef.createElement("p");
      kicker.className = "oracle-onboarding-kicker";
      kicker.textContent = "QUICK START";
      heading = documentRef.createElement("h2");
      heading.id = "oracleOnboardingTitle";
      copy = documentRef.createElement("p");
      copy.id = "oracleOnboardingCopy";
      copy.className = "oracle-onboarding-copy";
      progress = documentRef.createElement("p");
      progress.className = "oracle-onboarding-progress";
      const actions = documentRef.createElement("div");
      actions.className = "oracle-onboarding-actions";
      const skipButton = documentRef.createElement("button");
      skipButton.type = "button";
      skipButton.textContent = "Skip intro";
      skipButton.addEventListener("click", () => { controller.skip(); close(); });
      const right = documentRef.createElement("div");
      right.className = "oracle-onboarding-actions";
      backButton = documentRef.createElement("button");
      backButton.type = "button";
      backButton.textContent = "Back";
      backButton.addEventListener("click", () => { controller.back(); render(); });
      nextButton = documentRef.createElement("button");
      nextButton.type = "button";
      nextButton.className = "primary";
      nextButton.addEventListener("click", () => {
        const result = controller.next();
        if (result.completed) close();
        else render();
      });
      right.append(backButton, nextButton);
      actions.append(skipButton, right);
      card.append(kicker, heading, copy, progress, actions);
      dialog.append(card);
      dialog.addEventListener("cancel", event => {
        event.preventDefault();
        controller.skip();
        close();
      });
      dialog.addEventListener("close", () => {
        if (!controller.isComplete()) controller.skip();
      });
      documentRef.body.append(dialog);
    }
    render();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    nextButton.focus();
    return true;
  }
  return Object.freeze({ showIfNeeded, isComplete: controller.isComplete });
}
