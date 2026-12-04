const ALLOWED_ENV_KEYS = Object.freeze(["SystemRoot", "WINDIR", "TEMP", "TMP", "PATH", "PATHEXT"]);

export function minimalWindowsEnvironment(source = process.env, extra = {}) {
  const result = {};
  for (const key of ALLOWED_ENV_KEYS) {
    if (typeof source[key] === "string") result[key] = source[key];
  }
  for (const [key, value] of Object.entries(extra)) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}
