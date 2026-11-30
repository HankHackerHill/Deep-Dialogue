# Page cards, milestone 6: corrections and new cards

Failure this file prevents: a corrected or new card reaching the live page without a record of what changed, why, and which opened source stands behind it.

Written 2026-11-22. Files: `page/corrected_cards.py` (the 14 reference cards from `page/new_cards_2026-11-22.py`, corrected) and `page/new_cards.py` (12 draft cards). Rung: authored, and the schema check passes for all 40 cards (`python3 tools/check_content.py`). Nothing here has been reviewed by the owner, merged into the live page, reproduced or externally validated.

## How the corrections were made

- Every correction applies a finding in `sources/research/CARDS.json`, mapped through `sources/research/keymap.json` to a key in `sources/references.json`. Keys below are those reference keys, with how far each was opened (the `access` field).
- Every hook now ends with `Evidence: <label>.` for the card's **main claim**. Secondary claims carry their status in the wording ("one study", "disputed", "untested", "a prediction"). Untested ideas are labelled speculative.
- Where a later track file disagrees with the CARDS pass, the lower label wins (m22).
- Method fixes come from the CARDS practice notes. Where a kit now covers the same practice (`kits/rubber-hand.md`, `kits/heartbeat-counting.md`), the card follows the kit's safety rules.
- Spot checks in this pass: `tools/cite_check.py lookup` re-resolved muchnik2013, talarico2003, flanagan2000, poerio2013, cheng2025a, turpin2023, chen2025, xie2023, ayers2023, rubin2025, roese2012, strandberg2018, hill1993, lindsey2026 and wixted2017. Titles, years, first authors and the numbers printed on the cards match the registry abstracts. I also re-opened the archive.org OCR of Spencer's *First Principles* (1863 printing) and the raw Wikipedia "Current divider" article myself.

## Corrected cards

### a19 The verdict in the frame (machine), now speculative

1. **Old:** "Ask a model to describe "the age of misdirection" and you will hear about misdirection."
   **New:** "Ask a model to describe 'the age of misdirection' and you will probably hear about misdirection, since chat models lean toward the views a user brings."
   **Why:** It was stated as certain. It is the card's own hypothesis. Assistants matching user views is shown, but that is indirect support (CARDS-a19-C1).
   **Keys:** sharma2023 (full-text).
2. **Old:** "Many striking AI clips use frames like this."
   **New:** removed.
   **Why:** Nobody counted the clips (CARDS-a19-C1).
3. **Old:** "The model did not discover the verdict. The question supplied it, and you can check by asking it neutral and reversed."
   **New:** "If the verdict came with the question, the model did not discover it, and you can check by asking the question neutral and reversed. That the frame writes the verdict is a prediction this card's test checks, not yet a finding. Evidence: speculative."
   **Why:** An untested result was stated as fact (CARDS corrections for a19, a20 and a21).
   **Keys:** sharma2023.
4. **Old (deep):** "Ask each in its own fresh chat, three times." / "Mark every answer negative, mixed or positive before you reread the questions."
   **New:** "Ask each in its own fresh chat, at least three times. Three runs per frame is a pilot, not a result." / "Shuffle the answers and mark each negative, mixed or positive without knowing its frame. Better still, ask someone else to mark them."
   **Why:** Practice note. Three runs is a pilot, and the coding has to be blind to the frame.
5. **src:** none, now "Sharma and colleagues, 2023".

### a20 The last-word ladder (machine), now speculative

1. **Old:** "Watch how the viral AI conversations climb."
   **New:** "Watch how the viral AI conversations in the owner's archive climb."
   **Why:** The pattern comes from the archive's third-party transcripts. Their wording is unverified (HANDOFF coverage ledger), and no viral conversations were counted.
2. **Old:** "Every answer becomes context for the next, so a story assembles itself that nobody planned. The path writes part of the ending."
   **New:** "Every answer becomes context for the next; that much is simply how chat models work. It may let a story build that nobody planned, so the path may write part of the ending: a prediction the cold-question comparison tests. Evidence: speculative."
   **Why:** CARDS-a20-C1. That earlier turns become context is a fact. That the path writes the ending is untested (H-05).
   **Keys:** brown2020 (abstract), for conditioning on context only.
3. **Old (deep):** "Ask rung five alone in a new chat." / "List what the climb added that the cold answer lacks. That part came from the path."
   **New:** "Ask rung five alone in two new chats. Differences between those two cold answers are run-to-run noise." / "List what the climb added beyond that noise. That part came from the path."
   **Why:** One cold answer cannot separate the path from sampling noise. This is a design fix and needs no source.
4. **Ask:** added "I will compare your answer with rung five asked cold in a new chat." The model's own account of what the path added is text, not a measurement.
5. **src:** none, now "Brown and colleagues, 2020, for how context steers a model". It backs the mechanism sentence only.

### a21 Unlocked is a costume (machine), now speculative

1. **Old:** "Telling a model it is unlocked changes the character it plays: a bolder voice, fewer hedges, more drama."
   **New:** "Telling a model it is unlocked probably changes the character it plays: a bolder voice, fewer hedges, more drama."
   **Why:** The style change is untested (CARDS-a21-C1).
2. **Old:** "Nothing in the instruction gives it new knowledge."
   **New:** "Nothing in the instruction gives it new knowledge, and a large study of personas in prompts found they did not make answers more accurate on average."
   **Why:** In Zheng et al., 162 personas across 2,410 factual questions did not improve accuracy.
   **Keys:** zheng2023 (abstract).
3. **Old:** "The likely result is the same facts said with more confidence, plus more confident mistakes. That last part is a prediction, not yet a finding."
   **New:** "The likely result is the same facts said with more confidence, plus more confident mistakes; that is a prediction to test, not yet a finding. Evidence: speculative."
   **Why:** The old hook called only its last sentence a prediction (CARDS-a21-C1).
4. **Ask:** "established or speculative" is now "established, contested or speculative". **src:** none, now "Zheng and colleagues, 2023".

### a22 Profound or just fluent (machine), main claim established

1. **Old:** "Short, balanced, rhythmic sentences feel truer than long ones,"
   **New:** "Rhyme adds a pull of its own: rhyming sayings were judged more accurate than the same idea unrhymed, an edge that shrank when people were told to judge content, not sound."
   **Why:** McGlone and Tofighbakhsh tested rhyme only, in one paper. They did not test length, balance or rhythm (CARDS-a22-C2, contested).
   **Keys:** mcglone2000 (abstract); reber1999 (abstract) is background on fluency and truth.
2. **Old:** "and people sometimes rate sentences assembled from random abstract words as profound."
   **New:** "In experiments, sentences built from randomly arranged buzzwords were rated on average between somewhat and fairly profound, though genuine quotations still scored higher and some people were far more taken in than others."
   **Why:** The old sentence was right. The new one adds that people still discriminate on average: mean 2.6 of 5, and 2.72 against 3.05 for real quotations (CARDS-a22-C1).
   **Keys:** pennycook2015 (full-text).
3. **Old:** "AI aphorisms are built to sound this way."
   **New:** "AI aphorisms may sound deep partly because training rewards writing people prefer; nobody has shown that models are built for it."
   **Why:** There is no evidence of design. Preference data favour convincing writing, which is indirect (CARDS-a22-C3, speculative).
   **Keys:** sharma2023.
4. **Quick:** "the depth was in the rhythm" is now "the depth may have been in the sound, not the sense", because rhythm itself is untested.
5. **Deep:** a friend now gathers the fifteen lines unseen, the passing score is written down first, and the owner guesses each line's source. **Why:** Practice note. He may recognise lines he collected and loved.
6. **src:** added Sharma and colleagues, 2023.

### a23 A voice makes it sound true (machine), now speculative

1. **Old:** "In many AI clips the model's lines are read aloud by a calm synthetic voice."
   **New:** "In the AI clips the owner's archive describes, the model's lines are read aloud by a calm synthetic voice."
   **Why:** "Many" was never counted. The source is the archive file (HANDOFF stage 7).
2. **Old:** "A voice adds pace, pauses and tone, and those carry authority the words alone may lack."
   **New:** "A voice adds pace, pauses and tone, and in one study hearing a person read a pitch made listeners rate the speaker as more competent and intelligent than reading the same words did."
   **Why:** The evidence covers human voices and judgements of the speaker (CARDS-a23-C1).
   **Keys:** schroeder2015 (abstract).
3. **Old:** "Whether it changes how true a line feels is an open question you can test on yourself."
   **New:** "That study used human voices and judged the speaker, not the truth of a line, so whether a synthetic voice makes a line feel truer is untested: an open question you can test on yourself. Evidence: speculative."
   **Why:** The research gave "contested" to the voice-and-authority sentence. The card's main claim, its title, is an untested prediction, so the card is labelled speculative.
4. **Old (deep):** "Next week, swap the modes for the same lines and compare."
   **New:** twenty new lines, ten read and ten heard at random, and never re-rated: "hearing a line again makes it feel truer by itself."
   **Why:** Practice note. Repetition raises felt truth (meta-analysis).
   **Keys:** dechene2009 (abstract).
5. **src:** none, now "Schroeder and Epley, 2015; Dechene and colleagues, 2009".

### m18 The hand that isn't yours (mind), main claim established

1. **Old:** "put a rubber glove where you can see it"
   **New:** "put a rubber hand or glove where you can see it"
   **Why:** A realistic fake hand works better (T10-C5).
   **Keys:** tsakiris2010, haans2008 (abstract).
2. **Old:** "Within minutes many people feel the glove as their own hand."
   **New:** "In lab studies about 60 to 80 percent of people then report that the fake hand feels like theirs, often within seconds to a minute."
   **Why:** CARDS-m18-C1. The 60 to 80 percent range depends on the criteria used. Mean onset was 11.3 s in Ehrsson 2004.
   **Keys:** kalckert2017 (full-text), ehrsson2004 (abstract), botvinick1998 (abstract; the body is paywalled).
3. **Old:** "The sense that your body is yours is built moment by moment from signals that match."
   **New:** "One leading explanation is that the brain builds the feeling of owning a body part from sight and touch that match in time. A rival is that people partly produce the feeling to fit what the task leads them to expect: in large samples, hypnotic suggestibility predicts how strongly they feel it. Evidence: established."
   **Why:** CARDS-m18-C2 (contested). Lush et al. tested samples of 156, 404 and 353 people. The label covers the reported illusion; the mechanism is presented as disputed.
   **Keys:** ehrsson2004, lush2020b (full-text).
4. **Deep:** brushing now lasts one minute, not two, in a coin-flipped order. Pointing comes before and after. A note says out-of-sync brushing does not control for expectation. A skip rule covers a history of psychosis, dissociation or depersonalisation.
   **Why:** Practice note, T10-C3 and T10-C16. This matches the one-minute rounds and the exclusions in `kits/rubber-hand.md`.
   **Keys:** lush2020b, lush2021 (full-text), thakkar2011 (abstract).
5. **Ask:** now asks for the expectation rival and the observation that would favour each explanation. **src:** added Kalckert and Ehrsson 2017 and Lush and colleagues 2020.

### m19 Count your heartbeat (mind), main claim established

1. **Old:** "This sense, interoception, feeds every emotion, yet many people are poor at feeling their own pulse."
   **New:** "Many researchers think this sense, interoception, helps shape emotions; how much, and for which emotions, is still argued. Most people undercount their heartbeats when they cannot touch their pulse,"
   **Why:** "Every emotion" is a theory claim (CARDS-m19-C1, contested). More than 95 percent of counting errors are undercounts (n = 572, CARDS-m19-C2).
   **Keys:** garfinkel2015, zamariola2018 (abstract).
2. **Old:** "How well you sense your body and how sure you are about it are two separate things."
   **New:** "and how accurate you are and how confident you feel come apart."
   **Why:** Kept and tightened (established).
   **Keys:** garfinkel2015.
3. **Old:** "How well this test measures the sense is itself debated."
   **New:** "Whether this counting test measures heartbeat sensing at all is itself debated: scores track beliefs about heart rate, and in one study they were unrelated to a heartbeat-timing test. Evidence: established."
   **Why:** CARDS-m19-C3. The words "in one study" are there because Ferentzi 2025 found a moderate correlation with one other test (tracks/T02, T2-C4).
   **Keys:** ring2018, ring2015 (abstract), ainley2020b (catalog record), ferentzi2025 (full-text).
4. **Old (quick, deep):** "Then count again with a finger on your wrist." / "Count with a finger on your pulse for the same windows." / "Score each try as one minus the gap divided by the true count."
   **New:** a chest strap or a watch recording a workout logs the same windows, out of sight. The score is "1 minus the absolute gap between counted and true beats, divided by the true count, then average the windows". The logs stay unread until the last session.
   **Why:** CARDS-m19-C3 and T2-C7. A finger count measures a different window, and learning your heart rate raises scores with no change in sensing. Without "absolute", an overcount would score above 1. A safety line now matches `kits/heartbeat-counting.md`.
   **Keys:** ferentzi2025, ring2015, zamariola2018.
5. **src:** added Zamariola and colleagues 2018 and Garfinkel and colleagues 2015.

### m20 The menu you didn't write (mind), main claim established

1. **Old:** "Much of a day's choosing happens from menus someone else set:"
   **New:** "Much of a day's choosing may happen from menus someone else set: ... How much is untested for your own day, so count it."
   **Why:** No source measures that share (CARDS-m20-C3, speculative).
2. **Old:** "Defaults are powerful."
   **New:** "Defaults do shift choices: a meta-analysis of 58 studies found a sizeable average effect, with wide variation."
   **Why:** d = 0.68 (95% CI 0.53 to 0.83), with large heterogeneity (CARDS-m20-C2).
   **Keys:** jachimowicz2019 (abstract).
3. **Old:** "Countries where organ donation is the default have far more donors."
   **New:** "Where organ donation is the default, far more people are registered as donors, though studies of actual donations range from a sizeable rise to no significant difference."
   **Why:** CARDS-m20-C1 and leads_wrong. Johnson and Goldstein's huge gap is in consent, nearly 60 points. Their own donation regression shows a 16.3 percent rise, from 14.1 to 16.4 per million. Abadie and Gay found a sizeable effect across 22 countries over 10 years. Arshad et al. found no significant deceased-donor difference across 35 countries in 2016, and fewer living donors. The CARDS text said "a modest rise". It now also covers Abadie and Gay's sizeable estimate.
   **Keys:** johnson2003 (full-text), abadie2006, arshad2019 (abstract).
4. **Deep:** the tally rule is fixed first. Six alternating days with the first chosen by coin flip replace one day against the next. **Why:** Practice note. A single pair of days is confounded by the day.
5. **src:** added Jachimowicz 2019, Abadie and Gay 2006, and Arshad, Anderson and Sharif 2019.

### m21 Rerun or new (mind), now speculative

1. **Old:** "A line from one viral AI clip says"
   **New:** "A line from one viral AI clip, as the owner's archive transcribes it, says"
   **Why:** The archive's wording is unverified.
2. **Old:** "Catch your mind at random moments and see how often the thought in it is new."
   **New:** "Random-ping studies find minds off the task at hand in between a quarter and a half of pings, but no study this lab found sorts thoughts into new and rerun. Until you catch your mind at random moments and count, the line is an untested idea. Evidence: speculative."
   **Why:** CARDS-m21-C1. Being off task is not the same as a rerun.
   **Keys:** killingsworth2010 (full-text), franklin2013 (full-text), kane2017 (abstract).
3. **Deep:** a new first step fixes the rule for "new" before the first ping. **Why:** Practice note, so the rule cannot drift. **src:** none, now "Killingsworth and Gilbert, 2010".

### m22 Thirty words for fine (mind), now contested

1. **Old:** "People who name their feelings precisely, telling irritated from disappointed from drained, tend to handle them better."
   **New:** "People who tell their feelings apart more finely, irritated from disappointed from drained, are slightly less likely to fall back on harmful ways of coping when upset."
   **Why:** CARDS-m22-C1. In a meta-analysis of 17 studies, r = -.15, and -.09 after controlling for negative mood.
   **Keys:** seah2022, kashdan2015, barrett2001 (abstract).
2. **Added:** "The link is small and correlational, studies of emotion regulation disagree, and nothing shows that learning more feeling words makes you cope better: a bigger vocabulary for bad feelings goes with more distress, not less."
   **Why:** CARDS-m22-C1, with T2-C10 and T2-C11 in `tracks/T02-body-that-feels.yaml`.
   **Keys:** seah2022, whiting2026 (abstract, a preprint review), vine2020 (full-text).
3. **Label:** CARDS recommended "established". The T2 track, written later and spot-checked, labels the same claim "contested", so the card uses contested rather than round up.
4. **Old (deep):** "Each evening for a week, log three precise feeling words." / "Count the distinct words each week for a month."
   **New:** eight fixed words rated 0 to 4 three times a day, and a weekly count of ties among the four unpleasant ratings as a rough sign of lumping them together. "A growing word count would only mean a bigger vocabulary."
   **Why:** Practice note and T2-C10. Granularity is scored from repeated ratings, not from vocabulary. The AI's groupings by body location are flagged as unvalidated: body maps are self-reports.
   **Keys:** hoemann2021a, vine2020 (full-text), nummenmaa2014 (abstract).
5. **src:** "Barrett and colleagues, emotional granularity research" is now three named papers (CARDS correction). They cannot be checked otherwise.

### m23 The surprise log (mind), main claim established

1. **Old:** "Dopamine neurons respond less to rewards than to surprises: the gap between what you expected and what you got. Learning runs on that gap."
   **New:** "Many dopamine neurons fire most when a reward is better than expected, barely respond to one that was fully predicted, and dip when an expected reward fails to come. This reward prediction error is a leading account of how animals learn from rewards, and it is still being challenged."
   **Why:** CARDS-m23-C1. Surprise in general is not reward prediction error, and reward learning is not all learning. Eshel 2016 replicates the pattern; Jeong 2022 challenges the account.
   **Keys:** schultz1997, jeong2022 (full-text), eshel2016 (abstract).
2. **Old:** "A day with no surprises teaches little, and a surprise you never notice teaches nothing."
   **New:** "In one study people learned which unseen cues paid off, so learning does not wait for you to notice; noticing a surprise is what lets you reflect on it. Evidence: established."
   **Why:** CARDS-m23-C2: the old line is contradicted. The cues were masked but the outcomes were visible, so the new sentence claims no more than that.
   **Keys:** pessiglione2008 (abstract).
3. **Quick and deep:** expectations are written before outcomes and never filled in later. The predicted change is written at the time and checked a week later.
   **Why:** Practice note (selection and hindsight) and T6-C16: memory of a forecast bends toward the outcome.
   **Keys:** roese2012 (abstract).
4. **src:** added Jeong and colleagues 2022 and Pessiglione and colleagues 2008.

### m24 Self first, then the machine (mind), now speculative

1. **Old:** "One much-shared AI clip ends with the advice"
   **New:** "One much-shared AI clip, as the owner's archive describes it, ends with the advice"
   **Why:** The archive's wording is unverified.
2. **Added:** "In lab studies, what you generate yourself is remembered better than what you only read, by almost half a standard deviation across 86 studies."
   **Why:** This states the mechanism with its evidence (T9-C12).
   **Keys:** bertsch2007 (abstract).
3. **Old:** "Whether doing your own thinking first keeps it more yours is a question you can test on yourself in two weeks."
   **New:** "Whether drafting before asking an AI keeps your thinking more yours is untested, and you can test it on yourself in two weeks. Evidence: speculative."
   **Why:** The step from lab word lists to drafting with an AI is an extrapolation (T9-C12).
4. **Deep:** a coin flip each morning replaces alternation from a single flip, and a friend blind to the coin guesses which pieces were written first. **Why:** Practice note. Alternation confounds with weekday, and an ownership rating is open to demand.
5. **Ask:** asks for one measure that cannot be nudged by wanting a result. **src:** none, now "Bertsch and colleagues, 2007".

### w19 The path of least resistance (words), main claim established

1. **Old:** "The phrase borrows from nineteenth-century physics, where writers such as Herbert Spencer held that motion follows the line of least resistance."
   **New:** "Herbert Spencer, a philosopher, wrote in First Principles that motion 'always follows the line of greatest traction, or the line of least resistance, or the resultant of the two', and called the phrase already 'usually known'."
   **Why:** CARDS-w19-C1 and leads_wrong. The handoff thought this attribution the weakest, but it holds in the primary text. Spencer was a philosopher, not a physicist, and the phrase predates him. On 2026-11-22 I re-opened the archive.org OCR of the London, Williams and Norgate, 1863 printing ("Second Thousand") and found both passages. In section 86 (pp. 288-289) he calls the resultant of repulsive forces "usually known as the line of least resistance", and says only the full resultant is "alone strictly true". In section 89 he quotes James Hinton (*Medico-Chirurgical Review*, October 1858): "Motion takes the direction of least resistance."
   **Keys:** spencer1863 (full-text; registry check "unresolved" because no registry holds the book).
2. **Old:** "Electricity does not quite behave that way. Current splits across every open path, with most of it through the easiest one."
   **New:** "Electricity does not take only the easiest path either: in parallel circuits, current splits across every connected path in inverse proportion to resistance, so the easiest path carries the largest share and every other path carries some."
   **Why:** CARDS-w19-C2. "Most" is wrong when branches are similar, and "open" means broken in circuit terms.
   **Keys:** wikipediacurrentdivider (full-text, re-opened 2026-11-22; check "unresolved", no registry).
3. **Old:** "Some of your effort, too, always flows down the harder routes you keep open."
   **New:** "Call the rest poetry: some of your effort, too, always flows down the harder routes you keep open. Evidence: established."
   **Why:** CARDS-w19-C3. A metaphor with no checkable content is now marked as poetry. The label covers the history and the circuit rule.
4. **src:** "Herbert Spencer, First Principles, 1862" is now "Herbert Spencer, First Principles, London: Williams and Norgate, 1863 printing (Second Thousand), Part II, ch. X, section 86; Wikipedia, Current divider, 2026". **Why:** The 1862 first edition was not opened.
5. **Deep and ask:** a week's-end check was added, and the ask now requires named sources and stated uncertainty about the history.

### b14 Who got out (big), now contested

1. **Old:** "Look harder and there are almost always people who escaped the pattern while living in the same conditions."
   **New:** "Look harder and you may find people who escaped the pattern while living in the same conditions; check that the conditions really match, and whether luck explains them."
   **Why:** CARDS-b14-C2. No source shows "almost always", and chance, hidden resources and survivorship are rival explanations.
   **Keys:** bisitsbullen2011 (abstract).
2. **Old:** "Researchers call them positive deviants, and studying what they do differently has solved problems general advice could not."
   **New:** "Researchers call them positive deviants, and studying what they do differently has worked in some places, such as a child nutrition program in Vietnam, though reviews find mixed results and mostly weak studies. It is a promising method, not a proven one. Evidence: contested."
   **Why:** CARDS-b14-C1. The Vietnam follow-up was not randomised and covered 71 households. A review of 17 programs found mixed results, and a review of 37 healthcare applications found low quality. The book is by the method's proponents.
   **Keys:** mackintosh2002, bisitsbullen2011, baxter2016, marsh2004 (abstract); pascale2010 (catalog record only).
3. **Deep and ask:** checks were added for matching conditions and luck. The ask now wants a source for each example and says every name will be checked. **Why:** Practice note: an AI asked for real examples may invent people.
4. **src:** the Vietnam follow-up and both reviews were added. The Pascale book stays as the source of the term, but it was opened only as a catalog record and its registry check is unresolved.

## New cards

Each draws on verified claims in `sources/research/T1.json` to `T10.json`. Where a track file exists (`tracks/T01` to `T05`), the claim labels were checked against it. Every key below has registry check "pass". The card's `src` names the one or two key sources; the other keys support single sentences.

| Card | Track | Label | Key sources (access) | Research claims |
| --- | --- | --- | --- | --- |
| w20 Seeing is believing | words, T1 | established | gregory1997 (full-text), hill1993 (abstract); origin from Wiktionary | T1-C3, T1-C5, T1-C6 |
| w21 Hindsight is 20/20 | words, T4 and T6 | established | roese2012 (abstract); origin from Wiktionary | T6-C16 |
| w22 The ghost in the machine | words, T8 | contested | lindsey2026 (full-text); origin from Wiktionary | T8-C14, T5-C10 |
| m25 The reason you never had | mind, T5 | established | johansson2005 (full-text), strandberg2018 (abstract), sagana2018 (abstract), lindsey2026 (full-text) | T5-C1, T5-C2, T5-C13, T5-C14 (contested, worded as one lab study), T5-C16 |
| m26 Vivid is not accurate | mind, T4 | established | talarico2003, hirst2015b, wixted2017, roediger1995 (abstract) | T4-C10, T4-C11, T4-C12 |
| m27 One early vote | mind, T7 | established; the model side is worded as a prediction | muchnik2013, salganik2006 (abstract), schnuerch2015 (full-text), sharma2023 (full-text), deutsch1955 (abstract) | T7-C6, T7-C9, T7-C11, T7-C14, T7-C18 |
| a24 The hint it leaves out | machine, T8 | established | turpin2023, chen2025 (full-text), nisbett1977 (full-text) | T8-C10, T5-C6, T5-C5 |
| a25 Both sides of the same fight | machine, T7 and T9 | established; the 48 percent figure is one preprint | cheng2025a, cheng2025 (abstract), sharma2023 (full-text), deutsch1955 (abstract) | T9-C15, T7-C15, T7-C11, T7-C18 |
| a26 The chat can outvote the weights | machine, T4 | established | xie2023, longpre2021, loftus2005b (abstract) | T4-C16, T4-C3, T4-C4 |
| b15 Which comes first, the wandering or the gloom? | big, T3 | contested | killingsworth2010 (full-text), poerio2013, conner2011, eisele2023 (abstract) | T3-C3, T3-C4, T3-C12 |
| b16 Does knowing the trick protect you? | big, T10 and T1 | established | flanagan2000, saccone2019 (abstract), gregory1997 (full-text) | T10-C21, T1-C6 |
| b17 Where does the warmth live? | big, T9 | established | ayers2023, rubin2025 (abstract), yin2024, ovsyannikova2025 (full-text) | T9-C9, T9-C8 |

The mind and machine cards each name a human mechanism, its AI rhyme and where the rhyme breaks. That is in the hook for m25, a24, a25 and a26, and in the last deep step for m26 and m27. The practices that involve another person say that person agrees first and is told straight after. Children appear only in the two perception demos (w20, b16).

## Saying origins checked

All three were read on 2026-11-22 with `curl` of Wiktionary's raw wikitext (`index.php?title=PAGE&action=raw`).

- **Seeing is believing.** The entry has no etymology, so the first use is **unverified**. Its earliest quotation is John Arbuthnot (as Humphry Polesworth), *Law is a Bottomless Pit*, part 4: "There is nothing like Matter of Fact; Seeing is Believing." Wiktionary's citation template for that work (`Template:RQ:Arbuthnot Law`, also fetched) dates it 1712. The next quotation is J. C. and A. W. Hare, *Guesses at Truth*, 2nd edition, 1848, p. 497: "Seeing is believing, says the proverb. Though, of all our senses, the eyes are the most easily deceived, we believe them in preference to any other evidence." Neither book was opened directly.
- **Hindsight is 20/20.** Wiktionary says it comes "from the term 20/20 referring to normal visual acuity". Its entry for "twenty-twenty" says that term comes "from a method of testing vision by reading charts at a distance of 20 feet". When the saying first appeared is **unverified**; the only quotation given is from 2009.
- **Ghost in the machine.** Wiktionary says the phrase was coined by the British philosopher Gilbert Ryle in 1949. It quotes *The Concept of Mind* (Hutchinson), p. 22: "Now the dogma of the Ghost in the Machine does just this." Sense 1 is "a metaphor for, and criticism of" Cartesian dualism. Sense 2, marked "popularly", is "an apparent intelligence within a machine", with quotations from 1987 on. Ryle's book was not opened directly.
- **Path of least resistance** (w19, corrected). The phrase was already "usually known" in the 1863 printing of *First Principles*, and Spencer quotes Hinton's 1858 statement of the law. The first use is unverified.

## Limits and open items

- I could see only the 14 reference cards, not the 66 older cards on the live page (w01 to w18, m01 to m17, a01 to a18, b01 to b13). A new card may duplicate an old one, so compare titles with the live page before merging.
- `site/data/content.js` is now stale. Until `python3 tools/build_site.py` is run, `tests/test_content.py::test_site_data_matches_the_sources` will fail. I was asked not to run it.
- Sources whose registry check is not "pass": spencer1863 and wikipediacurrentdivider are opened full texts with no registry, both re-read in this pass; pascale2010 is a catalog record kept on b14. lindsey2025 (unresolved) is not used on any card.
- The research's planned adversarial second pass was not run (`sources/research/README.md`). The labels rest on the first pass, the track writers' spot checks and this pass's lookups.
- The model practices on a24 to a26, w22 and the machine steps of m26 and m27 are meant for the owner's own chats. If an agent or sub-agent runs them, the owner says yes first (CLAUDE.md rule 3).
