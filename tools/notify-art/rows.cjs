// The designs at the size a notification normally has (48 dp high), straight on the phone's own white or black. How each
// one puts words and pictures together is in NotoRow.java (the layout's name comes first); which design has which: here.
// Preview, drawn by NotoRow itself:   node tools/notify-art/rows.cjs <pictures> <out.png> [names]
//   <pictures> = a folder from clay.cjs (render.cjs adds the others)     NIGHT=1  FULL=1  LONG=1  LUCK=3  SCENES="a b"
const ROWS = {
  lt_right: 'side e', lt_left: 'side s', lt_top: 'stand', lt_huge: 'huge e', blocks: 'climb', orbs: 'balls', tiles: 'keys', arch: 'letter', discs: 'stack', slab: 'slab', ring: 'lamps',
  num3d: 'num s', numcut: 'num e', numbig: 'numtext', grid: 'cubes', date: 'date', sayorange: 'thick', sayink: 'plainbig', saysnow: 'big', sayyellow: 'mark', sayblue: 'lean', sayunder: 'under', sayecho: 'echo',
  viewtop: 'side e', viewlow: 'floor view', viewflip: 'huge s', viewflop: 'mid', meshday: 'curve', meshsun: 'fade s', meshnight: 'wave', meshmilk: 'fade c', shapes: 'floor w_balls', sunrise: 'sunny', stairs: 'floor w_steps',
  blooms: 'floor w_flowers', pulse: 'path', way: 'floor w_domino', ticks: 'dot tick', dots: 'floor w_trees', waves: 'floor w_sea', says: 'talk s', saysr: 'talk e', peeks: 'huge e', page: 'page', note: 'note', chat: 'chat',
  onright: 'dot', onleft: 'trio', ontop: 'mid', onhuge: 'huge s', lockring: 'clock ring', lockink: 'clock bar', lockorange: 'clock thing', week: 'week'
};
/** Draws a list of jobs with the phone's code */
function draw(pictures, out, jobs, cols = 3, big) {
  const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), here = `${__dirname}/phone`, and = path.resolve(__dirname, '../../.github/android'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rows-'));
  const env = { ...process.env, JAVA_TOOL_OPTIONS: '-Djava.awt.headless=true' }, run = (c, a) => execFileSync(c, a, { env, stdio: ['ignore', 'inherit', 'pipe'] });
  try { run('javac', ['-encoding', 'UTF-8', '-d', tmp, ...fs.readdirSync(`${here}/android/graphics`).map(f => `${here}/android/graphics/${f}`), `${and}/NotoRow.java`, `${and}/NotoFit.java`, `${and}/NotoDesigns.java`, `${here}/com/anmoljha/ultradian/RowPreview.java`]); } catch (e) { console.error('' + e.stderr); throw new Error('does not compile'); }
  fs.writeFileSync(`${tmp}/jobs`, jobs.map(j => [j.row, j.scene || 'i_star', j.head, j.sub || '', j.luck ?? 1, j.done ?? 3, j.total ?? 4, j.streak ?? 9, j.width || 234, j.night ? 1 : 0, j.full ? 1 : 0, j.icon || '-', j.label || ''].join('\t')).join('\n'));
  try { run('java', ['-cp', tmp, 'com.anmoljha.ultradian.RowPreview', pictures, `${and}/res/font`, `${tmp}/jobs`, out, '' + cols, ...(big ? ['big'] : [])]); } catch (e) { console.error('' + e.stderr); throw e; }
  fs.rmSync(tmp, { recursive: true });
}
module.exports = { ROWS, draw };
if (require.main === module) {
  const [, , pictures, out, names] = process.argv, { NIGHT, FULL, LONG, LUCK, SCENES } = process.env;
  const L = LONG ? ['You already know how this feels after.', 'Nobody’s watching. Do it anyway.', 'The hard part is opening the door.', 'Nothing to explain. Just start.', 'Future you will not remember the excuse.']
    : ['You said you would.', 'Boring works.', 'Small thing. Big pattern.', 'Proof over plans.', 'Before you feel like it.', 'Steady wins.', 'Less thinking. More doing.', 'Your move.', 'Slow is fine.', 'Today counts.'];
  const own = { keys: ['Show up.', 'Your move.', 'Go again.'], num: ['12 days. Tonight decides.', '365 days. Keep the flame.'], numtext: ['2 minutes still counts.'], clock: ['until your apps lock', 'left to keep your apps open'], lamps: ['One more and the day is yours.'], date: ['New week. First mark.'], week: ['5 perfect days.'], cubes: ['9 days on the line.'], curve: ['It all starts small.', 'Top of the world.'], climb: ['One step higher today.', 'Small thing. Big pattern.'], letter: ['Your move.', 'Boring works.', 'Show up.'] };
  const things = ['i_shoe', 'i_trophy', 'plane', 'i_target', 'p_bonsai', 'i_coin', 'rocket', 'cup', 'flame3', 'i_bulb'], views = ['m_k2', 'lake', 'city', 'pines', 'm_fuji', 'night'], all = SCENES && SCENES.split(' ');
  let n = +LUCK || 0;
  draw(pictures, out, Object.entries(ROWS).filter(([k]) => !names || new RegExp(names).test(k)).map(([k, row]) => { const how = row.split(' ')[0], t = own[how] && !LONG ? own[how] : L; n++; const [head, ...sub] = t[n % t.length].split(/(?<=^\d+ days)\. /);
    return { row, head, sub: sub.join(''), luck: n * 7 + 1, night: NIGHT, full: FULL, label: `${k} · ${row}`, scene: all ? all[n % all.length] : how === 'talk' || k === 'peeks' ? ['n_hi', 'n_smug', 'n_proud'][n % 3] : how === 'week' ? 'week5' : k.startsWith('view') ? views[n % views.length] : things[n % things.length] }; }));
}
