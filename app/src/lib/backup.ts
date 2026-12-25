// Backups: everything in one JSON file (same format as the old app, so old backups restore).
// In the Android app a copy is also written to Documents/Noto once a day, which survives
// uninstalling the app. Book files are not included (they can be big); re-add them if needed.
import { isNative, native } from './native';
import { blobGet, blobSet, getState, mirror } from './store';
import { today } from './dates';

const SKIP = /^(customBookBinary_|bookCache_|bookCacheIndex$|seeded$)/;
const DIR = 'Noto'; // (copies made before the new name stay in Documents/Ultradian; both can be restored)

export async function backupJson() {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && !SKIP.test(k)) data[k] = localStorage.getItem(k)!;
  }
  data['ultradian.v2'] = JSON.stringify(getState()); // from the app itself: localStorage may be too full to hold it
  const chats = await blobGet('aiChats');
  if (chats) data['ultradian.aiChats'] = JSON.stringify(chats);
  return JSON.stringify({ app: 'ultradian', version: 3, exportedAt: new Date().toISOString(), data });
}

/** Save a backup file: Documents/Noto on the phone, a download on the website */
export async function saveBackup(): Promise<string> {
  const json = await backupJson();
  const name = `noto-backup-${today()}.json`;
  if (isNative) {
    try {
      await native('Filesystem', 'writeFile', { path: `${DIR}/${name}`, data: json, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true });
      return 'Saved to Documents › Noto';
    } catch {
      const tmp = await native<{ uri: string }>('Filesystem', 'writeFile', { path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
      await native('Share', 'share', { title: 'Noto backup', files: [tmp.uri] });
      return 'Backup ready to share';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'Backup downloaded';
}

/** The daily copies kept: the last week. Ones you saved yourself have another name and are never deleted. */
const KEEP = 7, AUTO = /^noto-daily-\d{4}-\d\d-\d\d\.json$/;
async function clearOld() {
  const r = await native<{ files?: (string | { name: string })[] }>('Filesystem', 'readdir', { path: DIR, directory: 'DOCUMENTS' });
  const old = (r.files || []).map(f => (typeof f === 'string' ? f : f.name)).filter(n => AUTO.test(n)).sort().slice(0, -KEEP);
  for (const n of old) await native('Filesystem', 'deleteFile', { path: `${DIR}/${n}`, directory: 'DOCUMENTS' });
}

/** Once a day in the Android app, quietly */
export function dailyBackup() {
  if (!isNative || localStorage.getItem('lastAutoBackup') === today()) return;
  backupJson().then(json => native('Filesystem', 'writeFile', { path: `${DIR}/noto-daily-${today()}.json`, data: json, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true }))
    .then(() => localStorage.setItem('lastAutoBackup', today()))
    .then(clearOld)
    .catch(() => {});
}

const parse = (v: string): unknown => { try { return JSON.parse(v); } catch { return undefined; } };
/** The parts a backup can't be restored without being readable */
const sound: Record<string, (v: any) => boolean> = { // eslint-disable-line @typescript-eslint/no-explicit-any
  'ultradian.v2': v => !!v && Array.isArray(v.habits) && v.habits.every((h: any) => h && typeof h.id === 'string' && typeof h.name === 'string' && Array.isArray(h.history)) // eslint-disable-line @typescript-eslint/no-explicit-any
    && (v.focus === undefined || (!!v.focus && Array.isArray(v.focus.sessions))) && (v.perfectDays === undefined || Array.isArray(v.perfectDays)),
  userHabits: v => Array.isArray(v),
  habitAppState: v => !!v && typeof v === 'object',
  journalEntries: v => !!v,
  'ultradian.aiChats': v => v !== undefined
};

/** Replace everything with a backup file, then reload. The file is checked first: a damaged one changes nothing. */
export async function restoreBackup(file: File) {
  const parsed = parse(await file.text()) as { app?: string; data?: Record<string, unknown> } | undefined;
  if (!parsed || typeof parsed !== 'object') throw new Error('That file is damaged. Nothing was changed.');
  const data = (parsed.app === 'ultradian' && parsed.data ? parsed.data : parsed) as Record<string, unknown>;
  const entries = new Map(Object.entries(data).filter((e): e is [string, string] => typeof e[1] === 'string'));
  if (![...entries.keys()].some(k => /^(ultradian\.v2|userHabits|habitAppState|journalEntries|userName)$/.test(k))) throw new Error('That file isn’t a Noto backup.');
  for (const [k, ok] of Object.entries(sound)) if (entries.has(k) && !ok(parse(entries.get(k)!))) throw new Error('That backup is damaged. Nothing was changed.');
  const main = entries.get('ultradian.v2');
  if (main) { const v = JSON.parse(main); if (v.focus) delete v.focus.active; entries.set('ultradian.v2', JSON.stringify(v)); } // a session that ran back then is over
  const chats = entries.get('ultradian.aiChats');
  entries.delete('ultradian.aiChats');

  const before = Object.entries({ ...localStorage }) as [string, string][], had = JSON.stringify(getState());
  try {
    // the copy that has room for everything first (an old-app backup has none: the next start brings it over)
    const kept = await mirror('ultradian.v2', entries.get('ultradian.v2') ?? null);
    localStorage.clear();
    for (const [k, v] of entries) {
      try { localStorage.setItem(k, v); } catch (e) { if (k !== 'ultradian.v2' || !kept) throw e; } // too big for here: the mirror has it
      if (k !== 'ultradian.v2') await mirror(k, v);
    }
    if (chats) await blobSet('aiChats', JSON.parse(chats));
  } catch {
    localStorage.clear();
    for (const [k, v] of before) try { localStorage.setItem(k, v); } catch { /* was already full */ }
    await mirror('ultradian.v2', had);
    throw new Error('Couldn’t restore that backup. Nothing was changed.');
  }
  location.reload();
}
