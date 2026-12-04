// @ts-check
// K6-U3's strings: the Sound box (addendum KF-6). Keys the kickoff resolves elsewhere are frozen BY
// NAME (`parts.audioLabel`, `parts.audioEmpty`, `parts.audioValue`); K6-U3 owns the words. Every
// refusal says WHY and WHAT WOULD MAKE IT WORK (build rule 6); none of them claims a model can or
// cannot listen — that is the "takes:" line's job, from what the farm said (build rule 7).
import { registerStrings } from '../core/i18n.mjs';

registerStrings('parts', {
  audioLabel: 'Sound',
  audioEmpty: 'Drop a sound file here or click to choose one — or record one with ● Record.',
  // What flows on, as TEXT, because no verified path carries the sound itself (addendum KF-1).
  audioValue: 'Sound file “{name}” ({duration}, {mb} MB). The sound itself was not sent: {why}',
  audioUnnamed: 'sound',
  // The player.
  audioPlay: '▶ Play',
  audioStop: '■ Stop',
  audioPlayAria: 'Play {name}',
  audioStopAria: 'Stop playing {name}',
  audioPlayHint: 'Play the sound here, on this computer',
  audioStopHint: 'Stop playing',
  audioTime: '{at} / {duration} · {mb} MB',
  audioReplace: 'Replace',
  audioReplaceHint: 'Choose another sound file for this box',
  audioRemoveHint: 'Take the sound out of this box',
  audioRecord: '● Record',
  audioRecordHint: 'Record from this computer’s microphone (up to {min} minutes); press again to stop. It takes the place of any sound in this box. The recording is kept on this computer; it goes to the farm only when Listen is on.',
  audioRecording: '■ Stop · {time}',
  audioRecordingHint: 'Stop recording and keep it in this box',
  audioRecordEmpty: 'Nothing was recorded — press ● Record and speak, then ■ Stop.',
  audioMicRefused: 'The microphone was refused. Allow it for apps in Windows Settings ▸ Privacy ▸ Microphone (or the system settings on a Mac), then try again.',
  audioNoMic: 'No microphone was found on this computer.',
  audioRemove: 'Remove',
  audioReading: 'Reading the sound…',
  audioLoading: 'Getting the sound ready…',
  // Refusals, at intake (a drop on the box, the picker, or a drop on the canvas).
  audioTooBig: '“{name}” is {mb} MB, over the {capMb} MB a Sound box keeps. Try a shorter or more compressed file (an .mp3 or .ogg).',
  audioTooLong: '“{name}” lasts {duration}, longer than the {cap} a Sound box keeps. Cut it shorter and drop it again.',
  // Said from the file's headers or a decoded start, BEFORE the whole file is decoded.
  audioTooLongAbout: '“{name}” lasts about {duration}, longer than the {cap} a Sound box keeps. Cut it shorter and drop it again.',
  audioLengthUnknown: 'This computer cannot tell how long “{name}” is without decoding all of it, which could use a lot of memory, so it was not kept. Save it as WAV, MP3, OGG, FLAC or M4A and drop it again.',
  audioUndecodable: 'This computer cannot play “{name}”: it is not a sound file it knows how to read. WAV, MP3, OGG, FLAC and M4A files work.',
  audioEmptyFile: '“{name}” is empty. Drop a file that has sound in it.',
  audioNotSound: '“{name}” is not a sound file, so this box cannot hold it. Drop it on an empty part of the canvas instead, and the Computer makes the right box for it.',
  audioNoStore: 'This build of the Computer cannot keep files, so the sound was not kept.',
  audioNoPlayer: 'This window cannot play sound.',
  // Ecosystem plan v2 §3.3: Listen — the farm writes down what is said.
  audioListen: 'Listen: write down what is said',
  audioListenHint: 'On: at each run this sound goes to the farm’s speech to text, which writes down what is said and keeps nothing; the words flow on instead of the sound. Off: the sound never leaves this computer.',
  audioNoStt: 'This farm cannot listen: its Speech to text plugin is off or not running. The farm’s operator can turn it on in the farm panel.',
  audioSttErr_unauthorized: 'The farm refused the speech-to-text key — the farm may have restarted. Run again in a few seconds.',
  audioSttErr_busy: 'The farm is busy writing down a recording (maybe your previous run’s). Run again in a moment — nothing was lost.',
  audioSttErr_warming: 'The farm is still loading its speech-to-text model. Run again in a few seconds.',
  audioSttErr_tooBig: 'This recording is too big for the farm to write down.',
  audioSttErr_unreadable: 'The farm could not read this recording.',
  audioSttErr_farm: 'The farm’s speech-to-text service answered badly ({message}).',
  audioSttErr_timeout: 'The farm did not finish writing this recording down within five minutes.',
  audioSttErr_network: 'The farm’s speech-to-text service could not be reached: {message}',
  audioSttEmpty: 'The farm heard no words in this recording.',
});
