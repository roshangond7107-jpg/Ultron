const topics=["biology chapter","physics revision","chemistry homework","NEET mock test","tomorrow's class"];
const durations=["5 minutes","10 minutes","15 minutes","20 minutes","30 minutes"];
const actions=["revise biology","solve physics questions","read chemistry notes","finish today's homework","practice mock questions"];
const apps=["youtube","calculator","study hub","settings","browser"];
const patterns=[
  [t=>`नोट बनाओ ${t}`,t=>`note ${t}`,topics],
  [t=>`नोट लिखो ${t}`,t=>`note ${t}`,topics],
  [t=>`note likho ${t}`,t=>`note ${t}`,topics],
  [t=>`note banao ${t}`,t=>`note ${t}`,topics],
  [t=>`टास्क जोड़ो ${t}`,t=>`add task ${t}`,topics],
  [t=>`task add karo ${t}`,t=>`add task ${t}`,topics],
  [t=>`mera task add karo ${t}`,t=>`add task ${t}`,topics],
  [t=>`टाइमर लगाओ ${t}`,t=>`set a timer for ${t}`,durations],
  [t=>`टाइमर चलाओ ${t}`,t=>`set a timer for ${t}`,durations],
  [t=>`timer lagao ${t}`,t=>`set a timer for ${t}`,durations],
  [t=>`timer chalao ${t}`,t=>`set a timer for ${t}`,durations],
  [t=>`मुझे याद दिलाना ${t}`,t=>`remind me ${t}`,topics],
  [t=>`mujhe yaad dilana ${t}`,t=>`remind me ${t}`,topics],
  [t=>`add ${t} to my tasks`,t=>`add task ${t}`,topics],
  [t=>`put ${t} on my task list`,t=>`add task ${t}`,topics],
  [t=>`i need to ${t}`,t=>`add task ${t}`,actions],
  [t=>`make a note ${t}`,t=>`note ${t}`,topics],
  [t=>`remember ${t}`,t=>`note ${t}`,topics],
  [t=>`look up ${t}`,t=>`search for ${t}`,topics],
  [t=>`launch ${t}`,t=>`open ${t}`,apps]
];
export const hinglishCommandCases=patterns.flatMap(([make,expected,source])=>(source === 'durations' ? durations : source === 'actions' ? actions : source === 'apps' ? apps : topics).map(value=>({input:make(value),expected:expected(value)})));
