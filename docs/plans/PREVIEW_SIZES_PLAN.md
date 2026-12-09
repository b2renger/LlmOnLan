# PREVIEW_SIZES_PLAN: LOL Vibe's Preview at a phone's, a tablet's or a projector's size

**Status: proposed 2026-12-09 10:10 (by day), for the owner's yes.** The owner, the same day: *"In the coding env I
would also like to be able to change the screen size and test on several configurations of screens like the inspector
in chrome or firefox."* Size **S**. Client only.

## Today (read in the code, 2026-12-09)

- The project's **Preview** is one iframe (`computer/host.mjs` `servedFrame`, made in `ui/project-panel.mjs`
  `mountFrame`) that fills the panel (`.chat-proj-frame`, `css/projects.css:101`). The page sees the panel's size, and
  nothing else.
- **Open in browser** already opens the page in Chrome or Firefox, whose own device mode emulates sizes, pixel density
  and touch (Chrome: F12, then Ctrl+Shift+M; Firefox: Ctrl+Shift+M). The guide does not say so.

## The proposal

1. **A size menu in the Preview's bar**, beside **Reload** and **Annotate**: *Fit* (today's), *Phone* 390 × 844,
   *Tablet* 820 × 1180, *Laptop* 1366 × 768, *Projector* 1280 × 720, *Desktop* 1920 × 1080, and *Custom* (two number
   boxes). A **⟲** button swaps width and height (portrait, landscape).
2. **How:** the iframe gets that size in CSS pixels, so the page's media queries, `innerWidth` and a canvas's size are
   the device's; it is scaled down to fit the panel (`transform: scale`), never up, and the bar says it: *"390 × 844 ·
   71 %"*. *Fit* is today's frame, untouched.
3. **Kept per project** while the app runs (like the panel's other choices); *Fit* at each start.
4. **Annotate** keeps working at a size: the picture is what the frame shows, and the sentence the agent gets names
   the size (*"… seen at 390 × 844 (Phone)"*), so a request like "the menu overlaps on a phone" says on which screen.
5. **Not emulated** (said in the menu's tooltip and the guide): the screen's pixel density, touch, the browser's name.
   Those need the browser's own device mode: **Open in browser**, then F12 and Ctrl+Shift+M (Chrome). The guide's Preview section says
   both.
6. **Tests:** a unit test for the sizing (the scale for a size in a panel, the swap, Custom's bounds 200–4000); a
   harness scenario: a page that prints `innerWidth × innerHeight` and a media query's result, read in the frame at
   Phone, rotated, and Fit; Annotate's sentence names the size.

## Left out, unless the owner asks

- **Several sizes side by side** (phone, tablet and desktop at once): three live copies of the page. A shader page then
  runs three times on the laptop's graphics card. Could be a later step: *"All sizes"*, a still picture of each.

## Privacy

Nothing new leaves the computer; `privacy.md` is unchanged.

## Questions for the owner

1. **Build it (1–6)?** Recommended: yes. *Default if no answer:* not built; Open in browser, then the browser's device mode, is the way.
2. **The list of sizes:** the six above, or others (a school's own laptops, the class's projector)? *Default if no
   answer:* the six above.
