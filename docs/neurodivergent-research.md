# Designing for ADHD, autism and related learning differences: research notes

These notes record what was researched, what it implies for AnyPage, and how confident we can be. They are **not clinical advice**, and AnyPage is a prototype that has **not been tested with ADHD or autistic students**. The most important next step is to co-design and test with them, their families and teachers (ideally with a special-education teacher or occupational therapist).

## Source quality

| Strength | Sources |
|---|---|
| Authoritative | [NIMH on ADHD](https://www.nimh.nih.gov/health/topics/attention-deficit-hyperactivity-disorder-adhd), [CDC on ADHD signs](https://www.cdc.gov/adhd/signs-symptoms/index.html), [W3C: Making Content Usable for People with Cognitive and Learning Disabilities (COGA)](https://www.w3.org/TR/coga-usable/) and its [design patterns](https://www.w3.org/TR/coga-usable/design_guide.html), [NHS Leicestershire Partnership: meltdowns and shutdowns](https://www.leicspart.nhs.uk/autism-space/health-and-lifestyle/meltdowns-and-shutdowns/), [Autism Awareness Australia: support strategies](https://autism.org.au/about-autism/autism-support-strategies/) |
| Peer-reviewed (read as search summaries only; full text blocked) | [Marx et al. 2021, ADHD and small-immediate vs larger-delayed rewards](https://journals.sagepub.com/doi/10.1177/1087054718772138); [Feedback timing and learning in ADHD](https://www.nature.com/articles/s41598-018-33551-3); [Review of visual schedules and on-task behaviour in autism](https://www.tandfonline.com/doi/full/10.1080/20473869.2024.2402124) |
| Autistic-led / community | [Stimpunks: processing time](https://stimpunks.org/glossary/processing-time/), [SPARK: special interests](https://sparkforautism.org/discover_article/special-interests-in-autism/), [Becoming neurodiversity affirming (listening to autistic people)](https://endseclusion.org/2024/09/16/becoming-neurodiversity-affirming-listening-to-autistic-people-to-inform-our-approaches-with-neurodivergent-students-in-schools/) |
| Practitioner blogs (treat as ideas, not proof) | Articles on time blindness, chunking and self-monitoring cards |

## What the issue is, in plain terms

**ADHD** is characterised by inattention, hyperactivity and impulsivity (NIMH, CDC). In learning, the biggest practical effects are **executive-function** differences: holding instructions in working memory, **starting** a task, planning, and sensing how much time has passed. Many students also find **waiting** unpleasant (delay aversion), and respond better to **immediate** feedback than to promised future rewards.

**Autism** involves differences in communication and in sensory processing, and a strong need for **predictability**. Autistic students often take in more sensory input than others filter out, may need **more processing time**, and may read language **literally**. Special interests are widely described by autistic people as a strength and a way to regulate stress.

**They co-occur often.** Estimates put ADHD in roughly 20-70% of autistic people, and anxiety is very common in both groups (Duke Autism Center summary). So one student may need ADHD-style structure and autism-style predictability and calm at once. Settings must therefore be **independent switches**, not one "mode".

## What overwhelms them (and what the sources say about it)

1. **A big task with no obvious first step.** Task initiation is a core ADHD difficulty. Checklists and small steps help.
2. **Having to remember things.** Working-memory load is high; the fix is to move memory out of the head and onto the screen (COGA: "ensure processes don't rely on memory", show completed, current and pending steps).
3. **Losing their place after an interruption.** COGA: progress indicators, reminders, "avoid data loss and timeouts".
4. **Surprises and unpredictability.** Unexpected changes are a main trigger of autistic overload (NHS, Autism Awareness Australia). Visual schedules are described as an evidence-based support for predictability.
5. **Sensory load.** Flashing, animation, sudden sound, bright screens. Allow animation, sound and vibration to be switched off; avoid auto-playing media.
6. **Figurative or implied language.** Idioms, sarcasm and metaphors cause confusion. COGA: use literal language and explain implied meaning.
7. **Pressure to respond fast.** Autistic and ADHD students may need extra processing time; repeated prompts restart the clock (Stimpunks). Nothing should time out or demand an instant answer.
8. **Waiting and delayed feedback (ADHD).** Feedback should be quick, but see "Tensions" below.
9. **Accumulated stress, not one event.** A "minor" thing is often the last straw (NHS). So the escape hatch has to be always available and must not add demands.
10. **Being asked questions or given instructions while overloaded.** Sources on meltdowns and shutdowns say to avoid this and reduce demands, allow recovery time, and give a quiet, sensory-reduced space.

## Tensions we have to design around (not hide)

- **Visible time helps ADHD "time blindness", but countdowns can cause anxiety**, especially for autistic and anxious students. So time display is a choice: ticking numbers, a quiet bar, or hidden. The default is a quiet bar; the Autism profile hides it.
- **Immediate feedback helps ADHD, but points, streaks and rewards are criticised by autistic self-advocates** as compliance-based and pressuring. So feedback is **factual and neutral** ("Step 3 done. 6 to go."). There are no scores, streaks, leaderboards or loss.
- **Structure helps, but too many options is itself overwhelming.** Tools are hidden by default and the home screen stays simple.
- **Special interests**: used as a learning bridge the student chooses, never as a reward for compliance.

## Design principles adopted

1. Never time out, never rush, never punish.
2. Show where you are, what is done and what is next. No surprises.
3. One thing at a time; everything else can be hidden.
4. Literal, plain language; explain anything figurative.
5. The student controls sensory input and pace.
6. An escape hatch that makes no demands.
7. Strengths-based: interests are a bridge. Neutral feedback, no rewards.
8. Everything is a separate switch, because needs overlap and differ.

## How this maps to features

| Evidence / need | Feature | Status |
|---|---|---|
| Task initiation; small first step | **Start small**: "just one step / two minutes / all of it", then a no-pressure check-in | Built |
| Losing place; working memory | **Resume where you left off** with a welcome-back note | Built |
| Predictability; visual schedules | Visual schedule, "Next:" preview, time estimate | Built earlier |
| Predictability at transitions | **"What to expect"** card before the quiz; quiz preview on the finish screen | Built |
| Literal language | **Figurative-language helper**: idioms and metaphors underlined with a plain meaning | Built |
| Special interests as a strength | **Explain with my interest** (student-chosen, accurate comparisons) | Built |
| Immediate feedback without rewards | Neutral status line, no streaks or points | Built |
| Time blindness vs timer anxiety | **Sprint display**: bar, numbers or hidden | Built |
| Hyperactivity | Movement ideas on breaks | Built |
| External self-monitoring | **Quick check** card at the end | Built |
| Pressure to answer | **Skip for now** on quiz questions, with no penalty; results are stated as facts ("3 of 5 right on the first try. You skipped 2 for later.") | Built |
| Waiting is aversive (ADHD) and unknowns are stressful (autism) | The AI wait screen explains what is happening, says plainly when it is taking longer, and has a **Stop and go back** button | Built |
| Meltdown/shutdown guidance | **"Too much?" starts with a quiet screen** that asks nothing, then offers options | Built |
| Sensory sensitivity | Calm mode, sounds/vibration switches, **screen dimming** | Built |
| Overlap of conditions | Independent switches; profiles are only presets | Built |

## Round 2: anxiety, low energy, motor control and speaking up

Added after asking "what else would help students with ADHD, autism and other conditions?". Sources:

| Evidence | Source | Strength |
|---|---|---|
| About half of autistic people have alexithymia, difficulty identifying and describing their own feelings (49.9% vs 4.9% in comparison groups) | [Kinnaird, Stewart & Tchanturia 2019, European Psychiatry 55:80-89](https://pmc.ncbi.nlm.nih.gov/articles/PMC6331035/) | Peer-reviewed meta-analysis |
| Emotion dysregulation is common in ADHD and rises with ADHD symptoms | [Shaw, Stringaris, Nigg & Leibenluft 2014, Am J Psychiatry 171(3)](https://pubmed.ncbi.nlm.nih.gov/24480998/) | Peer-reviewed review |
| Postponing worry to a set later time reduces daily worry | [Borkovec et al. 1983, Behaviour Research and Therapy 21(3)](https://pure.psu.edu/en/publications/stimulus-control-applications-to-the-treatment-of-worry/); [meta-analysis of worry postponement](https://scholarlypublications.universiteitleiden.nl/access/item:4105123/download) | Peer-reviewed, mostly adults |
| Self-advocacy rests on knowing yourself and being able to say what you need | [Test et al. 2005, Remedial and Special Education 26(1)](https://eric.ed.gov/?id=EJ695638) | Peer-reviewed framework |
| One-page profiles: a short person-centred summary of what matters and how to support a child, used under England's SEND Code of Practice | [One-page profiles factsheet (NDNA)](https://ndna.org.uk/wp-content/uploads/2026/01/One-page-Profiles-England.pdf); [Cornwall Council](https://www.cornwall.gov.uk/schools-and-education/special-educational-needs/education-health-and-care-plans/one-page-profiles/) | Practice guidance |
| 5-4-3-2-1 grounding | Widely used in schools and counselling | Practice-based; little trial evidence |
| Accidental activation (tremor, tics, motor control) | W3C WCAG 2.5.2 Pointer Cancellation and COGA "make it easy to undo" | Standard / guidance |

| Need | Feature | Status |
|---|---|---|
| Naming feelings is hard (alexithymia); emotions affect starting (ADHD, anxiety, low energy) | **How are you right now?** Six choices with a word, a picture and a plain hint, including "I don't know". Tired gets smaller steps, worried gets a full "what will happen", restless gets a movement idea and short bursts, upset is told they do not have to work and offered to stop. Asked once per visit, every change optional, **never saved** | Built |
| Stray thoughts (ADHD working memory) and worries (anxiety) | **Park a thought**: write it down, see it again at the end of the page. On this device only | Built |
| Self-advocacy; one-page profiles | **About me card**: "I learn best with", "Please", "Things that are hard for me", pre-filled from the profile, shown full-screen or printed | Built |
| Anxious or overwhelmed moments | **5-4-3-2-1 grounding** in "Too much?", each sense with an alternative (for blind, deaf or smell-sensitive students), no timer | Built |
| Tics, tremor, motor control, impulsive taps | **Steady taps**: pick then Check in quizzes; a quick second press of "Done" is ignored | Built |
| Anxiety as its own need | **Anxiety or worry** profile: check-in, start small, no countdowns, three tries | Built |

Deliberately **not** built: mood tracking or history (children's emotional data is sensitive and nobody asked for it), any score or diagnosis, and anything presented as therapy. A psychiatrist or counsellor should review the wording of the check-in and grounding before real use.

## Not done / needs people

- Co-design and testing with ADHD and autistic students and their teachers.
- A teacher or parent view, shared support plans, and any clinical claims: deliberately **not** built.
- A screen-reader audit, and checking that the figurative-language helper is accurate on real pages (it relies on the AI model, which can be wrong).
- Review of the anxiety and low-energy supports by a clinician or school counsellor. They are calm tools, not treatment.
