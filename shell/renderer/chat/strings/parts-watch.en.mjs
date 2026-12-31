// @ts-check
// The Watch box (docs/plans/COMPUTER_SENSES_PLAN.md). One file per unit, same namespace: see strings/parts-text.en.mjs
// for why.
import { registerStrings } from '../core/i18n.mjs';

registerStrings('parts', {
  watchLabel: 'Watch',
  watchStart: '● Start',
  watchStartHint: 'Opens the camera and starts looking. Only this button opens it: Run all, ▶ and a Trigger never do.',
  watchStop: '■ Stop',
  watchStopHint: 'Stops looking. The camera’s light goes off.',
  watchCameraOn: '● Camera on',
  watchCameraOnHint: 'The pictures are analysed on this computer. They are neither sent nor kept. The camera closes at ■ Stop, or as soon as you leave the Computer.',
  watchPicture: 'What the camera sees, with what was found drawn on it',

  watchJob: 'Look for',
  watchJobHands: 'Hands',
  watchJobBody: 'A body',
  watchJobFace: 'A face',
  watchJobObjects: 'Objects',
  watchMirror: 'Like a mirror',
  watchMirrorHint: 'On: moving to your left moves you to the left of the picture, as in a mirror. Off: as the camera sees you.',

  watchStateOff: 'Camera off',
  watchStateGetting: 'Getting what it needs: {n} %',
  watchStateStarting: 'Getting ready',
  watchStateOn: '{n} found · {perSec} pictures a second',
  watchStateOnOne: '1 found · {perSec} pictures a second',
  watchStateOnNone: 'Nothing found · {perSec} pictures a second',
  watchStateError: 'Stopped',
  watchNotHere: '“{job}” is not available in this version of LlmOnLan. Choose something else to look for.',
  watchFirst: 'The first Start downloads {mb} MB, once.',
  watchLive: 'A Preview that is ▶ Live hears every picture, without a wire. The boxes wired after this one get a value about twice a second.',
  watchSlow: 'This computer is slow at this: {perSec} pictures a second. Hands, a body and a face are lighter than objects.',
  watchOnCard: 'On the graphics card.',
  watchOnProcessor: 'On the processor.',
  watchNoCard: 'The graphics card could not be used.',
  watchNoCardWhy: 'The graphics card could not be used: {why}',
  watchAsks: 'A box after this one asks the farm or the web, so it gets a value every {gap} seconds at most, {perHour} an hour.',

  errWatchNoPress: 'Press ● Start on this box: only a person opens the camera.',
  errWatchNothingYet: 'The camera is still getting ready.',
  errWatchNoDoor: 'This version of LlmOnLan cannot get what Watch needs. Update it.',
  errWatchOffline: 'Watch needs {mb} MB from the internet the first time, and this computer could not reach it. Connect it, then press ● Start again.',
  errWatchGone: 'The file Watch needs is not where it should be ({name}). Update LlmOnLan, or tell the person who looks after it.',
  errWatchSum: 'The file that came back is not the one we published ({name}), so it was thrown away. A network that rewrites downloads does this: try another one.',
  errWatchDisk: 'Watch could not save what it downloaded: {why}',
  errWatchLoad: 'This computer could not start it: {why}',
  errWatchSee: 'It stopped looking: {why}',
  errWatchLate: 'It took too long over one picture, so it was stopped. Press ● Start to look again.',
  // One process for every closed page: a loop in a sketch ends this one too (sandbox/host.mjs endProcess).
  errWatchEnded: 'It was stopped, and the camera closed: something running beside it, or the box itself, stopped answering. Press ● Start to look again.',
  errWatchAsked: 'It tried to reach the internet, which it must never do. It was stopped, and nothing left this computer.',
  errWatchRefused: 'The camera was refused. Allow it for LlmOnLan in this computer’s privacy settings.',
  errWatchNoCamera: 'No camera answered. Plug one in, or close the program that uses it.',
  errWatchUnplugged: 'The camera went away.',
});
