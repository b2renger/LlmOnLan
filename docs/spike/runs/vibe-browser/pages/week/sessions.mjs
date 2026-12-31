export const GROUPS = { everyone: 'Everyone', print: 'Print', film: 'Film', object: 'Object' };
// day: 1 is Monday; hours in tens, 13.5 is 13:30
export const SESSIONS = [
  { day: 1, from: 9, to: 10.5, group: 'all', name: 'Welcome and groups', room: 'Hall' },
  { day: 1, from: 11, to: 12.5, group: 'print', name: 'Paper and ink', room: 'Room 2' },
  { day: 1, from: 14, to: 16, group: 'film', name: 'Cameras, first hour', room: 'Studio' },
  { day: 1, from: 16.5, to: 18, group: 'object', name: 'Clay', room: 'Workshop' },
  { day: 2, from: 9, to: 12, group: 'object', name: 'Moulds', room: 'Workshop' },
  { day: 2, from: 13.5, to: 15.5, group: 'print', name: 'Letterpress', room: 'Room 2' },
  { day: 2, from: 16, to: 18, group: 'film', name: 'Sound', room: 'Studio' },
  { day: 3, from: 9, to: 11, group: 'film', name: 'Light', room: 'Studio' },
  { day: 3, from: 11.5, to: 13, group: 'object', name: 'Firing the kiln', room: 'Yard' },
  { day: 3, from: 14, to: 17, group: 'print', name: 'Silkscreen, two colours', room: 'Room 2' },
  { day: 3, from: 14, to: 15.5, group: 'all', name: 'Talk: Ines Falk', room: 'Hall' },
  { day: 4, from: 9, to: 11.5, group: 'print', name: 'Binding', room: 'Room 2' },
  { day: 4, from: 12, to: 13, group: 'all', name: 'Lunch together', room: 'Yard' },
  { day: 4, from: 14, to: 16.5, group: 'film', name: 'Editing', room: 'Room 5' },
  { day: 4, from: 16.5, to: 18, group: 'object', name: 'Glaze', room: 'Workshop' },
  { day: 5, from: 9, to: 12, group: 'all', name: 'Hanging the show', room: 'Hall' },
  { day: 5, from: 14, to: 16, group: 'all', name: 'Everyone shows', room: 'Hall' },
  { day: 5, from: 16, to: 18, group: 'all', name: 'Drinks', room: 'Yard' },
];
