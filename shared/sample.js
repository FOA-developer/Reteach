// The built-in sample course. The notes, questions and prepared lessons were
// written for this app, so they can be shared freely.
// Prepared lessons are used for the sample course only, when live AI is not
// available. The app labels them as prepared.

const topic = (id, title, sourceHeading, sourceText) => ({ id, title, sourceHeading, sourceText, prerequisites: [], status: 'not_started' })

export const SAMPLE_TOPICS = [
  topic('s1', 'Short-term and long-term memory', '1. Memory stores',
    'Memory can be described as separate stores. Short-term memory holds a small amount of information, about seven items, for roughly 15 to 30 seconds unless it is rehearsed. Long-term memory has no known limit and can last a lifetime. Information moves from short-term to long-term memory when it is rehearsed or linked to something already known. Information in short-term memory is easily lost when something else demands attention. Information in long-term memory may still be there even when it cannot be recalled at that moment.'),
  topic('s2', 'Working memory', '2. Working memory',
    'Working memory is the system that holds information and works on it at the same time, for example when doing a sum in your head. It has separate parts for different material. The phonological loop deals with sounds and words. The visuospatial sketchpad deals with images and locations. The central executive directs attention between them. Two tasks that use the same part interfere with each other. Two tasks that use different parts can often be done together.'),
  topic('s3', 'Deep and shallow processing', '3. Levels of processing',
    'How well something is remembered depends on how deeply it is processed. Shallow processing attends to surface features, such as the look or sound of a word. Deep processing attends to meaning, such as how an idea connects to other ideas or to your own life. Deep processing usually produces stronger memories than shallow processing. Rereading a page is often shallow. Explaining the page in your own words requires deep processing.'),
  topic('s4', 'Why we forget: decay and interference', '4. Forgetting',
    'Two explanations of forgetting are decay and interference. Decay means a memory fades with time when it is not used. Interference means other memories get in the way. In proactive interference, old learning disrupts new learning, such as giving your old phone number instead of the new one. In retroactive interference, new learning disrupts old learning, such as no longer being able to recall the old number. Interference is strongest when the two sets of material are similar.'),
]

export const SAMPLE_PAST_QUESTIONS = [
  { text: 'Distinguish between short-term memory and long-term memory. Give one example of each. (10 marks)', type: 'compare', verb: 'distinguish', parts: 2, marks: 10 },
  { text: 'Distinguish between proactive and retroactive interference, using an example from student life. (10 marks)', type: 'compare', verb: 'distinguish', parts: 2, marks: 10 },
  { text: '(a) Define working memory. (b) With an example, explain why two similar tasks are hard to do together. (15 marks)', type: 'explain', verb: 'explain', parts: 2, marks: 15 },
  { text: 'Distinguish between deep and shallow processing. Which is more useful for exam revision, and why? (15 marks)', type: 'compare', verb: 'distinguish', parts: 2, marks: 15 },
  { text: 'Define rehearsal. (5 marks)', type: 'define', verb: 'define', parts: 1, marks: 5 },
  { text: '(a) Compare decay and interference as explanations of forgetting. (b) State which better explains confusing two similar courses. (15 marks)', type: 'compare', verb: 'compare', parts: 2, marks: 15 },
  { text: 'A student rereads a chapter four times but remembers little. Explain this with reference to levels of processing. (10 marks)', type: 'apply', verb: 'explain', parts: 1, marks: 10 },
  { text: 'Distinguish between the phonological loop and the visuospatial sketchpad. Give a task that uses each. (10 marks)', type: 'compare', verb: 'distinguish', parts: 2, marks: 10 },
  { text: '(a) List three features of long-term memory. (b) Explain how information enters it. (10 marks)', type: 'explain', verb: 'explain', parts: 2, marks: 10 },
  { text: 'Compare working memory and short-term memory. Support your answer with an example. (10 marks)', type: 'compare', verb: 'compare', parts: 2, marks: 10 },
]

export const SAMPLE_COURSE = {
  id: 'sample',
  name: 'Introduction to Memory (sample)',
  examDate: null,
  minutesPerDay: 20,
  materials: [{ id: 'sample-notes', title: 'Memory: short notes', text: SAMPLE_TOPICS.map((t) => `${t.sourceHeading}\n${t.sourceText}`).join('\n\n') }],
  topics: SAMPLE_TOPICS,
  pastQuestions: SAMPLE_PAST_QUESTIONS.map((q) => q.text).join('\n\n'),
  style: null,
  sessions: [],
}

const lesson = (card, keyTerm, checkQuestion, options, hints, expectedPoints) => ({ card, keyTerm, checkQuestion, options, correctIndex: 0, hints, expectedPoints })

// The first option is always the correct one here. The server shuffles them.
export const PREPARED_LESSONS = {
  s1: {
    explain: lesson('**Short-term memory** holds about seven items for roughly 15 to 30 seconds. **Long-term memory** has no known limit and can last a lifetime. Information moves across when you rehearse it or link it to something you already know.', 'short-term memory',
      'What helps information move from short-term to long-term memory?', ['Rehearsing it or linking it to something known', 'Waiting about 30 seconds', 'Keeping it to seven items', 'Moving on to another task'],
      ['Look for something the learner actively does.', 'The card names two actions. One is repeating it.'], ['Short-term: small and brief', 'Long-term: no known limit', 'Rehearsal or linking moves it across']),
    simpler: lesson('You have a small, quick store and a big, lasting one. The small one is **short-term memory**. It empties in under a minute. Repeat something, or connect it to what you know, and it can reach the big one: long-term memory.', 'short-term memory',
      'Someone tells you a room number, then a friend interrupts. Why might you lose the number?', ['Short-term memory is easily lost when attention moves', 'Long-term memory is full', 'Room numbers cannot be remembered', 'The number was rehearsed too often'],
      ['Which store was the number in?', 'Think about what an interruption does to the small, quick store.'], ['Two stores: small and big', 'The small one empties quickly', 'Repeating or connecting helps']),
    example: lesson('A friend reads you a phone number. You repeat it until you dial, then it is gone. That was **short-term memory**. Your own number stays for years, because you have used it many times. That is long-term memory.', 'short-term memory',
      'Which of these is long-term memory at work?', ['Recalling your primary school’s name', 'Holding a code while you type it in', 'Repeating a price until you pay', 'Keeping a sentence in mind as you write it'],
      ['Three of these last only seconds.', 'Pick the one that has lasted for years.'], ['A number held while dialling is short-term', 'Your own number is long-term', 'Repeated use makes it last']),
    analogy: lesson('Think of a small desk and a huge library. **Short-term memory** is the desk: little space, and new papers push old ones off. Long-term memory is the library. Rehearsing or linking an idea is like filing it on a shelf.', 'short-term memory',
      'In this comparison, what does filing a paper in the library stand for?', ['Rehearsing or linking information', 'Forgetting information', 'Being distracted', 'Filling short-term memory'],
      ['Filing moves something from the desk to the library.', 'What moves information between the two stores?'], ['Desk: small and temporary', 'Library: huge and lasting', 'Filing: rehearsing or linking']),
    steps: lesson('**Step 1:** New information enters short-term memory.\n**Step 2:** It lasts about 15 to 30 seconds.\n**Step 3:** Rehearse it, or link it to something you know.\n**Step 4:** It can now move into long-term memory.', 'short-term memory',
      'What happens at step 2 if you do nothing with the information?', ['It is likely to be lost', 'It becomes permanent', 'It doubles in size', 'It moves to long-term memory'],
      ['Step 2 gives a time limit.', 'What happens when the time runs out?'], ['Enters short-term memory', 'Lasts seconds', 'Rehearse or link', 'Moves to long-term memory']),
  },
  s2: {
    explain: lesson('**Working memory** holds information and works on it at the same time. The phonological loop handles sounds and words. The visuospatial sketchpad handles images and locations. The central executive directs attention between them.', 'working memory',
      'Which part of working memory deals with images and locations?', ['The visuospatial sketchpad', 'The phonological loop', 'The central executive', 'Long-term memory'],
      ['One of the names contains a word for “seeing”.', 'You draw images on this kind of pad.'], ['Holds and works on information', 'Loop: sounds and words', 'Sketchpad: images and places', 'Executive: directs attention']),
    simpler: lesson('**Working memory** is where you think. One part listens: it handles words and sounds. One part looks: it handles pictures and places. A third part decides where your attention goes.', 'working memory',
      'Which part decides where your attention goes?', ['The central executive', 'The phonological loop', 'The visuospatial sketchpad', 'Short-term decay'],
      ['Think of who makes decisions in a company.', 'The name includes “executive”.'], ['A listening part', 'A looking part', 'A part that directs attention']),
    example: lesson('Try reading a message while someone talks to you. Both use words, so they clash. Now picture your room while someone talks. That is easier, because it uses a different part of **working memory**.', 'working memory',
      'Which pair of tasks would clash the most?', ['Reading a text and listening to a talk', 'Listening to a talk and picking out a shape', 'Picturing a map and repeating a word', 'Humming and looking at a photo'],
      ['Look for two tasks that use the same kind of material.', 'Which pair is words plus words?'], ['Words and words clash', 'Words and pictures can go together', 'Same part means interference']),
    analogy: lesson('Picture a small kitchen with two cooks and a manager. One cook handles only words, the other only pictures. Give one cook two orders and things slow down. **Working memory** is that kitchen. The manager is the central executive.', 'working memory',
      'In this kitchen, why do two word-based tasks go badly together?', ['The same cook gets both orders', 'The manager has left', 'The kitchen is unlimited', 'The picture cook does both'],
      ['How many cooks handle words?', 'What happens when one cook gets two orders?'], ['Two cooks: words and pictures', 'Manager: central executive', 'Two orders for one cook clash']),
    steps: lesson('**Step 1:** Ask what a task uses: words or pictures.\n**Step 2:** Words go to the phonological loop. Pictures go to the visuospatial sketchpad.\n**Step 3:** Two tasks in the same part clash.\n**Step 4:** Two tasks in different parts can often go together.', 'phonological loop',
      'You are repeating a phone number. Which part are you using?', ['The phonological loop', 'The visuospatial sketchpad', 'Long-term memory', 'Neither part'],
      ['Start with step 1: words or pictures?', 'Repeating uses sound.'], ['Decide: words or pictures', 'Match it to the loop or sketchpad', 'Same part clashes', 'Different parts can combine']),
  },
  s3: {
    explain: lesson('**Deep processing** attends to meaning, such as how an idea connects to other ideas or your own life. Shallow processing attends to surface features, such as how a word looks or sounds. Deep processing usually gives stronger memories.', 'deep processing',
      'What does deep processing focus on?', ['Meaning and connections', 'The colour of the text', 'How a word sounds', 'The number of pages'],
      ['Three of these are surface features.', 'Which one needs you to understand the idea?'], ['Deep: meaning', 'Shallow: look or sound', 'Deep usually lasts longer']),
    simpler: lesson('Looking at words is not the same as thinking about them. Noticing how a word looks is shallow. Asking what it means is **deep processing**. Thinking about meaning usually helps you remember more.', 'deep processing',
      'Which action is shallow processing?', ['Noticing a word is in capital letters', 'Explaining the word to a friend', 'Linking the word to your own life', 'Asking what the word means'],
      ['Shallow means only the surface.', 'Which action needs no understanding?'], ['Looking is shallow', 'Thinking about meaning is deep', 'Deep helps you remember']),
    example: lesson('Two students study one page. Ada rereads it four times. Bola closes it and explains it in their own words. Bola is using **deep processing**, so Bola will probably remember more.', 'deep processing',
      'Why will Bola probably remember more?', ['Explaining needs attention to meaning', 'Bola spent more hours', 'Bola saw the page more often', 'Closing a book improves eyesight'],
      ['What must you understand before you can explain something?', 'It is about the kind of thinking, not the time.'], ['Rereading is often shallow', 'Explaining is deep', 'Deep is remembered better']),
    analogy: lesson('Meeting someone at a party, you might notice only their shirt. Or you might talk and learn what they care about. Which person do you remember next week? **Deep processing** is the conversation. Shallow processing is the shirt.', 'deep processing',
      'In this comparison, what does noticing only the shirt stand for?', ['Attending to surface features', 'Understanding meaning', 'Linking ideas together', 'Long-term memory'],
      ['A shirt is on the outside.', 'Which option means “on the outside”?'], ['Shirt: surface', 'Conversation: meaning', 'Meaning is remembered']),
    steps: lesson('**Step 1:** Read one short part.\n**Step 2:** Ask what it means.\n**Step 3:** Link it to something you know.\n**Step 4:** Explain it in your own words. Steps 2 to 4 are **deep processing**.', 'deep processing',
      'Which step alone could still be shallow?', ['Reading one short part', 'Asking what it means', 'Linking it to something you know', 'Explaining it in your own words'],
      ['The card says which steps are deep.', 'Which step is left out of “steps 2 to 4”?'], ['Read', 'Ask what it means', 'Link it', 'Explain it']),
  },
  s4: {
    explain: lesson('**Interference** means other memories get in the way. Decay is different: a memory fades because it is not used. In proactive interference, old learning disrupts new. In retroactive interference, new learning disrupts old.', 'interference',
      'Old learning disrupts new learning. What is this called?', ['Proactive interference', 'Retroactive interference', 'Decay', 'Rehearsal'],
      ['Two options are types of interference.', '“Pro” means forward: the old acts forward on the new.'], ['Decay: fades with time', 'Proactive: old disrupts new', 'Retroactive: new disrupts old']),
    simpler: lesson('Sometimes a memory fades because you never use it. That is decay. Sometimes another memory blocks it. That is **interference**. The more alike two memories are, the more they get mixed up.', 'interference',
      'When is interference strongest?', ['When the two things learned are similar', 'When the two things are very different', 'When only one thing is learned', 'When a memory is never used'],
      ['When do you mix two things up?', 'Think of two courses that share many terms.'], ['Decay: unused and fading', 'Interference: another memory blocks it', 'Similar things clash most']),
    example: lesson('You get a new phone number but keep giving the old one. The old number is blocking the new: proactive **interference**. A year later you cannot recall the old one. Now the new number blocks the old: retroactive interference.', 'interference',
      'You learn Spanish, and now you cannot recall the French you learned first. What is this?', ['Retroactive interference', 'Proactive interference', 'Decay', 'Shallow processing'],
      ['Which language was learned first?', 'The new language is disrupting the old one.'], ['Old blocks new: proactive', 'New blocks old: retroactive', 'Phone number example']),
    analogy: lesson('Think of footprints on a beach. Left alone, they slowly fade: that is decay. When other people walk over them, the prints get mixed up: that is **interference**.', 'interference',
      'Other people walking over the footprints stands for what?', ['Other memories getting in the way', 'A memory fading with time', 'Rehearsing a memory', 'Deep processing'],
      ['The prints are disturbed by other prints.', 'Which cause of forgetting involves other memories?'], ['Fading prints: decay', 'Mixed prints: interference']),
    steps: lesson('**Step 1:** Is another memory in the way? If not, think decay.\n**Step 2:** If yes, it is **interference**.\n**Step 3:** Ask which one is being lost.\n**Step 4:** New one lost: proactive. Old one lost: retroactive.', 'interference',
      'An old password keeps coming to mind, so you cannot recall the new one. What is this?', ['Proactive interference', 'Retroactive interference', 'Decay', 'Rehearsal'],
      ['Go to step 3: which password is being lost?', 'The new one is lost.'], ['Is another memory in the way?', 'Which one is lost?', 'New lost: proactive', 'Old lost: retroactive']),
  },
}

const q = (question, type, marks, markingPoints, styleReason, matchedQuestion, hints, modelAnswer) => ({ question, type, marks, markingPoints, styleReason, matchedQuestion, hints, modelAnswer })

export const PREPARED_QUESTIONS = {
  s1: {
    generic: q('What is short-term memory?', 'define', 5, ['Holds a small amount, about seven items', 'Lasts about 15 to 30 seconds without rehearsal'], '', null,
      ['It asks for a definition: what it is, and its limits.', 'Write one sentence on how much it holds and one on how long it lasts.', 'Look at “1. Memory stores”, second sentence.'],
      'Short-term memory holds a small amount of information, about seven items, for roughly 15 to 30 seconds unless it is rehearsed.'),
    styled: q('Distinguish between short-term memory and long-term memory in terms of capacity and duration. Give one example of each. (10 marks)', 'compare', 10, ['Short-term holds about seven items; long-term has no known limit', 'Short-term lasts about 15 to 30 seconds; long-term can last a lifetime', 'A suitable example of each'], 'Your lecturer often asks “distinguish between”, then wants an example.', 0,
      ['“Distinguish” means show the differences, not describe each one alone.', 'Try three short parts: capacity, duration, then one example of each.', 'Look at “1. Memory stores”, sentences two and three.'],
      'Short-term memory holds about seven items, while long-term memory has no known limit. Short-term memory lasts roughly 15 to 30 seconds without rehearsal, while long-term memory can last a lifetime. Holding a phone number while dialling is short-term. Knowing your own number for years is long-term.'),
  },
  s2: {
    generic: q('What is working memory?', 'define', 5, ['Holds information', 'Works on it at the same time'], '', null,
      ['It asks for a definition with the key idea.', 'Name the two things working memory does together.', 'Look at “2. Working memory”, first sentence.'],
      'Working memory is the system that holds information and works on it at the same time, for example when doing a sum in your head.'),
    styled: q('(a) Distinguish between the phonological loop and the visuospatial sketchpad. (b) Give a pair of tasks that would interfere, and say why. (10 marks)', 'compare', 10, ['The loop deals with sounds and words', 'The sketchpad deals with images and locations', 'Two tasks that use the same part', 'They interfere because they use the same part'], 'Your lecturer often uses two parts: distinguish, then apply.', 7,
      ['Part (a) wants differences. Part (b) wants your own pair of tasks.', 'For (a), write one sentence with “while” in the middle. For (b), name the tasks, then the shared part.', 'Look at “2. Working memory”, from the third sentence on.'],
      '(a) The phonological loop deals with sounds and words, while the visuospatial sketchpad deals with images and locations. (b) Reading a text while listening to a talk would interfere, because both use the phonological loop.'),
  },
  s3: {
    generic: q('What is deep processing?', 'define', 5, ['Attends to meaning', 'Connects ideas to other ideas or your own life'], '', null,
      ['It asks what this kind of processing pays attention to.', 'Give the definition, then one example.', 'Look at “3. Levels of processing”, third sentence.'],
      'Deep processing attends to meaning, such as how an idea connects to other ideas or to your own life.'),
    styled: q('Distinguish between deep and shallow processing. Using an example, state which is more useful when revising for an exam. (15 marks)', 'compare', 15, ['Shallow attends to surface features', 'Deep attends to meaning', 'Deep usually produces stronger memories', 'A revision example, such as explaining in your own words'], 'Your lecturer asked almost this shape before: distinguish, then judge.', 3,
      ['There are two jobs: show the difference, then choose one for revision.', 'Write the difference first, then your choice, then an example that supports it.', 'Look at “3. Levels of processing”, especially the last two sentences.'],
      'Shallow processing attends to surface features such as the look or sound of a word, while deep processing attends to meaning. Deep processing is more useful for revision because it usually produces stronger memories. For example, explaining a page in your own words needs deep processing, while rereading it is often shallow.'),
  },
  s4: {
    generic: q('What is interference?', 'define', 5, ['Other memories get in the way', 'Can be proactive or retroactive'], '', null,
      ['It asks for a definition of one cause of forgetting.', 'Define it, then name its two types.', 'Look at “4. Forgetting”, third sentence.'],
      'Interference is forgetting that happens because other memories get in the way. It can be proactive or retroactive.'),
    styled: q('Distinguish between proactive and retroactive interference. Give an example of each from student life. (10 marks)', 'compare', 10, ['Proactive: old learning disrupts new', 'Retroactive: new learning disrupts old', 'A student example of each'], 'Your lecturer often asks “distinguish between” and asks for examples.', 1,
      ['Show how the two differ: which learning disrupts which?', 'Write a pair of sentences, one per type. Then add one example under each.', 'Look at “4. Forgetting”, sentences four and five.'],
      'In proactive interference, old learning disrupts new learning, such as using last year’s timetable by mistake. In retroactive interference, new learning disrupts old learning, such as forgetting last term’s formulas after learning similar ones.'),
  },
}
