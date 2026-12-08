// @ts-check
// The Trace box (docs/plans/SVG_TRACE_PLAN.md). One file per unit, same namespace: see strings/parts-text.en.mjs for
// why.
import { registerStrings } from '../core/i18n.mjs';

registerStrings('parts', {
  traceLabel: 'Trace',
  traceIn: 'picture',
  traceKind: 'The picture is',
  traceKindHint: 'A drawing comes back in a few seconds. A photo takes up to two minutes, and the farm draws it more freely so it does not get stuck.',
  traceKindDrawing: 'A drawing (a chart, a diagram, a plan, a logo, a worksheet)',
  traceKindPhoto: 'A photo (a phone photo, a picture with light and texture)',
  traceHint: 'Redraws a picture as an SVG you can edit: shapes, colours and real text. The farm’s SVG tracer draws it; the farm keeps neither the picture nor the SVG. Wire it to a Preview to see it, or to a File to save it.',
  traceEmpty: 'No picture: wire an Image box into this box.',
  traceNotImage: 'This box traces a picture: wire an Image box into it.',
  traceUnreadable: 'This picture could not be read.',
  traceNoFarm: 'Tracing needs a farm: connect to one first.',
  traceNoTracer: 'The farm offers no SVG tracer right now: its operator turns on “SVG tracer” in the farm panel (Plugins).',
  // HUMAN_TESTS T1 (the owner, 2026-12-08): switched on in the panel but not running (most often no room on the GPU).
  traceNotRunning: 'The farm’s SVG tracer is switched on but not running: most often the GPU had no room for it. Its operator sees why in the farm panel; restarting the farm makes room.',
  traceSending: 'Sending the picture to the farm…',
  traceWaiting: 'Waiting for the farm: {n} ahead of this one.',
  traceDrawing: 'The farm is drawing: {n} tokens so far.',
  traceDone: 'Traced in {seconds} s ({tokens} tokens).',
  traceStopped: 'Stopped.',
  traceBroken: 'The farm’s drawing is not an SVG that can be used ({message}). Try again, or choose the other kind of picture.',
  traceErrKey: 'The farm refused this computer’s key for its SVG tracer. Reconnect to the farm (with its password, if it has one).',
  traceErrBusy: 'The farm’s SVG tracer is busy with other pictures: press Run all again in a moment.',
  traceErrTooBig: 'This picture is too big to trace (20 MB at most). Make it smaller first.',
  traceErrType: 'The farm traces PNG, JPEG, WebP, GIF and BMP pictures only.',
  traceErrWarming: 'The farm’s SVG tracer is still starting: press Run all again in a minute.',
  traceErrLoop: 'The farm’s drawing went round in circles and was stopped. If this is a photo, choose “A photo”; otherwise try a simpler picture.',
  traceErrLong: 'This picture has too much detail to draw in one go. Crop it, or try a simpler picture.',
  traceErrIncomplete: 'The farm sent back no complete drawing. Try again.',
  traceErrTimeout: 'The farm took too long to draw this picture.',
  traceErrFarm: 'The farm’s SVG tracer did not answer ({message}).',
});
