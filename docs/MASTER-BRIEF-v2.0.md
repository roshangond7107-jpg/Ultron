# ORACLE — MASTER PROJECT BRIEF v2.0

**Status:** Approved project direction supplied by the project owner on 2026-12-03. This is an evolving brief, not a frozen specification.

## Project vision
Build ORACLE as a secure, modular, universal personal AI assistant that connects the user's devices, understands natural-language commands, operates approved applications, manages files, performs background tasks, and grows through new capabilities without rebuilding its core.

## 1. Identity and modes
- **ORACLE:** detailed, thoughtful, conversational, research-oriented assistant.
- **ULTRON:** ultra-fast, concise, strategic, task-oriented mode.
- Both share memory, tools, permissions, settings and infrastructure.
- Switch modes through natural-language commands or UI.

## 2. Multi-device ecosystem
Start with Windows laptop and Android phone. One account, device pairing and shared configuration. Synchronise approved memory, settings, tasks and context. Support future tablets, desk companion, pocket device, smart glasses and smart pen. Enable secure device-to-device task handoff.

## 3. App and device control
Open and operate supported applications through natural commands. YouTube open/search/video selection, Google and browser search, WhatsApp, Telegram, files, folders, screenshots, clipboard sharing, application navigation, form filling and multi-step workflows. Use supported APIs, OS permissions and safe automation; never bypass app security.

## 4. Communication
WhatsApp and Telegram integrations where officially supported. Contact selection, message drafting, voice-to-text, preview and explicit confirmation before sending. Calls/messages and other sensitive actions require user approval.

## 5. AI intelligence
Natural conversations in Hindi, Hinglish and English. Automatic language detection. Modular AI provider architecture for OpenAI, Claude, Gemini, Grok and future providers. Provider selection by task, shared context, local AI for supported offline tasks and online AI for advanced tasks. Do not require paid APIs without approval.

## 6. Universal file and document intelligence
Read and understand PDF, DOCX, PPTX, XLSX, TXT and supported formats. OCR for scanned documents. Explain paragraphs in simple language, summarise, extract facts/tables, answer questions with source/page references, compare documents, search files by meaning, remember reading position and bookmarks. Search across connected devices and approved folders. Create and organise notes, reports, PDFs and spreadsheets. Preserve original files unless explicitly authorised to change them.

## 7. Background agent system
Perform long-running research, file analysis, study preparation, document creation, file organisation, approved website monitoring and planning. Work asynchronously while the user uses other apps. Provide progress, checkpoints, pause, resume, cancel, task history and completion notifications. Save task state securely and resume after restart where possible. Ask before external communication, purchases, deletion, or irreversible changes.

## 8. Personal knowledge brain
Unified, permission-controlled knowledge from PDFs, notes, research, preferences, study records and projects. Search by meaning, connect related information and answer using actual saved sources. Distinguish verified facts, inferred conclusions and unknown information. Provide source references wherever possible.

## 9. Study and productivity
Tasks, priorities, deadlines, notes, tags, timetable, next class, reminders, exam countdown, focus timer, flashcards, spaced revision, mistake notebook, lessons, quizzes, study analytics, weak-topic analysis and exam planner. Preserve existing Study Hub features.

## 10. Security and privacy
Security-first architecture using least privilege, app sandboxing, device authentication, encrypted communication and storage, permission-based tool execution, confirmation for sensitive actions, audit logs, secure updates, emergency disconnect and device revocation. No unrestricted OS access. No secrets or API keys in source code. No system can be guaranteed 100% immune to attacks; minimise risk through layered protection.

## 11. Task orchestrator and specialised agents
A central orchestrator understands the command, creates a plan, selects specialised agents, coordinates execution, checks results and reports completion. Agents may handle research, files, browser, study, communication and device control. Require approval for sensitive actions.

## 12. Recommended additional features
Universal command engine, multi-step automation, device locator, universal search, file assistant, screen understanding with permission, clipboard sharing, smart notifications, approved routines, emergency lock, plugin/integration system, task progress dashboard and action history.

## 13. User experience
Simple beginner-friendly UI, voice and text control, clear device connection status, ORACLE/ULTRON switch, task dashboard, permission prompts, background task manager, activity history, offline/online status and clear error messages. Responsive on laptop and phone.

## 14. Development roadmap
1. Phase 1: modular core architecture, security and command engine.
2. Phase 2: Windows desktop agent and application/browser control.
3. Phase 3: Android companion and supported app integrations.
4. Phase 4: device pairing, synchronisation and task handoff.
5. Phase 5: WhatsApp/Telegram and communication workflows.
6. Phase 6: universal file intelligence, OCR and knowledge brain.
7. Phase 7: background agents and task orchestrator.
8. Phase 8: multi-provider AI and local/offline intelligence.
9. Phase 9: desk, pocket and wearable hardware ecosystem.

## 15. Development rules
Keep software lightweight for the user's laptop. Prefer free/open-source options first. No paid API, subscription or purchase without approval. Build incrementally with modular architecture. Preserve existing features and user data. Work on short feature branches. Run tests before merge. Merge into main only when tests pass and the app loads without errors. Never force-push. If a check fails, do not merge. Record last-good commit before each merge. Keep documentation and beginner testing instructions updated.

## 16. Current project status
- GitHub repository: https://github.com/roshangond7107-jpg/Ultron
- ORACLE v0.8.0 integrated 33-task milestone has been merged into main.
- Automated tests: 67/67 passed (owner-reported baseline; fresh verification is required for each future change).
- This does not mean all future capabilities are implemented. The requirements above define the next development direction.

## 17. Future requirement policy
This is an evolving master blueprint, not a frozen specification. New ideas and features will be added as requirements. Before implementation, assess feasibility, dependencies, privacy, security, cost and compatibility. Do not silently remove existing requirements. Maintain a prioritised backlog and update versioned documentation.


## 18. Major requirement: Human-like digital assistant

The owner wants ORACLE to behave as a coherent, human-like digital assistant—not merely a chatbot or a set of disconnected integrations. ORACLE should combine natural Hindi/English/Hinglish conversation, voice input/output, user-approved visual context, reasoning, persistent user-controlled memory, planning, initiative, feedback-driven improvement and broad operation of the owner's own authorized laptop through a dedicated local runtime.

The laptop is a first-class operating environment. The long-term goal is unified operation across supported applications, files and OS workflows using legitimate local interfaces and permissions—not bypassing OS security or accessing systems/data without authorization. The owner should be able to see, pause, stop and revoke activity. Sensitive, destructive, external or irreversible actions require preview and explicit confirmation; routine reversible actions may run within configured scopes.

A paid AI API or subscription must not be mandatory for core functionality. Prefer local/open-source components, keep wake word, local commands, memory and computer automation independent of paid APIs, and make online/cloud reasoning optional with explicit approval and cost visibility. Local hardware limits must be measured and represented honestly.

The detailed, versioned requirements and acceptance criteria are maintained in [ORACLE Human-Like Assistant Requirements](ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md). This is a major product direction, not a claim that these capabilities are already implemented.

## Core principle
One assistant. All connected devices. One shared intelligence. Secure, permission-based actions. Continuous expansion without rebuilding the core.
