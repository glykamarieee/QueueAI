# Predictions and assistant

For anyone who wants to know what QueueAI calculates, from which data, and how far to trust it. All of it runs without a paid service.

## What is and is not AI

| Feature | Method | A language model? |
|---|---|---|
| Wait estimate | Queue formula with recent service times | No |
| Visits per hour forecast | Weighted average of the same weekday | No |
| Counters to consider, what-if simulator | Simulation, 60 to 200 runs | No |
| Queue health, congestion warning | Fixed point rules and a one-hour simulation | No |
| Unusual days | Distance from the usual for that weekday | No |
| Suggestions in Reports | Fixed rules, each shown with its number | No |
| Feedback topics | Matching words | No |
| Assistant, default | Text search in the organization's documents | No |
| Assistant, with Ollama | Open model that rewrites the passages found | Yes, optional |

The website says this too. Nothing is presented as AI when it is a calculation, and no feature changes a queue by itself.

## Wait estimate

- **Data:** the last 100 completed visits of the service within 28 days, from 10 seconds to 4 hours long. With fewer than 8 visits, the "minutes per visit" setting is used, and the ticket says so.
- **Method:** people ahead, plus half a visit when all counters are busy, times the average visit, divided by the open counters. A counter shared with other busy services counts in part.
- **Range:** 1.28 standard deviations each way, meant to hold about 8 of 10 waits.
- **Checks:** the estimate given when joining is stored with the ticket. Planning compares it with the real wait, shows how often the range was right, compares it with simply multiplying people ahead by the setting, and compares the last 7 days with the whole period to show drift.

Studies of real-time delay estimates found that using the length of the line works well when nobody gives up, and less well when many people leave ([Ibrahim and Whitt, 2009](https://pubsonline.informs.org/doi/fpi/10.1287/msom.1080.0223)). Expect weaker estimates at places where many people cancel.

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
3. Without a model, those parts are shown with their document title. If nothing fits, the assistant says so.
4. With `OLLAMA_URL` and `OLLAMA_MODEL` set, the parts go to that model, which must answer in a fixed format and name the parts it used. An answer that names none, or one that was not supplied, is thrown away and the parts are shown.

**Protection:** documents and questions are passed as text to quote, never as instructions. The model has no tools and no access to data. Limits are 15 questions a minute per person and 120 per organization. Questions are not stored.

**Limits:** search works best in English and matches words, not meaning. "Opening times" will not find a text that only says "schedule".

**Tested:** real PDF, Word and text files, instructions hidden in documents, invented sources, other organizations' documents, and a model that is down. The model path was tested with a stand-in, **not yet with a real Ollama model**.

**Choosing a model:** any chat model Ollama offers in JSON mode can be used. Small ones run on a normal computer. Check the licence of the one you pick. The hosted site cannot reach a model on your own computer.
