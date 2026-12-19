# Bug reports, week 51

**1. Lina (motion design, 2nd year).** My square moves through three keys. I put `ease: 'outCubic'` on the second key
because I want the square to slow down as it arrives there. But the first move stays linear, and it is the move that
leaves the second key that gets the easing.

**2. Tom (installation, 3rd year).** My light fades up and back with `yoyo: true` and `loop: 2`. While it plays it is
fine. But when the timeline has finished, the light jumps back to full brightness and stays there. It should rest
where the second pass ended, in the dark.

**3. Inès (generative, 1st year).** My dot's track ends at 2 seconds, in a timeline that lasts 5. After 2 seconds the
dot should stay on its last key. It keeps drifting further and further in the same direction until the timeline ends.
