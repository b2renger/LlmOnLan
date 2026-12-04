# FILES_IN_PROJECT_CHAT_PLAN: files of various types in a project chat, clearly

**Status: proposed 2026-12-03 (by day), for the owner's yes.** From the owner's A37 run the same day: *"We need to be
able to include files of various types and it should be clear to users."* Size **M**.

## Today (read in the code, 2026-12-03)

- A project chat (LOL Vibe) takes **pictures** (PNG, JPEG, GIF, WebP, BMP, AVIF: `computer/intake.mjs` `ACCEPTED_TYPES`) and **SVG** files, pasted or dropped. They are
  saved under the project's `refs/`, and the message gets a sentence naming the file
  (`shell/renderer/chat/projects/handover.mjs`, PICTURE_TO_PAGE).
- **Fixed today:**
  - a picture that comes only inside a paste's HTML (a Google Sheet, a web page) is taken;
  - text pasted with pictures is kept;
  - a dropped file that the chat doesn't take gets a sentence saying so.
- **Not readable by the agent:** a PDF, a Word, PowerPoint or Excel file. The coding agent has `read` (text) and
  `read_image` (pictures), and its office tool is off (LibreOffice is left out of its runtime, `build-runtime.mjs`).
- A text file (`.txt`, `.csv`, `.md`, `.json`, `.html`) put into the project's folder by hand is read with `read`.
  Nothing in the chat says so, beyond today's sentence.
- **What exists to reuse:**
  - The farm's **document extractor** already turns PDF, DOCX, PPTX and XLSX into text, and pictures and scanned pages
    through its vision model (`farm/src/pysvc/server.py:297-316`).
  - The client's one door to it, `net/extract.mjs`, is used by the Computer's Document box and allowed by lint
    rule 11.
  - `privacy.md` already names it for Open WebUI's uploads and the Document box: the bytes go to the farm for
    extraction, nothing is kept.

## The proposal

1. **Text files as they are.** `.txt .csv .tsv .md .json .html .css .js .py .xml .yaml`, up to main's 2 MB text cap,
   go to `refs/<name>` as they are. The sentence: *"The file is refs/data.csv: read it with read."*
2. **Documents through the farm's extractor.** PDF, DOCX, PPTX and XLSX go through `net/extract.mjs`, and their text
   (by page, as the Document box shows it) is saved as `refs/<name>.md`.
   - The sentence: *"The document report.pdf, as text, is refs/report.md: read it with read."*
   - The original file is not kept in the project: only its text.
   - While it runs, the box says *reading report.pdf on the farm…*.
   - A farm without the extractor gets the Document box's own refusal sentence.
3. **One button for all of it:** **Attach** (a paperclip) beside the message box, in a project chat only. It opens the
   file picker for these types. Paste and drop take the same types.
4. **Say what it takes.**
   - The chat's empty state lists the types, the 2 MB and page caps, and where the files go.
   - A file it can't take is named, with the reason.
   - The project's **Files** list shows `refs/` like any other folder (it does today).
5. **Tests:**
   - unit tests per type and cap, with a fake extractor;
   - the harness: a dropped CSV, a PDF through the mock farm's `/ocr/process`, and a refusal without the extractor;
   - HUMAN_TESTS: a real PDF, a Word file and an Excel file on the PRO 6000.

## Privacy: the owner's yes first

Step 2 is a new path for a document's bytes. `privacy.md` would gain, beside the Document box's line: *"LOL Vibe: a
PDF, Word, PowerPoint or Excel file a person attaches, pastes or drops in a chat tied to a project, sent to the farm's
extraction to be read as text (nothing kept); the text is saved in the project's `refs/` and read by the coding agent
on the farm."* Steps 1, 3 and 4 send nothing new: a text file stays on this computer until the agent reads it, as any
project file does.

## Questions for the owner

1. **Build it (steps 1–5) and add the `privacy.md` line?** Recommended: yes. *Default if no answer:* nothing is built;
   today's sentence stays.
2. **Keep the original PDF or Office file in `refs/` beside its text?** Recommended: no, only the text. Smaller, and
   the agent cannot read the original anyway. *Default:* text only.
3. **Excel: one table per sheet in Markdown, or CSV files?** Recommended: Markdown, as the extractor returns it.
   *Default:* Markdown.
