"""Cartoon art for the notifications: Noto's face changes with how urgent things are
(happy -> determined -> worried -> sad -> crying), plus the red lock timer ring and the alarm
screen picture. Writes SVGs; render.sh turns them into res/drawable-nodpi PNGs."""
INK = '#2f3542'

def noto(mood='happy', x=0, y=0, s=1.0):
    g = [f'<g transform="translate({x} {y}) scale({s})">',
         '<rect x="20" y="20" width="82" height="88" rx="16" fill="#1899d6"/>',
         '<rect x="16" y="16" width="82" height="88" rx="16" fill="#fff" stroke="#d4d9e3" stroke-width="3"/>',
         '<path d="M16 32 a16 16 0 0 1 16 -16 h50 a16 16 0 0 1 16 16 v6 h-82z" fill="#1cb0f6"/>']
    for rx in (30, 46, 62, 78):
        g.append(f'<rect x="{rx-3.5}" y="8" width="7" height="18" rx="3.5" fill="#fff" stroke="#7a8294" stroke-width="2.5"/>')
    g += ['<ellipse cx="34" cy="74" rx="7" ry="4.5" fill="#ffb3c1"/>', '<ellipse cx="80" cy="74" rx="7" ry="4.5" fill="#ffb3c1"/>']
    brow = lambda d: f'<path d="{d}" stroke="{INK}" stroke-width="3.5" stroke-linecap="round" fill="none"/>'
    open_eyes = [f'<ellipse cx="41" cy="58" rx="6.5" ry="8.5" fill="{INK}"/>', f'<ellipse cx="73" cy="58" rx="6.5" ry="8.5" fill="{INK}"/>',
                 '<circle cx="43.5" cy="54.5" r="2.6" fill="#fff"/>', '<circle cx="75.5" cy="54.5" r="2.6" fill="#fff"/>']
    if mood == 'happy':
        g += open_eyes + [f'<path d="M44 71 q13 16 26 0 z" fill="#c2185b" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>']
    elif mood == 'determined':
        g += [brow('M33 45 l14 5'), brow('M81 45 l-14 5')] + open_eyes + [brow('M48 76 h18')]
    elif mood == 'worried':
        g += [brow('M34 49 l12 -6'), brow('M80 49 l-12 -6')] + open_eyes + [
            f'<path d="M48 80 q4 -6 9 -2 q5 4 9 -2" stroke="{INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
            '<path d="M94 38 q7 10 0 15 q-7 -5 0 -15z" fill="#7fd3ff" stroke="#1899d6" stroke-width="2"/>']
    elif mood == 'sad':
        g += [brow('M34 48 l12 -5'), brow('M80 48 l-12 -5'),
              f'<ellipse cx="41" cy="60" rx="6" ry="7" fill="{INK}"/>', f'<ellipse cx="73" cy="60" rx="6" ry="7" fill="{INK}"/>',
              '<circle cx="43" cy="57.5" r="2.2" fill="#fff"/>', '<circle cx="75" cy="57.5" r="2.2" fill="#fff"/>',
              f'<path d="M47 81 q10 -9 20 0" stroke="{INK}" stroke-width="4" fill="none" stroke-linecap="round"/>']
    elif mood == 'crying':
        g += [brow('M34 48 l12 -5'), brow('M80 48 l-12 -5'),
              f'<path d="M34 61 q7 -6 14 0" stroke="{INK}" stroke-width="4" fill="none" stroke-linecap="round"/>',
              f'<path d="M66 61 q7 -6 14 0" stroke="{INK}" stroke-width="4" fill="none" stroke-linecap="round"/>',
              '<path d="M37 64 q-3 10 -1 22 q4 3 7 0 q1 -12 -2 -22z" fill="#7fd3ff" stroke="#1899d6" stroke-width="2"/>',
              '<path d="M77 64 q3 10 1 22 q-4 3 -7 0 q-1 -12 2 -22z" fill="#7fd3ff" stroke="#1899d6" stroke-width="2"/>',
              f'<path d="M46 84 q11 -12 22 0 z" fill="#c2185b" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>']
    g += ['<path d="M30 92 l4 4 l7 -8" stroke="#12c79b" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
          '<rect x="46" y="91" width="34" height="5" rx="2.5" fill="#e5e8ef"/>', '</g>']
    return '\n'.join(g)

def disc(fill, edge):
    return f'<circle cx="80" cy="84" r="76" fill="{edge}"/><circle cx="80" cy="80" r="76" fill="{fill}"/>'

def alarm_clock(cx, cy, r):
    legs = (f'<path d="M{cx-r*0.62} {cy+r*0.72} l-{r*0.2} {r*0.3}" stroke="#e26b1f" stroke-width="{r*0.17}" stroke-linecap="round"/>'
            f'<path d="M{cx+r*0.62} {cy+r*0.72} l{r*0.2} {r*0.3}" stroke="#e26b1f" stroke-width="{r*0.17}" stroke-linecap="round"/>')
    b = r * 0.37
    bells = ''.join(f'<g transform="rotate({a} {cx} {cy})"><path d="M{cx-b} {cy-r-r*0.08} a{b} {b} 0 0 1 {2*b} 0z" fill="#ffc800" stroke="#e6a800" stroke-width="3"/></g>' for a in (-40, 40))
    face = (f'<circle cx="{cx}" cy="{cy+5}" r="{r}" fill="#e26b1f"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="#ff8c42"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*0.8}" fill="#fff"/>')
    ticks = ''.join(f'<rect x="{cx-2}" y="{cy-r*0.72}" width="4" height="{r*0.14}" rx="2" fill="#d4d9e3" transform="rotate({a} {cx} {cy})"/>' for a in range(0, 360, 30))
    hands = f'<path d="M{cx} {cy-r*0.5} V{cy} l{r*0.32} {r*0.2}" stroke="{INK}" stroke-width="{r*0.1}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="{cx}" cy="{cy}" r="{r*0.08}" fill="#ff4b4b"/>'
    shake = ''.join(f'<path d="M{cx+sx*(r+12)} {cy-r*0.45} q{sx*8} {r*0.25} 0 {r*0.5} M{cx+sx*(r+22)} {cy-r*0.6} q{sx*12} {r*0.4} 0 {r*0.8}" stroke="#ffc800" stroke-width="4.5" fill="none" stroke-linecap="round"/>' for sx in (-1, 1))
    return legs + bells + face + ticks + hands + shake

def lock_ring():
    ticks = ''.join(f'<rect x="78" y="25" width="4" height="9" rx="2" fill="#ffc9c9" transform="rotate({a} 80 84)"/>' for a in range(30, 360, 30))
    pad = ('<g transform="translate(80 19)">'
           '<path d="M-10 0 v-7 a10 10 0 0 1 20 0 v7" stroke="#7a8294" stroke-width="5" fill="none"/>'
           '<rect x="-16" y="0" width="32" height="25" rx="8" fill="#e6a800"/><rect x="-16" y="-3" width="32" height="25" rx="8" fill="#ffc800"/>'
           f'<circle cx="0" cy="7" r="4" fill="{INK}"/><rect x="-1.8" y="8" width="3.6" height="8" rx="1.8" fill="{INK}"/></g>')
    return ('<circle cx="80" cy="89" r="68" fill="#c62828"/><circle cx="80" cy="84" r="68" fill="#ff4b4b"/>'
            '<circle cx="80" cy="84" r="54" fill="#fff"/>' + ticks + pad)

FACE = {  # the small picture on each notification: Noto, more upset the later it gets
    'happy': ('#fff0e5', '#ffd9bf'), 'determined': ('#ddf4ff', '#b8e3fb'), 'worried': ('#fff4d6', '#ffe39a'),
    'sad': ('#eceff4', '#d4d9e3'), 'crying': ('#ffe3e3', '#ffc9c9')}
art = {f'noto_{m}': disc(*c) + noto(m, 21, 24, 1.0) for m, c in FACE.items()}
art['notif_ring'] = lock_ring()
art['alarm_art'] = alarm_clock(90, 76, 42) + noto('happy', 6, 76, 0.66)
for name, body in art.items():
    open(name + '.svg', 'w', encoding='utf8').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="328" viewBox="0 0 160 164">{body}</svg>')
print(' '.join(art))
