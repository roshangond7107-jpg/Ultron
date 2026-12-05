// Shared, deterministic command-language normalizer for English, Hindi and Hinglish.
// This is the single source of truth for spoken/typed command aliases; main.js
// delegates to it so voice and text cannot drift apart.
export function normalizeCommandLanguage(c) {
  let t = String(c || "").trim()
    .replace(/^((please|can you|could you|would you|will you|i want you to|i need you to|kindly)[,\s]+)+/i, "")
    .replace(/^what's\b/i, "what is")
    .replace(/[,\s]+please$/i, "");
  if (/^(go online|go offline)$/i.test(t)) return t.toLowerCase();
  const aliases = [
    // Devanagari Hindi
    [/^नोट (?:बनाओ|लिखो)\s+(.+)$/u, "note $1"],
    [/^(?:मेरे )?नोट्स (?:दिखाओ|पढ़ो|बताओ)$/u, "read notes"],
    [/^(?:मेरे )?टास्क (?:दिखाओ|बताओ)$/u, "my tasks"],
    [/^टास्क (?:जोड़ो|जोड़ दो|ऐड करो)\s+(.+)$/u, "add task $1"],
    [/^टाइमर (?:लगाओ|चलाओ|सेट करो)\s+(.+)$/u, "set a timer for $1"],
    [/^मुझे याद दिलाना\s+(.+)$/u, "remind me to $1"],
    [/^(?:मदद|सहायता)$/u, "help"],
    [/^(?:ऑरैकल|ओरेकल) मोड$/u, "oracle mode"],
    [/^अल्ट्रॉन मोड$/u, "ultron mode"],
    [/^(?:मेरा )?(?:शेड्यूल|समय-सारणी) (?:दिखाओ|बताओ)$/u, "timetable today"],
    [/^(?:मुझे )?क्विज़ (?:शुरू करो|चलाओ|लो)$/u, "start quiz"],
    [/^(?:अभी )?समय क्या है$/u, "what time is it"],
    [/^कितने बजे (?:हैं|है)$/u, "what time is it"],
    [/^(?:आज की|आज कौन सी) तारीख(?: है)?$/u, "what is the date"],
    [/^आज कौन सा दिन है$/u, "what is the date"],
    [/^(?:मजाक|जोक) (?:सुनाओ|सुना दो)$/u, "tell me a joke"],
    [/^मैं कौन हूँ$/u, "who am i"],
    [/^मेरा नाम (.+?) है$/u, "my name is $1"],
    [/^अलार्म (?:लगाओ|सेट करो)\s+(.+)$/u, "set an alarm for $1"],
    // Roman Hinglish
    [/^(?:note likho|note banao|note bana do)\s+(.+)$/i, "note $1"],
    [/^(?:notes dikhao|mere notes dikhao|notes batao)$/i, "read notes"],
    [/^(?:tasks dikhao|mere tasks dikhao|tasks batao)$/i, "my tasks"],
    [/^(?:task add karo|mera task add karo|task jodo)\s+(.+)$/i, "add task $1"],
    [/^(?:timer lagao|timer chalao|timer set karo)\s+(.+)$/i, "set a timer for $1"],
    [/^mujhe yaad dilana\s+(.+)$/i, "remind me to $1"],
    [/^(?:madad|help karo)$/i, "help"],
    [/^oracle mode$/i, "oracle mode"],
    [/^ultron mode$/i, "ultron mode"],
    [/^(?:mera )?(?:schedule|timetable) dikhao$/i, "timetable today"],
    [/^(?:mujhe )?quiz (?:shuru karo|chalao|start karo)$/i, "start quiz"],
    [/^(?:abhi )?samay kya hai$/i, "what time is it"],
    [/^kitne baje (?:hain|hai)$/i, "what time is it"],
    [/^(?:aaj ki|aaj kaun si) tareekh(?: hai)?$/i, "what is the date"],
    [/^aaj kaun sa din hai$/i, "what is the date"],
    [/^(?:joke|majak) sunao$/i, "tell me a joke"],
    [/^main kaun hoon$/i, "who am i"],
    [/^mera naam (.+?) hai$/i, "my name is $1"],
    [/^alarm lagao\s+(.+)$/i, "set an alarm for $1"]
  ];
  for (const [pattern, replacement] of aliases) if (pattern.test(t)) return t.replace(pattern, replacement).trim();
  const rules = [
    [/^(?:add|put) (.+?) (?:to|on|in) (?:my )?(?:tasks?|to.?do)(?: list)?$/i, "add task $1"],
    [/^(?:i (?:have|need) to) (.+)$/i, "add task $1"],
    [/^(?:make a note|write down|remember)(?: that| of)? (.+)$/i, "note $1"],
    [/^(?:what are my tasks|what do i (?:have|need) to do(?: today)?|show(?: me)? my tasks)$/i, "my tasks"],
    [/^(?:what are my notes|show me my notes)$/i, "read notes"],
    [/^wake me(?: up)? at (.+)$/i, "set an alarm for $1"],
    [/^(?:start|put) (?:a )?timer (?:for|of) (.+)$/i, "set a timer for $1"],
    [/^(?:what is my schedule|what classes do i have)(?: for| on)? ?(today|tomorrow|\w+day)?$/i, "timetable $1"],
    [/^(?:test me|quiz me)$/i, "start quiz"],
    [/^(?:launch|go to) (.+)$/i, "open $1"],
    [/^look up (.+)$/i, "search for $1"]
  ];
  for (const [rule, replacement] of rules) if (rule.test(t)) return t.replace(rule, replacement).trim();
  return t;
}
