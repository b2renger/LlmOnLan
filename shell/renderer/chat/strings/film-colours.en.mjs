// @ts-check
// Strings for a person's own colours in a film (ui/film-colours.mjs, docs/plans/MOTION_IDEAS_PLAN.md step 6).
import { registerStrings } from '../core/i18n.mjs';

registerStrings('filmcol', {
  // ---- the last line of the list of colours, and the one of a film that has them
  choose: 'Your colours…', now: 'Your colours', again: 'Change your colours…',
  title: 'Your colours',
  ground: 'Background', ink: 'Ink', a: 'Colour 1', b: 'Colour 2', c: 'Colour 3',
  pick: '{name}: choose it', code: '{name}: its code, like #1f4fa3',
  use: 'Use these colours', tipUse: 'The film is drawn again with them at once. Nothing is asked of the agent.',
  last: 'My last colours', tipLast: 'The ones you used last on this computer.',
  cancel: 'Cancel',
  // ---- what is wrong with them: a colour that is none is refused; two that are too close are said, and it is the person who chooses
  notColour: '{name}: “{is}” is not a colour. Write # and six digits or letters from a to f, like #1f4fa3.',
  noColour: '{name} has no colour. Write # and six digits or letters from a to f, like #1f4fa3.',
  tooCloseInk: 'Ink and background are too close: the words will be hard to read.',
  tooClose: '{name} and the background are too close: what is drawn or written in {name} will be hard to see.',
  neon: 'Neon shines in the dark: its background is the darker of your background and your ink, darker still, and a dark colour is made brighter.',
  riso: 'This print is made on light paper: the lighter of your background and your ink is its background.',
  inFile: 'The colours written in film.json are not used, because one of them is not a colour ({name}: {is}). The film has the colours of its style until you choose yours again.',
});
