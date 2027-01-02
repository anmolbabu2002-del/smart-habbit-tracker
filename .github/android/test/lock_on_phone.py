"""Tries to get past Habit Lock on a real (emulated) Android phone: installs the app, turns the lock on, then
opens a locked app in every way it might slip through. Run by the Android workflow on branch builds."""
import base64, html, json, os, re, subprocess, sys, time

APK, PKG = sys.argv[1], 'com.anmoljha.ultradian'
PREFS = f'/data/data/{PKG}/shared_prefs/ultradian_habit_lock.xml'
results = []
early, landed = [], []  # Android's own lines about the lock's window: listed without a place on the screen, and when tapped


def adb(*a, timeout=60):
    r = subprocess.run(['adb', *a], capture_output=True, text=True, errors='replace', timeout=timeout)
    return (r.stdout + r.stderr).strip()


def sh(cmd, timeout=60):
    return adb('shell', cmd, timeout=timeout)


def covered():
    """Is our lock screen on screen? (an overlay window of ours that is really being drawn)"""
    for w in re.split(r'\n\s*Window #', sh('dumpsys window windows')):
        if 'APPLICATION_OVERLAY' in w and PKG in w and re.search(r'isOnScreen=true', w) and re.search(r'isVisible=true|mHasSurface=true', w):
            return True
    return False


def touchable(seconds):
    """Seconds until a finger can land on the lock: Android's own list of windows that get touches has it, and
    not as one that isn't visible yet, or has no place on the screen yet (then touches still go to what's under it).
    (covered() is true a little earlier, before the first picture is there.)"""
    t0 = time.time()
    while time.time() - t0 < seconds:
        for l in sh("dumpsys input | grep -E \"name='[0-9a-f]+ \"").split('\n'):
            if re.search(r"^\s*\d+: name='[0-9a-f]+ " + re.escape(PKG) + "'", l) and not re.search(r'NOT_VISIBLE|NOT_TOUCHABLE', l):
                if re.search(r'touchableRegion=<empty>|frame=\[0,0\]\[0,0\]', l): early.append(l.strip()[:420]); continue
                landed[:] = [l.strip()[:420]]
                return round(time.time() - t0, 1)
        time.sleep(0.05)
    return None


def wait(want, seconds):
    """Seconds until the lock is up (or down), or None"""
    t0 = time.time()
    while time.time() - t0 < seconds:
        if covered() == want:
            return round(time.time() - t0, 1)
        time.sleep(0.15)
    return None


def stays(want, seconds):
    t0 = time.time()
    while time.time() - t0 < seconds:
        if covered() != want:
            return False
        time.sleep(0.4)
    return True


def note(what, ok, got=''):
    results.append(ok)
    print(('PASS  ' if ok else 'FAIL  ') + what + (f'  [{got}]' if got != '' else ''), flush=True)
    if not ok:
        print('      in front:', front(), '| our windows:', [re.sub(r'\s+', ' ', ' '.join(re.findall(r'ty=\S+|isOnScreen=\S+|isVisible=\S+|mHasSurface=\S+|mViewVisibility=\S+|mForceHideNonSystemOverlayWindow=\S+', w))) for w in re.split(r'\n\s*Window #', sh('dumpsys window windows')) if PKG in w.split('\n')[0]], flush=True)
        print('      the phone itself:', phone(), flush=True)
        print('      has the touch:', sh("dumpsys window | grep -E 'mCurrentFocus|mFocusedWindow|Not Responding'")[:600], flush=True)
        touches()
        name = f'fail{len(results)}'
        sh(f'screencap -p /sdcard/{name}.png'); adb('pull', f'/sdcard/{name}.png', f'{name}.png')


def touches():
    """What really happened to the last taps: what the lock got, what Android dropped, what was busy"""
    now = sh('date +%H:%M:%S.%N')[:12]
    lines = [l for l in sh('logcat -d -v time').split('\n') if re.search(r'UltradianLock|ropping event|ViewRootImpl|VRI|InputDispatcher|InputReader|Skipped \d+ frames|not responding|ANR in|input tap|untrusted|occlud|Obscur|HIDE_NON_SYSTEM|setHidden', l)]
    print('      now', now, '\n      ' + '\n      '.join(l[:260] for l in lines[-34:]), flush=True)
    print('      windows:', re.sub(r'\s+', ' ', sh("dumpsys input | grep -A40 'Windows:' | grep -E 'name=' | cut -c1-330 | head -9"))[:3000], flush=True)


def phone():
    """Is the phone's screen on, and is the phone's own lock screen in the way?"""
    awake = re.search(r'mWakefulness=(\w+)', sh('dumpsys power'))
    keyguard = re.search(r'(?:isKeyguardShowing|mIsShowing|showing)=(\w+)', sh('dumpsys window policy'))
    return f"screen {awake.group(1) if awake else '?'}, its own lock screen {keyguard.group(1) if keyguard else '?'}"


def look(name):
    """What the lock looks like, printed in the log (a small picture as text), to check the design on a phone"""
    time.sleep(3)
    sh('screencap -p /sdcard/look.png'); adb('pull', '/sdcard/look.png', 'look.png')
    try: text = base64.b64encode(open('look.png', 'rb').read()).decode()
    except OSError: return print('      no picture')
    for i in range(0, len(text), 4000): print(f'LOOK-{name} ' + text[i:i + 4000])


def card(name, wait):
    """The top half of the screen as a small picture in the log: how a notification really looks"""
    time.sleep(wait); sh('screencap -p /sdcard/card.png'); adb('pull', '/sdcard/card.png', 'card.png')
    try:
        from PIL import Image
        im = Image.open('card.png').convert('RGB'); im.crop((0, 0, im.width, im.height // 2)).resize((im.width * 2 // 3, im.height // 3)).save('card.jpg', quality=82)
        text = base64.b64encode(open('card.jpg', 'rb').read()).decode()
    except Exception as e: return print('      no picture', e)
    for i in range(0, len(text), 4000): print(f'LOOK-{name} ' + text[i:i + 4000])


def popup():
    """How high Noto's own pop-up is right now (dp), or None"""
    for b in re.split(r'\n  Window #', sh('dumpsys window windows')):
        if 'Noto reminder' in b.split('\n')[0]:
            m = re.search(r'frame=\[\d+,(-?\d+)\]\[\d+,(-?\d+)\]', b)
            return round((int(m[2]) - int(m[1])) / DP) if m else 1
    return None


def icon():
    """The app's entries on the home screen: there must always be exactly one"""
    return re.findall(re.escape(PKG) + r'/(?:' + re.escape(PKG) + r')?\.(\w+)', sh(f'cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p {PKG}'))


def why():
    """What the phone did with the app in the last minute: starts, stops, kills, and whether it may notify"""
    print('      pid', sh(f'pidof {PKG}'), '| icon', icon(), '| may notify:', sh(f'dumpsys package {PKG} | grep -m2 POST_NOTIFICATIONS; cmd appops get {PKG} POST_NOTIFICATION; dumpsys notification | grep -m3 "AppSettings: {PKG}"').replace('\n', ' / '))
    print('\n'.join('      ' + l[:230] for l in sh('logcat -d -b events').split('\n') if PKG in l and re.search(r' (am|wm|notification)_', l))[-5000:])
    print('\n'.join('      ' + l[:230] for l in sh('logcat -d').split('\n') if re.search(r'NotificationService|PackageManager|ActivityManager|AndroidRuntime', l) and PKG in l)[-3000:])


def settle():
    """After a start the phone's own lock screen can come back late (its system screen restarts when busy): nobody
    can open an app then, so unlock it and go on once it has stayed unlocked for 6 seconds"""
    seen, calm = [], 0
    for _ in range(40):
        p = phone()
        if not seen or seen[-1] != p: seen.append(p)
        calm = calm + 1 if p == 'screen Awake, its own lock screen false' else 0
        if calm >= 4: break
        if not calm: sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard')
        time.sleep(1.5)
    print('      phone after the start:', ' > '.join(seen), flush=True)


def front():
    m = re.search(r'topResumedActivity=.*? u0 ([\w.]+)/', sh('dumpsys activity activities'))
    return m.group(1) if m else '?'


def tap(words):
    """Taps a button of the lock screen"""
    for _ in range(6):
        seen = sh(f'dumpsys activity service {PKG}/.HabitLockService')
        for x, y, text in re.findall(r'button (\d+) (\d+) (.*)', seen):
            if any(w.lower() in text.lower() for w in words):
                said = sh(f'input tap {x} {y}')
                return f'{text.strip()} at {x},{y}' + (f' ({said[:200]})' if said else '')
        time.sleep(0.5)
    print('      no button', words, 'in', seen[-500:], flush=True)
    return None


def usable():
    """The phone itself works: its own lock screen is away and stays away, and the screen isn't just black (its system screen can hang)"""
    from PIL import Image
    for _ in range(4):
        time.sleep(4)
        if phone() != 'screen Awake, its own lock screen false': return False
    sh('screencap -p /sdcard/is.png'); adb('pull', '/sdcard/is.png', 'is.png')
    try: return max(b for a, b in Image.open('is.png').convert('RGB').getextrema()) > 20
    except Exception: return False


def boot(again=3):
    adb('wait-for-device', timeout=240)
    for _ in range(120):
        if sh('getprop sys.boot_completed') == '1':
            break
        time.sleep(2)
    adb('root'); time.sleep(2); adb('wait-for-device')
    time.sleep(30)  # (it's very busy just after starting)
    sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard'); settle(); home(); time.sleep(3)
    if not usable():   # not the app's doing: the test phone hangs now and then
        settle()
        if not usable() and again: print('      the test phone itself hangs (black, or stuck on its own lock screen): started again', flush=True); adb('reboot'); time.sleep(5); boot(again - 1)


def allow():
    sh(f'appops set {PKG} GET_USAGE_STATS allow; appops set {PKG} SYSTEM_ALERT_WINDOW allow; appops write-settings; pm grant {PKG} android.permission.POST_NOTIFICATIONS')


def restart():
    sh('appops write-settings; sync'); adb('reboot'); time.sleep(5); boot()


def home():
    sh('input keyevent KEYCODE_HOME')


def start(pkg, extra=''):
    act = sh(f'cmd package resolve-activity --brief -c android.intent.category.LAUNCHER {pkg}').split('\n')[-1]
    return sh(f'am start {extra} -n {act}')


def lock_on(more='', wake=True):
    day = sh('date +%Y-%m-%d')
    habits = [{'id': 'read', 'name': 'Read', 'color': 'blue', 'who': 'a reader', 'votes': 12}, {'id': 'gym', 'name': 'Gym', 'color': 'orange', 'who': 'an athlete', 'votes': 30}]
    xml = f"""<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
<boolean name="enabled" value="true" /><int name="lockFrom" value="0" /><int name="lockUntil" value="1440" />
<int name="habitCount" value="2" /><int name="cryos" value="2" /><string name="day">{day}</string><string name="pending">[&quot;Read&quot;,&quot;Gym&quot;]</string>
<string name="blocked">[&quot;{LOCKED}&quot;, &quot;{HIDER}&quot;]</string><string name="widget">{html.escape(json.dumps(habits))}</string><boolean name="reminders" value="false" />{more}
</map>"""
    put(xml)
    if wake: print(sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.HABIT_LOCK_CHECK'))


def put(xml):
    """Gives the app this state, as if its web side had just sent it"""
    open('p.xml', 'w').write(xml)
    adb('push', 'p.xml', '/data/local/tmp/p.xml')
    for n in ['read', 'gym']: adb('push', os.path.join(os.path.dirname(__file__), f'tile_{n}.png'), f'/data/local/tmp/tile_{n}.png')
    uid = sh(f'stat -c %u /data/data/{PKG}')
    sh(f'mkdir -p /data/data/{PKG}/shared_prefs /data/data/{PKG}/files/habit_art; cp /data/local/tmp/tile_read.png /data/data/{PKG}/files/habit_art/read.png; cp /data/local/tmp/tile_gym.png /data/data/{PKG}/files/habit_art/gym.png; cp /data/local/tmp/p.xml {PREFS}; chown -R {uid}:{uid} /data/data/{PKG}/shared_prefs /data/data/{PKG}/files; restorecon -R /data/data/{PKG}')


boot()
DP = int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160
W = int(re.findall(r'(\d+)x\d+', sh('wm size'))[-1])
apps = sh('pm list packages')
HIDER = 'com.android.settings'  # Android's own Settings hides every screen drawn over it
LOCKED, OPEN = [p for p in ['com.google.android.contacts', 'com.google.android.apps.messaging', 'com.google.android.deskclock', 'com.android.chrome', 'com.google.android.calendar', 'com.google.android.dialer', 'com.google.android.apps.photos'] if f'package:{p}\n' in apps + '\n'][:2]
print('locked:', LOCKED, ' allowed:', OPEN, ' Android', sh('getprop ro.build.version.release'))
sh('settings put global enable_freeform_support 1; settings put global force_resizable_activities 1; settings put global auto_time 0')
print(adb('install', '-r', '-g', APK, timeout=180))
restart()  # (free windows need one)
for p in re.findall(r'(android\.permission\.\w+): granted=false', sh(f'dumpsys package {LOCKED}')): sh(f'pm grant {LOCKED} {p}')
allow()
lock_on(); time.sleep(4)
note('the lock is running', 'HabitLockService' in sh(f'dumpsys activity services {PKG}'))
if not results[-1]:
    print('pid', sh(f'pidof {PKG}'), '\naccess', sh(f'appops get {PKG} GET_USAGE_STATS; appops get {PKG} SYSTEM_ALERT_WINDOW'), '\nstate', sh(f'ls -lZ /data/data/{PKG}/shared_prefs; cat {PREFS}'), '\ntime', sh('date'))
    print(sh(f'cat /data/data/{PKG}/shared_prefs/ultradian_diag.xml'), '\n', '\n'.join(l for l in sh('logcat -d').split('\n') if 'ltradian' in l)[-9000:])
    sys.exit(1)
LEAVE = ['close ']

# an ordinary minute first
for _ in range(4):
    start(OPEN); time.sleep(1); home(); time.sleep(1)
start(OPEN); note('an allowed app is not covered', stays(False, 5)); home(); time.sleep(1)
start(LOCKED); t = wait(True, 8); note('a locked app is covered', t is not None, t)
look('lock')
m = re.search(r'button (\d+) (\d+) Close ', sh(f'dumpsys activity service {PKG}/.HabitLockService'))
if m: # the small Cryo button is just under it: its card, and back
    sh(f'input tap {m.group(1)} {int(m.group(2)) + 118}'); look('cryo'); print('      back from the Cryo card:', tap(['nah']))
    time.sleep(1)
b = tap(LEAVE); t = wait(False, 6); note('the leave button goes home', b is not None and t is not None and front() != LOCKED, f'{b}, {t}, {front()}')
start(LOCKED); t = wait(True, 8); note('straight back into it: covered', t is not None, t)
note('and stays covered', stays(True, 8))

# taps at every moment while the lock is still settling on top (it's put back there a few times): none may be lost
home(); time.sleep(4)
lost, seen = [], []
for i in range(24):
    start(LOCKED)
    if wait(True, 8) is None:
        lost.append(f'{i}: no lock'); continue
    if i == 0:
        m = None
        for _ in range(10):
            m = re.search(r'button (\d+) (\d+) Close ', sh(f'dumpsys activity service {PKG}/.HabitLockService'))
            if m: break
            time.sleep(0.3)
    seen.append(touchable(6))  # (a tap before it can be seen is not a tap on it)
    if seen[-1] is None:
        lost.append(f'{i}: never seen'); touches(); home(); time.sleep(2); continue
    time.sleep(0.2 * (i % 9 if i < 12 else i % 4))  # (the second dozen: only in the first moments)
    if not m:
        lost.append('no button'); break
    sh(f'log -p i -t UltradianLock "TAP {i} sent"; input tap {m.group(1)} {m.group(2)}; log -p i -t UltradianLock "TAP {i} over"')
    if wait(False, 6) is None:
        lost.append(f'{i}: tapped soon after'); print('      tapped on:', landed); touches(); home(); time.sleep(2)
    time.sleep(1)
print('      from there to seen, in seconds:', seen, '| listed before it had a place:', len(early), early[:1], flush=True)
note('24 quick taps, none lost', not lost, lost or '')
start(LOCKED); wait(True, 8)

sh('input keyevent KEYCODE_SLEEP'); time.sleep(6); sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard')
t = wait(True, 5); note('screen off and on: covered', t is not None and t < 1.5, t)

pid = sh(f'pidof {PKG}'); sh(f'kill -9 {pid}'); t0 = time.time(); time.sleep(0.5)
t = wait(True, 60); note('killed by the phone: back within 35 s', t is not None and t < 35, t)
note('and it is a new lock', sh(f'pidof {PKG}') not in ('', pid))
tap(LEAVE); wait(False, 6); time.sleep(1)
start(HIDER); time.sleep(10); note('an app that hides the lock screen: sent home', front() != HIDER, front())
tap(LEAVE) if covered() else home(); wait(False, 6); time.sleep(2)

start(LOCKED); time.sleep(2); now = int(sh('date +%s'))
sh(f'date @{now - 3600}'); time.sleep(3)
note('clock set back an hour: still covered', covered())
tap(LEAVE); wait(False, 8); start(LOCKED); t = wait(True, 8); note('and covered again after leaving', t is not None, t)
sh(f'date @{int(sh("date +%s")) + 3600}'); time.sleep(3)
tap(LEAVE); wait(False, 8)

start(OPEN); time.sleep(2); print(start(LOCKED, '--windowingMode 5')); t = wait(True, 8)
note('in a floating window: covered', t is not None, t)
print(start(OPEN, '--windowingMode 5')); time.sleep(4)
note('allowed app opened next to it: still covered', covered())
tap(LEAVE); time.sleep(2); sh(f'am force-stop {LOCKED}; am force-stop {OPEN}')
note('window closed: free again', wait(False, 8) is not None and stays(False, 10))

time.sleep(3); restart(); start(LOCKED); t = wait(True, 45)
note('after a restart: covered', t is not None, t)
b = tap(['gooo', 'giving up', 'got this', 'watch me', 'time to work', 'excuses', 'one more win', 'get it', 'show up', 'game on', 'not today', 'do it', 'lock in', 'make today', 'earn'])
t = wait(False, 30); note('the big button opens Ultradian', front() == PKG and t is not None, f'{b}, {t}, {front()}')

# Noto's icon follows the day, and the reminders pop up as cards
home(); time.sleep(4); was = icon()
note('one icon on the home screen', len(was) == 1 and was[0].startswith('Icon'), was)
sh(f'am force-stop {PKG}'); day = sh('date +%Y-%m-%d')
lock_on(f'<boolean name="done" value="true" /><string name="doneDay">{day}</string><int name="streak" value="12" />'); time.sleep(6); now = icon()
note('the day done: a happier icon, still just one', len(now) == 1 and now != was, f'{was} > {now}')
print('     ', start(PKG)); time.sleep(6); f = front(); note('and the app opens from it', f == PKG, f)
if f != PKG: why()
home(); time.sleep(3)
# opened just when its icon changes: Android can close an app a moment after that, and it must be there anyway
DONE = f'<boolean name="done" value="true" /><string name="doneDay">{day}</string><int name="streak" value="12" />'
stay = []
for i, late in enumerate([None, 0, 0.8, 2, 4]): # None: nothing woke it first, so the icon is out of date when it opens
    home(); time.sleep(1.5); sh(f'am force-stop {PKG}'); lock_on(DONE if i % 2 else '', wake=late is not None)
    time.sleep(late or 0); start(PKG); seen = []
    for _ in range(9): time.sleep(1.5); seen.append(front() == PKG)
    stay.append(all(seen[-4:])); print('      opened', 'with an old icon' if late is None else f'{late} s after a change', ''.join('x' if s else '.' for s in seen), icon())
note('opened just when its icon changes: it stays open', all(stay), stay)
home(); time.sleep(3); sh(f'am force-stop {PKG}'); lock_on(DONE); allow(); time.sleep(4)
for scene in ['flame3', 'habit', 'city']:
    sent = sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.SHOW_CARD --es scene {scene}')
    card(f'pop-{scene}', 1.6)
    if scene == 'flame3':
        there = sh('dumpsys notification --noredact')
        up = bool(re.search('NotificationRecord.*' + re.escape(PKG), there)) and 'habit_popups_v2' in there
        note('a reminder pops up', up)
        w = popup(); note('and it is the whole card at once, nothing to pull open', w is not None and w >= 150, w)
        if not up: print('     ', sent); why()
    sh('cmd statusbar expand-notifications'); card(f'open-{scene}', 2); sh('cmd statusbar collapse'); time.sleep(1.5)

show = lambda s: sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.SHOW_CARD --es scene {s}')
time.sleep(10); note('it goes by itself', popup() is None, popup())
home(); show('gold'); time.sleep(2); sh(f'input tap {W // 2} {int(150 * DP)}'); time.sleep(5); note('a tap on it opens the app', front() == PKG and popup() is None, front()); home(); time.sleep(1)
show('phone'); time.sleep(2); sh(f'input swipe {W // 2} {int(150 * DP)} {W // 2} {int(40 * DP)} 120'); time.sleep(1); note('a swipe sends it away', popup() is None, popup())
sh('cmd statusbar expand-notifications'); card('shade', 2.5); sh('cmd statusbar collapse'); time.sleep(1)
start(OPEN); sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); time.sleep(3); show('flame3'); time.sleep(2); w = popup(); there = sh('dumpsys notification --noredact')
note('on its side (a film, a game): the phone shows it its own way', w is None and re.search(r'NotificationRecord[^\n]*7338[^\n]*channel=habit_popups_v2', there) is not None, [w, re.findall(r'NotificationRecord[^\n]*7338[^\n]*', there)[:1]])
card('sideways', 0); sh('settings put system user_rotation 0'); time.sleep(3); home()

# a phone setting turned off: the icon says so before anything else, and so do the reminders. On again: as it was
def recheck(): sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.HABIT_LOCK_CHECK'); time.sleep(5)
sh(f'am force-stop {PKG}'); lock_on(f'<boolean name="done" value="true" /><string name="doneDay">{day}</string><int name="streak" value="12" />'); time.sleep(4); before = icon()
sh(f'appops set {PKG} GET_USAGE_STATS ignore'); recheck()
off = icon(); note('a setting is off: the icon shows it', off == ['IconOff'], f'{before} > {off}')
sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.SHOW_CARD --es scene fix'); card('pop-fix', 1.6)
start(PKG)
for i in range(3): card(f'open-paused{i}', 1.5)
home(); time.sleep(2); sh(f'am force-stop {PKG}')
lock_on(f'<boolean name="done" value="true" /><string name="doneDay">{day}</string><int name="streak" value="12" />')
sh(f'appops set {PKG} GET_USAGE_STATS allow'); recheck()
back = icon(); note('on again: the icon is back', back == ['IconDone'], back)

# ── after a lost streak: 5 times a week, both Cryos used, then a day missed. Nothing may go quiet ──
import datetime
DIAG = f'/data/data/{PKG}/shared_prefs/ultradian_diag.xml'
real = int(sh('date +%s')) - time.time()
friday = datetime.date.today() + datetime.timedelta(days=7 + (4 - datetime.date.today().weekday()) % 7)


def state(**v):
    """The app's own state, last sent on v['day']"""
    done = v.pop('did', False)  # on v['day']
    own = {i: v.pop('own_' + i, (-1, False)) for i in ['read', 'gym']}
    habits = [{'id': i, 'name': n, 'color': c, 'who': w, 'votes': 30, 'times': 5, 'week': v.pop('week_' + i), 'next': None, 'done': done, 'tiny': True, 'slip': False, 'req': True, 'show': True, 'at': -1, 'own': {'at': own[i][0], 'alarm': own[i][1]}}
              for i, n, c, w in [('read', 'Read 10 pages', 'blue', 'a reader'), ('gym', 'Gym', 'orange', 'an athlete')]]
    habits += [{**habits[1], 'id': f'more{k}', 'name': f'Habit {k}'} for k in range(v.pop('more', 0))]
    v = {'enabled': True, 'reminders': True, 'lockFrom': 960, 'lockUntil': 1260, 'habitCount': 2, 'best': 28, 'blocked': json.dumps([LOCKED]), 'widget': json.dumps(habits), 'pending': '["Read 10 pages","Gym"]',
         'lockWords': '[["One thing first","Then {app} is yours."]]', 'lockSmall': '[["Just 2 minutes","{habit}. It still counts."]]', **v}
    tag = lambda k, x: f'<boolean name="{k}" value="{str(x).lower()}" />' if isinstance(x, bool) else f'<int name="{k}" value="{x}" />' if isinstance(x, int) else f'<string name="{k}">{html.escape(x)}</string>'
    sh(f'am force-stop {PKG}'); put('<?xml version="1.0" encoding="utf-8" standalone="yes" ?><map>' + ''.join(tag(k, x) for k, x in v.items()) + '</map>'); sh(f'rm -f {DIAG}')


def at(day, hhmm, sec=5, wake=True, look=True):
    """It's this time now (the app's own clock doesn't follow a clock set by hand, so it starts afresh), and the phone is in use"""
    time.sleep(3); sh(f'am force-stop {PKG}; rm -f /data/data/{PKG}/shared_prefs/ultradian_clock.xml'); sh(f"date {day:%m%d}{hhmm.replace(':', '')}{day:%Y}.{sec:02d}")
    if look: sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard')
    if wake: sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.HABIT_LOCK_CHECK'); time.sleep(4)


def sent(): return [l for l in re.findall(r'reminder: ([^\n&<]+)', sh(f'cat {DIAG}'))][::-1]


def rows(): return re.findall(r'widget: (\d+) rows, without them: ([^\n&<]+)', sh(f'cat {DIAG}'))


def small(): return re.findall(r'name="tinyDays">([^<]*)', sh(f'cat {PREFS}'))


def says():
    """What the lock screen says"""
    return ' | '.join(re.findall(r'says (.*)', sh(f'dumpsys activity service {PKG}/.HabitLockService')))


def widget(name):
    sh(f'appwidget grantbind --package {PKG} --user 0'); sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.SHOW_CARD --es scene widget'); time.sleep(4)
    sh(f'rm -f /sdcard/w.png; cp /data/data/{PKG}/files/widget.png /sdcard/w.png; rm -f /data/data/{PKG}/files/widget.png'); subprocess.run('rm -f w.png', shell=True); adb('pull', '/sdcard/w.png', 'w.png')
    try: text = base64.b64encode(open('w.png', 'rb').read()).decode()
    except OSError: return False
    for i in range(0, len(text), 4000): print(f'LOOK-widget-{name} ' + text[i:i + 4000])
    return len(text) > 4000


iso = lambda d: d.isoformat()
ago = lambda n: friday - datetime.timedelta(days=n)
lost = dict(day=iso(ago(1)), week_read='1/5', week_gym='1/5', streak=28, streakIfDone=29, cryos=0, cryoWeek=iso(ago(4)), lastTick=iso(ago(4)), weekMarks='dcct...')
state(**lost); at(friday, '10:29', 40)
for _ in range(20): # nothing wakes it but its own alarm
    if sent(): break
    time.sleep(3)
note('lost streak, 10:30: its own alarm sends a reminder', len(sent()) == 1, sent()); card('lost-start', 0)
time.sleep(3); f = icon(); note('and the icon calls', f in (['IconFade'], ['IconAway']), f)
note('the widget draws', widget('lost'))
at(friday, '13:01'); note('one more at midday', len(sent()) == 2, sent()); card('lost-mid', 0)
at(friday, '15:31'); note('the countdown to the lock', len(sent()) == 3, sent()); f = icon(); note('the icon: before the lock', f == ['IconSoon'], f)
at(friday, '16:10'); home(); time.sleep(1); start(LOCKED); t = wait(True, 12); note('and Habit Lock holds the apps', t is not None, t); f = icon(); note('the icon: locked', f == ['IconLocked'], f); widget('locked')
w = says(); note('the day after a miss: the lock asks for just 2 minutes', re.search('2 minutes', w) is not None and 'Read 10 pages' in w, w[:160]); look('lock-small')
tap(LEAVE) if covered() else home(); sh(f'am force-stop {LOCKED}')
at(friday, '21:01'); note('last call: at least 4 that day', len(sent()) >= 4, sent())
tick = lambda i: (sh(f'am broadcast -f 32 -n {PKG}/.NotoWidget -a {PKG}.WIDGET_TICK --es id {i}'), time.sleep(5))
tick('read'); tick('gym'); f = icon(); note('ticked on the widget, without opening the app: the day is done', f == ['IconDone'], f); widget('done')
state(**lost); at(friday, '11:40'); n = len(sent()); at(friday, '11:50'); note('the phone held one back: sent later, once', n == 1 and len(sent()) == 1, sent())
# an ordinary day, everything done the days before: two minutes isn't offered until it's late, and that evening is counted
fine = {**lost, 'did': True, 'streak': 12, 'streakIfDone': 13, 'cryos': 2, 'lastTick': iso(ago(1)), 'doneDay': iso(ago(1)), 'weekMarks': 'dddd...'}
state(**fine); at(friday, '16:10'); home(); time.sleep(1); start(LOCKED); wait(True, 12); w = says()
note('an ordinary afternoon: the lock has its other words', 'Locked until' in w and '2 minutes' not in w and not [x for x in small() if 'quot' in x], [w[:160], small()])
tap(LEAVE) if covered() else home(); sh(f'am force-stop {LOCKED}')
at(friday, '21:05'); note('but late in the evening it does ask, and counts it', iso(friday) in ''.join(small()), small()); widget('late')
# a Cryo on the lock two days running, without opening the app in between: both are kept, and there isn't a third
saved = lambda k: (re.findall(rf'name="{k}"(?: value="|>)([^"<]*)', sh(f'cat {PREFS}')) or [''])[0].replace('&quot;', '"')
def freeze():
    """Locked app, the small Cryo button, 30 seconds of holding. What was on offer, and whether it opened"""
    home(); time.sleep(1); start(LOCKED); wait(True, 12); time.sleep(3)
    find = lambda w: re.search(w, sh(f'dumpsys activity service {PKG}/.HabitLockService'))
    if find('says No Cryos left'): return 'none left', not covered()
    for _ in range(3):
        m = find(r'button (\d+) (\d+) Close ')
        if m: sh(f'input tap {m.group(1)} {int(m.group(2)) + 118}'); time.sleep(3)
        h = find(r'hold (\d+) (\d+) ')
        if h: break
    else: return 'the card never opened', not covered()
    sh(f'input swipe {h.group(1)} {h.group(2)} {h.group(1)} {h.group(2)} 34000'); t = wait(False, 8)
    return 'held', t is not None
state(**{**lost, 'streak': 12, 'streakIfDone': 13, 'cryos': 2, 'lastTick': iso(ago(2)), 'weekMarks': 'ddd....'})
at(ago(1), '16:10'); r = freeze(); note('Cryo: 30 seconds and the phone opens', r == ('held', True) and iso(ago(1)) in saved('cryoPending'), [r, saved('cryoPending')])
at(friday, '16:10'); r = freeze(); note('the next day again, app not opened: both Cryos are remembered', r == ('held', True) and iso(ago(1)) in saved('cryoPending') and iso(friday) in saved('cryoPending'), [r, saved('cryoPending')])
widget('frozen'); at(friday + datetime.timedelta(days=1), '16:10'); r = freeze(); note('the third day there is none left to spend', r == ('none left', False), r); home()
# done on the widget, then a day missed: the Cryo saves that day by itself
state(**{**lost, 'day': iso(ago(2)), 'week_read': '0/5', 'week_gym': '0/5', 'streak': 5, 'streakIfDone': 6, 'cryos': 2, 'lastTick': iso(ago(4)), 'weekMarks': 'cc.....'})
at(ago(2), '11:00'); tick('read'); tick('gym'); at(friday, '11:00'); widget('saved'); tick('read') # (the first tick of a new day writes down what became of the ones before)
note('a missed day takes a Cryo by itself, and the streak lives', [saved('streak'), saved('cryos'), saved('weekMarks')[2:4]] == ['6', '1', 'dc'], [saved('streak'), saved('cryos'), saved('weekMarks')])
# Monday: nothing is due yet, but it could be done
monday = friday + datetime.timedelta(days=3)
state(**{**lost, 'day': iso(friday)})
for hhmm in ['10:31', '14:01', '18:31']: at(monday, hhmm)
note('a day when nothing is due: still three', len(sent()) == 3, sent()); widget('free'); r = rows(); note('the widget lists what could be done, and never says nothing is due', r[:1] == [('2', 'Tap to see today’s habits')], r)
# changed from times a week to every day: due the next day, without opening the app
def changed(**k):
    state(**{**lost, 'day': iso(ago(1)), 'week_read': '5/5', 'week_gym': '5/5'})
    s = sh(f'cat {PREFS}'); put(s.replace('&quot;times&quot;: 5', '&quot;times&quot;: 0, &quot;wk&quot;: &quot;&quot;') if k.get('daily') else s)
changed(daily=True); at(friday, '10:31'); widget('changed'); r = rows(); note('changed to every day: on the widget the next day', r[:1] == [('2', 'Tap to see today’s habits')], r)
changed(); at(friday, '10:31'); widget('weekdone'); r = rows(); note('the week is done: only then nothing is due', r[:1] == [('0', 'Nothing due today')], r)
state(**{**lost, 'more': 10}); uid = sh(f'stat -c %u /data/data/{PKG}'); sh(f'cd /data/data/{PKG}/files/habit_art; for k in 0 1 2 3 4 5 6 7 8 9; do cp gym.png more$k.png; done; chown {uid}:{uid} *; restorecon -R .')
at(friday, '10:31'); widget('many'); r = rows(); note('twelve habits: all of them in a widget placed by Android', r[:1] == [('12', 'Tap to see today’s habits')] and 'widget: placed' in sh(f'cat {DIAG}'), r)

def press(words):
    """Taps a button or row of any screen by its words"""
    for _ in range(8):
        seen = sh('uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1; cat /data/local/tmp/ui.xml')
        for text, x1, y1, x2, y2 in re.findall(r'text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', seen):
            if any(w.lower() in text.lower() for w in words):
                sh(f'input tap {(int(x1) + int(x2)) // 2} {(int(y1) + int(y2)) // 2}'); time.sleep(2)
                return text
        time.sleep(1.5)
    print('      not on screen:', words, re.findall(r'text="([^"]+)"', seen)[:25], flush=True)
    return None


# a reminder is one card that stays a while: fixed, and its time only starts once it's been seen
def cards():
    """Noto's own reminders in the list: number, fixed or not, how long they stay (minutes)"""
    out = []
    for b in re.split(r'\n\s*NotificationRecord\(', sh('dumpsys notification --noredact'))[1:]:
        m = re.search(r'pkg=' + re.escape(PKG) + r'[^\n]* id=(\d+)', b); f = re.search(r'flags=([^\n]*)', b); t = re.search(r'timeout=(\d+|[\w+]+)', b)
        if m and 7330 <= int(m[1]) <= 7339: out.append((int(m[1]), (('ONGOING' in f[1] or bool(int((re.match(r'0x([0-9a-f]+)', f[1]) or [0, '0'])[1], 16) & 2)) if f else None), t[1] if t else None, [x for x in re.findall(r'android\.(?:title|text)=\w+ \(([^)]*)\)', b)][:2]))
    return out
def frames(name, n=5):
    """The card arriving, a few moments after each other: its picture moves once and then rests"""
    sh('am broadcast -f 32 -n %s/.HabitLockReceiver -a %s.SHOW_CARD --es scene %s >/dev/null; for i in %s; do screencap -p /sdcard/f$i.png; done' % (PKG, PKG, name, ' '.join(map(str, range(n)))))
    for i in range(n):
        sh(f'cp /sdcard/f{i}.png /sdcard/card.png'); adb('pull', '/sdcard/card.png', 'card.png')
        try:
            from PIL import Image
            im = Image.open('card.png').convert('RGB'); im.crop((0, 0, im.width, im.height // 4)).resize((im.width // 2, im.height // 8)).save('card.jpg', quality=80)
            text = base64.b64encode(open('card.jpg', 'rb').read()).decode()
            for k in range(0, len(text), 4000): print(f'LOOK-move-{name}-{i} ' + text[k:k + 4000])
        except Exception as e: print('      no picture:', e)
good = {**lost, 'did': True, 'streak': 12, 'streakIfDone': 13, 'cryos': 2, 'lastTick': iso(ago(1)), 'doneDay': iso(ago(1)), 'weekMarks': 'dddd...'}
state(**good); home(); at(friday, '10:31'); c = cards(); card('fixed', 0)
note('an ordinary one waits in the list like any notification', len(c) == 1 and c[0][1] is False, c)
time.sleep(9); sh('cmd statusbar expand-notifications'); time.sleep(2); card('ordinary-shade', 0); sh('cmd statusbar collapse')
late = {**good, 'cryos': 0, 'cryoWeek': iso(ago(4)), 'lockUntil': 1260}
state(**late); home(); sh('input keyevent KEYCODE_SLEEP'); time.sleep(2); at(friday, '22:42', look=False); c = cards(); note('a streak that ends tonight: fixed, and it waits for you to see it', len(c) == 1 and c[0][1] is True and ':[0,' in html.unescape(saved('cardsUp')), [c, saved('cardsUp')])
sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard'); w = None
for _ in range(40): # (within a minute, even if Android keeps the unlock from a sleeping app)
    time.sleep(2); w = popup()
    if w: break
card('seen-now', 1); c = cards(); note('picked up: there it is on the screen, and its time starts', w is not None and w >= 150 and len(c) == 1 and ':[0,' not in html.unescape(saved('cardsUp')), [w, c, saved('cardsUp')])
state(**good); home(); at(friday, '10:31'); time.sleep(10); a = cards(); tick('read'); time.sleep(3); b = cards(); note('one habit ticked: what it said may not be true any more, so it leaves', len(a) == 1 and not b, [a, b])
state(**good); home(); at(friday, '10:31'); time.sleep(10); tick('read'); tick('gym'); f = icon(); note('the day is done: the card leaves too', not cards() and f == ['IconDone'], [cards(), f])
state(**good); home(); at(friday, '15:31'); card('soon', 1); time.sleep(8); c = cards(); note('before the lock: the countdown, fixed', len(c) == 1 and c[0][0] == 7332 and c[0][1] is True, c); sh('cmd statusbar expand-notifications'); card('soon-shade', 2); sh('cmd statusbar collapse')
time.sleep(62); tick('read'); time.sleep(3); c = cards(); note('a minute later, one habit ticked: still the same countdown', len(c) == 1 and c[0][0] == 7332 and c[0][1] is True, c); sh('cmd statusbar expand-notifications'); card('soon-later', 2); sh('cmd statusbar collapse')
at(friday, '16:05'); sh('cmd statusbar expand-notifications'); card('locked-shade', 3); sh('cmd statusbar collapse'); c = cards(); note('the lock has its own card, and the countdown is gone', not c, c)
state(**good); home(); at(friday, '10:02')
for name in ['dawn', 'flame3']: frames(name); time.sleep(3)
# what the designs look like on a phone: one under the other on a few pages
def page(name, looks):
    from PIL import Image
    shots = []
    for s in looks:
        sh(f"am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.SHOW_CARD --es scene '{s}'"); time.sleep(2.2); sh('screencap -p /sdcard/card.png'); adb('pull', '/sdcard/card.png', 'card.png')
        im = Image.open('card.png').convert('RGB'); shots.append(im.crop((0, int(28 * DP), im.width, int(228 * DP))).resize((im.width // 3, int(200 * DP) // 3)))
    w, h = shots[0].size; out = Image.new('RGB', (w * 3, h * ((len(shots) + 2) // 3)))
    for i, x in enumerate(shots): out.paste(x, (i % 3 * w, i // 3 * h))
    out.save('card.jpg', quality=72); text = base64.b64encode(open('card.jpg', 'rb').read()).decode()
    for k in range(0, len(text), 4000): print(f'LOOK-page-{name} ' + text[k:k + 4000])
page('a', ['lt_right:i_shoe:Less_thinking._More_doing.', 'lt_left:p_bonsai:Steady_wins.', 'lt_top:i_target:Your_turn.', 'lt_huge:p_cherry:Small_thing._Big_pattern.', 'blocks:i_star:One_step._Then_see.', 'discs:i_star:Push_on.', 'slab:i_star:Keep_your_word.', 'ring:i_star:One_more_and_the_day_is_yours.', 'num3d:i_star:12_days~Tonight_decides.', 'numcut:i_star:12_days~Tonight_decides.', 'grid:i_star:12_days~Keep_the_flame.', 'date:i_star:New_week._First_mark.'])
page('b', ['sayorange:i_star:Boring_works.', 'sayecho:i_star:Your_turn.', 'sayunder:i_star:Quiet_work.', 'viewlow:lake:Quiet_start._Strong_day.', 'viewflip:m_k2:Keep_climbing.', 'meshday:i_star:Your_turn.', 'shapes:i_star:Small_thing._Big_pattern.', 'ticks:i_star:Proof_over_plans.', 'says:n_smug:Instagram?_Already?', 'peeks:n_hi:Look_who_is_back.', 'page:i_star:Your_turn.', 'note:i_star:You_said_you_would.'])
page('c', ['chat:i_star:Just_start._It_gets_easier.', 'onright:p_maple:Slow_is_fine.', 'onleft:medal:Enjoy_this_one.', 'onhuge:flame3:12_days~Keep_the_flame.', 'week:week5:5_perfect_days._Keep_it.', 'lt_left:habit:बिहान_हिँड्नु~Your_usual_time.', 'onright:habit:Gym~Your_usual_time.', 'lockink:ring:until_your_apps_lock', 'lockorange:ring:until_your_apps_lock', 'plain:i_star:Ahead_of_last_week.', 'plainpic:i_trophy:Level_with_your_best_today.', 'dots:i_star:Aim_small._Hit_daily.'])
# the same in the list, at the size it normally has: complete, without pulling anything open
def inlist(name, looks):
    from PIL import Image
    shots = []
    for s in looks:
        sh(f"am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.SHOW_CARD --es scene '{s}'"); time.sleep(1.5); sh('cmd statusbar expand-notifications'); time.sleep(2); sh('screencap -p /sdcard/card.png; cmd statusbar collapse'); adb('pull', '/sdcard/card.png', 'card.png'); time.sleep(.7)
        im = Image.open('card.png').convert('RGB'); shots.append(im.crop((0, int(184 * DP), im.width, int(304 * DP))).resize((im.width // 2, int(120 * DP) // 2)))
    w, h = shots[0].size; out = Image.new('RGB', (w * 2, h * ((len(shots) + 1) // 2)))
    for i, x in enumerate(shots): out.paste(x, (i % 2 * w, i // 2 * h))
    out.save('card.jpg', quality=78); text = base64.b64encode(open('card.jpg', 'rb').read()).decode()
    for k in range(0, len(text), 4000): print(f'LOOK-rows-{name} ' + text[k:k + 4000])
inlist('a', ['lockring:ring:until_your_apps_lock', 'lockink:ring:until_your_apps_lock', 'lockorange:ring:until_your_apps_lock', 'num3d:i_star:12_days~in_a_row._Keep_going.', 'numcut:i_star:12_days~Protect_your_streak.', 'numbig:i_star:2_minutes~still_counts_as_done.', 'blocks:i_star:Start_first._The_mood_comes_later.', 'ring:i_star:One_habit_left._Finish_it.', 'sayyellow:i_star:Turn_your_week_around_today.', 'viewlow:m_k2:Your_mountain_is_waiting.', 'says:n_smug:Instagram?_Already?', 'note:i_star:Not_in_the_mood?_Do_it_anyway.', 'chat:i_star:Just_start._It_gets_easier.', 'onright:cup:One_habit_now?', 'lt_left:habit:बिहान_हिँड्नु~You_usually_do_this_now.', 'week:week5:5_perfect_days._Keep_going.', 'date:i_star:New_week._Start_with_one_habit.', 'slab:i_star:Good_idea:_one_habit_now.'.replace(':_one', ',_one')])
sh('cmd uimode night yes'); time.sleep(3); home(); inlist('night', ['lockring:ring:until_your_apps_lock', 'lockink:ring:until_your_apps_lock', 'dots:i_star:Small_steps,_every_day.', 'meshday:i_star:Small_habits,_big_changes.', 'plain:i_star:You’re_ahead_of_last_week.', 'sayorange:i_star:Show_up_today.']); show('night'); card('dark-night', 2); sh('cmd statusbar expand-notifications'); card('dark-shade', 2); sh('cmd statusbar collapse; cmd uimode night no'); time.sleep(3)

# a habit's own time, set on its calendar or in its editor. The app hasn't been opened that day: only the phone's alarm wakes it
def own(n, secs=75):
    """Waits for the n-th time habits' own times went off; what each one was"""
    for _ in range(secs // 3):
        o = re.findall(r'own time [\d:]+ [AP]M: ([^\n&<]+)', sh(f'cat {DIAG}'))[::-1]
        if len(o) >= n: break
        time.sleep(3)
    return o
def notes(kind): return sorted({int(x) for x in re.findall(r'NotificationRecord\([^\n]*pkg=' + re.escape(PKG) + r'[^\n]* id=(\d+)', sh('dumpsys notification --noredact')) if int(x) >> 16 == kind})
send = lambda a: (sh(f'am broadcast -f 32 -n {PKG}/.HabitLockReceiver -a {PKG}.{a}'), time.sleep(4))
ringing = lambda: 'AlarmActivity' in ''.join(re.findall(r'(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*', sh('dumpsys activity activities')))
# (an ordinary one was there today already, so these come as whole cards: else that's up to luck)
state(**{**lost, 'own_read': (600, False), 'own_gym': (601, False), 'nudgeLog': json.dumps({'f.plain': [(friday - datetime.date(1970, 1, 1)).days, 1, 0]})}); home(); at(friday, '09:59', 40)
o = own(1); w = popup(); card('own-note', 0); note('a habit’s own notification comes at its time, as the whole card', o == ['1 reminded, 0 rung'] and w is not None and w >= 150, [o, w])
o = own(2, 90); n = notes(7); note('the next habit’s comes too, and both stay in the list', len(o) == 2 and len(n) == 2, [o, n])
tick('read'); n = notes(7); note('done: its reminder leaves, the other stays', len(n) == 1, n)
at(friday, '10:02'); o = own(3, 6); note('and none of them comes twice', len(o) == 2, o)
state(**{**lost, 'own_read': (660, True), 'own_gym': (661, True)}); home(); at(friday, '10:59', 35); sh('input keyevent KEYCODE_SLEEP')
o = own(1); time.sleep(3); up = ringing(); card('own-alarm', 0); note('an alarm with the screen off: it rings over the whole screen', o == ['0 reminded, 1 rung'] and up, [o, up])
send('ALARM_SNOOZE'); sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard'); home()
o = own(2, 90); time.sleep(1); w = popup(); card('own-alarm-card', 0); note('the next alarm rings as the whole card, with its buttons', len(o) == 2 and w is not None and w >= 190, [o, w])
send('ALARM_STOP'); kept = sh(f'cat {PREFS}'); note('stopping that one keeps the snoozed one', popup() is None and re.search('name="snoozed">[^<]*read', kept) is not None, re.findall('name="snoozed">[^<]*', kept))
at(friday, '11:09', 40); o = own(3); note('the snoozed one rings again after 10 minutes', len(o) == 3 and o[2] == '0 reminded, 1 rung', o)
time.sleep(70); n = notes(8); note('nobody answered: it leaves a note', len(n) == 1, n); card('own-missed', 0)
tick('read'); n = notes(8); note('done: that note leaves too', not n, n)
sh(f'am force-stop {PKG}; rm -f /data/data/{PKG}/shared_prefs/ultradian_clock.xml; date @{int(real + time.time())}'); time.sleep(2)

print('\nWhat the lock wrote down:\n' + sh(f'cat /data/data/{PKG}/shared_prefs/ultradian_diag.xml').replace('&#10;', '\n')[:9000])
# uninstall protection: with it on Android refuses, and its own way out still works
home(); time.sleep(2)
print('     ', sh(f'dpm set-active-admin --user 0 {PKG}/.NotoGuard'))
said = sh(f'pm uninstall {PKG}'); note('protected: Android refuses to uninstall it', 'Success' not in said and PKG in sh('pm list packages'), said[-160:])
sh(f'am start -a android.intent.action.DELETE -d package:{PKG}'); card('guard-uninstall', 4); home(); time.sleep(1)
sh('am start -n "com.android.settings/.Settings\\$DeviceAdminSettingsActivity"'); time.sleep(4); card('guard-list', 0)
row = press(['Noto']); card('guard-page', 1); b = press(['Deactivate']); card('guard-warning', 1); press(['OK']); time.sleep(3)
still = f'{PKG}/' in sh('dumpsys device_policy | grep -A3 "Enabled Device Admins"')
note('and can be turned off in the phone settings', bool(b) and not still, f'{row}, {b}')
said = sh(f'pm uninstall {PKG}'); note('then it uninstalls like any app', 'Success' in said, said[-160:])

print(f'\n{sum(results)}/{len(results)} passed')
print('phone:', '\n'.join(l for l in sh('logcat -d').split('\n') if re.search('ultradian', l) and re.search('ActivityTaskManager|Background activity|ANR|Displayed|Choreographer', l))[-3500:])
print('crashes:', sh('logcat -d -b crash')[-3000:] or 'none')
sys.exit(0 if all(results) else 1)
