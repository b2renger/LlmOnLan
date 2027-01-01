# doc-bench: a school's documents, in French

[DOCUMENT_SEARCH_PLAN.md](../../../plans/DOCUMENT_SEARCH_PLAN.md), step 0. Results: [RESULTS.md](../../RESULTS.md).

- `questions.json`: 40 questions. 12 direct, 8 over several passages, 6 over several documents, 8 in other words than the
  text, 6 with **no answer** in the documents. Each has its expected answer, and the words that mark its passage in its document.
- `sources.json`: the 15 documents, each with its page, its licence, its address, its sha256 and what was changed in it.
  Twelve are in `files/`; the three presentations name people on their slides, so they are fetched, not kept.
- `bench.py`: the runner. Its own first lines say how to run it. `bench.py check` says whether every passage is in the text as read.
- `word-shape.patch`: Word's headings and tables marked, the third form tried. It did **not** pass the mark below and is not in the
  reader; `git apply` puts it on the reader of 2027-01-01 to measure it again.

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
