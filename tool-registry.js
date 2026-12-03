/**
 * Explicit allow-list for assistant capabilities.
 * Tools must be registered deliberately; arbitrary strings never execute.
 */
export function createToolRegistry() {
  const tools = new Map();
  return Object.freeze({
    register(name, handler, description = "") {
      if (!/^[a-z][a-z0-9._-]{1,48}$/i.test(name) || typeof handler !== "function") {
        throw new TypeError("Invalid tool registration");
      }
      if (tools.has(name)) throw new Error(`Tool already registered: ${name}`);
      tools.set(name, Object.freeze({ handler, description: String(description) }));
    },
    list() { return [...tools.entries()].map(([name, item]) => ({ name, description: item.description })); },
    async invoke(name, input) {
      const tool = tools.get(name);
      if (!tool) throw new Error(`Unknown tool: ${name}`);
      return await tool.handler(input);
    }
  });
}
