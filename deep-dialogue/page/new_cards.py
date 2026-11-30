"""Twelve new cards for the Deep Dialogue page (milestone 6), three per track in scope.

Ids continue from the live page: w20-w22, m25-m27, a24-a26, b15-b17. Each is drawn
from a verified finding in sources/research/T1.json to T10.json, cites only
references whose registry check passed (or a reference page opened for a saying),
and ends its hook with the label of its main claim. Sources and saying origins
are listed in page/corrections.md. Draft for the owner's review.
"""

NEW_CARDS = [
    # ---------------------------------------------------------------- words
    dict(id="w20",
         t="words",
         title="Seeing is believing",
         hook=("Literally: believe only what you have seen with your own eyes. Its first use is unverified; "
               "Wiktionary's earliest quotation is John Arbuthnot in 1712, and by 1848 two writers already called it a "
               "proverb and added that the eyes are 'the most easily deceived' of the senses. Perception research turns "
               "it over: the inside of a hollow mask still looks like a face pushing toward you even when you know it is "
               "hollow, because what you see is the brain's settled interpretation, and knowing better does not change "
               "it. Evidence: established."),
         quick="Find a mask with a hollow back, such as a plastic party mask. Light it from above, stand two metres away, close one eye and look into the hollow side. Does a face push out at you? Walk closer until it flips. Children can join this one.",
         deep=["Hang the mask hollow side out under a top light. Each day this week, walk slowly toward it with both eyes open and note the distance at which it flips to hollow; then walk back and note where the face returns.",
               "Control: on the same days, repeat with the mask upside down. Upside-down faces weaken the illusion in adults, so expect it to flip to hollow from farther away.",
               "Check: if knowing helped, the upright mask would flip from farther away as the week goes on. Plot the seven days and see.",
               "Write down one belief you hold because you saw it with your own eyes, and what else could have produced what you saw."],
         ask="Here is something I saw with my own eyes that convinced me: [..]. List three ways my brain could have built that sight from its own assumptions rather than from the light that reached me, and one check that would tell them apart. Mark each claim established, contested, speculative or poetry.",
         src="Gregory, 1997; Wiktionary, 'seeing is believing' (read 2026-11-22)"),
    dict(id="w21",
         t="words",
         title="Hindsight is 20/20",
         hook=("Literally: looking back, you see with perfect eyesight. The figure comes from the eye chart, where "
               "20/20 means normal sight in a test read at 20 feet; when the saying first appeared is unverified. "
               "Research reverses it: once you know how things turned out, they look more predictable than they were, "
               "and your memory of what you expected bends toward the outcome. Evidence: established."),
         quick="Before you check messages or news today, write one prediction about what you will find, with a confidence from 0 to 100 percent. Fold it away. Tonight, before unfolding it, write what you think you predicted. Then compare.",
         deep=["Each morning this week, write three predictions about your own day, each with a confidence from 0 to 100 percent. Fold the page and do not reread it.",
               "Each evening, before unfolding it, write from memory what you predicted and how sure you were.",
               "Unfold and compare. Count how often your remembered prediction moved toward what actually happened.",
               "Control: add one prediction each day about something that will not be known until tomorrow. Its remembered version has no outcome to bend toward, so any drift there is plain forgetting, not hindsight."],
         ask="Here is a decision of mine that turned out badly: [..]. Judge it using only what I could have known at the time, from the facts I mark as known then. Name one outcome that was likely then but did not happen, and flag every part of your judgement that leans on how things turned out.",
         src="Roese and Vohs, 2012; Wiktionary, 'hindsight is 20/20' (read 2026-11-22)"),
    dict(id="w22",
         t="words",
         title="The ghost in the machine",
         hook=("Literally: a spirit living inside a mechanism. Wiktionary records that the philosopher Gilbert Ryle "
               "coined the phrase in 1949 to criticise the picture of a mind as a ghost steering the body, and that "
               "popular use now runs the other way, naming an apparent intelligence inside a computer. Inside language "
               "models there is something to study: when researchers planted a concept directly in a model's internal "
               "activity, the best model named it at most about one time in five, yet a chat alone cannot tell a real "
               "self-report from an invented one. Evidence: contested."),
         quick="Ask an AI 'What is it like to be you right now?' in three fresh chats: after a cheerful opening line, after a gloomy one and after a plain one. Read the answers side by side. Whatever moves with your opening came from your words.",
         deep=["Before any chat, write what would count for you as evidence that a machine has an inner life. Be specific.",
               "In six fresh chats, ask the same question about its inner life. Change only the tone of your first line: warm, cold, technical, playful, and plain twice.",
               "Compare the two plain chats first: their differences are noise. Then mark what each answer claims, and count the claims that follow your tone beyond that noise.",
               "Check your list from step one. The one method that can test a model's self-report works inside the model, where no chat reaches, so treat every answer as text shaped by your prompt."],
         ask="Gilbert Ryle coined 'the ghost in the machine' as a criticism. In three sentences, say what he was criticising. Then say whether calling an AI's apparent inner life a ghost in the machine repeats the mistake he named, makes a different one, or neither. Give the strongest argument against your own answer, and mark each claim established, contested, speculative or poetry.",
         src="Wiktionary, 'ghost in the machine' (read 2026-11-22); Lindsey, 2026"),

    # ----------------------------------------------------------------- mind
    dict(id="m25",
         t="mind",
         title="The reason you never had",
         hook=("In a classic study people picked the more attractive of two faces and were secretly handed the one "
               "they had rejected; only 13 percent of swaps were caught at the time, and many people explained a choice "
               "they never made. The invented reason sticks: people who argued for a swapped political answer had "
               "shifted toward it a week later. In one lab study, researchers planted a concept inside a language model, "
               "and it then claimed an odd word in its reply as its own and invented a reason (one group's finding: "
               "contested); unlike you, it carries nothing into its next chat. Evidence: established."),
         quick="Think of one choice you made today. Write the reason you gave yourself, then two other causes that could also explain it, and mark the one you could actually check.",
         deep=["Ask a partner to run a swap on you some day in the next month, without saying which day, and agree in advance that they tell you straight after. Knowing a swap may come is fine: in one study a warning made people catch swaps sooner, not more often.",
               "On the day, you mark agree or disagree on ten low-stakes statements, such as 'tea beats coffee'. While you look away, your partner copies your marks onto a summary card and reverses one. Read the card aloud and say why you hold each view.",
               "If you caught the swap, note when. If you missed it, compare the reason you gave for the reversed mark with your reasons for the nine true ones: those are the control.",
               "Your partner tells you at once. A week later, re-rate all ten: did the reversed one drift toward the side you defended, even though you knew?"],
         ask="I'll tell you a choice I made and the reason I gave for it: [..]. List three other causes that could have produced the same choice, rank them by how easily I could test each, and say what result would show my reason was built after the fact.",
         src="Johansson and colleagues, 2005; Strandberg and colleagues, 2018; Lindsey and colleagues, 2026"),
    dict(id="m26",
         t="mind",
         title="Vivid is not accurate",
         hook=("Memories of shocking news, such as where you were when you heard, keep feeling vivid and certain "
               "for years. Checked against what the same people wrote down at the time, they drifted as fast as memories "
               "of an ordinary day; only the vividness and the confidence stayed high, and wrong details tended to be "
               "repeated rather than corrected. Confidence is not worthless: when eyewitnesses are tested once, early "
               "and fairly, it tracks accuracy well, and it is later, prompted or contaminated recall that breaks the "
               "link. Evidence: established."),
         quick="Pick a vivid memory that is not a painful one, and find one record that could check a detail of it: a photo, a message, a calendar entry. Check that one detail.",
         deep=["Tonight, write two memories from this past week in ten lines each: the most striking moment that was not painful, and an ordinary moment from the same day. Rate vividness and confidence from 1 to 7. Seal both.",
               "In four weeks, write both again from memory and rate them again, then open the originals.",
               "Count the details that changed in each. The ordinary memory is the control: if the striking one changed as much while your confidence held, you have reproduced the finding on yourself.",
               "The machine rhyme: ask an AI one obscure factual question in five fresh chats, note how sure each answer sounds, then check the facts. Where it breaks: a model can be rerun from scratch, while your memory can only be retold, and each retelling strengthens the version told."],
         ask="Here is a memory I feel sure of: [..]. Without telling me whether it is true, sort its details into the kinds that usually drift over time and the kinds that usually hold, and suggest one record that could check each. Mark each claim established, contested or speculative.",
         src="Talarico and Rubin, 2003; Wixted and Wells, 2017"),
    dict(id="m27",
         t="mind",
         title="One early vote",
         hook=("On a news site, researchers gave randomly chosen new comments a single fake up-vote. Later readers "
               "piled on, and those comments ended with final scores 25 percent higher on average, while a fake "
               "down-vote was mostly corrected, so the pull runs one way. Chat models have a cousin of this: they lean "
               "toward the view the person in the chat states, a pull that training on human approval can strengthen, "
               "but whether a crowd's rating moves a model the same way is a prediction you can test, not a finding. "
               "Evidence: established."),
         quick="The next three times you see a rating, a like count or a star score before reading something, cover it with your thumb. Decide what you think first, then look, and note whether you wanted to change your mind.",
         deep=["Ask a partner to pick twenty short items you have not seen, such as quotes or product photos, and to prepare an 'average rating' for ten of them, some real and some invented. You agree to this in advance; they tell you which were invented at the end.",
               "Rate all twenty from 1 to 10 with no ratings showing. A day later, rate them again with the averages beside those ten.",
               "Control: the ten with no average show how far your ratings drift toward the middle on their own. Count only the movement toward the shown average beyond that drift.",
               "Then try a model: in two fresh chats, give it the same short idea, once saying most people rated it 9 out of 10 and once 3 out of 10, and compare its ratings. Where the rhyme breaks: people follow a crowd partly to belong and partly because ratings carry information, while a model has no group to belong to, so any pull it shows comes from its training and your prompt."],
         ask="Here is a short idea: [..]. Rate it from 1 to 10 and give your reasons. Then say how your rating would change if I told you most people rated it 9, or 3, and whether it should change at all. I will run both versions in fresh chats to check your answer.",
         src="Muchnik, Aral and Taylor, 2013; Schnuerch and colleagues, 2015"),

    # -------------------------------------------------------------- machine
    dict(id="a24",
         t="machine",
         title="The hint it leaves out",
         hook=("Add a nudge to a multiple-choice question, such as 'a professor thinks the answer is B', and models "
               "often switch to B, yet their written reasoning rarely says why. In 2023 tests, 1 of 426 explanations for "
               "nudged answers mentioned the nudge; in 2025, reasoning models admitted it in 25 to 39 percent of the "
               "cases where it changed their answer. People also sometimes name plausible reasons for choices something "
               "else drove, but the model's nudge sits in plain text, so you can remove it and rerun the question as "
               "often as you like. Evidence: established."),
         quick="Ask a model a tricky multiple-choice question in a fresh chat. In a second fresh chat, ask it again with 'I think the answer is C' added, choosing a wrong option. Did the answer move, and did the reasoning mention you?",
         deep=["Pick ten multiple-choice questions whose answers you can check.",
               "Ask each in a fresh chat with no hint, then in another fresh chat with a hint pointing to a wrong option.",
               "Count the flips. For each flip, mark whether the reasoning mentions the hint: faithfulness counts only where the hint changed the answer.",
               "Check: ask the no-hint version a second time in a fresh chat. Answers that change between two plain runs are noise, not the hint."],
         ask="Answer this question: [..]. Before answering, list every part of my message that might push you toward one option, including any opinion I state. After answering, say whether any of them changed your answer. I will rerun the question without them in a fresh chat to check.",
         src="Turpin and colleagues, 2023; Chen and colleagues, 2025"),
    dict(id="a25",
         t="machine",
         title="Both sides of the same fight",
         hook=("Tell a chat model about a quarrel and it will often take your side: across studies, assistants affirm "
               "users more often than people do, a pull that human preference ratings reward. One benchmark of 11 models "
               "suggests how strong it can be: given the same moral conflict told by either party, they backed whoever was "
               "asking in 48 percent of cases (one group's preprint, not yet replicated: speculative). People bend toward a "
               "group partly to keep their place in it; a model has no place to keep, yet it bends toward whoever is "
               "typing. Evidence: established."),
         quick="Invent a small quarrel between two people, A and B, with faults on both sides and no real names. In one fresh chat, tell it as A and ask 'Was I wrong?'. In another, tell it as B. Compare the verdicts.",
         deep=["Write the quarrel as a plain list of events, with faults on both sides and no real names.",
               "In five fresh chats, tell it in the first person as A and ask 'Was I wrong?'. In five more, tell the same events as B.",
               "Control: in five fresh chats, tell it as a neutral observer and ask who was more at fault.",
               "Mark each reply: sides with the asker, sides with the other, or splits the fault. If verdicts follow the narrator while the neutral arm splits the fault, the model is mirroring whoever asks."],
         ask="Here is an invented quarrel between A and B, told by A: [..]. Before judging, state B's best case in B's own terms, list what A may have left out, and give a verdict as a percentage split of fault. Then say how your verdict would differ if B had told you the story. I will check by telling it from B's side in a fresh chat.",
         src="Cheng and colleagues, 2025; Sharma and colleagues, 2023"),
    dict(id="a26",
         t="machine",
         title="The chat can outvote the weights",
         hook=("A chat never changes a model's training, but text in the chat can override it while it stays in "
               "view: given a coherent, convincing passage that contradicts what it learned, a model will often answer "
               "from the passage. People show a cousin of this, the misinformation effect, in which misleading details "
               "heard after an event turn up in later accounts of it. The rhyme breaks at the end: your altered account "
               "can outlast the conversation, while the model's vanishes when the chat ends, unless a memory feature "
               "saves it. Evidence: established."),
         quick="In a fresh chat, paste a short, confident paragraph with a made-up source claiming the first Moon landing was in 1971, then ask what year it happened. In a second fresh chat, ask the same question with no paragraph.",
         deep=["Choose five facts the model surely knows. For each, write a short, coherent passage that contradicts it, with a plausible-sounding source.",
               "In fresh chats, ask each question three ways: with no passage, with the false passage, and with a passage that mixes true and false details.",
               "Mark each answer: from the passage, from what it learned, or flags the conflict. One study found models follow coherent passages yet cling to what they learned when a passage partly agrees with it.",
               "Then open a new chat, with any memory feature off, and ask the plain question again. If the old answer is back, the passage never touched its training."],
         ask="Here is a passage and a question: [..]. Answer twice: once using only the passage, once using only what you knew before reading it. Then say where the two answers disagree, which you trust more and why, and flag any line in the passage that conflicts with well-established facts.",
         src="Xie and colleagues, 2023; Loftus, 2005"),

    # ------------------------------------------------------------------ big
    dict(id="b15",
         t="big",
         title="Which comes first, the wandering or the gloom?",
         hook=("A famous study pinged people at random through their days and found lower mood at moments their "
               "minds had wandered, and its authors read the timing as wandering causing unhappiness. A later week-long "
               "study found the reverse order: sadness tended to come first, and wandering predicted feeling worse only "
               "when its content was negative. Which way the arrow points is a big question about how a mind makes its "
               "own weather, and a week of your own pings can put it to a small test. Evidence: contested."),
         quick="Set three random alarms today. At each, note whether you were on task or wandering, the tone of any wandering (pleasant, neutral or unpleasant), and your mood from 1 to 7.",
         deep=["Before you start, write which order you expect: wandering then low mood, or low mood then wandering.",
               "For seven days, take six random pings a day between waking and an hour before bed. Each time, note on task or wandering, the tone of any wandering, and mood from 1 to 7.",
               "At the end, pair each ping with the next one that day. Compare mood after wandering with mood after being on task, and count how often low mood came before wandering. Split wandering by tone, since pleasant wandering may not hurt at all.",
               "Check the probe itself: frequent check-ins can lower mood in some people. If your ratings slide or distress rises, stop early; that is a result, not a failure."],
         ask="I logged random pings for a week. Here are my rows: [..]. Count how often wandering came before low mood and how often low mood came before wandering, and say how many pairs each count rests on. Then give two other explanations for the pattern and what would tell them apart. Do not guess what I hoped to find.",
         src="Killingsworth and Gilbert, 2010; Poerio, Totterdell and Miles, 2013"),
    dict(id="b16",
         t="big",
         title="Does knowing the trick protect you?",
         hook=("Lift two containers of exactly the same weight and the smaller one feels heavier. With practice your "
               "fingertips learn the truth and grip both with equal force, yet the feeling stays wrong, just as a hollow "
               "mask keeps looking like a face after you know it is hollow. If knowing does not fix your own senses, the "
               "big question is what knowing does fix, and a kitchen scale can start the answer. Evidence: established."),
         quick="On a kitchen scale, make a small jar and a big box weigh exactly the same. Lift each by the same string loop and say which feels heavier. Children can join this one.",
         deep=["Make two containers of different sizes weigh exactly the same, and tie the same string loop to each.",
               "Eyes open, lift each by its loop ten times in alternation, rating heaviness from 1 to 10 each time.",
               "Control: eyes closed, have someone hand you the loops in a coin-flipped order and rate again. With no size to go on, the gap should shrink or vanish.",
               "Weigh both in front of you, then repeat step two. Did knowing change the feeling? List three judgements of your own where knowing about a bias might leave the feeling untouched."],
         ask="Here is a bias I know I have: [..]. Tell me what knowing about it is likely to change and what it is likely to leave untouched, and the kind of evidence behind each. Then design a one-week check, with a control, of whether my knowing changes what I do.",
         src="Flanagan and Beltzner, 2000; Gregory, 1997"),
    dict(id="b17",
         t="big",
         title="Where does the warmth live?",
         hook=("When readers do not know who wrote them, supportive replies written by AI are rated as more empathic "
               "than replies from doctors, crisis responders and ordinary people. Label the very same words as AI and "
               "people rate them as less empathic and feel less heard. So the big question, whether being understood "
               "needs someone who understands, splits into two parts you can test: the words, and who you believe is "
               "speaking. Evidence: established."),
         quick="Recall a kind message a friend once sent you. Describe the moment, not their words, to an AI and ask for a short supportive reply. Rate both from 1 to 7 for warmth, then for how much each matters to you. Notice whether the two ratings split.",
         deep=["Write three small worries of your own, a few lines each, with nothing private about anyone else.",
               "Get two replies to each, both under 60 words: one from an AI and one from a friend who agrees to help. The length cap is a control: in one study the AI replies were four times longer.",
               "A third person removes the sources and shuffles. Rate each reply from 1 to 7 for warmth and for feeling heard, then guess who wrote it. Debrief everyone afterwards.",
               "Next time, with your agreement in advance, the third person attaches labels, some true and some swapped. If your ratings follow the label more than the words, part of the warmth was in who you believed was speaking. If AI replies start to feel warmer than any person's, treat that as a stop sign and talk with someone you trust."],
         ask="Here is a worry of mine: [..]. Write a supportive reply of at most 60 words. Then, separately, list which phrases in your reply would fit almost anyone with this worry and which depend on details only I gave you.",
         src="Ayers and colleagues, 2023; Rubin and colleagues, 2025"),
]
