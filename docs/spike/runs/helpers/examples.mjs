// HELPER_MODELS_PLAN step 1: the 160 examples of the three jobs, each with one right answer. Job 1 is the apps' door's own
// sixty requests (../apps_door/requests.json). Jobs 2 and 3 are written here (2026-12-29), half in French, on what a school's
// workshop says. A person has not checked them yet. Names are roles or invented things: nobody real.
import fs from 'node:fs';

/** Job 1's options, one line each: what the door tells a chat, and `none`. */
export const APPS = {
  photocraft: 'edit photos: crop, retouch, put text on a picture',
  vectorcraft: 'draw logos, icons and shapes as vectors (SVG)',
  designcraft: 'lay out printed pages: posters, leaflets, booklets',
  figcraft: 'design the screens of an app or a website',
  effectcraft: 'animated titles and visual effects for video',
  filmcraft: 'edit video clips, music and sound into a film',
  anicraft: 'draw a cartoon, frame by frame',
  cadcraft: 'exact 3D parts to make: measures, 3D printing, machining',
  blender: '3D models, scenes and pictures of them',
  twinmotion: 'walk through architecture, with light, seasons and people',
  unreal: 'games and real-time interactive 3D worlds',
  comfyq: 'make a new picture, video or sound from a description',
  computer: 'a chain that runs again and again, with sensors, boards, lamps, the camera',
  none: 'no app: a conversation, a question, a text, or something these apps do not do',
};
const apps = JSON.parse(fs.readFileSync(new URL('../apps_door/requests.json', import.meta.url), 'utf8'));
export const job1 = apps.map((r) => ({ id: `tool-${r.id}`, q: 'Which app fits this request best?', options: APPS, text: r.ask, right: r.want.length ? r.want : ['none'], ok: r.may }));

/** Job 2: six small sorts, as a person sets them on a Classify or a Condition box; ten texts each. */
const SORTS = [
  { key: 'mail', q: 'What is this message to the workshop about?', options: { question: 'asks for information', breakdown: 'something is broken', booking: 'wants to reserve a machine or a room', other: 'anything else' }, texts: [
    ['La découpeuse laser affiche une erreur et ne démarre plus.', 'breakdown'], ['Est-ce que l’atelier est ouvert pendant les vacances ?', 'question'],
    ['Je voudrais réserver l’imprimante 3D jeudi de 14 h à 16 h.', 'booking'], ['Merci encore pour votre aide hier, le diplôme s’est très bien passé !', 'other'],
    ['The big plotter leaves a white line across every print since this morning.', 'breakdown'], ['Could we have the photo studio for our group next Monday?', 'booking'],
    ['What thickness of plywood can the laser cut?', 'question'], ['Le casque VR numéro 3 ne se charge plus.', 'breakdown'],
    ['I left a grey scarf on the chair near the window.', 'other'], ['Peut-on bloquer la salle noire vendredi matin pour un tournage ?', 'booking']] },
  { key: 'visit', q: 'What does this visitor think of the exhibition?', options: { positive: 'liked it', negative: 'did not like it', mixed: 'liked some of it and disliked some of it' }, texts: [
    ['Magnifique, j’y retourne dimanche avec mes enfants.', 'positive'], ['Trop sombre, on ne pouvait rien lire et il faisait froid.', 'negative'],
    ['Les sculptures sont superbes, mais l’attente d’une heure gâche tout.', 'mixed'], ['I have never seen light used so well. Bravo to the students.', 'positive'],
    ['Boring. Half of the screens were off.', 'negative'], ['Lovely rooms, awful sound: I left with a headache.', 'mixed'],
    ['Je ne m’attendais à rien et je suis sorti bouleversé.', 'positive'], ['Pas un mot d’explication nulle part. On ressort comme on est entré.', 'negative'],
    ['Great idea and nice staff, though the film was far too long.', 'mixed'], ['Une vraie perte de temps.', 'negative']] },
  { key: 'deadline', q: 'Does this text give a deadline?', options: { yes: 'a date or a time by which something must be done', no: 'no such date or time' }, texts: [
    ['Merci de rendre vos fichiers avant mardi midi.', 'yes'], ['Les fichiers doivent être en PDF, sans marges.', 'no'],
    ['Applications close on 14 March.', 'yes'], ['The jury liked your second proposal better.', 'no'],
    ['L’exposition a ouvert le 3 octobre devant deux cents personnes.', 'no'], ['Il me faut la maquette pour demain matin, dernier délai.', 'yes'],
    ['Last year the workshop was closed on 2 May.', 'no'], ['Send me the final cut by Friday, please.', 'yes'],
    ['Vous avez jusqu’à la fin du mois pour choisir votre option.', 'yes'], ['Prévoyez des gants et des lunettes pour l’atelier métal.', 'no']] },
  { key: 'lamp', q: 'What should the lamp do?', options: { on: 'switch on', off: 'switch off', colour: 'change colour', nothing: 'the sentence is not an order for the lamp' }, texts: [
    ['On n’y voit plus rien ici, tu peux éclairer ?', 'on'], ['Mets-la en bleu.', 'colour'], ['Good night, kill the light.', 'off'],
    ['Hier la lampe était rouge, c’était joli.', 'nothing'], ['Lumière, s’il te plaît.', 'on'], ['Make it a bit more orange.', 'colour'],
    ['J’ai acheté une lampe pour ma chambre.', 'nothing'], ['Plus besoin de lumière, merci.', 'off'], ['Could you turn the lamp on?', 'on'], ['I like how this room feels in the morning.', 'nothing']] },
  { key: 'urgent', q: 'Must someone act now?', options: { now: 'danger, or damage going on', later: 'it can wait' }, texts: [
    ['Ça sent le brûlé près du four à céramique.', 'now'], ['Il faudra racheter du papier A3 un de ces jours.', 'later'], ['Water is dripping onto the electrical panel.', 'now'],
    ['The door of locker 12 squeaks.', 'later'], ['Un étudiant s’est coupé profondément à la scie.', 'now'], ['Pensez à mettre à jour l’affiche des horaires.', 'later'],
    ['The 3D printer is smoking and nobody is in the room.', 'now'], ['The clock in the hall is two minutes slow.', 'later'], ['La batterie du robot gonfle et devient brûlante.', 'now'], ['On pourrait repeindre l’atelier cet été.', 'later']] },
  { key: 'subject', q: 'Which school subject does this note belong to?', options: { sound: 'sound and music', image: 'photo, video, drawing', object: 'objects, furniture, materials', space: 'rooms, buildings, exhibitions' }, texts: [
    ['Enregistrer la rue à six heures du matin, puis ralentir la bande.', 'sound'], ['Chaise en contreplaqué cintré, trois pièces, sans vis.', 'object'], ['Contre-jour, 1/500 s, grain très visible.', 'image'],
    ['A corridor that narrows so that visitors slow down.', 'space'], ['Loop the heartbeat under the voice, then cut to silence.', 'sound'], ['Storyboard: six frames, the last one empty.', 'image'],
    ['Un tabouret empilable en liège et acier.', 'object'], ['Où placer l’entrée pour que l’on voie d’abord la cour ?', 'space'], ['Mug with two handles, for hands that shake.', 'object'], ['Accorder les verres : do, mi, sol.', 'sound']] },
];
export const job2 = SORTS.flatMap((s) => s.texts.map(([text, right], i) => ({ id: `${s.key}-${i + 1}`, q: s.q, options: s.options, text, right: [right], ok: [] })));

/** Job 3: sentences into fields. A field the sentence does not give is null: inventing one is the error to catch. */
const n = 'number'; const s = 'string';
const FORMS = [
  { key: 'object', what: 'an object to make', fields: { shape: [s, 'cube, sphere, cylinder or cone, in English'], size_cm: [n, 'its size in centimetres'], colour: [s, 'in English'], count: [n, 'how many'] }, items: [
    ['A 20 cm red cube, two of them.', ['cube', 20, 'red', 2]], ['Trois sphères bleues de 5 cm.', ['sphere', 5, 'blue', 3]], ['Un cylindre vert.', ['cylinder', null, 'green', 1]],
    ['One white cone, half a metre high.', ['cone', 50, 'white', 1]], ['Il me faut quatre cubes de 12 cm.', ['cube', 12, null, 4]], ['A dozen black spheres, 30 mm each.', ['sphere', 3, 'black', 12]],
    ['Une sphère jaune d’un mètre.', ['sphere', 100, 'yellow', 1]], ['Two grey cylinders.', ['cylinder', null, 'grey', 2]], ['Cinq petits cônes orange de 8 cm.', ['cone', 8, 'orange', 5]], ['Make a pink cube of 1.5 cm.', ['cube', 1.5, 'pink', 1]]] },
  { key: 'booking', what: 'a reservation', fields: { what: [s, 'laser, printer, studio or room, in English'], day: [s, 'the weekday in English, lower case'], from: [s, 'HH:MM, 24 hours'], to: [s, 'HH:MM, 24 hours'] }, items: [
    ['Je réserve la découpeuse laser jeudi de 14 h à 16 h.', ['laser', 'thursday', '14:00', '16:00']], ['The photo studio on Monday from 9 to 11:30 am.', ['studio', 'monday', '09:00', '11:30']],
    ['L’imprimante mardi à partir de 10 h 15.', ['printer', 'tuesday', '10:15', null]], ['Could I have the room on Friday?', ['room', 'friday', null, null]],
    ['Studio photo mercredi, 13 h 30 à 18 h.', ['studio', 'wednesday', '13:30', '18:00']], ['Laser, Saturday, 2 pm to 5 pm.', ['laser', 'saturday', '14:00', '17:00']],
    ['La salle lundi jusqu’à midi.', ['room', 'monday', null, '12:00']], ['Book the printer for Thursday, 8:45 to 9:30 in the morning.', ['printer', 'thursday', '08:45', '09:30']],
    ['Vendredi, la laser, de 9 h à 10 h.', ['laser', 'friday', '09:00', '10:00']], ['The studio, please, Tuesday evening from 6 to 8.', ['studio', 'tuesday', '18:00', '20:00']]] },
  { key: 'print', what: 'a print order', fields: { format: [s, 'A5, A4, A3, A2, A1 or A0'], copies: [n, 'how many'], sides: [n, '1 or 2'], ink: [s, 'colour or black'] }, items: [
    ['Cinquante A4 recto verso en noir et blanc.', ['A4', 50, 2, 'black']], ['One A0 poster in colour.', ['A0', 1, null, 'colour']], ['200 flyers A5, couleur, imprimés des deux côtés.', ['A5', 200, 2, 'colour']],
    ['Ten A3 sheets, single-sided.', ['A3', 10, 1, null]], ['Deux affiches A2 en couleur.', ['A2', 2, null, 'colour']], ['A3, black and white, thirty copies, both sides.', ['A3', 30, 2, 'black']],
    ['Il me faut quinze exemplaires en A4.', ['A4', 15, null, null]], ['Print it once on A1.', ['A1', 1, null, null]], ['Vingt-cinq A5 recto seul, noir.', ['A5', 25, 1, 'black']], ['A hundred A4 in colour, one side only.', ['A4', 100, 1, 'colour']]] },
  { key: 'light', what: 'an order for the lights', fields: { room: [s, 'hall, workshop, kitchen or studio, in English'], action: [s, 'on, off or dim'], level: [n, 'brightness, 0 to 100'] }, items: [
    ['Allume la cuisine.', ['kitchen', 'on', null]], ['Dim the studio to 30 percent.', ['studio', 'dim', 30]], ['Éteins le hall, s’il te plaît.', ['hall', 'off', null]], ['Workshop lights off.', ['workshop', 'off', null]],
    ['Baisse la lumière de l’atelier à 15 %.', ['workshop', 'dim', 15]], ['Turn the hall on.', ['hall', 'on', null]], ['Tamise le studio à la moitié.', ['studio', 'dim', 50]], ['Kitchen down to a quarter.', ['kitchen', 'dim', 25]],
    ['Coupe la lumière du studio.', ['studio', 'off', null]], ['Switch the workshop on, please.', ['workshop', 'on', null]]] },
];
export const job3 = FORMS.flatMap((f) => f.items.map(([text, v], i) => ({ id: `${f.key}-${i + 1}`, what: f.what, fields: f.fields, text, right: Object.fromEntries(Object.keys(f.fields).map((k, j) => [k, v[j]])) })));
export const french = (t) => /[éèêàùçôîœ’]|\b(le|la|les|un|une|de|des|du|en|je|il|et|pour|une|deux|trois|quatre|cinq)\b/i.test(t) && !/\b(the|a|of|please|to|on|in|for)\b/i.test(t);

if (process.argv[1] && process.argv[1].endsWith('examples.mjs')) {
  const bad = [...job1, ...job2].filter((x) => x.right.concat(x.ok).some((r) => !(r in x.options)));
  const fr = (l) => l.filter((x) => french(x.text)).length;
  console.log({ job1: job1.length, job2: job2.length, job3: job3.length, french: [fr(job1), fr(job2), fr(job3)], unknownLabels: bad.map((x) => x.id) });
  console.log(new Set([...job1, ...job2, ...job3].map((x) => x.id)).size, 'ids');
}
