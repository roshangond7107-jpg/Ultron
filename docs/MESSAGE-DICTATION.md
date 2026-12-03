# Message voice dictation

The Communication workspace can append speech-recognition results to the message draft editor. The user must check an explicit consent box and press **START DICTATION**; no microphone request occurs before that action. Use **STOP DICTATION** to end the session.

The browser's SpeechRecognition implementation may process audio through a browser/provider service, potentially online. Review the browser's privacy information before opting in. ORACLE does not store audio or send messages. Final recognized text is appended to the editor; interim text is shown only in status, and saving the draft remains a separate user action. Unsupported browsers retain the normal typing workflow.
