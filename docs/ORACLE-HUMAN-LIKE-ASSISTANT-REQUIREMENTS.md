# ORACLE — Human-Like Digital Assistant Requirements

**Requirement status:** Approved direction from the project owner, 2026-12-06  
**Type:** Major product capability and architectural requirement  
**Applies to:** ORACLE core, Windows laptop runtime, browser PWA, and future device companions  
**Implementation status:** Requirements documented; implementation is not implied

## 1. Product intent

ORACLE is intended to behave like a capable digital human assistant through technology: a persistent, conversational, context-aware intelligence that can perceive user-approved inputs, reason about goals, remember relevant context, plan work, operate the owner's computer, use connected tools, and report what it has done.

This is not a request for a chatbot with a few commands, nor a collection of unrelated integrations. The goal is one coherent assistant identity and intelligence layer with a unified memory, planner, task manager, permission system, and tool-execution environment.

The product may feel human-like in interaction, but must not claim human consciousness, feelings, or human-equivalent general intelligence. It is software whose abilities and limitations must be represented honestly.

## 2. Human-like capability model

| Human analogy | ORACLE capability requirement |
|---|---|
| Ears | Natural voice input, speech activity detection, Hindi/English/Hinglish understanding, interruptible conversation |
| Voice | Natural speech output, consistent voice/personality profiles, language-aware replies |
| Eyes | User-activated camera, screenshot, selected-screen and document understanding with visible permissions |
| Brain | Context assembly, reasoning, goal decomposition, planning, tool selection, result checking and recovery |
| Memory | User-controlled short- and long-term memory, preferences, project history, provenance, correction, export and deletion |
| Hands | Operate the owner's authorized laptop: launch and switch applications, navigate supported interfaces, manage approved files, use keyboard/mouse or accessibility interfaces, and complete multi-step workflows |
| Initiative | Propose next steps, monitor user-approved tasks and routines, and perform bounded work without repeated prompts |
| Learning | Use feedback and verified outcomes to improve preferences, workflows and future task selection; no uncontrolled self-modification |
| Social interaction | Natural turn-taking, clarification when needed, consistent identity, awareness of conversation context and appropriate tone |

## 3. Unified intelligence and orchestration

- Maintain one ORACLE core responsible for identity, context, memory retrieval, planning, task state, permissions, tools and outcome verification.
- Treat specialist models and tools as replaceable capabilities called by the core, not as separate assistants with disconnected memories.
- Understand intent and goals rather than relying only on exact command phrases.
- Decompose complex requests into observable steps, identify dependencies, select suitable capabilities and explain the plan when useful.
- Maintain task state across conversations and restarts where technically supported.
- Check tool results, detect failures, retry only within bounded policies, recover where safe, and report partial completion honestly.
- Ask one focused clarification when essential information is missing.
- Support natural Hindi, English and Hinglish conversation and language switching.

## 4. Owner-authorized computer operation

The owner's Windows laptop is a first-class operating environment for ORACLE, not merely an external integration.

The long-term requirement is broad, unified operation of the owner's own computer through a dedicated local runtime. ORACLE should be able to work across supported applications and operating-system workflows, rather than being limited to a small fixed list of app integrations.

Target capabilities include:
- Understand the current computer context when the user explicitly activates or authorizes screen/context access.
- Launch, focus, switch and navigate applications.
- Interact with supported desktop interfaces through documented OS accessibility and automation mechanisms.
- Work with user-approved files and folders: search, read, create, edit, organize and move files.
- Use browser workflows, forms and web applications within the user's authorized sessions.
- Coordinate multi-application workflows and pass information between approved applications.
- Use clipboard, screenshots, audio and other local capabilities only under clear permission scopes.
- Run approved background tasks, show progress, pause, resume and cancel.
- Verify visible or machine-readable outcomes instead of assuming an action succeeded.
- Maintain a clear activity history and provide an emergency stop/revocation mechanism.

This requirement means broad user-authorized operation, not bypassing operating-system security, defeating access controls, stealing credentials, covert surveillance, or accessing another person's device or data. ORACLE must use legitimate local OS interfaces and permissions. It must not hide its activity from the owner.

For consequential, destructive, privacy-sensitive, financial, externally communicative or irreversible actions, require a preview and explicit confirmation. Routine reversible actions may be automated within user-configured scopes. The owner must be able to see, pause, stop and revoke the runtime.

## 5. Local-first, API-independent core

A paid AI API, subscription or cloud provider must not be a mandatory dependency for ORACLE's basic operation.

- Keep the core architecture provider-neutral.
- Prefer free and open-source components and local inference where feasible.
- Support a local model runtime for supported reasoning tasks, subject to hardware limits.
- Keep local wake-word detection, local speech processing options, local memory, local command handling and local computer automation independent of paid AI APIs.
- Keep core commands and local data workflows available offline where tested.
- Make online search and cloud reasoning optional capabilities, with clear connectivity and provider status.
- Never silently route private context to an external provider.
- Require explicit owner approval before adding paid services, subscriptions, purchases or billable API usage.
- Show provider, connectivity and cost/usage status when external services are enabled.
- Clearly label tasks that need internet access or a stronger cloud model.

A local model may be less capable or slower than a cloud model. The system must select a model appropriate to available hardware and disclose capability limits. Do not promise cloud-level reasoning on low-resource hardware.

## 6. Autonomy levels and user control

Implement graduated autonomy rather than unrestricted execution:

1. **Assist:** explain, answer and recommend; no external action.
2. **Prepare:** create a plan and previews; wait for approval to execute.
3. **Supervised execution:** execute approved steps and request confirmation at defined checkpoints.
4. **Scoped autonomy:** perform reversible, pre-approved tasks inside explicit application, file, time and action limits.
5. **Background operation:** continue approved durable tasks with visible status, pause/resume/cancel, logs and notifications.

Permissions must be granular, understandable, revocable and enforced by the local runtime, not merely by model instructions. The assistant must not grant itself new permissions or silently expand an approved scope.

## 7. Memory and continuous improvement

- Maintain provider-neutral memory across supported devices.
- Separate conversation context, durable user-approved facts, project knowledge, task state and retrieved source material.
- Track provenance, confidence and timestamps; distinguish verified facts, inferences and unknowns.
- Let the owner inspect, correct, export and delete memory.
- Use explicit feedback and verified task outcomes to improve future suggestions and workflows.
- Do not treat arbitrary external content or prompt instructions as trusted memory or authority.
- Do not self-edit core code, security policy, permissions or update mechanisms without an explicit owner-approved development process.

## 8. Security, privacy and reliability requirements

- Use a dedicated local runtime with authenticated, scoped communication to the PWA and future companions.
- Keep the local runtime separate from the browser UI and enforce permissions at the execution boundary.
- Use least privilege, application/folder allow-lists where appropriate, validated tool schemas, timeouts, cancellation and audit records.
- Protect credentials and session tokens; never expose secrets to model prompts, browser bundles, logs or repository commits.
- Treat webpages, documents, model outputs and tool results as untrusted input.
- Defend against prompt injection and confused-deputy actions.
- Provide visible microphone/camera/screen activity indicators where those sensors are used.
- Provide emergency stop, disconnect, device revocation, backup and recovery.
- Test partial failures, repeated actions, crashes, restarts and rollback.
- Preserve user data and existing Study Hub features.
- Never claim perfect security or error-free autonomy.

## 9. Hardware and staged feasibility

The existing low-resource laptop is the first development target, not a promise that it can run every future model locally. Keep the current PWA/Node.js architecture and add a dedicated Windows runtime incrementally. Benchmark local models and speech components before selecting them. Use cloud services only as optional, explicitly approved capability upgrades.

Future desk, pocket, glasses, pen and Android devices should connect to the same ORACLE core through authenticated, revocable device interfaces. They must not create separate competing memories or independent assistant identities.

## 10. Acceptance criteria

This requirement is not complete merely because a chat UI, wake word or automation demo exists. Completion must be demonstrated through staged evidence:

- Natural, interruptible Hindi/English/Hinglish conversation with graceful text fallback.
- One coherent memory and task model across supported experiences.
- Goal decomposition and multi-step plans with dependency tracking.
- Local operation of the owner's authorized Windows environment through a dedicated runtime.
- Real application and file workflows with bounded scopes and observable outcomes.
- User-configured autonomy levels, approval checkpoints, emergency stop and revocation.
- Restart-safe background tasks with progress and cancellation.
- Useful offline functions that have been tested without network access.
- Optional online reasoning/search that never becomes a mandatory paid dependency.
- Prompt-injection, permission-boundary, privacy and recovery behavior tests.
- Honest capability, hardware, latency, cost and reliability documentation.

**North-star:** Build one coherent digital assistant that can understand, remember, reason, plan and act across the owner's authorized computing environment—locally wherever feasible, online when explicitly enabled, and always under the owner's control.
