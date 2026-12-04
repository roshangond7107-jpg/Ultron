# Approval flow

Action levels are configured in the local, Git-ignored `agents/windows/approval-levels.json` file. Copy `approval-levels.example.json` to that filename and keep actions at `ask` unless you have a clear reason to use `allow`. Missing action entries are treated as `blocked`.

## Flow

```text
Authenticated POST /actions/<name>
             |
             v
      Read action level
       /      |       \
   blocked   allow     ask
      |        |        |
      v        v        v
    DENY    Dispatch   Create in-memory
                       pending request
                            |
                 GET /approvals lists it
                            |
                     POST /approve/:id
                            |
                     Read-back + wait
                     cancel window
                       /       \
                  cancelled   still approved
                     |             |
                    stop        Dispatch
```

`POST /deny/:id` denies a pending request or cancels one during its short post-approval wait. Requests expire after the configured timeout. The queue and its arguments exist only in process memory; restarting the helper clears the queue.

Blocked actions are never inserted into the queue and cannot be approved. Screenshot and all clipboard actions additionally require the approval manager to set the per-request approval flag. Clipboard reads use the `ask` level in the example policy; approved text is returned once, then omitted from the in-memory queue result, audit log and clipboard history.
