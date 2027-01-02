# doc-bench: a school's documents, in French

[DOCUMENT_SEARCH_PLAN.md](../../../plans/DOCUMENT_SEARCH_PLAN.md), step 0. Results: [RESULTS.md](../../RESULTS.md).

- `questions.json`: 46 questions (40 until step 2; the six on the two PDFs with tables were written before its code). 15 direct,
  9 over several passages, 7 over several documents, 9 in other words than the
  text, 6 with **no answer** in the documents. Each has its expected answer, and the words that mark its passage in its document.
- `sources.json`: the 17 documents, each with its page, its licence, its address, its sha256 and what was changed in it.
  Fourteen are in `files/`; the three presentations name people on their slides, so they are fetched, not kept.
- `headings.json`: the true headings of the four PDFs with text, page by page.
- `bench.py`: the runner. Its own first lines say how to run it. `bench.py check` says whether every passage is in the text as read.
- `word-shape.patch`: Word's headings and tables marked, the third form tried. It did **not** pass the mark below and is not in the
  reader; `git apply` puts it on the reader of 2027-01-01 to measure it again.
- `pdf-repeats.patch`, `pdf-headings.patch`: the same for the PDF's headers and feet (the second form, the nearest to the mark) and
  for its headings (the third form). Made for the reader before its tables (commit `5bbe260f`): `git apply` puts them there.

The scanned PDF is not a real scan: no public one of a school's kind with an open licence was found. It is the Ministry's own
PDF printed to pictures here (150 dpi, grey, a little askew, no text layer).

What the bench does not do: the rest of the client's message (the date, the tools), a conversation of several turns, a picture
inside a document, documents longer than 60,000 characters.

## The mark for step 1, written 2027-01-01 17:46, before any of its code

Two measures decide:

- **(a) the answer:** a question is right when at least 2 of its 3 answers are right; of 40.
- **(b) the search:** a question is found when **every** passage it needs is in the first **8** (what the client asks for);
  of the 34 that have an answer. Counted twice: searched in the question's own files, and in the 15 files together.

Each format (Word, Excel, PowerPoint, HTML) is measured alone and is kept only if

1. one of these numbers gains **more than three** questions and none of them falls; or
2. none falls and **no question is worse**. Worse for (b): a question that leaves the first 8, in either search. Worse for (a): a
   question that goes from right to wrong; before it is believed it is asked three more times with each text, and it is worse when
   the new text has at least two right answers fewer of the six.

Otherwise the change is dropped and RESULTS says so. The first 5, the pieces counted and the tokens are reported and decide nothing.
At most three forms of a format are tried, and each one tried is reported. Faults found on the way (text that the reader loses) are
corrected apart, before step 1, and their effect is counted apart.

With 40 questions and answers that are right nearly every time there is little room above: (a) can then only say *nothing worse*.

## The mark for step 2 (PDF), written 2027-01-01 19:47, before any of its code

The same two measures and the same two rules as step 1, on the questions as they are then (40, and a few more written before the
code). Three things, each alone, one after the other, on the reader as it stands at that moment, three forms of each at most:

1. **What comes back on most pages** (headers, feet, page numbers) is removed. Never in a document of fewer than 4 pages, never a
   line that is there once. Every line removed is read in every text PDF of the bench: one that is not a header, a foot or a page's
   number, and the change is dropped.
2. **The headings, from the size of the letters.** If more than 40 % of the lines look like headings, none is marked.
   One more condition: **no wrong heading in the bench's PDFs.** `headings.json` lists the true ones of each text PDF, written by
   reading the pages, before the code. A line marked that is not in its document's list is wrong, and one is enough to drop the change.
   Also wrong: an entry of a table of contents (its section does not follow it), one line of a heading that runs over two, a label
   in a table or a column. The lines of a cover's title are true. The headings missed are counted and decide nothing.
   Word's headings failed by making short pieces: the number of pieces is looked at before anything is asked.
3. **Tables,** only as pymupdf finds them by itself. A table that is not one on the page, or a cell lost, and the change is dropped.

What does not pass is dropped, and RESULTS says so.

## A second look at the tables, written 2027-01-01 20:36, after their code and before these two documents were measured

The tables of the 46 questions have short cells. The Ministry's programmes, which a school attaches, have long ones (*Thèmes | Notions |
Indications pour la mise en œuvre*), and there the pieces grow in number (1,584 to 1,840 on 415 pages), as they did with Word. So: two
such programmes and six questions, a set apart (`questions-long-cells.json`, `sources-long-cells.json`; `DOC_BENCH_SET=-long-cells`), written by
reading the text of today's reader. The same rule: no question leaves the first 8, none goes from right to wrong. If one does, a table with long
rows stays the text it is today, or the tables are dropped; and the 46 are counted again.

## PDFs made with a layout program, and the questions asked in LOL Chat itself, written 2027-01-01 22:20, before any of their runs

The owner: *"we need to try it"*. Two sets, each asked in the real client (Open WebUI 0.14.3), the PDF attached with the **+** button, the question
typed, the answer read on the screen, in a new chat each time, on Qwen4: with the reader of the farm people use today (0.0.73) and with the next one,
**the same questions, each twice**.

- **The tables of a PDF:** the ten questions on the four PDFs with tables (D13, D14, D15, P09, L01 to L06).
- **A layout program** (`questions-layout.json`, `sources-layout.json`, `DOC_BENCH_SET=-layout`): six public documents, twenty questions, their answers
  read on a picture of the page: in a table (9), in a text that runs in columns (5), in a box or a caption (6). None is kept here: their rights. Five say
  Adobe InDesign; the sixth says QuarkXPress by the name of its file only.

**Right** is what it is above: every expected number or name is there (`must`); what that does not pass, and the questions marked `read`, are read by hand
beside the expected answer, without the name of the reader. A question is worse with the new reader when it goes from twice right to twice wrong.
What goes wrong in the reader and can be mended by a small, general change is mended, and that change is kept only by the two rules of step 1 above, on the
46 questions and the 6 with long cells: no question leaves the first 8, none goes from right to wrong.

## An empty cell, left empty or marked with a dash, written 2027-01-01 23:35, before any of its runs

In LOL Chat the table of crosses was answered wrong once with the next reader: its row was right (`|  |  | X | X | X |  |`), and the model put the first cross
one column too far to the left. Tried: the same rows with `–` in the empty cells. Two measures, the same questions with each text, on Qwen4 (`cells.py`):
the eight rows of that table, the whole note in front of the model, five times each (40 answers a side), and three made tables of ten rows and eight columns
with crosses at random (30 a side). Right: the names of the columns, all of them and no other.

The dash goes into the reader only if it gains **4 answers of 40 or more** on the real table, loses none on the made ones, and keeps the two rules of step 1 on the
bench's 46 questions and the 6 with long cells. If not, the cells stay empty.

**Done the same night: 39 against 37 of 40, and 30 against 28 of 30. The mark could not be reached from 37: it was badly set. The cells stay empty,
and the question is open** ([RESULTS](../../RESULTS.md), *PDFs made with a layout program*).

**A second test, written 2027-01-02 00:49, before any of its runs,** because the first could not answer. The same two texts, on Qwen4 (`cells.py … 2`), 190 questions a side: the eight rows of the real table, ten
times each (80); five new made tables of twelve rows and ten columns, asked by row (60) and by column (50). **The dash passes if its wrong answers are at most half of those without it, with eight or more
without it, and if no part is worse by more than two.** Under eight without it, the fault is too rare to change the reader, and the question is closed. If it passes, only a cell that is really there and empty gets the dash
(a merged cell stays empty), and the two rules of step 1 are measured on the bench before it goes in.

**Passed: 4 wrong of 190 with the dash, 21 without; nothing worse on the bench.** It is in the reader, in tables that have names of columns ([RESULTS](../../RESULTS.md)).
