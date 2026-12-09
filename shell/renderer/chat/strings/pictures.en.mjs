// @ts-check
// Strings for a picture dropped, pasted or picked in a LOL Vibe chat (app/pictures.mjs, DROP_TO_MESSAGE_PLAN).
import { registerStrings } from '../core/i18n.mjs';

registerStrings('pictures', {
  addToMessage: 'Add to message',
  addToProject: 'Add to project’s code',
  // VIBE_REDESIGN_PLAN C1: the two above as one + beside the message box, its menu naming where the picture goes.
  addPicture: 'Add a picture',
  menuToMessage: 'Add a picture to the message',
  menuToProject: 'Add a picture to the project’s code',
  tipAddToMessage: 'Pick a picture for the model to see with your message. You can also drop or paste it on the chat.',
  tipAddToProject: 'Pick a picture or an SVG to save in the project’s refs/ folder, for the page to use. You can also hold Shift as you drop it on the chat.',
  chipToProject: 'Add to project’s code instead',
  dropHint: 'Drop: with your message · Hold Shift: into the project’s code',
  blind: 'This chat’s model ({model}) does not see pictures, so the picture was not added. Choose one that does in the model menu, then add it again.',
  unknown: 'The farm does not say whether this chat’s model ({model}) sees pictures, so the picture was not added. Choose another model in the model menu, or ask the farm’s operator.',
  noModel: 'none chosen',
  tooMany: 'At most {max} pictures go with one message: the others were not added.',
  needsProject: 'Pictures go into a project’s code, and this chat has none: open the side panel ▸ Project ▸ New project. To send the picture with your message instead, drop it without Shift.',
  svgPlain: 'An SVG is text, not a picture the model sees: it goes into a project’s code (side panel ▸ Project). To send it with your message, drop a PNG or JPEG of it.',
  other: 'Only pictures (PNG, JPEG, GIF, WebP, BMP, AVIF) go with a message, and SVG files into a project’s code. A text file can go in a project’s folder (Open folder); PDF, Word and Excel files are not read yet.',
  alt: 'A picture sent with this message',
  // The message's own text when it carries only pictures (the coding agent needs words).
  onlyPicture: 'See the attached picture.',
  // An older picture in a long chat, or one for a model that does not see pictures: the request carries these words.
  placeholder: '[a picture]',
});
