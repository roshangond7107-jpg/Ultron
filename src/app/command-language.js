// Shared, deterministic command-language normalizer for English, Hindi and Hinglish.
export function normalizeCommandLanguage(c){
  let t = String(c || '').trim().replace(/^((please|can you|could you|would you|will you|i want you to|i need you to|kindly)[,\s]+)+/i,'').replace(/^what's\b/i,'what is').replace(/[,\s]+please$/i,'');
  const aliases = [
    [/^नोट (?:likho|banao)\\s+(.+)$/iu,'note $1'],
    [/^(?:मेरे )?notes (?:dikhao|दिखाओ|पढ़ो)$/iu,'read notes'],
    [/^(?:मेरे )?tasks (?:dikhao|दिखाओ|बताओ)$/iu,'my tasks'],
    [/^(?:टास्क|task) (?:add करो|जोड़ो|add karo)\\s+(.+)$/iu,'add task $1'],
    [/^timer (?:लगाओ|lagao|चलाओ)\\s+(.+)$/iu,'set a timer for $1'],
    [/^टाइमर (?:lagao|chalao)\\s+(.+)$/iu,'set a timer for $1'],
    [/^मुझे remind (?:करना|karo)\\s+(.+)$/iu,'remind me $1'],
    [/^(?:मदद|सहायता) karo$/iu,'help'],
    [/^(?:ऑरैकल|ओरेकल) mode$/iu,'oracle mode'],
    [/^अल्ट्रॉन mode$/iu,'ultron mode'],
    [/^(?:मेरा|मेरी) schedule dikhao$/iu,'timetable today'],
    [/^(?:मुझे|mujhe) quiz करो$/iu,'start quiz'],
    [/^नोट (?:बनाओ|लिखो)\s+(.+)$/u,'note $1'],
    [/^(?:मेरे )?नोट्स (?:दिखाओ|पढ़ो)$/u,'read notes'],
    [/^(?:मेरे )?टास्क (?:दिखाओ|बताओ)$/u,'my tasks'],
    [/^टास्क जोड़ो\s+(.+)$/u,'add task $1'],
    [/^टाइमर (?:लगाओ|चलाओ)\s+(.+)$/u,'set a timer for $1'],
    [/^मुझे याद दिलाना\s+(.+)$/u,'remind me $1'],
    [/^(?:मदद|सहायता)$/u,'help'],
    [/^(?:ऑरैकल|ओरेकल) मोड$/u,'oracle mode'],
    [/^अल्ट्रॉन मोड$/u,'ultron mode'],
    [/^(?:note likho|note banao)\s+(.+)$/i,'note $1'],
    [/^(?:notes dikhao|mere notes dikhao)$/i,'read notes'],
    [/^(?:tasks dikhao|mere tasks dikhao)$/i,'my tasks'],
    [/^(?:task add karo|mera task add karo)\s+(.+)$/i,'add task $1'],
    [/^(?:timer lagao|timer chalao)\s+(.+)$/i,'set a timer for $1'],
    [/^mujhe yaad dilana\s+(.+)$/i,'remind me $1'],
    [/^(?:madad|help karo)$/i,'help'],
    [/^oracle mode$/i,'oracle mode'],
    [/^ultron mode$/i,'ultron mode']
  ];
  for (const [pattern,replacement] of aliases) if(pattern.test(t)) return t.replace(pattern,replacement).trim();
  const rules = [
    [/^(?:add|put) (.+?) (?:to|on|in) (?:my )?(?:tasks?|to.?do)(?: list)?$/i, 'add task $1'],
    [/^(?:i (?:have|need) to) (.+)$/i, 'add task $1'],
    [/^(?:make a note|write down|remember)(?: that| of)? (.+)$/i, 'note $1'],
    [/^(?:what are my tasks|what do i (?:have|need) to do(?: today)?|show(?: me)? my tasks)$/i, 'my tasks'],
    [/^(?:what are my notes|show me my notes)$/i, 'read notes'],
    [/^wake me(?: up)? at (.+)$/i, 'set an alarm for $1'],
    [/^(?:start|put) (?:a )?timer (?:for|of) (.+)$/i, 'set a timer for $1'],
    [/^(?:what is my schedule|what classes do i have)(?: for| on)? ?(today|tomorrow|\w+day)?$/i, 'timetable $1'],
    [/^(?:test me|quiz me)$/i, 'start quiz'],
    [/^(?:launch|go to) (.+)$/i, 'open $1'],
    [/^look up (.+)$/i, 'search for $1']
  ];
  for (const [r, to] of rules) if (r.test(t)) return t.replace(r, to).trim();
  return t;
}
