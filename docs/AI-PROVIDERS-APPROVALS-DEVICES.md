# ORACLE provider routing, approvals and device profiles

## Multi-provider AI gateway

The local server can use any explicitly configured subset of:
- OpenAI (OpenAI-compatible Chat Completions API)
- Anthropic Claude (Messages API)
- Google Gemini (GenerateContent API)
- xAI Grok (OpenAI-compatible Chat Completions API)
- A legacy custom OpenAI-compatible endpoint

Set provider keys and model IDs only in the server environment. See `.env.example`. No key is shipped to the browser. Named providers are not considered configured unless both their key and model are present. Provider metadata returned to the UI contains only provider ID, API family, model ID and supported task classes; it never returns credentials.

The user must explicitly switch the app online before the browser calls the same-origin gateway. Each provider also requires a separate, explicit opt-in in the local AI Provider Consent panel. Consent is stored only in that browser profile and bound to the exact provider model; a model change requires fresh consent. Unchecking a provider prevents new requests from that browser; it cannot retract a request already in flight. Until consent is granted, the configured provider is not callable. The provider selector supports a specific consented provider or automatic task routing. Automatic routing classifies text requests into a bounded task family (general, reasoning, coding, research or fast). Image attachments and vision analysis are not implemented in the current chat payload, so providers do not advertise vision capability. The research task is currently a routing category only; live web search/grounding is not wired into the gateway yet. Optional `AI_TASK_ROUTES` JSON on the server can pin task families to provider IDs. `AI_DEFAULT_PROVIDER` selects the server fallback when no task route applies.

There is deliberately no automatic fallback to a second provider after an error. This avoids unexpected paid calls and hidden data sharing. A provider must be explicitly configured by the owner; do not add keys to source control. The consent control warns that chat messages may be sent to the provider and that API usage can incur charges according to the provider account. No provider is enabled by default. This is a browser-side accidental-use safeguard, not an authentication boundary; keep the gateway bound to loopback and do not expose it to untrusted networks.

## Unified approval centre

The local approval centre shows:
- ORACLE background tasks waiting for plan or step approval
- Pending actions from the paired Windows helper

It provides approve and deny controls. The existing Windows helper remains responsible for action-level policy, approval expiry, audit handling and execution. The UI is not a security boundary: the server/helper must re-check every approval and permission. Emergency lock continues to revoke runtime sessions and disconnect the Windows helper.

The approval panel does not display raw clipboard contents, passwords, tokens or full action arguments. Only the action read-back summary is shown.

## Device profiles and future hardware

`createDeviceProfile()` passively reports platform, form factor, viewport, available browser APIs and suggested roles. The Live Systems panel separately labels the current browser session as local/active and remote devices as not paired; it never displays a fabricated connected state. Device classes include Windows/macOS/Linux desktops, Android/iOS phones and tablets. Suggested roles are:
- Desktop: primary runtime, orchestration and workspace
- Mobile: companion, capture and notifications
- Tablet: companion and workspace

Detection does not request camera, microphone, location, Bluetooth, USB or notification permissions. It creates no unique device identifier and does not pair devices. The visible panel is readiness/status UI only; account authentication, pairing, encrypted sync, device revocation and task handoff remain future work.

Future pocket, glasses and pen integrations should use a separately authenticated device-pairing protocol, least-privilege capability manifests, short-lived sessions, explicit capture indicators and per-action approval. A wearable should send only the minimum requested capture/task payload to the paired ORACLE runtime. Never grant a wearable unrestricted laptop or phone control.

## Verification boundaries

Automated Chromium checks can validate desktop behavior and mobile viewport/emulation layouts. They do not replace a physical Android installation, real microphone/camera permission testing, Bluetooth pairing, or wearable hardware testing. Those remain manual release checks.
