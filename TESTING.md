# User test guide

Goal: find out whether the scores match how people really choose a flat. Aim for 8 to 10 people, about 30 minutes each, one at a time.

## Who to ask

- People who are flat hunting now, or moved within Bengaluru in the last year.
- A mix: some who commute by metro, some by car or two-wheeler, some with children, some working from home.
- At least 3 who know an outer area such as Hebbal, Yelahanka or Whitefield, where the map data is thinnest.

## Before each session

1. Run `npm start` and open http://localhost:5178/?test
2. Give the person a code such as T1. Do not type their name anywhere.
3. If Ola Maps is on, keep it on for every session, and hold sessions at similar times of day.
4. Ask them to have 2 to 4 areas in mind that they know well.

## Say this first

> "I'm testing the app, not you. It is an early version, and its travel times are estimates. Please think out loud, and tell me when something looks wrong. I'll save your answers under a code, not your name. The file includes the flat areas you compare and anything you type in the comments. It leaves out your work and friends' locations, but searching for places sends them to outside map services, so use area names, not exact addresses. Is that all right?"

Go on only if they agree.

## The session

**1. Talk first (5 min), app closed**
- "How did you choose your last flat, or how are you choosing now?"
- "What made you reject a place?"

**2. Fill in the form (10 min).** Hand over the laptop and stay quiet. Note where they hesitate or ask what something means.

**3. Their own pick (2 min).** They choose a flat and say why, then press **Show scores**. Scores stay hidden until then. Do not hint at what the app will say.

**4. Read the results (8 min)**
- "Tell me what this page is saying."
- "What here surprises you? What is wrong?"
- "Is that travel time right for a weekday at 9 am?" Write down their real time.
- Ask them to open each flat below the map, mark it Yes, Maybe or No, and say what the score missed.

**5. Finish (5 min).** They answer the last three questions.
- "What would you do next with this?"
- "Would you have used this in your last search? What did you use instead?"

Press **Download feedback**, move the file into the `feedback` folder, then press **Start next tester**.

## Avoid

- Explaining the score before they have tried to read it.
- "Do you like it?" People are polite. Ask what they would do.
- Defending the app when they disagree. The disagreement is the useful part.

## After the sessions

Run `npm run feedback` for the summary.

| What you see | What to do |
|---|---|
| At least 7 of 10 own picks match the top flat | Scoring is good enough. Move to stage 2 of the plan |
| Mismatches share a reason | Change that weight, then retest with 3 people |
| Average gap between best and worst is under 10 points | Scores bunch up. Make the scoring stricter |
| Flats marked No score as high as flats marked Yes | The score is missing something. Read the "missing" list first |
| Several people name the same missing thing | Strongest candidate for the next feature |
| Travel times are often off by more than 20% | Do live traffic before anything else |

With 8 to 10 people, treat these as signs, not proof.
