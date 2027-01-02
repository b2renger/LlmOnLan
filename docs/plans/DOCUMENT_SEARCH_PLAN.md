# Better answers from a person's documents

Status: approved by the owner, 2027-01-01 (17:16), for two things only: the test in French (about 40 questions on public documents), then the farm’s reading of Word, Excel and PDF files. **And, 2027-01-01 (18:53), for steps 3, 4 and 5**: *"yes for very large collections yes, but we need a switch not for a class but for individuals"* (step 4, so step 3 before it), *"yes for the plan and the implementation, it should be able to explore notes or workspace in owui"* (step 5, [its plan](EXPLORE_DOCUMENTS_PLAN.md)). **Steps 0 and 1 are done** (2027-01-01, on the branch of farm v0.0.75, [the page](../reports/2027-01-01-1947-forty-questions-in-french-on-documents.html)): with the whole text 39 then 40 right of 40, searched 27 then 30 found of 34; nine faults of the reader corrected; Excel, PowerPoint and web pages keep their shape; **Word’s headings and tables did not pass**, in three forms, and are not in. Step 2 (PDF) is done the same evening: a PDF’s tables are kept, its headers, feet and headings did not pass. **PDFs made with a layout program, and the questions asked in LOL Chat itself,** were tried in the night that followed: 59 answers right of 60 with the next reader, 56 with today’s. **Step 3 is measured** (2027-01-02, [the page](../reports/2027-01-02-0318-a-collection-of-200-documents.html)): a very large collection is named in the question and not attached, 19 right of 20, with no change of code; **step 4 is not built**, it has nothing to gain.

The owner, 2026-12-31 22:28: *"have a look at weknora … see what we can use it for, if we can borrow ideas from them to improve our rag system and if we can use their agent"*.
The study: [research/WEKNORA_2026-12-31.md](../research/WEKNORA_2026-12-31.md). In short: not the product, not its agent, its ideas.

## How a document reaches the model today

- **The farm reads the file** (`farm/src/pysvc/server.py`): Word, PowerPoint, Excel, PDF, scanned pages. It keeps nothing.
- **A farm with 24,576 tokens or more for each person** (the school's three): what is attached goes whole, a file or a whole knowledge base. No search, so no missed passage. A knowledge base bigger than the room does not fit.
- **A smaller farm:** a file of up to 8,000 characters goes whole (from client v0.2.39), a longer one is searched and the 8 best passages go.
- So a better *search* changes nothing on the school's farms for what a person attaches. A better *reading* helps everywhere: it comes first.

## Already done, 2026-12-31 (faults, corrected for v0.2.39)

- **On a small farm, a long file was sent whole:** 40,624 characters with the first question, now 10,175 (client v0.2.39).
- **A Word document's tables were read at its end,** under the wrong heading (the next farm).
- **Steps 0 and 1, 2027-01-01** ([RESULTS](../spike/RESULTS.md), *A school's documents in French*; for the next farm): the bench is in [runs/doc-bench](../spike/runs/doc-bench/README.md). Excel, PowerPoint and HTML passed the rule and are in the reader, with nine faults corrected; **Word's headings and tables did not pass**, in three forms, and are not. With the whole text, the school's farms' way, the answers were right 39 times of 40 before: what is gained is for small farms.
- **Step 2, 2027-01-01** ([RESULTS](../spike/RESULTS.md), *The same documents, PDF*; for the next farm): **a PDF's tables are read as rows** and passed the rule (a table of crosses that no answer could read now is). **Headers and feet, and headings by the size of the letters, did not pass**, in three forms each, and are not in the reader: a foot that names the document is what lets a small farm find its passages.
- **Step 2, tried further, 2027-01-02** ([RESULTS](../spike/RESULTS.md), *PDFs made with a layout program*; for the next farm): six PDFs from InDesign and QuarkXPress showed seven faults of the reader, mended. In LOL Chat itself, thirty
  questions twice: 56 right of 60 with the reader of today's farm, 59 with the next one. On a small farm two more tables are found, and one of hours is lost (cut between two rows). Then an empty cell of a PDF's table got a dash: the model counted the empty ones wrong, 21 answers of 190, 4 with the dash.
- **Step 3, measured 2027-01-02** ([RESULTS](../spike/RESULTS.md), *A collection of 200 documents in LOL Chat*): attached, 200 documents are too big and the person reads an error; named in the question, 19 right of 20; attached and searched, 20 of 20. By the rule written
  before, whole documents stay, and the answer is a line in the tutorial *Keep documents for every chat*. Step 4 has nothing to gain.

## The steps

| | What | Size | Done when |
|---|---|---|---|
| **0** | **A bench in French.** 10 to 15 public documents (Word, PowerPoint, Excel, PDF, scanned), about 40 questions of five kinds: direct, over several passages, over several documents, in other words than the text, and **with no answer in the documents**. Kept in the repository | M | Today's state is measured: is the right passage in the first 5 and the first 8, is the answer right |
| **1** | **The farm's reader keeps the shape.** Word: headings marked, tables as tables. Excel: the column names repeated every few rows. Then PowerPoint's titles and HTML's headings | S | The bench is better by more than three questions, or the same with nothing worse |
| **2** | **PDF:** headings from the size of the letters, tables, repeated headers removed. If more than 40 % of the lines look like headings, none is marked (WeKnora's rule). **Done 2027-01-01: the tables are kept; headers and feet, and headings, did not pass.** Tried on 2027-01-02 on PDFs of a layout program (seven faults mended) and in LOL Chat itself: 59 right of 60, 56 with today's reader | M | The same, and no wrong heading in the bench's PDFs |
| **3** | **A knowledge base too big for the room is searched instead of failing.** It changes the owner's choice of 2026-11-20 (whole documents), so: measure, then ask. **Measured 2027-01-02: no change is needed. Not attached and named in the question, 19 right of 20; attached, it fails. It is a tutorial** | S to write, M to measure | The measure is in front of the owner |
| **4** | **A reranker on the farm:** a small model that reads the question with thirty passages and keeps the best eight. The question and the passages would go to it, kept nowhere: **a new sentence in the privacy page, shown to the owner before it ships**. Off at first, behind a switch for one or a few people, not for a class (owner, 2027-01-01). Only after step 3. **Not built: step 3's measure leaves it nothing to gain (one miss of 20, which no sorting would mend; the rule asked for four)** | M | The bench says it is worth its memory beside the main model |
| **5** | **LOL Vibe and LOL Computer look inside a folder of documents:** search, then read around what was found. By words only, so the search sends nothing new; **the reading does:** the folder's Word, PowerPoint, Excel and PDF files go to the farm's reader, which needs a sentence in the privacy page, the owner's yes. Approved, plan and build (owner, 2027-01-01). **Its steps 1 and 2, LOL Vibe and LOL Computer, are built and not released** | L | [EXPLORE_DOCUMENTS_PLAN](EXPLORE_DOCUMENTS_PLAN.md) |

With 40 questions, one question is 2.5 points: a difference of two or three proves nothing.

### Step 3, how it is measured (written 2027-01-01, before any run)

**Read in Open WebUI 0.14.3** (`utils/tools.py`, `utils/middleware.py`): a collection attached with **#** is put in the conversation whole, because our setting is whole documents. A collection that is
**not attached** is open to the model all the same, by seven tools of Open WebUI's own (`query_knowledge_bases`, `query_knowledge_files`, `grep_knowledge_files`, `view_file`…). So for a very large collection the
answer may be a sentence in the tutorial, *name it, do not attach it*, with no code.

The 200 documents and the 20 hard questions of [EXPLORE_DOCUMENTS_PLAN](EXPLORE_DOCUMENTS_PLAN.md), in one collection, in the real client, on a school farm, each question in a new chat:
- **A, attached,** as today. Expected: too big, and what the person then reads is written down.
- **B, not attached,** its name in the question.
- **C, attached, with the search** (`RAG_FULL_CONTEXT=false`, 8 passages): what a small farm does today.

Counted: right answers, the tokens read, the seconds, and whether the document named as the source is the right one.
**Rule:** B is the answer if it is right 16 times of 20 or more and within two of the better of B and C. Then step 3 is a tutorial, and the choice of 2026-11-20 (whole documents) stays. If only C passes, the
question goes to the owner: search instead of whole documents when a collection is too big. Step 4's sorting model is then tried on the questions that the better way misses, and only if there are four or more.

## Not to copy

The server for many people with its accounts, the graph, the wiki written by itself, questions invented for each passage, a model call before every question. Each costs the model's time on a farm that a class shares, or keeps documents on a server.

## Questions for the owner

1. **Steps 0 and 1?** Recommended: yes. Nothing new leaves the computer.
2. **Do people attach whole knowledge bases, or only files?** Answered on 2027-01-01: very large collections are wanted, for individuals. Steps 3 and 4 follow steps 1 and 2.
3. **Documents for the bench:** public ones (default), because the repository is public.

## Not known

- ~~Whether the model searches the knowledge bases by itself in our client.~~ It does, and the notes too: six questions, six right, nothing switched on, Muse Glimmer 1.5, one time each (2027-01-01, [EXPLORE_DOCUMENTS_PLAN](EXPLORE_DOCUMENTS_PLAN.md)).
- ~~What a person sees when a knowledge base is larger than the room.~~ An error in English that does not say what to do (2027-01-02, [RESULTS](../spike/RESULTS.md), *A collection of 200 documents in LOL Chat*).
- The quality in French of any reranker: neither `bge-reranker-v2-m3` nor `Qwen3-Reranker-0.6B` gives a figure.
