# ORACLE — Master Roadmap and Cross-AI Development Constitution

**Document version:** 1.0  
**Created:** 2026-12-06  
**Repository:** https://github.com/roshangond7107-jpg/Ultron  
**Branch for this documentation change:** `agent/oracle-master-roadmap`  
**Purpose:** One durable source of direction that any authorized human or AI developer can use to continue ORACLE without depending on a single chat session or model.

> This is the long-range product roadmap. It does not replace the repository's operational rules, current verified status, prioritized backlog, API contract, security notes or release gates. If this document conflicts with current implementation facts, `docs/STATUS.md`, `docs/HANDOVER.md`, `docs/LAST-GOOD.md`, `AGENTS.md` and the actual code on the target branch govern implementation. Keep this roadmap updated as decisions evolve.

---

## 1. Product mission

Build **ORACLE** first as a native, always-available personal computer assistant that lives on the owner's Windows laptop. It should understand natural voice commands, reason about the requested outcome, operate the owner's user-level operating system and applications through native local capabilities, research the live internet, work with local files, remember useful context, and complete multi-step tasks. The browser PWA remains a useful existing interface, but it is not the product's primary runtime or the limit of its abilities. Additional devices are future clients, not prerequisites.

ORACLE should outlive any single AI provider, developer agent, device or conversation. The product owns its identity, permissions, memory formats, tool contracts, task state and user experience. External AI models are replaceable reasoning services—not the source of truth for the product.

### Product identities

- **ORACLE:** thoughtful, conversational, detailed, research-oriented assistant.
- **ULTRON:** concise, fast, strategic, execution-oriented mode.
- Both identities share approved infrastructure, memory, settings, permissions and tools. Their response style and presentation may differ.
- Do not rename the repository or merge unrelated JARVIS work into this codebase without an explicit owner decision.

### Core principles

1. Local-first and privacy-conscious by default.
2. Free/open-source options first; no paid service or API spend without approval.
3. Provider-independent architecture with explicit per-provider consent.
4. Broad, native, owner-authorised Windows control through a local operating layer; no security bypass or unrestricted model-to-shell execution.
5. Human confirmation for consequential, external or irreversible actions.
6. Preserve existing features and user data, especially Study Hub.
7. Build incrementally, test behavior, and keep changes reversible.
8. Distinguish implemented, tested, verified, deployed and manually checked.
9. Support Hindi, English and Hinglish as first-class interaction languages.
10. Prefer useful, reliable capability over feature-count claims.
11. Windows laptop first: the owner's existing laptop is the only required device for the first complete assistant.
12. No mandatory API, subscription, cloud account, phone, extra server or hardware purchase for the core local assistant.
13. ORACLE is the assistant; local OS capabilities, the browser and optional reasoning providers are tools it may choose when useful.
14. Default to local processing for wake-word detection, audio handling, device control, memory and file access; make every network data flow visible and optional.

---



## 1A. Owner's clarified product direction — Windows-native personal assistant

This section is the controlling product decision for future planning. It supersedes any interpretation of ORACLE as primarily an integration hub or a multi-device platform.

### What the owner wants

ORACLE should feel like a personal assistant that is already present on the owner's own computer:

- The owner can say a configurable wake phrase such as "Hey ORACLE" or "Jarvis" while Windows is idle at the desktop. ORACLE responds naturally and opens a hands-free conversation.
- ORACLE starts with Windows, runs quietly in the background, exposes a small tray/status surface, and does not require the browser or main app window to remain open.
- The owner describes an outcome in ordinary language. ORACLE decides whether to answer, search the web, inspect local files, use an already-installed application, operate a browser session, or perform a multi-step workflow.
- ORACLE can work directly with the owner's laptop: windows, applications, keyboard/mouse interaction, clipboard, screen context, permitted folders, files, local image collections, audio devices, notifications and supported user-level Windows settings.
- ORACLE can find a requested image or document using natural-language descriptions, show the likely match, and prepare an action in the application the owner already uses. External sending, deletion, publishing, purchases and other consequential actions require a final preview and confirmation.
- ORACLE can research current news or a complex topic, read and compare sources, produce a structured report, and speak the result. The owner can interrupt, correct the answer, request a different style or depth, and continue without restarting the task.
- ORACLE maintains conversational context and user-controlled long-term memory so follow-up references such as "the second story" or "explain that more deeply" are understood.
- ORACLE can run user-requested long tasks in the background, show progress, recover safely after a restart, and report completion. Proactive monitoring is opt-in and limited to topics or schedules the owner explicitly requests.

### What "no integrations" means in this product

The default interaction model is **local operating-system control**, not a mandatory catalogue of third-party integrations:

- Use Windows-native APIs, accessibility/UI Automation, file-system APIs, process/window management and controlled keyboard/mouse automation to operate the owner's own computer.
- Use the owner's existing signed-in browser session or installed application when the owner asks ORACLE to use a website or app. The assistant should navigate and operate it as a local computer operator, subject to the app's own sign-in and security prompts.
- Use direct service APIs only as optional accelerators where the owner explicitly chooses them. No API key, external account integration, subscription or provider connection is required for the local desktop-control foundation.
- Web research requires an internet connection and an accessible search/browsing route. If an AI reasoning provider is unavailable, ORACLE must say so and use a local model or a non-AI search-and-summarise path where practical; it must not pretend that a provider was contacted.
- A command such as "ask ChatGPT" may use the owner's already signed-in browser session when available. It must not scrape private account data or bypass login, CAPTCHA, access controls or service restrictions.

### Autonomy contract

Autonomy is a user-configurable policy, not a binary "unrestricted" switch:

| Action class | Default behaviour |
|---|---|
| Answer, search public web, read an approved file, open an app, switch windows, adjust ordinary UI state | May run autonomously within the owner's configured local policy |
| Search a newly selected folder, inspect a screen, read clipboard, access private app content | Requires explicit capability permission and visible status |
| Draft a message, prepare an upload, move files to a review folder | Prepare and preview; owner decides whether to commit |
| Send messages, share files externally, delete/overwrite data, publish, purchase, change security settings or perform privileged system changes | Explicit confirmation immediately before execution |
| Bypass Windows security, defeat access controls, hide activity, or access another person's account/data | Never allowed |

The owner can grant standing permission to well-defined, reversible task classes and revoke it at any time. The AI model proposes actions; deterministic local policy validates and executes them. Never expose an unrestricted shell or administrator token directly to model output. Windows UAC and application sign-in controls remain authoritative.

### Laptop-only first release

- The first complete target is one Windows laptop. No Android phone, wearable, custom hardware, cloud server or second computer is required.
- Keep the current PWA as a dashboard / fallback / remote UI if useful, but build a native Windows runtime and operating layer as the primary assistant.
- Prefer lightweight local wake-word, speech, memory and deterministic OS tools. Optional local language models must be benchmarked against the owner's actual laptop; large models and GPU assumptions are not acceptable as baseline requirements.
- Online research and optional advanced reasoning can use the internet, but the core assistant runtime, wake word, local files, permissions, task state and basic computer control remain local.
- Android, sync, desk/pocket devices and wearables are explicitly deferred until the Windows assistant works reliably on the owner's laptop.

## 2. Existing repository reality — do not rewrite by assumption

The repository's documented 2026-12-06 baseline describes a browser-based PWA, JavaScript ES modules and a Node.js server. It already includes a substantial ORACLE/ULTRON conversation workspace, voice, provider adapters and consent, approvals, Study Hub, local document readers, local knowledge search, task journal/progress events, and an optional Windows helper.

The current documented stack and boundaries are:

| Area | Current direction |
|---|---|
| Client | Browser-based PWA; JavaScript ES modules |
| Server | Node.js, same-origin local gateway |
| Tests | Node built-in test runner; Playwright browser smoke |
| CI | Existing GitHub Actions workflows; retain and extend |
| Storage | Local-first browser storage; IndexedDB for supported document data |
| AI | Optional server-side provider adapters; model-bound user consent |
| Windows | Separate optional local helper with explicit pairing |
| Android | Future companion; not yet release-verified |
| Cloud sync | Not implemented in the verified baseline |
| Local AI | Future capability; not to be assumed operational |

**Do not migrate to Python/FastAPI, React, TypeScript, PostgreSQL, Supabase, Flutter or another stack merely because a new developer prefers it.** Propose a migration only when a concrete requirement, measured limitation, migration plan, cost analysis, rollback and owner approval justify it.

Read before implementation:
- `AGENTS.md`
- `docs/HANDOVER.md`
- `docs/STATUS.md`
- `docs/LAST-GOOD.md`
- `docs/BACKLOG.md`
- `docs/API-CONTRACT.md`
- `DEVELOPMENT-WORKFLOW.md`

The status document is a dated snapshot. Re-check the actual target branch and CI before relying on any count or claim.

---

## 3. Target architecture — local Windows runtime first

The Windows laptop is the first-class host. ORACLE must be a native background application with a local core and a bounded operating-system control plane. The existing PWA remains a useful interface and fallback, not the primary execution environment.

```text
Owner speaks / types / uses hotkey
                 |
        Local Windows Runtime
  startup | tray | wake word | audio session
                 |
        ORACLE Conversation Core
  context | adaptive response | memory | language
                 |
       Planner / Task Orchestrator
  plan | checkpoints | task journal | recovery
                 |
      Local Policy + Capability Broker
  permissions | previews | confirmations | audit
                 |
       Native Windows Operating Layer
  windows | apps | UI Automation | input
  files | image search | clipboard | screen
  browser session | notifications | settings
                 |
       Optional reasoning / web routes
  local model | browser research | optional provider
                 |
          Spoken + visual response
```

### Runtime layers

1. **Native Windows host:** starts at user login, runs quietly in the tray/background, manages lifecycle, microphone state, hotkeys, notifications, updates and graceful shutdown. It must not require the browser window to stay open.
2. **Local voice loop:** wake-word detection on-device; voice activity detection; local speech-to-text and text-to-speech where practical; streaming playback, interruption/barge-in, Hindi/English/Hinglish support and typed fallback. Only the wake-word detector remains active while idle; full audio capture begins after activation.
3. **ORACLE conversation core:** provider-independent conversation state, references to recent context, adaptive response depth/style, clarification, language preference and user-controlled memory.
4. **Planner and durable task manager:** turn a natural-language goal into a bounded plan, choose local/browser/reasoning tools, execute step-by-step, validate results, recover from interruption and report progress.
5. **Capability broker:** exposes typed, narrow Windows operations to the planner. It validates every action independently of model output, applies user-defined standing grants, prompts at risk boundaries, supports cancellation and writes a privacy-conscious audit record.
6. **Windows operating layer:** native filesystem and process APIs, Windows UI Automation/accessibility, window management, clipboard, screenshot/OCR, controlled keyboard/mouse input, app launch, browser automation and supported user-level settings.
7. **Research and reasoning routes:** use local search and a local model when feasible; use the browser for live web research and existing signed-in sites when requested; use optional provider APIs only when explicitly configured. None is the assistant's identity or a mandatory dependency for local computer control.
8. **Existing PWA:** retain it for chat/dashboard, setup, settings, approvals, task history and browser fallback. It communicates with the local runtime over an authenticated loopback boundary.

### Engineering and safety requirements

- Prefer documented Windows APIs and accessibility/UI Automation. Use visible, bounded UI automation when an app has no suitable local API.
- The assistant runs under the owner's normal Windows user account by default. Do not run permanently as Administrator. Respect UAC, Windows Defender, app sign-in and file permissions.
- Do not implement hidden persistence, credential extraction, security bypass, stealth, remote-control listeners or arbitrary model-generated shell commands.
- Do not expose PowerShell/cmd as an unrestricted tool. If a future maintenance tool needs a command, use a fixed operation, validated arguments, a narrow working directory and an explicit permission level.
- No mandatory third-party API or app integration for the core. App-specific adapters are optional; first attempt to operate the already installed app or signed-in browser through local UI Automation.
- Keep microphone, screen, clipboard, folder and application access separately permissioned, visibly indicated and revocable.
- Low-risk reversible actions can run autonomously under standing user policy. Sending, sharing, deleting, overwriting, purchasing, publishing and privileged changes require a fresh preview and confirmation.
- Use Windows Credential Manager or another OS-protected secret store for any optional credentials; never put secrets in browser storage, source control or model prompts.
- Keep task execution local by default; any content sent to an online service must be shown as an explicit data boundary.
- Maintain a lightweight baseline suitable for a modest laptop: wake-word and deterministic actions should not require a large language model or GPU. Benchmark optional models and make them replaceable.
- Preserve the existing JavaScript/Node PWA and helper until a measured need justifies a native host technology. A small native Windows host may be introduced as a focused platform layer, not as a wholesale rewrite.

---

## 4. Long-range roadmap — 240 milestones

Milestones are planning identifiers, not completion claims. The original 001–200 platform roadmap is retained; the 201–240 Windows-native workstream is the immediate delivery priority. Map each item to current backlog issues/PRs and mark it complete only with code and test evidence. Split large milestones into small tasks with acceptance criteria.

### Phase 0 — Governance and continuity (001–015)

001. Confirm canonical repository and project identity.  
002. Audit default branch, active branches, PRs and release baseline.  
003. Maintain the master project brief and architecture map.  
004. Maintain a current verified feature inventory.  
005. Maintain a prioritized, dependency-aware task backlog.  
006. Establish cross-AI handoff files and protocol.  
007. Define task status vocabulary and evidence requirements.  
008. Define branch, commit and pull-request conventions.  
009. Maintain changelog and release notes.  
010. Maintain known-issues and risk register.  
011. Document local setup and reproducible commands.  
012. Document environment variables without secrets.  
013. Establish backup and recovery procedures.  
014. Establish CI quality gates and test ownership.  
015. Establish decision log and owner-approval boundaries.

**Exit gate:** A new developer can inspect the repository, run the project and identify the next verified task without relying on a previous AI chat.

### Verified feature inventory — what already exists versus the new target

The following is a planning map of the documented `main` baseline, not a claim that every feature has been manually verified on the owner's physical laptop.

| Capability | Existing baseline | Gap against the clarified vision |
|---|---|---|
| Conversation UI | ORACLE/ULTRON browser PWA and conversation workspace | Native Windows assistant must work without an open browser |
| Voice | Browser-based bilingual voice input/output, optional wake phrase, barge-in and voice profiles where browser support permits | System-wide background wake word, local STT/TTS runtime, robust hands-free session independent of browser |
| AI routing | Optional server-side OpenAI-compatible, Anthropic, Gemini and xAI/Grok adapters with model-specific consent | Must not be a required integration hub; local-first reasoning and browser-based handoff are optional routes; live provider calls remain unverified |
| Windows access | Separate loopback Windows helper, manual pairing, allow-listed app/file opening, approved-folder listing/search, bounded clipboard and screenshot operations | Not yet a native always-on Windows agent; no broad native UI Automation, window control, keyboard/mouse workflow engine or full file/image discovery |
| Files and documents | Local Study Hub readers for PDF, DOCX, PPTX, XLSX, CSV/TSV, TXT/Markdown; English/Hindi OCR; read-aloud; summaries/explain-selection; flashcards; section comparison; approved-folder search | General desktop-wide natural-language file discovery, image-gallery visual search and multi-step file workflows remain incomplete |
| Web research | Browser search entry points and optional AI gateway foundations | Autonomous research planner, source extraction/comparison, long reports and spoken research sessions need completion and validation |
| Memory / knowledge | Local persistence, knowledge schema/search, provenance and collection permissions | Reliable personal conversational memory, adaptive preference learning and retrieval across long-running sessions are partial |
| Tasks / agents | Task manager, orchestrator foundations, task journal and progress events; approval-gated execution | Durable background queue, restart recovery, autonomous planning, checkpoints, retries and result verification remain incomplete |
| Communication | Draft/voice-dictation and confirmation-oriented communication UX foundations | Direct operation of already signed-in communication apps through the local desktop, contact/photo matching and reliable send workflow remain incomplete |
| Offline | Cached PWA shell and local document / study processing | No complete local speech + reasoning assistant or full offline generative intelligence |
| Startup / presence | Windows launcher and separately started helper | No native background service, startup registration, tray lifecycle, local wake-word daemon or independent always-ready assistant |
| Security | Loopback boundaries, pairing token, allow-lists, approvals, audit, rate limits and threat model | Broader native capabilities need per-capability grants, least privilege, rollback, action provenance and Windows-device validation |

Existing implementation references include `src/app/`, `src/ai/`, `src/study/`, `src/agents/`, `server/`, `agents/windows/`, `docs/STATUS.md` and `docs/HANDOVER.md`. Read the current source and tests before marking any gap complete.

### Phase 1 — Experience and interface (016–030)

016. Audit current UI against the approved product direction.  
017. Maintain responsive conversation workspace.  
018. Refine ORACLE and ULTRON identity presentation.  
019. Provide clear conversation and task states.  
020. Improve dashboard and navigation consistency.  
021. Improve settings and profile management.  
022. Improve accessible keyboard and screen-reader flows.  
023. Verify phone widths and touch targets.  
024. Add reduced-motion and visual accessibility preferences.  
025. Improve loading, empty, offline and error states.  
026. Keep permission prompts understandable and contextual.  
027. Keep task approval inbox discoverable.  
028. Improve activity and task history presentation.  
029. Maintain browser live-preview and smoke-test workflow.  
030. Validate UI performance on the owner's low-resource laptop and phone.

**Exit gate:** Core workflows are understandable, responsive, accessible and browser-tested without sacrificing existing features.

### Phase 2 — Conversation and core intelligence (031–045)

031. Maintain provider-neutral conversation contract.  
032. Maintain identity-aware prompt/context assembly.  
033. Implement robust streaming and cancellation.  
034. Handle timeouts, retries and provider errors.  
035. Preserve conversation continuity within explicit context limits.  
036. Improve Hindi, English and Hinglish language detection.  
037. Support per-message response-language preference.  
038. Add conversation export and deletion controls.  
039. Improve context budgeting and summarization.  
040. Add transparent model/provider selection.  
041. Add task-aware provider routing.  
042. Add safe provider fallback.  
043. Add provider health and capability metadata.  
044. Add usage and estimated-cost visibility.  
045. Add deterministic conversation and routing behavior tests.

**Exit gate:** Conversation works reliably with a configured provider, handles failure gracefully and never silently sends data to an unconsented provider.

### Phase 3 — Voice and multimodal interaction (046–060)

046. Verify microphone permission and denial flows.  
047. Improve speech-to-text transcript accuracy and editing.  
048. Improve natural text-to-speech playback.  
049. Validate Hindi speech recognition and output.  
050. Validate English speech recognition and output.  
051. Validate mixed Hindi-English/Hinglish commands.  
052. Support push-to-talk as a safe default.  
053. Support interruptible speech and barge-in.  
054. Support visible, opt-in wake phrase where platform allows.  
055. Add voice activity and listening-state feedback.  
056. Add configurable voice and speech speed.  
057. Add audio failure fallback to text.  
058. Add image understanding with explicit user selection.  
059. Add camera/screen context only behind platform permission and visible activation.  
060. Measure voice latency, accuracy and device compatibility.

**Exit gate:** Voice is reliable and transparent, with text fallback and no covert recording.

### Phase 4 — Memory and personal knowledge (061–075)

061. Define provider-neutral memory schema.  
062. Separate short-term context from durable memory.  
063. Add user profile and preference controls.  
064. Add explicit memory review and correction.  
065. Add memory deletion and export.  
066. Add source and provenance for remembered facts.  
067. Add relevance-based memory retrieval.  
068. Prevent cross-user and cross-profile memory leakage.  
069. Add memory retention and size controls.  
070. Add local encrypted storage design where appropriate.  
071. Add optional cloud sync only after security design and consent.  
072. Add conflict resolution for edits across devices.  
073. Add knowledge graph relationships where useful.  
074. Distinguish sourced facts, inference and unknowns.  
075. Test memory precision, recall, deletion and privacy.

**Exit gate:** Memory is user-controlled, explainable, exportable and independent of any model provider.

### Phase 5 — Web research and document intelligence (076–090)

076. Add safe, attributable web search integration.  
077. Extract page content with source metadata.  
078. Cite sources and distinguish freshness.  
079. Compare multiple sources and surface disagreement.  
080. Add research task planning and report output.  
081. Preserve local PDF extraction and page provenance.  
082. Complete document explain/summary workflows.  
083. Add OCR with language, file-size and page limits.  
084. Add read-aloud for supported document content.  
085. Improve DOCX, PPTX, XLSX, CSV, TXT and Markdown handling.  
086. Add source-grounded document question answering.  
087. Add semantic search across user-selected local files.  
088. Add document bookmarks and reading positions.  
089. Add document comparison and structured extraction.  
090. Test large files, malformed files, memory use and cancellation.

**Exit gate:** Research and document answers are traceable to real sources; unsupported claims and invented page citations are avoided.

### Phase 6 — Tools, approvals and automation (091–105)

091. Maintain typed tool registry and schemas.  
092. Define allow/ask-first/blocked permission contract.  
093. Validate tool arguments and outputs.  
094. Separate plan generation from execution.  
095. Require preview and confirmation for sensitive actions.  
096. Add cancellation and timeouts.  
097. Add idempotency for repeatable operations.  
098. Add action audit trail with privacy-conscious metadata.  
099. Add browser automation only through supported, scoped controls.  
100. Add safe file operations with preview and recovery.  
101. Add official calendar and reminder integrations where authorized.  
102. Add notifications with user controls.  
103. Add multi-step workflow checkpoints.  
104. Add retry and compensation for partial failures.  
105. Test blocked, denied, expired and revoked permissions.

**Exit gate:** ORACLE can execute a limited set of useful tools safely and can explain what it did.

### Phase 7 — Orchestrator and background agents (106–120)

106. Define durable task state machine.  
107. Add persistent task queue with restart recovery.  
108. Add pause, resume and cancel semantics.  
109. Add task progress events and user-visible status.  
110. Add task history and safe result storage.  
111. Add planner for decomposing multi-step goals.  
112. Add specialist agents with narrow responsibilities.  
113. Add orchestration and dependency scheduling.  
114. Add result validation and independent checks.  
115. Add bounded retries and failure escalation.  
116. Add background notifications on completion.  
117. Add concurrency and resource limits.  
118. Add user-approved recurring workflows.  
119. Add agent handoff and shared task context.  
120. Test crash recovery, duplicate events and partial completion.

**Exit gate:** Long-running tasks survive restart safely, remain cancellable and never bypass approvals.

### Phase 8 — Device and platform ecosystem (121–135)

121. Harden optional Windows helper pairing.  
122. Add token rotation and device revocation.  
123. Add scoped Windows application launching.  
124. Add scoped file/folder access.  
125. Add approved clipboard and screenshot workflows.  
126. Define authenticated device identity.  
127. Define secure device-to-core communication.  
128. Build Android companion architecture.  
129. Add Android voice and notification workflows.  
130. Add explicit Android permissions and revocation.  
131. Add secure device pairing.  
132. Add device status and last-seen reporting.  
133. Add cross-device task handoff.  
134. Add sync of approved settings and data only.  
135. Validate supported OS versions and real devices.

**Exit gate:** Devices connect securely, show their status and expose only the capabilities the user has approved.

### Phase 9 — Local and offline intelligence (136–150)

136. Define local inference requirements and device budget.  
137. Evaluate small local models against real tasks.  
138. Add optional local model runtime.  
139. Add model download, integrity and removal controls.  
140. Route supported tasks to local models.  
141. Keep core commands available offline.  
142. Keep selected local documents searchable offline.  
143. Add offline speech capability where practical.  
144. Queue eligible tasks for later connectivity.  
145. Synchronize changes with conflict handling.  
146. Keep local/cloud data boundaries explicit.  
147. Add local data encryption and backup.  
148. Add low-memory and battery-aware behavior.  
149. Test offline transitions and recovery.  
150. Publish an honest offline capability matrix.

**Exit gate:** Clearly defined core functions work offline; cloud-only capabilities are labeled honestly.

### Phase 10 — Specialized applications (151–160)

151. Strengthen Study Hub and preserve its existing data.  
152. Improve study planner and timetable workflows.  
153. Improve flashcards and spaced repetition.  
154. Improve mistake notebook and weak-topic analysis.  
155. Add source-grounded study assistant workflows.  
156. Add research and project workspaces.  
157. Add personal productivity workflows.  
158. Add file and knowledge management workspace.  
159. Add optional finance tracking with scoped permissions.  
160. Add supported smart-home integrations only with explicit consent.

**Exit gate:** Specialized modules reuse ORACLE core services and do not fork duplicate memory or permission systems.

### Phase 11 — Hardware exploration (161–170)

161. Define ORACLE Desk use cases and requirements.  
162. Evaluate low-cost compute and display options.  
163. Define microphone, speaker and privacy indicators.  
164. Prototype a desk companion using existing APIs.  
165. Define ORACLE Pocket use cases and constraints.  
166. Prototype secure portable-device pairing.  
167. Explore camera-based ORACLE Vision with visible capture controls.  
168. Explore lightweight ORACLE Pen capture workflows.  
169. Define power, thermal, network and offline requirements.  
170. Validate prototypes before committing to custom hardware.

**Exit gate:** Hardware is optional and only begins after software APIs, security and device protocols are stable.

### Phase 12 — Security, privacy and resilience (171–185)

171. Maintain threat model and trust boundaries.  
172. Harden authentication and session handling.  
173. Protect secrets and rotate credentials.  
174. Enforce least-privilege tool permissions.  
175. Encrypt network communication.  
176. Protect sensitive local data.  
177. Add rate limits and abuse protection.  
178. Add dependency and vulnerability scanning.  
179. Add secure update and rollback strategy.  
180. Add audit review and emergency disconnect.  
181. Add data export and deletion verification.  
182. Test prompt-injection and untrusted-content boundaries.  
183. Test device revocation and lost-device response.  
184. Test backup restoration and disaster recovery.  
185. Complete independent security review before broad release.

**Exit gate:** Security controls are tested and documented; never claim absolute immunity from attacks.

### Phase 13 — Production and continuous improvement (186–200)

186. Define release channels and version policy.  
187. Maintain reproducible dependency installation.  
188. Maintain CI for supported Node versions.  
189. Run unit and integration regression suites.  
190. Run browser end-to-end smoke tests.  
191. Run Windows startup and helper tests.  
192. Run Android tests when the companion exists.  
193. Measure performance on low-resource hardware.  
194. Test accessibility and responsive layouts.  
195. Test provider outage and cost-control behavior.  
196. Test data backup, restore and migration.  
197. Publish release notes and known limitations.  
198. Monitor privacy-safe health and error metrics.  
199. Verify release artifacts and rollback path.  
200. Review roadmap priorities with the owner and start the next cycle.

**Exit gate:** A release is reproducible, tested, documented, reversible and honest about limitations.

---

### Phase 14 — Windows-native personal assistant (201–240) — highest implementation priority

This workstream is the immediate priority and overrides the older multi-device-first sequencing. It is the concrete path from the current PWA/helper to the owner's intended always-available computer assistant.

201. Write and approve a Windows-native runtime architecture decision record, preserving the existing PWA and Node core where practical.  
202. Create a native Windows host lifecycle: launch at user login, tray controls, health state, clean shutdown and restart.  
203. Implement a lightweight local wake-word engine with configurable wake phrase and false-activation controls.  
204. Add explicit microphone indicator, mute switch, permission state and idle/listening/processing/speaking states.  
205. Add local voice activity detection and speech capture after wake-word activation.  
206. Add local multilingual speech-to-text evaluation for Hindi, English and Hinglish.  
207. Add local text-to-speech voices, streaming playback, interruption and barge-in.  
208. Support natural continuous conversations, follow-up references, clarifications and adaptive answer depth/style.  
209. Add typed input and global hotkey fallback when microphone access is unavailable.  
210. Build a Windows capability broker with typed schemas, risk classes, standing grants, revocation and audit events.  
211. Add native app launch, close, focus, switch and process/window discovery under the owner account.  
212. Add controlled keyboard/mouse and Windows UI Automation actions with target validation and visible feedback.  
213. Add native filesystem search across owner-selected roots, with filters, indexing controls and cancellation.  
214. Add natural-language local photo/gallery search using metadata, thumbnails and optional local visual indexing.  
215. Add safe file preview, open, copy, move, rename and reversible organization workflows.  
216. Add permissioned clipboard read/write and screenshot capture with visible activation and no silent retention.  
217. Add screen understanding using local OCR first and optional vision reasoning when enabled.  
218. Add browser automation that operates the owner's existing browser profile/session without bypassing login or access controls.  
219. Add web search, page extraction, source comparison, freshness checks and citation-backed research reports.  
220. Add spoken current-news briefings and user-requested topic research with background progress.  
221. Add "ask this in ChatGPT" browser handoff through an existing signed-in session when available; report unavailable sessions honestly.  
222. Add app-agnostic UI Automation workflows for already-installed applications; app-specific APIs remain optional accelerators.  
223. Add communication-app workflows: locate a selected photo/contact, draft a message, preview the exact recipient and attachment, then confirm before sending.  
224. Add personal memory for preferences, projects, recurring context and response style, with inspect/edit/export/delete controls.  
225. Add durable task queue, checkpoints, pause/resume/cancel, restart recovery and duplicate-action protection.  
226. Add task result verification, bounded retries, error recovery and clear completion reports.  
227. Add user-defined autonomy profiles for reversible low-risk tasks and per-capability standing permissions.  
228. Add fresh confirmation for external communication, sharing, deletion, overwrite, purchase, publishing and privileged system changes.  
229. Add proactive reminders and scheduled research only when explicitly requested and easy to pause/revoke.  
230. Add local knowledge search over approved documents and research archives with provenance.  
231. Add local reasoning/model runtime evaluation against real tasks and the owner's hardware budget.  
232. Route simple deterministic tasks locally; use local models where viable; use browser-based web research for fresh facts.  
233. Add optional provider/API routing without making any provider, subscription or integration mandatory.  
234. Add privacy controls for microphone, screen, clipboard, browser profile, files and network access.  
235. Add local encrypted task/memory storage, export/backup and recovery tests.  
236. Add resource manager for CPU, RAM, disk, microphone and model loading; idle mode must remain lightweight.  
237. Add offline capability matrix and test wake word, speech, memory, files and deterministic tools without network.  
238. Add signed installer/update path, safe rollback and startup recovery.  
239. Run automated Windows behavior tests plus manual owner-laptop tests for wake word, app control, files, browser, audio and recovery.  
240. Release the first Windows-native ORACLE milestone only when it works without an open browser and passes the owner-laptop acceptance checklist.

**Phase 14 exit gate:** The owner can leave the laptop at the Windows desktop, call ORACLE by wake word, converse naturally, ask it to research the internet or operate permitted local apps/files, interrupt and redirect it, and have it complete recoverable multi-step tasks. The browser PWA is not required to remain open. No additional device or paid API is required for the local runtime and basic desktop-control foundation.

## 5. Version strategy

Versions are product gates, not calendar promises.

| Version | Definition |
|---|---|
| V0.x | Incremental foundation and feature development |
| V1.0 | Windows-native always-available assistant: background runtime, local wake word, natural bilingual voice, adaptive conversation, native OS/file/app control, web research, memory, durable tasks, permission policies and owner-laptop validation |
| V1.5 | Deeper local file/gallery intelligence, robust browser/app workflows, research workspaces and stronger offline capabilities |
| V2.0 | Optional local/offline reasoning and, only after Windows stability, secure Android companion and cross-device continuity |
| V3.0 | Specialist agents and optional desk/pocket prototypes; hardware remains optional |
| V4.0 | Mature personal intelligence platform with hardened operations and supported hardware ecosystem |

A version is not complete because the UI exists. Its acceptance criteria, automated tests, manual checks and release evidence must pass. The Windows-native workstream (201–240) is the first delivery priority; Android, cloud sync, wearables and custom hardware are deferred and are not prerequisites for V1.0.

---

## 6. Cross-AI developer operating protocol

**GitHub is the source of truth. Chat history is not.**

Every developer agent must:

1. Read `AGENTS.md`, `docs/HANDOVER.md`, `docs/STATUS.md`, `docs/LAST-GOOD.md`, `docs/BACKLOG.md` and relevant architecture/API docs.
2. Inspect the actual repository, current branch, diff, CI and open PR dependencies.
3. Verify claims from earlier agents against code and tests.
4. Select one small, testable task or a safe batch of independent tasks.
5. Work on a short branch; do not work directly on `main` while repository release gates require branches.
6. Avoid conflicting parallel edits to shared files.
7. Run relevant tests and the full required suite at integration points.
8. Fix failures or report them as blocked; never hide them.
9. Update task status, changelog/handoff and documentation.
10. Push stable work and provide a commit/PR reference.
11. Preserve rollback and do not force-push.
12. Stop and ask the owner for paid services, purchases, destructive actions, permission/security default changes, release actions or other approval-gated decisions.

### Task status vocabulary

- `NOT_STARTED`: no implementation.
- `IN_PROGRESS`: implementation underway.
- `BLOCKED`: dependency, access or decision prevents progress.
- `IMPLEMENTED`: code exists; verification incomplete.
- `TESTING`: checks are running or being investigated.
- `VERIFIED`: acceptance criteria and required checks passed with evidence.
- `FAILED`: a required check or acceptance criterion failed.
- `DEFERRED`: intentionally postponed by priority or owner decision.

Never use “complete” as a substitute for `VERIFIED`.

### Batch execution

The owner prefers substantial progress batches rather than repeated approval for routine edits. Aim for 20–30 small independent tasks only when dependencies and reviewability allow. Do not force a batch size, parallelize shared-file work or mark unfinished work complete to meet a target. Routine reversible work may continue without asking after each subtask. Stop for real blockers or required approvals.

### Browser-first iteration

For visual changes, use the existing local browser/PWA workflow and hot reload where possible. Do not require repeated APK installation for ordinary UI iteration. Run Android builds only when Android code or a deliberate integration checkpoint requires them.

---

## 7. Master prompt for a new developer AI

Copy this prompt when switching from one AI developer to another:

```text
You are a senior software architect and implementation engineer continuing ORACLE in the GitHub repository:
https://github.com/roshangond7107-jpg/Ultron

The GitHub repository is the source of truth. Do not rely on previous chat memory.

FIRST read:
- AGENTS.md
- docs/ORACLE-MASTER-ROADMAP.md
- docs/HANDOVER.md
- docs/STATUS.md
- docs/LAST-GOOD.md
- docs/BACKLOG.md
- docs/API-CONTRACT.md
- DEVELOPMENT-WORKFLOW.md

Inspect the actual branch, code, tests, CI and open PR dependencies before editing. Verify every previous completion claim. The current documented implementation is a browser-based JavaScript PWA with a Node.js server and existing modules. Do not rewrite it into another framework or language without a measured reason, migration plan and owner approval.

Mission: build ORACLE as a secure, modular, provider-independent personal AI ecosystem. ORACLE and ULTRON are two identities over shared permitted infrastructure. Support Hindi, English and Hinglish; voice and text; provider-neutral conversation; user-controlled memory; source-grounded web and document research; scoped tools; durable background tasks; and future secure device integrations.

Preserve existing features and user data, especially Study Hub. Keep local-first privacy, free/open-source options and low-resource device performance. No paid API, subscription, purchase, publishing, destructive operation or security-default change without owner approval.

Follow AGENTS.md exactly: short feature branches, one writer per task, behavior tests, CI gates, no force-push, no direct main edits where prohibited, no unverified completion claims. Keep all actions permission-scoped. Sensitive external or irreversible actions require explicit user confirmation.

Start by reporting the verified state and mapping the next highest-priority backlog tasks to the 200 milestones. Then implement the next safe batch, test it, inspect the diff, push the branch and update handoff/status records. Report actual commands and results, failures, limitations, commit SHA and PR URL. Do not claim a build, test, deployment, provider call or device integration passed unless it actually did.

The goal is durable progress across AI providers and sessions—not a rewrite, demo-only feature count or unsupported claim.
```

---

## 8. Handoff checklist for every AI switch

Before leaving a developer session:

- [ ] All stable changes committed and pushed.
- [ ] Current branch and commit recorded.
- [ ] Current task and next action recorded.
- [ ] Tests actually run and results recorded.
- [ ] Failed or skipped checks listed.
- [ ] Known bugs and blockers recorded.
- [ ] Open PR and dependency status recorded.
- [ ] Owner decisions still needed listed.
- [ ] No secrets or private user data committed.
- [ ] `docs/HANDOFF.md` begins with a clear **RESUME HERE** instruction.

The next developer must audit this information rather than blindly trusting it.

---

## 9. Current baseline and immediate priorities

The repository's current handover/status snapshot dated 2026-12-06 reports a verified `main` checkpoint at `244fe68f7eecc620d4475b02beaf349d54d78785`, with local test and PWA/vendor checks recorded as passing. Re-check the live branch and CI before treating those results as current.

The same snapshot identifies important gaps and risks, including OCR, document explain/summary/read-aloud, durable background queue and restart recovery, account pairing/sync, Android companion, wearables, live external-provider validation, dependency advisories, missing tracked lockfile and stale/conflicting PRs.

**Recommended immediate sequence, subject to fresh inspection:**

1. Reconcile current main, branches, PRs and repository documentation.
2. Triage stale/conflicting PRs individually; do not bulk-merge or delete branches without owner approval.
3. Resolve dependency and CI hygiene with behavior-preserving tests.
4. Select one clean-mainline user-facing feature (for example OCR or document explain/summary/read-aloud) based on dependencies and owner priority.
5. Continue durable task orchestration and secure device pairing only after their prerequisites.
6. Keep Android, cloud sync, hardware and paid provider usage explicitly gated by feasibility, security and owner approval.

---

## 10. Definition of done for ORACLE as a product

ORACLE is operational only when the relevant release scope has evidence for:

- Reliable text conversation and clear provider consent.
- Hindi, English and Hinglish behavior on supported devices.
- Voice input/output with permission and text fallback.
- Persistent, user-controlled and provider-neutral memory.
- Web research with source attribution.
- Document understanding with genuine source/page provenance.
- Safe tool execution with preview, approval, audit and cancellation.
- Durable task state and restart behavior for background work.
- Secure device identity, pairing and revocation for supported integrations.
- Honest offline capability boundaries.
- Reproducible installation, automated tests and release rollback.
- Clear privacy, cost and known-limitations documentation.


## 11. Major product requirement — human-like digital assistant

The owner has explicitly clarified that ORACLE should become a coherent digital assistant that behaves human-like through technology, rather than a chatbot with integrations attached. The detailed normative specification is [docs/ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md](ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md); the master project brief links to the same requirement.

This direction extends, rather than replaces, the existing roadmap:
- **Unified intelligence:** one core for identity, context, memory, reasoning, planning, task orchestration, tools and outcome verification.
- **Human-like interaction:** natural turn-taking, voice, visual understanding when activated, Hindi/English/Hinglish, context awareness and consistent personality.
- **First-class computer operation:** a dedicated local Windows runtime that can operate the owner's authorized laptop across supported applications and OS workflows using legitimate OS interfaces and scoped permissions. This is broader than a fixed set of integrations, but never means bypassing OS security or accessing unauthorized data.
- **Autonomy:** graduated assist, prepare, supervised execution, scoped autonomy and background operation; visible status, pause, cancel, emergency stop and revocation.
- **API independence:** no paid API or subscription is required for core operation. Local wake word, commands, memory and computer automation remain independent of paid cloud reasoning. Online/cloud capabilities are optional, consented and cost-visible.
- **Truthful capability:** local model quality, latency and hardware constraints are benchmarked; no claim of consciousness or human-equivalent general intelligence.

### Cross-phase roadmap interpretation

- Phase 2–4: unify intent/context assembly, persistent provider-neutral memory, feedback and planning interfaces.
- Phase 3: natural interruptible conversation and visible, user-activated visual context.
- Phase 6–8: dedicated local computer runtime, broad but permission-scoped application/file workflows, durable orchestration and recovery.
- Phase 9: local inference and offline command/voice/memory capabilities, benchmarked against the owner's actual hardware.
- Phase 12–13: autonomy boundaries, prompt-injection defenses, auditability, emergency stop, permission revocation and acceptance testing.

These are requirements to plan and implement incrementally. They are not completion claims and do not authorize unrestricted OS access, paid services or destructive actions.

**North-star principle:** One personal assistant ecosystem. Multiple replaceable intelligence providers. User-owned memory and permissions. Connected devices only when secure. Continuous development that survives every AI usage limit.
