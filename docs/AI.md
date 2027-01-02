# Predictions and assistant

For anyone who wants to know what Ducq calculates, from which data, and how far to trust it. All of it runs without a paid service.

## What is and is not AI

| Feature | Method | A language model? |
|---|---|---|
| Wait estimate | Queue formula with recent service times | No |
| Turn-time prediction | A small regression model per service that learns from its own finished visits | No |
| Visits per hour forecast | Weighted average of the same weekday | No |
| Counters to consider, what-if simulator | Simulation, 60 to 200 runs | No |
| Queue health, congestion warning | Fixed point rules and a one-hour simulation | No |
| Unusual days | Distance from the usual for that weekday | No |
| Suggestions in Reports | Fixed rules, each shown with its number | No |
| Feedback topics | Matching words | No |
| Finding a service, suggested counter | Matching words, then the shorter wait; people waiting that no open counter serves | No |
| Help button, questions about Ducq | Matching words choose one of 19 fixed answers (`src/lib/help.ts`) | No |
| Assistant, words | Text search in the organization's documents | No |
| Assistant, meaning | gte-small, a small open model that compares meaning and writes nothing | Yes, for searching only |
| Team questions about queues | Fixed patterns choose one of 6 read-only lookups. With Ollama, a model may choose when no pattern fits | Yes, optional |
| Assistant, with Ollama | Open model that rewrites the passages found | Yes, optional |

The website says this too. Nothing is presented as AI when it is a calculation, and no feature changes a queue by itself.

## Wait estimate

- **Data:** the last 100 completed visits of the service within 28 days, from 10 seconds to 4 hours long. With fewer than 8 visits, the "minutes per visit" setting is used, and the ticket says so.
- **Method:** people ahead, plus half a visit when all counters are busy, times the average visit, divided by the open counters. A counter shared with other busy services counts in part.
- **Range:** 1.28 standard deviations each way, meant to hold about 8 of 10 waits.
- **Checks:** the estimate given when joining is stored with the ticket. Planning compares it with the real wait, shows how often the range was right, compares it with simply multiplying people ahead by the setting, and compares the last 7 days with the whole period to show drift.

Studies of real-time delay estimates found that using the length of the line works well when nobody gives up, and less well when many people leave ([Ibrahim and Whitt, 2009](https://pubsonline.informs.org/doi/fpi/10.1287/msom.1080.0223)). Expect weaker estimates at places where many people cancel.

## Turn-time prediction

- **What it is:** one small machine learning model per service (ridge regression). It learns the difference between what the formula said and how long people really waited. It runs inside the database, costs nothing and sends no data out.
- **What it looks at:** the formula's minutes, people ahead, the hour of the day and weekend or weekday. For an hour with fewer than 5 past visits, it uses the nearest hour it knows. No personal details.
- **Learning:** from up to 1,000 visits in the last 180 days, once a service has 100. It learns again after every 25 finished visits. Visits where the customer asked for more time are left out.
- **Checking:** it learns from the older 80% and is tested on the newest 20%. It is used only while it is at least 5% closer than the formula. If not, the formula stays. Planning shows both errors for every service.
- **Range:** taken from how far off it was on the newest visits, so about 8 of 10 waits should fall inside.
- **Limits:** it cannot know about things it has not seen, such as a sudden staff shortage. In a simulated clinic its error was less than a third of the formula's. Real places will differ, and no real place has enough visits yet.

## Errands

The "Head back" alert is a fixed rule, not AI: it is sent when the early end of the prediction, minus half a visit, is within the minutes the customer chose. It is checked each time the line moves.

## Forecast

- **Data:** joins per hour for up to 84 days. It needs 21 days and 100 visits. Until then the screen says what is missing.
- **Method (`hourly-weekday-1`):** the average of the same weekday in up to 8 earlier weeks. Each older week counts 20% less.
- **Test:** each of the last 14 days is predicted only from days before it, both with this method and by copying the same day last week. The method with the smaller error is used, and both errors are shown. Beating such a simple copy is the usual minimum for a forecast ([Forecast evaluation pitfalls](https://arxiv.org/pdf/2203.10716)).
- **Not known to it:** holidays, weather, events.

## Simulator and counters to consider

Arrivals are random around the hourly rate, visit lengths follow a log-normal shape from the service's own average and spread, and the first free counter takes the next person. The same input always gives the same result. "Counters to consider" is the smallest number that keeps 9 of 10 people under the chosen wait. The simulation does not include people who leave, so it can suggest slightly too many counters.

## Assistant

1. Owners and admins add PDF, Word or text files (4 MB each, 50 per organization). The text is split into parts and indexed by Postgres full-text search.
2. A question returns the best parts from that organization only. Customers get public documents only.
3. Word search and search by meaning are combined, so a part found by both comes first. Meaning needs a likeness of at least 0.795. In a test with 18 sample questions, the right part always scored 0.806 or more and unrelated questions stayed below 0.786. That is a small sample in English, so check it with your own documents.
4. Without a chat model, those parts are shown with their document title. If nothing fits, the assistant says so.
5. With `OLLAMA_URL` and `OLLAMA_MODEL` set, the parts go to that model, which must answer in a fixed format and name the parts it used. An answer that names none, or one that was not supplied, is thrown away and the parts are shown.

**Team questions:** the 6 lookups are waiting now, needs attention, summary, busiest hours, services and ratings. A model can only name one of them and a period. It never sees the data, and the reply is worded by fixed code from the database's numbers. The database checks the role again on every call. The log keeps the name of the lookup, not the question.

**Protection:** documents and questions are passed as text to quote, never as instructions. The model has no tools and no access to data. Limits are 15 questions a minute per person and 120 per organization. Questions are not stored.

**Limits:** search works best in English. Without the meaning model it matches words only, so "opening times" will not find a text that only says "schedule".

**Tested:** real PDF, Word and text files, instructions hidden in documents, invented sources, other organizations' documents, and a model that is down. A real model was tried on December 31, 2026: `gpt-oss:20b` on a computer with a 4 GB graphics card. It answered 4 of 4 questions correctly from the documents, one of them in Filipino, gave no answer to the unrelated question and ignored an instruction hidden in a document. It took 10 to 39 seconds, so use a smaller model or a faster computer for real use.

**Choosing a model:** any chat model Ollama offers in JSON mode can be used. Small ones run on a normal computer. Check the licence of the one you pick. The hosted site cannot reach a model on your own computer.
