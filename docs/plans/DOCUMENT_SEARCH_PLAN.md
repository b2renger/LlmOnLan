# Better answers from a person's documents

Status: approved by the owner, 2027-01-01 (17:16), for two things only: the test in French (about 40 questions on public documents), then the farm’s reading of Word, Excel and PDF files. **And, 2027-01-01 (18:53), for steps 3, 4 and 5**: *"yes for very large collections yes, but we need a switch not for a class but for individuals"* (step 4, so step 3 before it), *"yes for the plan and the implementation, it should be able to explore notes or workspace in owui"* (step 5, [its plan](EXPLORE_DOCUMENTS_PLAN.md)). **Steps 0 and 1 are done** (2027-01-01, on the branch of farm v0.0.75, [the page](../reports/2027-01-01-1947-forty-questions-in-french-on-documents.html)): with the whole text 39 then 40 right of 40, searched 27 then 30 found of 34; nine faults of the reader corrected; Excel, PowerPoint and web pages keep their shape; **Word’s headings and tables did not pass**, in three forms, and are not in. Step 2 (PDF) is done the same evening: a PDF’s tables are kept, its headers, feet and headings did not pass.

The owner, 2026-12-31 22:28: *"have a look at weknora … see what we can use it for, if we can borrow ideas from them to improve our rag system and if we can use their agent"*.
The study: [research/WEKNORA_2026-12-31.md](../research/WEKNORA_2026-12-31.md). In short: not the product, not its agent, its ideas.

## How a document reaches the model today

- **The farm reads the file** (`farm/src/pysvc/server.py`): Word, PowerPoint, Excel, PDF, scanned pages. It keeps nothing.
- **A farm with 24,576 tokens or more for each person** (the school's three): what is attached goes whole, a file or a whole knowledge base. No search, so no missed passage. A knowledge base bigger than the room does not fit.
- **A smaller farm:** a file of up to 8,000 characters goes whole (from client v0.2.39), a longer one is searched and the 8 best passages go.
- So a better *search* changes nothing on the school's farms for what a person attaches. A better *reading* helps everywhere: it comes first.

## Already done, 2026-12-31 (faults, on `main`, for v0.2.39)

- **On a small farm, a long file was sent whole:** 40,624 characters with the first question, now 10,175 (client v0.2.39).
- **A Word document's tables were read at its end,** under the wrong heading (the next farm).
- **Steps 0 and 1, 2027-01-01** ([RESULTS](../spike/RESULTS.md), *A school's documents in French*; for the next farm): the bench is in [runs/doc-bench](../spike/runs/doc-bench/README.md). Excel, PowerPoint and HTML passed the rule and are in the reader, with nine faults corrected; **Word's headings and tables did not pass**, in three forms, and are not. With the whole text, the school's farms' way, the answers were right 39 times of 40 before: what is gained is for small farms.
- **Step 2, 2027-01-01** ([RESULTS](../spike/RESULTS.md), *The same documents, PDF*; for the next farm): **a PDF's tables are read as rows** and passed the rule (a table of crosses that no answer could read now is). **Headers and feet, and headings by the size of the letters, did not pass**, in three forms each, and are not in the reader: a foot that names the document is what lets a small farm find its passages.

## The steps

| | What | Size | Done when |
|---|---|---|---|
| **0** | **A bench in French.** 10 to 15 public documents (Word, PowerPoint, Excel, PDF, scanned), about 40 questions of five kinds: direct, over several passages, over several documents, in other words than the text, and **with no answer in the documents**. Kept in the repository | M | Today's state is measured: is the right passage in the first 5 and the first 8, is the answer right |
| **1** | **The farm's reader keeps the shape.** Word: headings marked, tables as tables. Excel: the column names repeated every few rows. Then PowerPoint's titles and HTML's headings | S | The bench is better by more than three questions, or the same with nothing worse |
| **2** | **PDF:** headings from the size of the letters, tables, repeated headers removed. If more than 40 % of the lines look like headings, none is marked (WeKnora's rule). **Done 2027-01-01: the tables are kept; headers and feet, and headings, did not pass** | M | The same, and no wrong heading in the bench's PDFs |
| **3** | **A knowledge base too big for the room is searched instead of failing.** It changes the owner's choice of 2026-11-20 (whole documents), so: measure, then ask | S to write, M to measure | The measure is in front of the owner |
| **4** | **A reranker on the farm:** a small model that reads the question with thirty passages and keeps the best eight. The question and the passages would go to it, kept nowhere: **a new sentence in the privacy page, shown to the owner before it ships**. Off at first, behind a switch for one or a few people, not for a class (owner, 2027-01-01). Only after step 3 | M | The bench says it is worth its memory beside the main model |
| **5** | **LOL Vibe and LOL Computer look inside a folder of documents:** search, then read around what was found. By words only at first, which sends nothing new. Approved, plan and build (owner, 2027-01-01) | L | [EXPLORE_DOCUMENTS_PLAN](EXPLORE_DOCUMENTS_PLAN.md) |

With 40 questions, one question is 2.5 points: a difference of two or three proves nothing.

## Not to copy

The server for many people with its accounts, the graph, the wiki written by itself, questions invented for each passage, a model call before every question. Each costs the model's time on a farm that a class shares, or keeps documents on a server.

## Questions for the owner

1. **Steps 0 and 1?** Recommended: yes. Nothing new leaves the computer.
2. **Do people attach whole knowledge bases, or only files?** Answered on 2027-01-01: very large collections are wanted, for individuals. Steps 3 and 4 follow steps 1 and 2.
3. **Documents for the bench:** public ones (default), because the repository is public.

## Not known

- Whether the model searches the knowledge bases by itself in our client (Open WebUI 0.14 offers it the tools, by its code).
- What a person sees when a knowledge base is larger than the room.
- The quality in French of any reranker: neither `bge-reranker-v2-m3` nor `Qwen3-Reranker-0.6B` gives a figure.
