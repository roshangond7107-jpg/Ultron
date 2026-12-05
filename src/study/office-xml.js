const MAX_XML_CHARS = 20 * 1024 * 1024;

export function parseOfficeXml(xml, DOMParserImpl = globalThis.DOMParser, label = "Office document") {
  if (typeof xml !== "string" || !xml.trim()) throw new TypeError(label + " XML is empty.");
  if (xml.length > MAX_XML_CHARS) throw new RangeError(label + " XML exceeds the 20 MB safety limit.");
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new TypeError(label + " XML declarations are not supported.");
  if (typeof DOMParserImpl !== "function") throw new Error("An XML parser is unavailable in this browser.");
  const errors = [];
  let parsed;
  try {
    const parser = new DOMParserImpl({
      onError: (level, message) => {
        if (level === "error" || level === "fatalError") errors.push(String(message));
      },
      errorHandler: {
        warning: () => {},
        error: message => errors.push(String(message)),
        fatalError: message => errors.push(String(message))
      }
    });
    parsed = parser.parseFromString(xml, "application/xml");
  } catch {
    throw new TypeError(label + " XML is malformed.");
  }
  const parserErrors = parsed?.getElementsByTagName?.("parsererror");
  const rootName = parsed?.documentElement?.localName || String(parsed?.documentElement?.nodeName || "").split(":").pop();
  if (!parsed?.documentElement || errors.length || parserErrors?.length || rootName === "parsererror") {
    throw new TypeError(label + " XML is malformed.");
  }
  return parsed;
}
