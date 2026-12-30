# ComfyQ from the chat, for everything it can make

**Status: approved by the owner, 2026-12-30 19:37** (*"yes I also want to generate audio and basically anything comfyQ can
generate"*), with the sentence for [privacy.md](../context/privacy.md) in *What leaves the computer* below. Not built yet: it
comes after client v0.2.34. Written 2026-12-30.

## What a person gets

In **LOL Chat** (Open WebUI), with the *ComfyQ* tool on:

| They ask | Today | After |
|---|---|---|
| a picture from words | made in the chat | the same |
| a picture changed | made, through Open WebUI's *Image* | the same |
| a song, a sound, a video from words | booked, then **a link** to ComfyQ's machine | booked, then **a player in the answer** |
| a 3D model from a picture, a video from a picture, a voice or a song changed | *"make it on ComfyQ's own page"* | a window asks for the file, the job is booked, the result is in the answer |
| a 3D file | a link | a link, and which of this computer's apps opens it |

## What exists already

- The hand-over to ComfyQ's own server (`shell/src/main/comfyqOwn.ts`): the list, the guide, the booking, the pictures kept on
  this computer. It hides `comfyq_upload`, because a model has no bytes to send, and says *"on ComfyQ's own page"* for a card
  that needs a file (`howFor`, `cardsFor`).
- A file window for the creative apps (`appsDoor.ts` `askFile`, and `pick` in `index.ts`): it waits, it survives the 300 s
  after which Open WebUI drops a call, a pick made late goes to the next call, Cancel is said to the model.
- ComfyQ's rules for a file (its `docs/mcp.md`): sent to **the card's own machine**, `POST /upload`, 150 MB at most; pictures
  within the card's box (`fitInside` in the guide, 1920×1080 either way round for most); HEIC refused.
- Open WebUI draws `<audio>ADDRESS</audio>` and `<video>ADDRESS</video>` written in an answer as players (read in 0.14.3's page,
  2026-12-30; to be seen in a real answer at step 1). So nothing of Open WebUI is touched.

## Steps

1. **The results play in the answer.** A finished job's sounds and videos come with the line to write, as its pictures do. A sound
   or a video of up to 150 MB is kept in the data folder like a picture, so that it still plays when ComfyQ has cleared it; a
   larger one stays a link. **S.**
2. **`give_file`, a tool of ours beside ComfyQ's** (`card`, `input`): the window says the card, the file it wants and the machine it
   goes to. The file picked is checked by its kind and size, a PNG or JPEG too large for the card's box is made smaller here,
   it is sent to that machine, and the model receives the reference to book with. The words for a card that needs a file change
   from *"on ComfyQ's own page"* to *"call give_file"*. `askFile`'s waiting is shared, not copied. **M.**
3. **The model's words** measured on Qwen4: thirty requests (a song, a video of a picture, a 3D model of a photo, a sound cleaned, a
   refused window), each judged on: the right card, one window, one booking, the line in the answer. Against a stand-in ComfyQ
   that speaks its contract, so no real job is booked. **S.**
4. **One real job of each kind** on the owner's ComfyQ, when they say so: a sound, a video from a picture, a 3D model from a picture.
5. **The Docs:** tutorials 8, 9 and 11 say it, with pictures retaken by their script.

## What leaves the computer

The sentence the owner approved, to write in privacy.md **in the commit that builds step 2**:

> When you ask Open WebUI's ComfyQ tool for a card that works from a file (3D from a picture, a video from a picture), a window
> of LlmOnLan asks you to pick that file; the file you pick goes from this computer straight to the ComfyQ machine that has the
> card, which keeps it with the result until its operator clears it.

Nothing goes without a pick: Cancel sends nothing, and the model never chooses a file by itself.

## Limits said to the person

- A picture in a format this computer cannot make smaller (WebP, GIF, HEIC) and too large for the card: *"save it as PNG or JPEG"*.
- A machine with a password is passed over, as today.
- ComfyQ's queue is shared: a job from the chat has no priority, and the booking says how many are ahead.

## Not in this plan

A picture already in the chat given to a 3D card without the window: Open WebUI gives a tool the words only, never the file. The
person picks it once in the window.
