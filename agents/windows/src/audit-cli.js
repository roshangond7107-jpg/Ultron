import { createAuditLogger } from "./security/audit-log.js";

const logger = createAuditLogger();
const [command, argument] = process.argv.slice(2);

async function main() {
  if (command === "view") {
    const count = Number(argument || 20);
    if (!Number.isInteger(count) || count < 1 || count > 500) throw new Error("Usage: node agents/windows/src/audit-cli.js view [1-500]");
    const verified = await logger.verifyLog();
    if (!verified.ok) {
      process.stderr.write("AUDIT TAMPERED: " + verified.reason + "\n");
      process.exitCode = 2;
      return;
    }
    for (const record of await logger.readLast(count)) process.stdout.write(JSON.stringify(record) + "\n");
    return;
  }

  if (command === "export" && argument) {
    const result = await logger.exportAudit(argument);
    process.stdout.write(`Exported ${result.exportedRecords} verified audit records.\n`);
    return;
  }

  if (command === "verify") {
    const result = await logger.verifyLog();
    process.stdout.write(result.ok ? `Audit chain valid: ${result.records} records.\n` : `AUDIT TAMPERED: ${result.reason}\n`);
    if (!result.ok) process.exitCode = 2;
    return;
  }

  throw new Error("Usage: node agents/windows/src/audit-cli.js view [N] | export <new-file-path> | verify");
}

main().catch(error => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
