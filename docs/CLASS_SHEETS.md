# Class sheets

Two sheets: one to hand to the students, one for the person running the class. Fill the `<…>` before printing. Written
for the class of Tuesday 17 November from the night measurements of 2026-11-14 (RESULTS ▸ *30 people for the class*) and
the real app driven that night. **Updated 2026-11-26 (night n° 17) for client v0.2.21 and Farm app farm-v0.0.55:** 128k
of context per person, Automatic 24 people at once on the PRO 6000 ([CONTEXT_128K_PLAN](plans/CONTEXT_128K_PLAN.md)),
macOS 13 or later for the client.

---

## For the students: try LlmOnLan (20 minutes)

**LlmOnLan** runs an AI chat on a computer in this room, not on the internet. What you type stays between your laptop
and that computer, and your chats are kept only on your laptop.

### 1. Install it (start this first: it downloads about 1 GB the first time)

Download from **github.com/b2renger/LlmOnLan/releases/latest**:
- **Windows:** `LlmOnLan-Setup-…-windows-x64.exe`. If Windows warns you: **More info ▸ Run anyway**.
- **Mac with Apple chip (M1 to M4):** `…-mac-arm64.dmg` (needs macOS 13 or later). **Intel Mac:** `…-mac-x64.dmg` (needs macOS 14 or later).
  Drag LlmOnLan to Applications, then open it. If the Mac refuses: **right-click ▸ Open ▸ Open**. On recent macOS that
  may not be offered: try to open it once, then **System Settings ▸ Privacy & Security ▸ Open Anyway** (your password).
- A Chromebook cannot run it.

The first start downloads the chat engine. Leave it running while you listen.

### 2. Connect to the class farm (one click)

Click the **farm button at the top** (it says `… Farm · N/M free`). In the list, click **`<the farm's name>`**: it is
then pinned, and the button shows its name. If it is not in the list: type **`<the farm's address>`** in *Add by
address*, then **Add**.

### 3. Try it

- **Open WebUI** (the chat): the first time, a *What's New* window opens: close it with **Okay, Let's Go!**. The model
  menu is in the message box, at the bottom right: it shows the class farm's model, e.g. **Qwen4-35B-A3B-MXFP8 ·
  Basalt** on the PRO 6000 (if it says *Select a model*, click it and choose that model). Ask a question. Attach a PDF to your message and ask about it (up to about **`<160 or 80>`** pages of text).
- **LOL Vibe:** ask something. Ask for something long, then press **Stop**. Ask for *"a small website: a page with a
  button that changes the background colour"*: on the answer's `html` block press **Preview** and click the button
  (the page runs here, without the internet).
- **LOL Vibe ▸ Project:** the first time, press **Install the coding agent** (about 120 MB). Then **New project**, give it
  a name, and ask *"Make index.html: a page with a bouncing ball."* After
  about a minute the page appears in **Preview**. Ask for changes.
- **Computer:** open **Learn ▸ The tour**, then **1. hello, farm**. Then a template such as **Creative coding** and
  **Run all**: the model writes a sketch and the Computer draws it. The toolbar's **Think all** is off, so the model
  writes straight away. Tick it to let the model think first: more careful, but much slower when the whole class does it.

### 4. Tell us what you think

We talk about it together at the end: what worked, what confused you, what you would use it for.

---

## For the person running the class

**The farm:** the PRO 6000, on vLLM 0.33.0 with Qwen3.6 35B-A3B (farm-v0.0.55 then), 128k of context per person, people at
once **Automatic** (the panel reads *Automatic — 24, measured on this card*): measured on 20 November with everyone 120k deep at once, the worst case, 24 pass (first word
within 4.6 s for 95 %, the slowest 21.6 tokens a second); 30 at once then still had a median first word of 1.3 s and 17
tokens a second for the slowest. **With more than 24 students active at once,** the 25th waits for a seat: before the
class, in the Farm app panel, set *People served at once* to the class size (30) and **Apply changes**. Before the class: HUMAN_TESTS
J16's *10-minute check*.

**On 2026-12-14** the PRO 6000 runs farm-v0.0.63 with the same vLLM and model, set to **64k of context and 48 people
at once** (read from the farm's `/lol/self`): a chat then holds about 80 pages of text, not 160, and the table's 24
reads 48. Set the context and *People served at once* the class needs in the panel before it. Since farm-v0.0.63
Open WebUI's model menu shows the model's name (*Qwen3.6 35B-A3B · NVFP4*), no longer *assistant*.

**On 2026-12-27** (read from the farm's `/lol/self`) the PRO 6000 runs farm-v0.0.70 with **Basalt and
Qwen4-35B-A3B** (MXFP8; Basalt v0.10.0 since 2026-12-23 17:02, RESULTS): **48 people at once**, 524,288 tokens of
context each; Open WebUI's menu shows
*Qwen4-35B-A3B-MXFP8 · Basalt*. Measured on this card on 2026-12-23, the owner's editors closed: 32 people sending a
new ~4,000-token text at the same moment got their first word within 4.66–4.85 s for 95 % (the class rule's 5 s), and
16 within 2.45–3.24 s (RESULTS ▸ *Basalt's 16 seats on a DGX Spark* ▸ *And on the PRO 6000, the live farm*). So the table's 24 reads 48. Basalt's context and
people at once are set in the panel's **Basalt** section. A chat of 524,288 tokens holds more than a PDF the farm
reads: its document reader stops at 200 pages and 100 MB (`OCR_MAX_PAGES`, `OCR_MAX_MB`), so write **200** in the
students' sheet's `<160 or 80>`.

| If you see | What it means | What to do |
|---|---|---|
| *The farm is full* | All the seats taken (24 on Automatic). A seat frees 15 min after its holder's last question; a laptop that slept and came back with a new address keeps its old seat until then. | Wait, or in the Farm app panel ▸ Access ▸ *Free an idle seat after* 1 min ▸ **Apply changes** (put 15 back after the class). |
| Students on a farm with **2 seats** (a Spark) | The laptop chose another farm it heard in the room. | Step 2 of their sheet: one click on the class farm pins it. |
| `<farm> · not responding…` on the button | The laptop has not heard the farm for 12 s: Wi-Fi, or the farm restarting. | Check the Farm app shows the farm running; otherwise wait a minute. Do not restart the farm during the class unless nothing answers. |
| *The sandbox could not start* (Computer) | The Computer's drawing sandbox did not start in time on that laptop. | Close and reopen the Computer; if it stays, restart the app. (The real app's Preview passed this the night of 14 November; Live mode was not checked yet.) |
| Open WebUI says *Select a model* | The laptop first landed on another farm, then moved to the class farm: Open WebUI kept that farm's model, which the class farm does not have. | Click the model menu in the message box (bottom right), choose the class farm's model (once). |
| A PDF fails, or the answer ignores its end | One chat holds the farm's context: roughly 160 pages of text at 128k, 80 at 64k (the panel's *Context per person*). | Split the PDF, or ask about one part. |
| Creative coding or a Computer template is slow | *Think all* is ticked in the Computer's toolbar: the model thinks before writing (on Qwen3.6, alone on the farm: 24 s ticked, 11 s unticked; longer when the class shares it). | Untick it, or let it run and explore something else meanwhile. |
| The first start is slow on many laptops | Each laptop downloads about 1 GB (the chat engine) from the internet at the same time. | Start the install first, while you present. |
| Voice: *one recording at a time from this computer* | Speech allows one recording at a time per network address. Only matters if your Wi-Fi hides the laptops behind one address. | One student speaks at a time. |

**Web search** stays off for the class (untested with 30 people at once).
