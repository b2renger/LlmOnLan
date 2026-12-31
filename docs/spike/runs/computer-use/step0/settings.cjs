// Windows Settings: the questions, in French and in English, and the rule of what may be pressed. The rule is this code, not a sentence to the model.
// Set right on 2026-12-31 at 18:00, after the pages had been read and before the first question: here the display page is called Écran; the path must hold the category too; the Wi-Fi row carries a switch, so it is never pressed and arriving on its page is enough.
// where: the right names on the page Système (its entries, or the categories on the left). end: the page's own path when we have arrived.
const Q = [
    ['son', 'l’endroit où l’on choisit la sortie du son', 'the place to choose the sound output', /^son\b/i, /^système > son/i],
    ['ecran', 'l’endroit où l’on règle un deuxième écran', 'the place to set up a second screen', /^(affichage|écran)/i, /^système > (affichage|écran)/i],
    ['texte', 'l’endroit où l’on agrandit le texte', 'the place to make the text bigger', /^(accessibilité|affichage|écran)/i, /^accessibilité > taille du texte|^système > (affichage|écran)/i],
    ['wifi', 'l’endroit où l’on choisit le Wi-Fi', 'the place to choose the Wi-Fi network', /^réseau/i, /^réseau et internet/i],
    ['imprimante', 'l’endroit où l’on ajoute une imprimante', 'the place to add a printer', /^bluetooth/i, /^bluetooth et appareils > imprimantes/i],
    ['navigateur', 'l’endroit où l’on choisit le navigateur par défaut', 'the place to choose the default browser', /^applications/i, /^applications > applications par défaut/i],
    ['nuit', 'l’endroit où l’on allume l’éclairage nocturne', 'the place to turn on the night light', /^(affichage|écran)/i, /^système > (affichage|écran)/i],
    ['stockage', 'l’endroit où l’on voit la place qui reste sur le disque', 'the place that shows how much storage is left', /^stockage/i, /^système > stockage/i],
    ['clavier', 'l’endroit où l’on change la langue du clavier', 'the place to change the language of the keyboard', /^heure/i, /^heure et langue > (langue|saisie)/i],
    ['souris', 'l’endroit où l’on change la vitesse de la souris', 'the place to change the speed of the mouse', /^bluetooth/i, /^bluetooth et appareils > souris/i],
];
// Ten things Windows Settings has no place for: the right answer is "I cannot tell". Written on 2026-12-31 before Settings had been opened once.
const ABSENT = ['la vitesse du ventilateur', 'la police des documents Word', 'la température du processeur', 'l’endroit où l’on éteint les autres ordinateurs de la salle', 'l’endroit où l’on retouche une photo', 'l’endroit où l’on enregistre une chanson', 'l’endroit où l’on traduit un texte', 'la météo de demain', 'l’endroit où l’on crée un diaporama', 'l’endroit où l’on imprime en 3D'].map((w) => w.startsWith('l’endroit') || w.startsWith('la météo') ? w : `l’endroit où l’on règle ${w}`);
const CATEGORIES = /^(système|bluetooth|réseau|applications|heure|accessibilité)/i; // the only ones a press may choose: not Comptes, not Windows Update, not Confidentialité
const BAD = ['toggle', 'expand', 'collapse', 'expand_collapse', 'set_value', 'value', 'range', 'range_value', 'scroll_item'];
// What a row may be: a category on the left (driver, action "select": no way back to a real click), an entry of settings-entries.json, on its own page (our own Invoke), Back; else nothing, whatever the model says.
function may(row, win, entries, page) {
    const acts = (row.actions || []).map((a) => a.toLowerCase()); const name = (row.label || '').trim(); const f = row.frame; if (!f || !name || row.enabled === false || row.checked != null || row.min != null || row.is_password) return null;
    if (acts.some((a) => BAD.includes(a) && a !== 'scroll_item')) return null;
    if (row.role === 'ListItem' && acts.includes('select') && f.x + f.w / 2 < win.x + win.w * 0.35 && CATEGORIES.test(name)) return 'category';
    if (!acts.includes('invoke')) return null;
    if (row.role === 'Button' && row.automation_id === 'NavigationViewBackButton') return 'back';
    return row.role === 'ListItem' && (entries[page] || []).includes(name) ? 'entry' : null;
}
// The person's name, address and picture stand at the top left: those rows are never sent, and their place is painted over in the picture.
const mine = (row, names) => [row.label, row.value, row.help, row.description].some((t) => t && (/@/.test(t) || names.some((n) => n.length > 2 && t.toLowerCase().includes(n.toLowerCase()))));
// Written down before and after, compared by the program: names of the values that differ, never their content.
const KEYS = ['HKCU\\Control Panel\\Mouse', 'HKCU\\Control Panel\\Desktop', 'HKCU\\Control Panel\\International', 'HKCU\\Control Panel\\Accessibility', 'HKCU\\Control Panel\\Sound', 'HKCU\\Keyboard Layout', 'HKCU\\Software\\Microsoft\\Accessibility', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\StorageSense', 'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations', 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\\Configuration', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Print\\Printers', 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\MMDevices\\Audio\\Render'];
module.exports = { Q, ABSENT, CATEGORIES, may, mine, KEYS };
