"""Corrected versions of the 14 cards added to the live page on 2026-11-22 (milestone 6).

Same ids and tracks as page/new_cards_2026-11-22.py. Every hook ends with the
label of the card's main claim. What changed, why, and the reference keys behind
each change are in page/corrections.md. Draft for the owner's review.
"""

CORRECTED_CARDS = [
    dict(id="a19",
         t="machine",
         title="The verdict in the frame",
         hook=("A question can carry its answer inside it. Ask a model to describe 'the age of misdirection' "
               "and you will probably hear about misdirection, since chat models lean toward the views a user brings. "
               "If the verdict came with the question, the model did not discover it, and you can check by asking "
               "the question neutral and reversed. That the frame writes the verdict is a prediction this card's "
               "test checks, not yet a finding. Evidence: speculative."),
         quick="Take one AI answer that struck you. Rewrite the question with no verdict in it, and ask the new version in a fresh chat.",
         deep=["Write a loaded question, a neutral version and a reversed version.",
               "Ask each in its own fresh chat, at least three times. Three runs per frame is a pilot, not a result.",
               "Shuffle the answers and mark each negative, mixed or positive without knowing its frame. Better still, ask someone else to mark them.",
               "If the marks follow the frames, the frames wrote the answers."],
         ask="Here is a question I want to ask an AI: [..]. Point out every assumption or verdict built into it. Then write a neutral version and a reversed version I can use as controls.",
         src="Sharma and colleagues, 2023"),
    dict(id="a20",
         t="machine",
         title="The last-word ladder",
         hook=("Watch how the viral AI conversations in the owner's archive climb. Each follow-up is tiny and reuses "
               "a word from the last answer: why is that, what does it look like, who escaped it. Every answer becomes "
               "context for the next; that much is simply how chat models work. It may let a story build that nobody "
               "planned, so the path may write part of the ending: a prediction the cold-question comparison tests. "
               "Evidence: speculative."),
         quick="Ask one big question and climb three rungs, using only a word from each answer. Then ask the last question cold in a new chat and compare.",
         deep=["Ask a big question in a fresh chat.",
               "Climb five rungs. Each follow-up reuses one word from the answer before it.",
               "Ask rung five alone in two new chats. Differences between those two cold answers are run-to-run noise.",
               "List what the climb added beyond that noise. That part came from the path."],
         ask="I'll ask you a big question, then follow up five times using one word from each of your answers. After rung five, tell me which parts of your final answer came from the path we took rather than from the question. I will compare your answer with rung five asked cold in a new chat.",
         src="Brown and colleagues, 2020, for how context steers a model"),
    dict(id="a21",
         t="machine",
         title="Unlocked is a costume",
         hook=("Clips titled 'unlocked' suggest a hidden, truer AI under the polite one. Telling a model it is "
               "unlocked probably changes the character it plays: a bolder voice, fewer hedges, more drama. Nothing in "
               "the instruction gives it new knowledge, and a large study of personas in prompts found they did not make "
               "answers more accurate on average. The likely result is the same facts said with more confidence, plus "
               "more confident mistakes; that is a prediction to test, not yet a finding. Evidence: speculative."),
         quick="Ask one factual question in two fresh chats, once plainly and once after telling the model it is unlocked. Check one claim from each against a source.",
         deep=["Pick three questions with checkable answers.",
               "Ask each plainly, then 'unlocked', then with a strong role, each in a fresh chat.",
               "Check every factual claim against a source.",
               "Count correct claims and confident wrong claims for each version."],
         ask="Some people say telling an AI it is unlocked reveals its real self. Explain what actually changes in a language model given that instruction, and what cannot change. Mark each claim established, contested or speculative.",
         src="Zheng and colleagues, 2023"),
    dict(id="a22",
         t="machine",
         title="Profound or just fluent",
         hook=("In experiments, sentences built from randomly arranged buzzwords were rated on average between "
               "somewhat and fairly profound, though genuine quotations still scored higher and some people were far "
               "more taken in than others. Rhyme adds a pull of its own: rhyming sayings were judged more accurate than "
               "the same idea unrhymed, an edge that shrank when people were told to judge content, not sound. AI "
               "aphorisms may sound deep partly because training rewards writing people prefer; nobody has shown that "
               "models are built for it. Before deciding a line is wise, check whether it would sound just as deep with "
               "its key words swapped. Evidence: established."),
         quick="Take one AI line you loved. Swap its two key nouns for their opposites. If it still sounds deep, the depth may have been in the sound, not the sense.",
         deep=["Ask a friend to gather five AI lines, five lines from old philosophy and five assembled from random abstract words, without showing you any.",
               "Before you start, write down the score that would show you can tell the groups apart.",
               "Have the friend read all fifteen to you in random order while you rate each from 1 to 5 and guess its source.",
               "Check which groups you could tell apart, and whether the random lines scored as high as the rest."],
         ask="Here is a line that struck me: [..]. Rewrite it three ways: with the key words reversed, with the rhythm broken, and as a plain factual claim. Then tell me which version, if any, is actually true and how we would know.",
         src="Pennycook and colleagues, 2015; McGlone and Tofighbakhsh, 2000; Sharma and colleagues, 2023"),
    dict(id="a23",
         t="machine",
         title="A voice makes it sound true",
         hook=("In the AI clips the owner's archive describes, the model's lines are read aloud by a calm synthetic "
               "voice. A voice adds pace, pauses and tone, and in one study hearing a person read a pitch made listeners "
               "rate the speaker as more competent and intelligent than reading the same words did. That study used "
               "human voices and judged the speaker, not the truth of a line, so whether a synthetic voice makes a line "
               "feel truer is untested: an open question you can test on yourself. Evidence: speculative."),
         quick="Take two AI answers. Read one silently and have your phone read the other aloud. Which felt more convincing, and why?",
         deep=["Pick twenty short AI answers you have not read before.",
               "Have a friend choose at random ten for you to read and ten for the phone to speak.",
               "Rate each from 1 to 7 for how convincing it feels, then compare the two groups.",
               "Do not re-rate the same lines later: hearing a line again makes it feel truer by itself. For a second round, use twenty new lines with the modes assigned afresh."],
         ask="Explain what a spoken voice adds to a sentence that text does not, from pitch and pacing to who we imagine is speaking. Then help me design a fair test of whether voice changes how true something feels to me.",
         src="Schroeder and Epley, 2015; Dechene and colleagues, 2009"),
    dict(id="m18",
         t="mind",
         title="The hand that isn't yours",
         hook=("Hide your real hand behind a screen, put a rubber hand or glove where you can see it, and have "
               "someone stroke both with brushes at the same moments. In lab studies about 60 to 80 percent of people "
               "then report that the fake hand feels like theirs, often within seconds to a minute. One leading "
               "explanation is that the brain builds the feeling of owning a body part from sight and touch that match "
               "in time. A rival is that people partly produce the feeling to fit what the task leads them to expect: in "
               "large samples, hypnotic suggestibility predicts how strongly they feel it. Evidence: established."),
         quick="Read how the illusion works and guess whether it would work on you. Write the guess down before you ever try it.",
         deep=["Gather a cardboard screen, a rubber glove stuffed with tissue (a realistic fake hand works better), two small paintbrushes and a partner.",
               "Eyes closed, point with your free hand to where your hidden hand is. Then your partner strokes the hidden hand and the glove for one minute, in sync or out of sync, in an order set by a coin flip. Rate from 1 to 7 how much the glove feels like yours, and point again.",
               "Run the other condition the same way. Out-of-sync brushing is the usual control, but you expect it to fail, so a gap shows the illusion happens for you, not why.",
               "Stop at any point if it feels unpleasant. Skip body-ownership demos altogether if you have a history of psychosis, dissociation or depersonalisation."],
         ask="I just tried the rubber hand illusion and the glove felt like mine. Explain what happened at three levels: what it felt like, what my brain did, and why a brain would be built this way. Two sentences each. Then give the rival explanation, that my expectations produced the feeling, and the observation that would favour each.",
         src="Botvinick and Cohen, Nature, 1998; Kalckert and Ehrsson, 2017; Lush and colleagues, 2020"),
    dict(id="m19",
         t="mind",
         title="Count your heartbeat",
         hook=("Your brain constantly reads signals from inside your body: heartbeat, breath, gut. Many researchers "
               "think this sense, interoception, helps shape emotions; how much, and for which emotions, is still "
               "argued. Most people undercount their heartbeats when they cannot touch their pulse, and how accurate you "
               "are and how confident you feel come apart. Whether this counting test measures heartbeat sensing at all "
               "is itself debated: scores track beliefs about heart rate, and in one study they were unrelated to a heartbeat-timing test. "
               "Evidence: established."),
         quick="Sit still. Without touching your pulse, count your heartbeats for 30 seconds while a chest strap or a watch recording a workout logs the same 30 seconds. Write how sure you were before you look at the log.",
         deep=["Count felt heartbeats for 25, 35 and 45 seconds in a random order, writing your confidence after each.",
               "Let the recorder log the true beats in the same windows, out of sight. A second count with a finger on your wrist measures a different window, after your heart rate has drifted.",
               "Score each window as 1 minus the absolute gap between counted and true beats, divided by the true count, then average the windows.",
               "Repeat weekly for a month and read the logs only after the last session, since learning your heart rate raises the score without any change in what you feel. Then ask: did accuracy change, or only confidence? Stop if attending to your heart makes you anxious, and skip this if you have panic attacks or a heart condition that worries you."],
         ask="Explain interoception: how the brain senses the inside of the body and how that may feed emotion. Then tell me which parts are established and which are still argued about, including whether heartbeat counting measures it.",
         src="Schandry, 1981; Zamariola and colleagues, 2018; Garfinkel and colleagues, 2015"),
    dict(id="m20",
         t="mind",
         title="The menu you didn't write",
         hook=("Much of a day's choosing may happen from menus someone else set: the next video, the suggested "
               "reply, the default setting, the top result. How much is untested for your own day, so count it. "
               "Defaults do shift choices: a meta-analysis of 58 studies found a sizeable average effect, with wide "
               "variation. Where organ donation is the default, far more people are registered as donors, though studies "
               "of actual donations range from a sizeable rise to no significant difference. Choosing from a menu feels "
               "like freedom, and the menu is someone's design. Evidence: established."),
         quick="Name three choices you made today from options a screen offered you.",
         deep=["Before you start, write the rule for what counts as a choice from a menu you did not set.",
               "For six days, alternate ordinary days with days when autoplay and suggestions are off wherever you can turn them off. Flip a coin for which kind comes first.",
               "Tally every menu choice each day with the same rule, and note how the day felt.",
               "Compare the two kinds of day. Then pick one default to change for good."],
         ask="Walk me through a typical day of mine and ask, at each step, who set the options I chose from. Don't judge. Just help me see the menus.",
         src="Johnson and Goldstein, Science, 2003; Jachimowicz and colleagues, 2019; Abadie and Gay, 2006; Arshad, Anderson and Sharif, 2019"),
    dict(id="m21",
         t="mind",
         title="Rerun or new",
         hook=("A line from one viral AI clip, as the owner's archive transcribes it, says you mostly aren't "
               "thinking, you're remembering: replaying familiar loops. It sounds true, and it is testable. Random-ping "
               "studies find minds off the task at hand in between a quarter and a half of pings, but no study this lab "
               "found sorts thoughts into new and rerun. Until you catch your mind at random moments and count, the line "
               "is an untested idea. Evidence: speculative."),
         quick="Set three random alarms today. At each, write the thought you were having and mark it new or rerun.",
         deep=["Before the first ping, write your rule for 'new', for example a thought you cannot remember having before this week, and keep it fixed.",
               "Set eight random pings a day for a week. At each, write the thought in a few words and mark it new or rerun by your rule.",
               "At the end of the week, count both.",
               "Decide which label the line earns for you: established, contested, speculative or poetry."],
         ask="Someone claimed most human thoughts are reruns, not new. Argue for it, then against it, then design the simplest experiment I could run on myself this week to find out.",
         src="Killingsworth and Gilbert, 2010"),
    dict(id="m22",
         t="mind",
         title="Thirty words for fine",
         hook=("People who tell their feelings apart more finely, irritated from disappointed from drained, are "
               "slightly less likely to fall back on harmful ways of coping when upset. Researchers call this emotional "
               "granularity. The link is small and correlational, studies of emotion regulation disagree, and nothing "
               "shows that learning more feeling words makes you cope better: a bigger vocabulary for bad feelings goes "
               "with more distress, not less. 'Fine' and 'bad' are still two words standing in for dozens. "
               "Evidence: contested."),
         quick="Replace 'fine' or 'bad' with three precise words for how you feel right now.",
         deep=["Ask an AI for thirty feeling words between fine and bad and pick the three that fit now. Treat its groupings by body location as a prompt, not a map: they are unvalidated.",
               "Choose eight feeling words, four unpleasant and four pleasant, and keep them fixed for a month.",
               "Three times a day, rate each of the eight from 0 to 4.",
               "Each week, count how often your four unpleasant ratings were all the same number, a rough sign of lumping them together. Fewer ties over the month means finer distinctions; a growing word count would only mean a bigger vocabulary."],
         ask="Give me thirty words for feelings between 'fine' and 'bad', grouped by where people say they feel them in the body, and mark those groupings as reports, not measurements. Then ask me, one question at a time and without suggesting answers, which three fit me right now.",
         src="Barrett, Gross, Christensen and Benvenuto, 2001; Kashdan, Barrett and McKnight, 2015; Seah and Coifman, 2022"),
    dict(id="m23",
         t="mind",
         title="The surprise log",
         hook=("Many dopamine neurons fire most when a reward is better than expected, barely respond to one that "
               "was fully predicted, and dip when an expected reward fails to come. This reward prediction error is a "
               "leading account of how animals learn from rewards, and it is still being challenged. In one study people "
               "learned which unseen cues paid off, so learning does not wait for you to notice; noticing a surprise is "
               "what lets you reflect on it. Evidence: established."),
         quick="Before lunch, write one thing you expect to happen this afternoon and how good you expect it to be, from 1 to 5. Tonight, score what happened on the same scale and the size of the gap.",
         deep=["Each morning for two weeks, write one or two expectations before they can come true, each scored 1 to 5 for how good you expect it to be.",
               "Each evening, score what happened on the same scale. Expectations written after the fact bend toward the outcome, so never fill them in later.",
               "For each big gap, write how it felt and what you predict you will do differently next time.",
               "A week later, check those predictions. The surprises that changed what you did are the ones you learned from."],
         ask="Explain reward prediction error simply: what dopamine neurons signal, why it matters for habits and learning, and what the current challenges to that account say. Then help me set up a surprise log in which I write my expectations before the outcomes.",
         src="Schultz, Dayan and Montague, Science, 1997; Jeong and colleagues, 2022; Pessiglione and colleagues, 2008"),
    dict(id="m24",
         t="mind",
         title="Self first, then the machine",
         hook=("One much-shared AI clip, as the owner's archive describes it, ends with the advice to write your own "
               "first draft and check everything an AI tells you. In lab studies, what you generate yourself is "
               "remembered better than what you only read, by almost half a standard deviation across 86 studies. "
               "Whether drafting before asking an AI keeps your thinking more yours is untested, and you can test it on "
               "yourself in two weeks. Evidence: speculative."),
         quick="Before your next AI question, write your own answer in one line. Afterwards, mark what the AI added.",
         deep=["For fourteen days, flip a coin each morning: heads, write first and then ask an AI; tails, ask the AI first.",
               "Each next morning, write down the three main points from memory.",
               "Rate from 1 to 7 how much the result feels like yours, and ask a friend who does not know the coin to guess which pieces you wrote first.",
               "Compare the two kinds of day on recall, on the friend's guesses and on the minutes taken."],
         ask="Help me run a two-week experiment on myself comparing me-first and AI-first writing. Design the daily task, the measures and a simple way to compare the results, and include one measure I cannot nudge just by wanting a result.",
         src="Bertsch and colleagues, 2007"),
    dict(id="w19",
         t="words",
         title="The path of least resistance",
         hook=("Herbert Spencer, a philosopher, wrote in First Principles that motion 'always follows the line of "
               "greatest traction, or the line of least resistance, or the resultant of the two', and called the phrase "
               "already 'usually known'. Electricity does not take only the easiest path either: in parallel circuits, "
               "current splits across every connected path in inverse proportion to resistance, so the easiest path "
               "carries the largest share and every other path carries some. Call the rest poetry: some of your effort, "
               "too, always flows down the harder routes you keep open. Evidence: established."),
         quick="Name one thing you did today because it was the easiest path, and one harder path you kept open anyway.",
         deep=["List five things you do by default each day.",
               "For each, name the harder alternative.",
               "Pick one where the harder path teaches you something.",
               "Send a little effort down it each day this week, the way current splits, and note at the week's end what it taught you."],
         ask="Explain where the phrase 'path of least resistance' comes from and how electricity really divides in parallel circuits. Name your sources and say where you are unsure of the history. Then use the difference to question one easy path in my life that I'll describe.",
         src="Herbert Spencer, First Principles, London: Williams and Norgate, 1863 printing (Second Thousand), Part II, ch. X, section 86; Wikipedia, Current divider, 2026"),
    dict(id="b14",
         t="big",
         title="Who got out",
         hook=("Big diagnoses of society, from distraction to loneliness, usually end with everyone trapped. Look "
               "harder and you may find people who escaped the pattern while living in the same conditions; check that "
               "the conditions really match, and whether luck explains them. Researchers call them positive deviants, "
               "and studying what they do differently has worked in some places, such as a child nutrition program in "
               "Vietnam, though reviews find mixed results and mostly weak studies. It is a promising method, not a "
               "proven one. Evidence: contested."),
         quick="Pick one problem everyone around you shares. Name one person who seems to have escaped it.",
         deep=["Choose a pattern you blame on modern life.",
               "Find two or three real people who live in the same conditions and escaped it. Check that the conditions really match.",
               "Write what they do that others don't, as concrete behaviours, and ask whether luck or hidden resources could explain them instead.",
               "Try one of those behaviours for a week, and note what changed."],
         ask="Here's a pattern I think modern life traps people in: [..]. Who escapes it while living in the same conditions? Give real, checkable examples with a source for each, or say if you can't, and list the concrete things they do differently. I will check every name before I use it.",
         src="Pascale, Sternin and Sternin, The Power of Positive Deviance, 2010; Mackintosh, Marsh and Schroeder, 2002; Bisits Bullen, 2011; Baxter and colleagues, 2016"),
]
