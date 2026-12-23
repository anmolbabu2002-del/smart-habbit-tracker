import { parseYmd, today } from '../lib/dates';

// The empty space under the habits: one thin pen line wandering across, very faint. It is texture, not
// a picture: no colour and no centre, so nothing pulls the eye from the habits. The three take turns by day.
// With no room for the whole of it, there is none (CSS).
const LINES = [
  // an idea, then the steps, then it takes off
  'M-8 186 C14 196 38 188 54 188 C66 188 70 182 68 173 C66 162 52 156 52 138 C52 122 64 112 78 112 C92 112 104 122 104 138 C104 156 90 162 88 173 C86 182 90 188 102 188 H146 V174 H168 V160 H190 V146 H212 C240 146 262 150 270 136 C278 120 260 108 252 120 C246 134 268 142 290 132 C302 126 310 116 318 106 M73 172 C73 158 70 152 73 145 C78 141 79 149 78 153 C79 145 85 142 85 149 C85 156 83 162 83 172 M362 78 L316 97 C322 101 328 104 333 106 L362 78 L341 124 C338 118 335 112 333 106 M333 106 L332 119 L337 114',
  // a sprout, then the steps, up to the flag
  'M-8 180 C16 190 40 172 62 176 C76 179 84 184 92 192 C100 184 108 179 122 176 C144 172 160 186 182 186 C206 186 214 160 202 152 C190 146 184 164 200 172 C226 184 240 176 252 176 H274 V160 H296 V144 H318 V128 H346 C362 128 380 130 398 124 M92 192 C91 176 94 160 92 146 C80 147 72 140 71 130 C82 128 91 134 92 146 M92 152 C93 140 101 133 112 134 C113 145 105 153 92 152 M334 128 V92 C342 87 348 97 358 91 V109 C348 115 342 105 334 110',
  // a tick, then up, with a dip or two
  'M-8 184 C18 194 48 186 76 186 C95 186 108 171 108 153 C108 135 94 121 76 121 C58 121 44 135 44 153 C44 171 57 186 76 186 C104 186 128 192 150 180 C164 172 174 160 184 150 C194 142 200 164 212 160 C230 154 240 130 254 122 C266 116 270 138 284 132 C306 122 322 102 342 84 M62 154 L72 164 L91 142 M324 83 L342 84 L341 102',
];

export function GapArt() {
  return (
    <div className="gap-art" aria-hidden="true">
      <svg viewBox="0 70 390 128"><path d={LINES[Math.round(parseYmd(today()).getTime() / 864e5) % LINES.length]} /></svg>
    </div>
  );
}
