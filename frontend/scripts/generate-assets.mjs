import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const charactersDir = path.join(root, 'public', 'assets', 'characters');
const backgroundsDir = path.join(root, 'public', 'assets', 'backgrounds');

const GOLD = '#f5b82e';

// ------------------------------------------------------------------ helpers

function eye(iris = '#2b211b', y = 252, lash = false) {
  return `
    <ellipse cx="205" cy="${y}" rx="17" ry="12" fill="#fffdf7"/>
    <ellipse cx="276" cy="${y}" rx="17" ry="12" fill="#fffdf7"/>
    <ellipse cx="206" cy="${y + 2}" rx="7.5" ry="9.5" fill="${iris}"/>
    <ellipse cx="275" cy="${y + 2}" rx="7.5" ry="9.5" fill="${iris}"/>
    <circle cx="208" cy="${y - 2}" r="2.4" fill="#ffffff" opacity=".9"/>
    <circle cx="277" cy="${y - 2}" r="2.4" fill="#ffffff" opacity=".9"/>
    ${lash ? `<path d="M188 ${y - 8} Q205 ${y - 16} 222 ${y - 8}" stroke="#1b1b1b" stroke-width="3" fill="none" stroke-linecap="round"/>` : ''}
  `;
}

function brows(color, angry = false) {
  return angry
    ? `<path d="M183 228 Q202 230 221 242" stroke="${color}" stroke-width="7" fill="none" stroke-linecap="round"/>
       <path d="M259 242 Q278 230 297 228" stroke="${color}" stroke-width="7" fill="none" stroke-linecap="round"/>`
    : `<path d="M183 227 Q202 217 221 224" stroke="${color}" stroke-width="6" fill="none" stroke-linecap="round"/>
       <path d="M259 224 Q278 217 297 227" stroke="${color}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
}

function nose(shade) {
  return `<path d="M238 264 Q231 280 243 282" stroke="${shade}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

function grin() {
  return `<path d="M207 298 Q240 332 273 298 Q240 316 207 298Z" fill="#5b2020"/>
    <path d="M214 301 Q240 312 266 301" fill="#fffdf7" opacity=".92"/>`;
}

function smile() {
  return `<path d="M216 302 Q240 318 264 302" stroke="#6b2c28" stroke-width="4" fill="none" stroke-linecap="round"/>`;
}

function smirk() {
  return `<path d="M214 306 Q242 320 270 298" stroke="#6b2c28" stroke-width="4" fill="none" stroke-linecap="round"/>`;
}

function flatMouth() {
  return `<path d="M218 306 H262" stroke="#6b2c28" stroke-width="4" fill="none" stroke-linecap="round"/>`;
}

function frown() {
  return `<path d="M214 312 Q240 298 266 312" stroke="#6b2c28" stroke-width="4" fill="none" stroke-linecap="round"/>`;
}

function head(skin, shade) {
  return `
    <path d="M208 326 h64 v58 q-32 24 -64 0 Z" fill="${shade}"/>
    <ellipse cx="240" cy="242" rx="86" ry="100" fill="${skin}"/>
    <circle cx="152" cy="256" r="15" fill="${skin}"/>
    <circle cx="328" cy="256" r="15" fill="${skin}"/>
    <path d="M181 315 Q240 346 299 315 Q284 358 240 362 Q196 358 181 315Z" fill="${shade}" opacity=".2"/>
  `;
}

function shoulders(fill) {
  return `<path d="M56 600 C70 498 126 442 196 424 L284 424 C354 442 410 498 424 600 Z" fill="${fill}"/>`;
}

function katana(angle, x, y, blade, handle) {
  return `<g transform="rotate(${angle} ${x} ${y})">
    <rect x="${x - 8}" y="${y - 270}" width="16" height="258" rx="8" fill="${blade}" stroke="#0b1426" stroke-width="2"/>
    <rect x="${x - 20}" y="${y - 24}" width="40" height="12" rx="6" fill="${GOLD}"/>
    <rect x="${x - 13}" y="${y - 12}" width="26" height="92" rx="12" fill="${handle}"/>
    <path d="M${x - 10} ${y + 10} h20 M${x - 10} ${y + 28} h20 M${x - 10} ${y + 46} h20" stroke="#0b1426" stroke-width="3" opacity=".45"/>
  </g>`;
}

function frame(id, secondary) {
  return `<rect x="12" y="12" width="456" height="576" rx="22" fill="none" stroke="${GOLD}" stroke-opacity=".5" stroke-width="3"/>
  <path d="M240 8 l10 12 -10 12 -10 -12 Z" fill="${secondary}" opacity=".8"/>`;
}

function baseSvg(config) {
  const {
    id,
    primary,
    secondary,
    motif = '',
    aura = '',
    back = '',
    backHair = '',
    outfit,
    body = '',
    hair = '',
    headwear = '',
    face = '',
    extras = '',
    skin,
    shade,
  } = config;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" role="img" aria-label="Retrato estilizado del personaje">
  <defs>
    <linearGradient id="bg-${id}" x1="0" y1="0" x2="0.65" y2="1">
      <stop offset="0" stop-color="${primary}"/>
      <stop offset="0.55" stop-color="#12233c"/>
      <stop offset="1" stop-color="#060d1a"/>
    </linearGradient>
    <radialGradient id="halo-${id}" cx="0.5" cy="0.36" r="0.55">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="0.65" stop-color="${secondary}" stop-opacity="0.12"/>
      <stop offset="1" stop-color="${secondary}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="cloth-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${outfit}"/>
      <stop offset="1" stop-color="#060d1a"/>
    </linearGradient>
  </defs>
  <rect width="480" height="600" rx="28" fill="url(#bg-${id})"/>
  <circle cx="240" cy="238" r="196" fill="url(#halo-${id})"/>
  ${motif}
  <circle cx="240" cy="242" r="190" fill="none" stroke="${secondary}" stroke-opacity=".22" stroke-width="3"/>
  <circle cx="240" cy="242" r="172" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="1.5"/>
  ${aura}
  ${backHair}
  ${back}
  ${shoulders(`url(#cloth-${id})`)}
  ${body}
  ${head(skin, shade)}
  ${hair}
  ${headwear}
  <g>
    ${nose(shade)}
    ${face}
  </g>
  ${extras}
  <path d="M0 548 Q120 520 240 542 T480 534 V600 H0 Z" fill="#040a14" opacity=".42"/>
  ${frame(id, secondary)}
</svg>
`;
}

// ---------------------------------------------------------------- personajes

function luffy() {
  return baseSvg({
    id: 'monkey-d-luffy',
    primary: '#d32f2f',
    secondary: '#ffd54f',
    skin: '#e8b07a',
    shade: '#c98a58',
    outfit: '#c62828',
    motif: `<g stroke="#ffd54f" stroke-width="2" opacity=".14">
      <path d="M240 246 L240 10 M240 246 L430 120 M240 246 L470 330 M240 246 L350 520 M240 246 L100 540 M240 246 L10 340 M240 246 L50 120 M240 246 L170 30"/>
    </g>`,
    aura: `<path d="M120 600 Q96 520 132 470 Q118 400 168 360 Q180 300 220 330 Q262 290 286 350 Q344 374 330 446 Q380 500 350 600Z" fill="#ffd54f" opacity=".1"/>`,
    backHair: `<path d="M152 246 L166 190 L182 160 L196 190 L212 142 L236 174 L252 132 L270 176 L292 146 L302 188 L326 170 L332 220 L342 246 Z" fill="#171717"/>`,
    body: `<path d="M196 434 L240 548 L284 434 L266 426 L240 472 L214 426 Z" fill="#e8b07a"/>
      <path d="M196 434 L240 548 L284 434" fill="none" stroke="#8f1d1d" stroke-width="5"/>
      <circle cx="240" cy="510" r="5" fill="#ffd54f"/>
      <circle cx="240" cy="478" r="5" fill="#ffd54f"/>`,
    hair: `<path d="M156 236 C150 172 184 140 240 140 C296 140 330 172 324 236 C318 204 302 186 278 178 C252 168 214 170 190 184 C170 196 160 212 156 236 Z" fill="#171717"/>`,
    headwear: `<ellipse cx="240" cy="166" rx="164" ry="33" fill="#e9c46a" stroke="#a97a2e" stroke-width="4"/>
      <path d="M150 164 C154 110 184 82 240 82 C296 82 326 110 330 164 Z" fill="#f0d27c" stroke="#a97a2e" stroke-width="4"/>
      <path d="M158 146 h164 v18 h-164 Z" fill="#b3261e"/>
      <path d="M162 166 Q240 142 318 166" fill="none" stroke="#8a5c1f" stroke-width="3" opacity=".55"/>`,
    face: `${brows('#171717')}${eye('#2b1d17')}
      <path d="M184 276 l-8 18 M196 278 l-8 18" stroke="#b5654a" stroke-width="3" stroke-linecap="round"/>
      ${grin()}`,
    extras: `<g fill="#f0d27c" stroke="#a97a2e" stroke-width="3">
      <circle cx="172" cy="180" r="4"/><circle cx="196" cy="172" r="4"/><circle cx="220" cy="168" r="4"/>
      <circle cx="260" cy="168" r="4"/><circle cx="284" cy="172" r="4"/><circle cx="308" cy="180" r="4"/>
    </g>`,
  });
}

function zoro() {
  return baseSvg({
    id: 'roronoa-zoro',
    primary: '#2e7d32',
    secondary: '#e0e0e0',
    skin: '#dc9f6a',
    shade: '#b97b46',
    outfit: '#173d2a',
    motif: `<g stroke="#e0e0e0" stroke-width="3" opacity=".12">
      <path d="M-20 470 L500 120"/><path d="M10 540 L510 250"/><path d="M-30 360 L420 40"/>
    </g>`,
    aura: `<path d="M100 600 Q120 500 180 470 Q140 430 190 400 Q180 440 230 450 Q300 420 290 470 Q350 480 360 600Z" fill="#2e7d32" opacity=".13"/>`,
    back: `${katana(-24, 168, 440, '#cfd8dc', '#1b5e20')}
      ${katana(-8, 240, 448, '#cfd8dc', '#f9fafb')}
      ${katana(10, 312, 440, '#cfd8dc', '#b71c1c')}`,
    backHair: `<path d="M154 246 C142 178 190 146 240 146 C290 146 338 178 326 246 C312 206 288 188 260 184 C226 178 190 194 172 222Z" fill="#2e7d32"/>`,
    body: `<path d="M196 430 L240 540 L284 430 L262 424 L240 462 L218 424Z" fill="#f4f1ea"/>
      <path d="M196 430 L240 540 L284 430" fill="none" stroke="#0f2419" stroke-width="5"/>
      <path d="M58 600 Q80 512 150 472 L196 430 L178 514 Q148 550 138 600Z" fill="#102d1e" opacity=".7"/>
      <path d="M422 600 Q400 512 330 472 L284 430 L302 514 Q332 550 342 600Z" fill="#102d1e" opacity=".7"/>`,
    hair: `<path d="M156 238 C152 176 190 150 240 150 C290 150 328 176 324 238 C306 202 276 186 240 186 C204 186 174 202 156 238Z" fill="#2e7d32"/>`,
    face: `${brows('#1b5e20', true)}${eye('#2b211b')}
      <path d="M270 232 q20 -18 36 2" stroke="#1b5e20" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M292 246 q-12 16 -20 2" fill="#fffdf7" opacity=".9"/>
      <path d="M188 262 l-8 34" stroke="#a95f43" stroke-width="3" stroke-linecap="round" opacity=".8"/>
      ${smirk()}`,
    extras: `<g fill="none" stroke="#f5b82e" stroke-width="4">
      <circle cx="150" cy="278" r="7"/><circle cx="150" cy="298" r="7"/><circle cx="150" cy="318" r="7"/>
    </g>
    <path d="M150 270 q-10 -10 0 -20" stroke="#c9a227" stroke-width="2" fill="none"/>
    <path d="M52 600 Q80 500 156 456 L182 520 Q130 554 118 600Z" fill="#0f2419"/>`,
  });
}

function sanji() {
  return baseSvg({
    id: 'sanji',
    primary: '#1565c0',
    secondary: '#ff7043',
    skin: '#f0c39a',
    shade: '#cf9a71',
    outfit: '#141414',
    motif: `<g stroke="#ff7043" stroke-width="3" fill="none" opacity=".16">
      <path d="M60 160 q40 -60 90 -10 q40 40 0 70 q-30 24 -40 -10"/>
      <path d="M360 120 q50 -40 85 10 q30 40 -10 60"/>
      <path d="M390 420 q40 -50 80 -10"/>
    </g>`,
    aura: `<path d="M148 600 Q160 520 200 500 Q180 440 230 430 Q280 440 270 500 Q320 520 336 600Z" fill="#ff7043" opacity=".12"/>`,
    backHair: `<path d="M164 236 C150 170 196 134 244 138 C300 142 336 184 322 250 L340 320 Q310 300 304 260 L294 214 Q260 180 214 188 Q184 196 170 232Z" fill="#e8b547"/>`,
    body: `<path d="M190 426 L240 552 L290 426 L268 420 L240 470 L212 420Z" fill="#f7f7f7"/>
      <path d="M228 456 L240 486 L252 456 L240 440Z" fill="#0d1a2f"/>
      <path d="M234 474 L240 530 L246 474 L240 462Z" fill="#1565c0" opacity=".85"/>
      <path d="M196 430 L58 600 M284 430 L422 600" stroke="#050505" stroke-width="18" opacity=".45"/>
      <path d="M240 430 L240 600" stroke="#0a0a0a" stroke-width="2" opacity=".5"/>`,
    hair: `<path d="M160 236 C150 176 192 142 244 142 C300 144 334 182 322 242 C312 206 294 188 268 182 C238 174 208 186 190 208 L216 214 L196 240 L226 234 L210 262 L246 244 L240 286 L282 238 C296 226 310 222 322 242Z" fill="#efc14e"/>`,
    headwear: '',
    face: `${brows('#c99b2e')}
      <ellipse cx="205" cy="252" rx="17" ry="12" fill="#fffdf7"/>
      <ellipse cx="276" cy="252" rx="17" ry="12" fill="#fffdf7"/>
      <ellipse cx="206" cy="254" rx="7" ry="9" fill="#3a4a63"/>
      <ellipse cx="275" cy="254" rx="7" ry="9" fill="#3a4a63"/>
      <circle cx="208" cy="250" r="2.3" fill="#fff"/>
      <circle cx="277" cy="250" r="2.3" fill="#fff"/>
      <path d="M188 230 q30 -18 66 8" stroke="#c99b2e" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M288 234 q10 -14 22 -4 q10 10 -4 14 q-12 4 -18 -10" stroke="#c99b2e" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M186 214 q22 -14 40 2" stroke="#efc14e" stroke-width="6" fill="none" opacity=".95"/>
      ${smirk()}`,
    extras: `<g transform="rotate(-8 262 304)">
      <rect x="258" y="302" width="46" height="7" rx="3.5" fill="#f2efe4"/>
      <rect x="300" y="302" width="10" height="7" rx="3" fill="#ff7043"/>
      <path d="M306 300 q12 -20 2 -34 q-8 -12 4 -26" stroke="#cfd8dc" stroke-width="3" fill="none" opacity=".6"/>
    </g>
    <path d="M100 600 Q120 522 170 480 L190 536 Q150 562 140 600Z" fill="#0b0b0b"/>`,
  });
}

function nami() {
  return baseSvg({
    id: 'nami',
    primary: '#ff8f00',
    secondary: '#4fc3f7',
    skin: '#f2c59a',
    shade: '#d19b6e',
    outfit: '#f7f4ea',
    motif: `<g fill="#4fc3f7" opacity=".14">
      <circle cx="94" cy="126" r="34"/><circle cx="128" cy="142" r="24"/><circle cx="382" cy="150" r="30"/>
      <circle cx="412" cy="172" r="20"/>
    </g>
    <path d="M330 90 L350 170 L322 160 L344 250" stroke="#4fc3f7" stroke-width="5" fill="none" opacity=".28"/>`,
    back: `<g transform="rotate(6 360 340)">
      <rect x="350" y="150" width="14" height="330" rx="7" fill="#2c6f9e"/>
      <circle cx="357" cy="140" r="30" fill="#ffb74d" stroke="#f5b82e" stroke-width="5"/>
      <circle cx="357" cy="140" r="16" fill="#ff8f00"/>
      <circle cx="357" cy="140" r="6" fill="#fff3c4"/>
      <circle cx="357" cy="270" r="20" fill="none" stroke="#4fc3f7" stroke-width="6"/>
      <circle cx="357" cy="400" r="20" fill="none" stroke="#4fc3f7" stroke-width="6"/>
    </g>`,
    backHair: `<path d="M150 248 C130 160 190 116 240 116 C296 116 350 160 330 248 L352 380 Q330 420 310 400 L304 470 Q280 450 276 410 L268 330 L260 500 Q240 470 236 430 L228 500 Q212 470 208 420 L192 460 Q180 420 186 380 Q166 420 146 400 L132 350Z" fill="#ef8a27"/>`,
    body: `<path d="M190 430 Q240 470 292 430 L302 500 Q240 540 178 500 Z" fill="#f7f4ea"/>
      <path d="M190 452 Q240 486 292 452" fill="none" stroke="#4fc3f7" stroke-width="12"/>
      <path d="M196 490 Q240 516 286 490" fill="none" stroke="#4fc3f7" stroke-width="6"/>
      <path d="M212 430 Q240 452 270 430" fill="#ffffff"/>
      <circle cx="240" cy="446" r="5" fill="#ff8f00"/>`,
    hair: `<path d="M158 240 C150 172 192 140 242 142 C296 144 330 178 322 244 C304 206 284 190 258 186 C226 180 192 196 176 228 L198 230 L180 252 L210 248 L196 272 L226 260 L214 294 L246 266 L242 306 L274 262 L276 296 L300 248 L306 280 L322 244Z" fill="#ef8a27"/>`,
    face: `${brows('#c56a12')}${eye('#8a4a1c', 252, true)}
      <path d="M176 274 q12 10 24 2" stroke="#d19b6e" stroke-width="3" fill="none" opacity=".7"/>
      ${smile()}`,
    extras: `<g opacity=".85" stroke="#1565c0" fill="none" stroke-width="3">
      <path d="M160 468 q18 -16 32 0 q-6 18 -22 20"/>
      <circle cx="172" cy="474" r="4" fill="#1565c0"/>
    </g>`,
  });
}

function law() {
  return baseSvg({
    id: 'trafalgar-law',
    primary: '#37474f',
    secondary: '#90caf9',
    skin: '#d8a272',
    shade: '#b57c4c',
    outfit: '#1a232c',
    motif: `<g stroke="#90caf9" stroke-width="2.5" fill="none" opacity=".16">
      <circle cx="240" cy="250" r="150"/><circle cx="240" cy="250" r="182"/>
      <path d="M90 250 H390 M240 60 V440"/>
      <circle cx="360" cy="130" r="26"/><circle cx="102" cy="388" r="18"/>
    </g>`,
    back: `<g transform="rotate(-24 150 470)">
      <rect x="108" y="150" width="18" height="360" rx="8" fill="#101820" stroke="#90caf9" stroke-width="2" opacity=".9"/>
      <rect x="96" y="112" width="42" height="46" rx="10" fill="#cfd8dc"/>
      <rect x="100" y="158" width="34" height="12" rx="6" fill="#90caf9"/>
    </g>`,
    backHair: `<path d="M150 250 C140 166 190 132 240 132 C294 132 342 170 328 252 L344 300 Q322 296 312 270 L300 200 Q268 174 226 178 Q188 186 174 220 L164 292 Q154 300 146 296Z" fill="#1d1c20"/>`,
    body: `<path d="M176 432 L240 520 L304 432 L286 420 L240 456 L194 420Z" fill="#9fb4c7" opacity=".35"/>
      <path d="M64 600 Q80 500 146 458 L196 424 L180 538 Q150 566 142 600Z" fill="#0f171e"/>
      <path d="M416 600 Q400 500 334 458 L284 424 L300 538 Q330 566 338 600Z" fill="#0f171e"/>
      <path d="M168 436 Q240 480 312 436 L330 470 Q280 522 240 524 Q200 522 150 470Z" fill="#d9cdb8" opacity=".9"/>
      <g fill="#202020">
        <circle cx="180" cy="456" r="9"/><circle cx="212" cy="476" r="8"/><circle cx="256" cy="490" r="10"/>
        <circle cx="292" cy="466" r="8"/><circle cx="314" cy="446" r="7"/>
      </g>
      <path d="M226 496 l14 -10 14 10 -14 12Z" fill="#90caf9" opacity=".75"/>`,
    hair: `<path d="M156 240 C148 172 192 140 242 140 C296 142 330 176 324 242 C308 202 286 186 258 182 C224 176 188 192 170 226 L184 236 L166 250Z" fill="#1d1c20"/>
      <path d="M164 208 q22 -34 52 -48 M310 206 q-12 -34 -44 -46" stroke="#2d2c32" stroke-width="7" fill="none" opacity=".7"/>`,
    headwear: `<path d="M154 164 C154 104 194 78 240 78 C286 78 326 104 326 164 Z" fill="#f4f1e8" stroke="#b0aca2" stroke-width="3"/>
      <path d="M154 158 h172 v16 h-172 Z" fill="#d9d3c6"/>
      <g fill="#1f1f1f">
        <circle cx="180" cy="116" r="8"/><circle cx="214" cy="96" r="6"/><circle cx="250" cy="120" r="9"/>
        <circle cx="288" cy="98" r="7"/><circle cx="308" cy="132" r="6"/><circle cx="196" cy="142" r="5"/>
        <circle cx="268" cy="88" r="5"/><circle cx="232" cy="148" r="5"/>
      </g>
      <ellipse cx="240" cy="166" rx="88" ry="14" fill="#ece7dc" stroke="#b0aca2" stroke-width="2"/>`,
    face: `${brows('#1d1c20', true)}
      <ellipse cx="205" cy="252" rx="17" ry="11" fill="#fffdf7"/>
      <ellipse cx="276" cy="252" rx="17" ry="11" fill="#fffdf7"/>
      <ellipse cx="206" cy="254" rx="7" ry="8" fill="#6b7c8f"/>
      <ellipse cx="275" cy="254" rx="7" ry="8" fill="#6b7c8f"/>
      <path d="M188 266 q17 12 34 0 M258 266 q17 12 34 0" stroke="#8f6a4a" stroke-width="3" fill="none" opacity=".5"/>
      <path d="M222 302 Q240 312 258 302" stroke="#6b2c28" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M218 318 Q240 332 262 318 Q248 344 232 338 Q222 330 218 318Z" fill="#1d1c20" opacity=".8"/>
      <path d="M204 306 q-8 16 0 24 M276 306 q8 16 0 24" stroke="#1d1c20" stroke-width="3" fill="none" opacity=".5"/>`,
    extras: `<path d="M286 330 q-10 18 4 30" stroke="#cfd8dc" stroke-width="3" fill="none" opacity=".4"/>
      <path d="M212 516 v54 M240 524 v46 M268 516 v54" stroke="#0f171e" stroke-width="6" opacity=".7"/>`,
  });
}

function ace() {
  return baseSvg({
    id: 'portgas-d-ace',
    primary: '#e65100',
    secondary: '#ffeb3b',
    skin: '#dda066',
    shade: '#b97a45',
    outfit: '#e65100',
    motif: `<g fill="none" stroke="#ffeb3b" stroke-width="4" opacity=".18">
      <path d="M60 500 q30 -80 0 -140 q60 40 70 -40 q30 70 70 20"/>
      <path d="M400 520 q-20 -70 10 -130 q-60 30 -60 -40 q-30 70 -70 10"/>
    </g>`,
    aura: `<path d="M120 600 Q100 520 140 480 Q110 430 160 390 Q150 330 200 330 Q220 280 260 310 Q300 270 320 330 Q370 350 350 410 Q400 450 370 520 Q400 570 380 600Z" fill="#ff9800" opacity=".16"/>
      <path d="M160 600 Q150 540 180 500 Q160 460 200 440 Q200 390 240 400 Q270 370 290 420 Q330 440 310 490 Q350 540 320 600Z" fill="#ffeb3b" opacity=".12"/>`,
    backHair: `<path d="M154 240 C144 174 190 140 240 140 C292 140 336 174 326 240 L338 274 Q318 268 310 244 L300 196 Q270 176 236 176 Q198 184 182 212 L172 246 Q160 268 142 270Z" fill="#151515"/>`,
    body: `<path d="M178 436 Q240 490 302 436 L312 470 Q240 532 168 470Z" fill="#c98a58"/>
      <path d="M196 432 Q240 466 284 432" fill="none" stroke="#8f5a2c" stroke-width="4" opacity=".5"/>
      <g fill="#d32f2f">
        <circle cx="198" cy="486" r="9"/><circle cx="218" cy="504" r="9"/><circle cx="240" cy="514" r="9"/>
        <circle cx="262" cy="504" r="9"/><circle cx="282" cy="486" r="9"/>
      </g>
      <path d="M188 500 Q240 540 292 500" fill="none" stroke="#b71c1c" stroke-width="3" opacity=".6"/>
      <g fill="#a35a2e" opacity=".75">
        <path d="M284 452 q18 18 6 36 q-16 -6 -18 -24 q4 -8 12 -12Z"/>
        <path d="M284 488 q24 10 18 32 q-20 -2 -26 -20 q0 -8 8 -12Z"/>
      </g>
      <path d="M150 600 Q170 530 206 500" stroke="#0f0f0f" stroke-width="8" fill="none" opacity=".28"/>`,
    hair: `<path d="M156 238 C148 176 190 146 240 146 C292 146 330 178 324 240 C310 202 286 184 258 180 C224 174 190 190 172 222 L182 232 L166 244Z" fill="#151515"/>
      <path d="M164 206 q60 -50 154 0" stroke="#2b2b2b" stroke-width="7" fill="none" opacity=".65"/>`,
    headwear: `<path d="M84 172 Q240 118 396 172 Q240 212 84 172Z" fill="#c95a1a" stroke="#8b3608" stroke-width="4"/>
      <path d="M156 166 C156 104 190 76 240 76 C290 76 324 104 324 166 Z" fill="#d96a24" stroke="#8b3608" stroke-width="4"/>
      <path d="M162 150 h156 v18 h-156 Z" fill="#b3261e"/>
      <g transform="translate(240 128)">
        <path d="M0 -16 Q12 -2 6 10 Q14 4 18 14 Q2 26 -8 12 Q-18 2 -8 -8 Q-4 -14 0 -16Z" fill="#ffeb3b"/>
        <circle cx="2" cy="4" r="3" fill="#b3261e"/>
      </g>
      <g fill="#ffeb3b" opacity=".85">
        <circle cx="174" cy="160" r="4"/><circle cx="206" cy="154" r="4"/><circle cx="274" cy="154" r="4"/><circle cx="306" cy="160" r="4"/>
      </g>`,
    face: `${brows('#151515')}${eye('#3a2a1c')}
      <g fill="#9e5b32" opacity=".8">
        <circle cx="184" cy="282" r="2.4"/><circle cx="196" cy="290" r="2.4"/><circle cx="178" cy="294" r="2.2"/>
        <circle cx="292" cy="282" r="2.4"/><circle cx="280" cy="290" r="2.4"/><circle cx="298" cy="294" r="2.2"/>
      </g>
      ${grin()}`,
  });
}

function crocodile() {
  return baseSvg({
    id: 'crocodile',
    primary: '#8d6e63',
    secondary: '#fff176',
    skin: '#d9a273',
    shade: '#b07a4b',
    outfit: '#4e342e',
    motif: `<path d="M0 430 Q120 370 240 420 T480 400 V600 H0Z" fill="#fff176" opacity=".08"/>
      <g stroke="#fff176" stroke-width="2" opacity=".16">
        <path d="M40 200 q60 -50 120 0 q60 50 120 0 q60 -50 120 0"/>
        <path d="M20 250 q60 -50 120 0 q60 50 120 0 q60 -50 120 0"/>
      </g>`,
    back: `<g opacity=".28" stroke="#d7ccc8" stroke-width="3" fill="none">
      <path d="M120 600 Q90 520 110 460 Q80 500 70 440"/>
      <path d="M380 600 Q420 520 400 450"/>
    </g>`,
    backHair: `<path d="M150 248 C140 170 190 136 240 136 C292 136 340 170 330 248 L344 292 Q322 286 312 260 L300 198 Q270 176 234 176 Q196 182 180 212 L170 258 Q158 286 136 292Z" fill="#171513"/>`,
    body: `<path d="M56 600 Q72 500 132 456 L196 424 L180 548 Q140 570 120 600Z" fill="#d7ccc8"/>
      <path d="M424 600 Q408 500 348 456 L284 424 L300 548 Q340 570 360 600Z" fill="#d7ccc8"/>
      <path d="M150 446 Q240 500 330 446 L342 490 Q240 550 138 490Z" fill="#d9cdb8"/>
      <g fill="#bcaaa4"><circle cx="160" cy="470" r="12"/><circle cx="190" cy="486" r="10"/><circle cx="320" cy="470" r="12"/><circle cx="290" cy="486" r="10"/></g>
      <path d="M176 432 L240 520 L304 432 L286 418 L240 456 L194 418Z" fill="#4e342e"/>
      <path d="M206 440 L240 500 L274 440" fill="none" stroke="#fff176" stroke-width="3" opacity=".5"/>
      <path d="M58 600 Q74 512 138 468" stroke="#8d6e63" stroke-width="10" fill="none" opacity=".6"/>`,
    hair: `<path d="M156 240 C146 176 192 142 242 142 C294 144 330 178 324 242 C308 204 284 186 256 182 C220 176 186 192 170 226 L180 240Z" fill="#171513"/>
      <path d="M168 202 q46 -36 112 -30" stroke="#2f2b28" stroke-width="6" fill="none" opacity=".8"/>`,
    face: `${brows('#171513', true)}
      <path d="M188 232 Q205 228 220 236" stroke="#171513" stroke-width="7" fill="none"/>
      <path d="M260 236 Q275 228 292 232" stroke="#171513" stroke-width="7" fill="none"/>
      <ellipse cx="205" cy="254" rx="15" ry="10" fill="#fffdf7"/>
      <ellipse cx="276" cy="254" rx="15" ry="10" fill="#fffdf7"/>
      <ellipse cx="206" cy="256" rx="6" ry="8" fill="#4e5a3a"/>
      <ellipse cx="275" cy="256" rx="6" ry="8" fill="#4e5a3a"/>
      <path d="M172 246 L190 240" stroke="#a95f43" stroke-width="3" opacity=".75"/>
      <path d="M178 258 L196 252" stroke="#a95f43" stroke-width="3" opacity=".75"/>
      <path d="M178 270 L194 264" stroke="#a95f43" stroke-width="3" opacity=".75"/>
      ${smirk()}`,
    extras: `<g transform="rotate(6 240 310)">
      <rect x="230" y="304" width="70" height="10" rx="5" fill="#5d4037"/>
      <rect x="296" y="304" width="12" height="10" rx="4" fill="#ff7043"/>
      <path d="M304 300 q22 -22 8 -40 q-10 -14 8 -30" stroke="#e0e0e0" stroke-width="4" fill="none" opacity=".55"/>
      <path d="M310 288 q20 -18 6 -34" stroke="#e0e0e0" stroke-width="3" fill="none" opacity=".35"/>
    </g>
    <path d="M308 512 Q332 470 362 474 L370 520 Q340 516 326 552Z" fill="#4e342e"/>
    <g transform="translate(360 512)">
      <path d="M0 -52 q20 -8 34 8 l-10 18 q-12 -12 -22 -4Z" fill="#d9cdb8"/>
      <path d="M0 -34 q30 0 34 28 q4 34 -20 44 q-26 10 -44 -12 l18 -14 q14 12 22 -2 q8 -16 -10 -18Z" fill="#f5b82e" stroke="#8a5c0d" stroke-width="3"/>
      <path d="M-6 -20 q18 6 18 24" stroke="#fff3c4" stroke-width="3" fill="none" opacity=".7"/>
    </g>`,
  });
}

function enel() {
  return baseSvg({
    id: 'enel',
    primary: '#fdd835',
    secondary: '#3949ab',
    skin: '#dda76e',
    shade: '#b8844b',
    outfit: '#f5b82e',
    motif: `<g stroke="#fff9c4" stroke-width="5" fill="none" opacity=".3">
      <path d="M80 90 L120 190 L86 178 L130 290"/>
      <path d="M400 80 L360 180 L394 168 L350 280"/>
    </g>
    <circle cx="240" cy="250" r="160" fill="none" stroke="#fff9c4" stroke-width="2" opacity=".2"/>`,
    aura: `<g stroke="#fff59d" stroke-width="3" fill="none" opacity=".35">
      <circle cx="240" cy="250" r="120"/><circle cx="240" cy="250" r="140"/>
    </g>`,
    back: `<g>
      <g transform="translate(92 368)">
        <rect x="-42" y="-34" width="84" height="68" rx="10" fill="#f5b82e" stroke="#8a5c0d" stroke-width="4"/>
        <circle cx="0" cy="0" r="20" fill="#3949ab" stroke="#fff176" stroke-width="4"/>
        <path d="M0 -14 L4 -4 L14 -4 L6 2 L9 12 L0 6 L-9 12 L-6 2 L-14 -4 L-4 -4Z" fill="#fff176"/>
      </g>
      <g transform="translate(388 368)">
        <rect x="-42" y="-34" width="84" height="68" rx="10" fill="#f5b82e" stroke="#8a5c0d" stroke-width="4"/>
        <circle cx="0" cy="0" r="20" fill="#3949ab" stroke="#fff176" stroke-width="4"/>
        <path d="M0 -14 L4 -4 L14 -4 L6 2 L9 12 L0 6 L-9 12 L-6 2 L-14 -4 L-4 -4Z" fill="#fff176"/>
      </g>
      <g transform="translate(112 466)">
        <rect x="-34" y="-26" width="68" height="52" rx="9" fill="#f5b82e" stroke="#8a5c0d" stroke-width="4" opacity=".9"/>
        <circle cx="0" cy="0" r="14" fill="#3949ab" stroke="#fff176" stroke-width="3"/>
      </g>
      <g transform="translate(368 466)">
        <rect x="-34" y="-26" width="68" height="52" rx="9" fill="#f5b82e" stroke="#8a5c0d" stroke-width="4" opacity=".9"/>
        <circle cx="0" cy="0" r="14" fill="#3949ab" stroke="#fff176" stroke-width="3"/>
      </g>
    </g>`,
    backHair: `<path d="M146 250 C132 160 190 122 240 122 C294 122 348 160 334 250 L352 340 Q330 328 320 292 L308 210 Q272 182 232 184 Q190 192 174 228 L164 300 Q156 330 136 340Z" fill="#e8c24a"/>`,
    body: `<path d="M176 432 L240 540 L304 432 L284 418 L240 470 L196 418Z" fill="#dda76e"/>
      <path d="M64 600 Q82 506 146 460 L196 424 L184 536 Q150 562 144 600Z" fill="#f5b82e"/>
      <path d="M416 600 Q398 506 334 460 L284 424 L296 536 Q330 562 336 600Z" fill="#f5b82e"/>
      <g fill="#fff176" opacity=".85">
        <circle cx="180" cy="486" r="6"/><circle cx="202" cy="512" r="6"/><circle cx="278" cy="512" r="6"/><circle cx="300" cy="486" r="6"/>
      </g>
      <path d="M240 500 L240 600" stroke="#8a5c0d" stroke-width="3" opacity=".4"/>`,
    hair: `<path d="M158 238 C150 174 192 142 242 142 C294 144 330 176 324 238 C308 200 286 184 258 180 C224 174 190 190 174 224 Z" fill="#e8c24a"/>
      <path d="M168 208 q46 -38 90 -34 M282 178 q28 8 42 32" stroke="#f7dc7a" stroke-width="6" fill="none" opacity=".7"/>`,
    headwear: `<path d="M158 152 h164 v22 h-164 Z" fill="#f5b82e" stroke="#8a5c0d" stroke-width="3"/>
      <g fill="#fff176" stroke="#8a5c0d" stroke-width="3">
        <path d="M174 152 L184 104 L196 152Z"/>
        <path d="M214 152 L228 88 L242 152Z"/>
        <path d="M262 152 L278 84 L292 152Z"/>
        <path d="M304 152 L320 104 L330 152Z"/>
      </g>
      <circle cx="240" cy="132" r="7" fill="#3949ab" stroke="#fff176" stroke-width="3"/>`,
    face: `${brows('#c9a227', true)}
      <path d="M188 244 Q205 236 222 246" stroke="#1d1d1d" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M258 246 Q275 236 292 244" stroke="#1d1d1d" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M190 256 Q205 264 220 256 M260 256 Q275 264 290 256" stroke="#fffdf7" stroke-width="6" fill="none"/>
      <ellipse cx="205" cy="258" rx="6" ry="7" fill="#4a3a1a"/>
      <ellipse cx="276" cy="258" rx="6" ry="7" fill="#4a3a1a"/>
      ${smirk()}
      <path d="M302 292 l20 24 M306 286 l14 8" stroke="#8a5c0d" stroke-width="3" opacity=".5"/>`,
    extras: `<g fill="none" stroke="#f5b82e" stroke-width="4">
      <path d="M146 260 q-12 34 4 62"/><path d="M334 260 q12 34 -4 62"/>
    </g>
    <g fill="#fff176"><circle cx="150" cy="330" r="8"/><circle cx="330" cy="330" r="8"/></g>`,
  });
}

function doflamingo() {
  return baseSvg({
    id: 'donquixote-doflamingo',
    primary: '#f9a825',
    secondary: '#ec407a',
    skin: '#eec39a',
    shade: '#cf9a71',
    outfit: '#ec407a',
    motif: `<g stroke="#ec407a" stroke-width="2.5" opacity=".22">
      <path d="M30 120 L450 420 M20 200 L460 500 M30 520 L420 60 M60 580 L450 180"/>
    </g>`,
    aura: `<path d="M90 600 Q110 500 150 460 Q110 420 160 380 Q150 320 210 330 Q230 280 270 320 Q330 300 330 370 Q390 400 370 470 Q420 520 390 600Z" fill="#ec407a" opacity=".15"/>`,
    back: `<g fill="#ec407a" stroke="#ad1457" stroke-width="2" opacity=".95">
      <path d="M120 600 Q80 500 110 430 Q60 470 46 400 Q92 390 120 430 L132 600Z"/>
      <path d="M360 600 Q400 500 370 430 Q420 470 434 400 Q388 390 360 430 L348 600Z"/>
      <ellipse cx="110" cy="470" rx="26" ry="60" transform="rotate(-32 110 470)"/>
      <ellipse cx="372" cy="470" rx="26" ry="60" transform="rotate(32 372 470)"/>
      <ellipse cx="84" cy="530" rx="20" ry="54" transform="rotate(-42 84 530)"/>
      <ellipse cx="396" cy="530" rx="20" ry="54" transform="rotate(42 396 530)"/>
      <ellipse cx="120" cy="420" rx="18" ry="48" transform="rotate(-56 120 420)"/>
      <ellipse cx="360" cy="420" rx="18" ry="48" transform="rotate(56 360 420)"/>
    </g>`,
    backHair: `<path d="M154 240 C142 168 192 134 240 134 C292 134 338 168 326 240 L340 280 Q318 272 310 246 L298 194 Q270 174 238 176 Q198 184 180 216 L170 250 Q160 274 140 280Z" fill="#e8c24a"/>`,
    body: `<path d="M176 432 L240 540 L304 432 L286 420 L240 462 L194 418Z" fill="#b71c1c"/>
      <path d="M192 434 Q240 472 288 434" fill="none" stroke="#ec407a" stroke-width="7"/>
      <path d="M140 456 Q240 512 340 456 L354 506 Q240 566 126 506Z" fill="#ec407a"/>
      <g fill="#f48fb1" opacity=".8">
        <circle cx="160" cy="486" r="8"/><circle cx="200" cy="510" r="8"/><circle cx="280" cy="510" r="8"/><circle cx="320" cy="486" r="8"/>
      </g>`,
    hair: `<path d="M158 240 C148 176 192 144 240 144 C292 144 330 176 324 240 C310 202 288 184 260 180 C226 174 190 190 174 224 L184 232 L166 246Z" fill="#e8c24a"/>
      <path d="M166 206 q54 -46 144 -8" stroke="#f7dc7a" stroke-width="6" fill="none" opacity=".7"/>`,
    headwear: `<g fill="#101820" stroke="#3949ab" stroke-width="3">
      <path d="M160 238 h68 q10 0 10 12 v22 q0 12 -12 12 h-52 q-12 0 -12 -12 v-22 q0 -12 12 -12Z"/>
      <path d="M252 238 h68 q10 0 10 12 v22 q0 12 -12 12 h-52 q-12 0 -12 -12 v-22 q0 -12 12 -12Z"/>
      <rect x="226" y="248" width="28" height="10" rx="5"/>
    </g>
    <path d="M176 252 q14 -8 30 0 M268 252 q14 -8 30 0" stroke="#90caf9" stroke-width="3" fill="none" opacity=".6"/>`,
    face: `${brows('#c9a227')}
      ${grin()}
      <path d="M196 290 q10 8 20 0 M264 290 q10 8 20 0" stroke="#cf9a71" stroke-width="3" fill="none" opacity=".7"/>`,
    extras: `<g stroke="#f8bbd0" stroke-width="2" fill="none" opacity=".55">
      <path d="M120 600 Q180 500 300 470 M360 600 Q300 510 180 470 M80 540 L420 540"/>
    </g>
    <path d="M230 306 q10 14 22 0" stroke="#6b2c28" stroke-width="4" fill="none"/>`,
  });
}

function katakuri() {
  return baseSvg({
    id: 'charlotte-katakuri',
    primary: '#f48fb1',
    secondary: '#5d4037',
    skin: '#e6b98c',
    shade: '#c58f5f',
    outfit: '#3e2723',
    motif: `<g fill="#f48fb1" opacity=".18">
      <circle cx="90" cy="140" r="18"/><circle cx="126" cy="112" r="10"/><circle cx="384" cy="180" r="22"/>
      <circle cx="414" cy="146" r="11"/><circle cx="350" cy="94" r="8"/>
    </g>
    <g stroke="#f8bbd0" stroke-width="2" fill="none" opacity=".2">
      <path d="M40 400 Q120 360 200 400 T400 380"/><path d="M40 440 Q120 400 200 440 T400 420"/>
    </g>`,
    back: `<g transform="rotate(-12 340 320)">
      <rect x="332" y="90" width="14" height="440" rx="7" fill="#4e342e" stroke="#d7ccc8" stroke-width="2"/>
      <path d="M339 90 l-34 -58 h20 l22 40 l22 -40 h20 Z" fill="#cfd8dc"/>
      <path d="M339 84 l-14 -20 M339 84 l14 -20" stroke="#cfd8dc" stroke-width="8" stroke-linecap="round"/>
      <path d="M300 96 h78" stroke="#f5b82e" stroke-width="6"/>
    </g>`,
    backHair: `<path d="M146 250 C132 158 190 118 240 118 C294 118 348 158 334 250 L352 340 Q328 330 320 290 L308 208 Q272 180 232 182 Q190 190 174 226 L162 300 Q156 332 136 340Z" fill="#7b1fa2"/>
      <path d="M142 280 q-10 60 6 110 M338 280 q10 60 -6 110" stroke="#7b1fa2" stroke-width="18" fill="none" stroke-linecap="round" opacity=".8"/>`,
    body: `<path d="M176 432 L240 540 L304 432 L286 418 L240 468 L194 418Z" fill="#e6b98c"/>
      <path d="M64 600 Q82 506 146 460 L196 424 L184 536 Q150 562 144 600Z" fill="#3e2723"/>
      <path d="M416 600 Q398 506 334 460 L284 424 L296 536 Q330 562 336 600Z" fill="#3e2723"/>
      <path d="M150 470 Q240 520 330 470 L342 512 Q240 566 138 512Z" fill="#5d4037"/>
      <g fill="#f48fb1" opacity=".75">
        <circle cx="172" cy="482" r="6"/><circle cx="206" cy="502" r="6"/><circle cx="274" cy="502" r="6"/><circle cx="308" cy="482" r="6"/>
        <circle cx="240" cy="518" r="6"/>
      </g>
      <g fill="#5d4037" opacity=".8">
        <path d="M150 452 q16 20 2 40 M330 452 q-16 20 -2 40"/>
      </g>`,
    hair: `<path d="M158 238 C148 174 192 142 242 142 C294 144 330 176 324 238 C308 200 286 184 258 180 C224 174 190 190 174 224 Z" fill="#7b1fa2"/>
      <path d="M170 208 q50 -40 140 -12" stroke="#9c27b0" stroke-width="7" fill="none" opacity=".7"/>`,
    headwear: `<path d="M150 300 Q240 268 330 300 L352 372 Q240 424 128 372Z" fill="#f5f0e6" stroke="#d7ccc8" stroke-width="3"/>
      <path d="M150 330 Q240 350 330 330" fill="none" stroke="#d7ccc8" stroke-width="3"/>
      <path d="M176 360 q26 26 64 28 q38 -2 64 -28" fill="none" stroke="#e0d6c4" stroke-width="4"/>
      <g fill="#7b1fa2" opacity=".25">
        <path d="M140 338 q-24 20 -14 46 q24 -2 30 -26Z"/>
        <path d="M340 338 q24 20 14 46 q-24 -2 -30 -26Z"/>
      </g>`,
    face: `${brows('#5d4037', true)}
      <ellipse cx="205" cy="246" rx="16" ry="10" fill="#fffdf7"/>
      <ellipse cx="276" cy="246" rx="16" ry="10" fill="#fffdf7"/>
      <ellipse cx="206" cy="248" rx="6.5" ry="8" fill="#6d4c41"/>
      <ellipse cx="275" cy="248" rx="6.5" ry="8" fill="#6d4c41"/>
      <path d="M180 272 q60 20 120 0" fill="none" stroke="#c58f5f" stroke-width="3" opacity=".4"/>
      <g fill="#b5654a" opacity=".7">
        <path d="M166 306 l-10 16 M180 308 l-8 18 M326 306 l10 16 M312 308 l8 18"/>
      </g>`,
    extras: `<g fill="#f48fb1" opacity=".55">
      <circle cx="158" cy="324" r="5"/><circle cx="174" cy="314" r="4"/><circle cx="322" cy="324" r="5"/><circle cx="306" cy="314" r="4"/>
    </g>
    <path d="M174 466 q28 16 56 0" stroke="#5d4037" stroke-width="5" fill="none" opacity=".5"/>`,
  });
}

function shanks() {
  return baseSvg({
    id: 'shanks',
    primary: '#c62828',
    secondary: '#fafafa',
    skin: '#dda06a',
    shade: '#ba7e47',
    outfit: '#1b1b1b',
    motif: `<g stroke="#fafafa" stroke-width="3" opacity=".16">
      <path d="M-20 430 L500 100"/><path d="M-20 480 L500 150"/><path d="M40 600 L480 260"/>
    </g>`,
    aura: `<path d="M110 600 Q130 520 180 490 Q150 450 200 430 Q180 390 230 400 Q280 370 300 420 Q360 440 350 500 Q400 540 380 600Z" fill="#c62828" opacity=".13"/>`,
    back: `<g transform="rotate(14 342 450)">
      <rect x="336" y="180" width="12" height="310" rx="6" fill="#cfd8dc"/>
      <rect x="322" y="160" width="40" height="14" rx="7" fill="#f5b82e"/>
      <rect x="330" y="174" width="24" height="70" rx="10" fill="#6d4c41"/>
    </g>
    <path d="M60 600 Q86 508 156 460 L196 430 L180 540 Q140 566 128 600Z" fill="#101010"/>
    <path d="M364 600 Q400 520 430 540 L440 600Z" fill="#101010" opacity=".8"/>`,
    backHair: `<path d="M152 246 C140 172 190 138 240 138 C292 138 338 172 326 246 L338 280 Q318 276 310 250 L298 194 Q268 174 236 176 Q196 184 180 216 L170 252 Q160 276 142 282Z" fill="#a52a1e"/>`,
    body: `<path d="M190 432 L240 540 L292 432 L272 420 L240 462 L210 420Z" fill="#f4f1ea"/>
      <path d="M190 432 L240 540 L292 432" fill="none" stroke="#3e2723" stroke-width="6"/>
      <path d="M60 600 Q74 512 136 468 L196 424 L184 532 Q148 558 138 600Z" fill="#101010"/>
      <path d="M300 520 Q360 520 390 600 L330 600 Q318 560 294 548Z" fill="#101010"/>
      <g fill="#f5b82e"><circle cx="240" cy="500" r="4"/><circle cx="240" cy="530" r="4"/></g>`,
    hair: `<path d="M156 238 C148 174 192 144 242 144 C294 146 330 178 324 238 C308 200 286 184 258 180 C222 174 188 190 172 222 Z" fill="#a52a1e"/>
      <path d="M166 206 q54 -44 144 -8" stroke="#c53a2b" stroke-width="6" fill="none" opacity=".6"/>`,
    face: `${brows('#7b1d15', true)}${eye('#4a3423')}
      <path d="M266 228 l20 34 M276 226 l18 30 M286 226 l16 26" stroke="#a95f43" stroke-width="3" stroke-linecap="round" opacity=".9"/>
      <path d="M182 300 q-6 34 4 60 M298 300 q6 34 -4 60" stroke="#8f6b4a" stroke-width="5" fill="none" opacity=".28"/>
      ${smirk()}`,
    extras: `<path d="M168 312 q-4 30 8 54 M312 312 q4 30 -8 54" stroke="#8f6b4a" stroke-width="7" fill="none" opacity=".35"/>
    <path d="M172 360 q68 30 136 0" stroke="#8f6b4a" stroke-width="7" fill="none" opacity=".25"/>`,
  });
}

function kaido() {
  return baseSvg({
    id: 'kaido',
    primary: '#2e7d32',
    secondary: '#ef5350',
    skin: '#d8b08a',
    shade: '#b48660',
    outfit: '#243b2a',
    motif: `<g fill="none" stroke="#ef5350" stroke-width="4" opacity=".16">
      <path d="M40 220 q80 -60 160 0 q80 60 160 0 q50 -36 100 -6"/>
      <path d="M0 300 q80 -60 160 0 q80 60 160 0 q80 -60 160 0"/>
    </g>
    <g fill="#2e7d32" opacity=".14">
      <circle cx="90" cy="140" r="26"/><circle cx="390" cy="120" r="20"/><circle cx="420" cy="210" r="14"/>
    </g>`,
    aura: `<path d="M80 600 Q100 480 170 440 Q130 380 190 350 Q180 280 250 300 Q300 260 330 330 Q400 350 380 430 Q440 500 400 600Z" fill="#2e7d32" opacity=".18"/>`,
    back: `<g transform="rotate(-16 350 470)">
      <rect x="338" y="90" width="26" height="400" rx="12" fill="#37474f" stroke="#cfd8dc" stroke-width="3"/>
      <g fill="#90a4ae">
        <path d="M338 130 l-24 -16 12 28Z"/><path d="M364 160 l24 -16 -12 28Z"/><path d="M338 220 l-24 -16 12 28Z"/>
        <path d="M364 280 l24 -16 -12 28Z"/><path d="M338 340 l-24 -16 12 28Z"/><path d="M364 400 l24 -16 -12 28Z"/>
      </g>
      <rect x="326" y="470" width="50" height="18" rx="9" fill="#f5b82e"/>
    </g>`,
    backHair: `<path d="M120 270 C96 160 180 100 240 100 C304 100 386 160 360 270 L392 360 Q360 344 344 300 L330 210 Q286 170 240 172 Q188 180 154 220 L140 300 Q126 348 100 366Z" fill="#171717"/>
      <path d="M130 300 q-30 60 -10 120 M350 300 q30 60 10 120" stroke="#171717" stroke-width="26" fill="none" stroke-linecap="round"/>`,
    body: `<path d="M176 432 L240 550 L304 432 L282 414 L240 470 L198 414Z" fill="#d8b08a"/>
      <path d="M64 600 Q80 498 148 452 L196 424 L182 552 Q146 572 138 600Z" fill="#243b2a"/>
      <path d="M416 600 Q400 498 332 452 L284 424 L298 552 Q334 572 342 600Z" fill="#243b2a"/>
      <path d="M150 470 Q240 528 330 470 L346 520 Q240 578 134 520Z" fill="#1b2a1f"/>
      <g fill="#ef5350" opacity=".6">
        <path d="M158 496 l18 10 -18 10Z"/><path d="M322 496 l-18 10 18 10Z"/>
      </g>
      <path d="M208 430 q32 30 64 0" fill="none" stroke="#b48660" stroke-width="4" opacity=".5"/>`,
    hair: `<path d="M150 238 C140 172 190 138 242 138 C296 140 334 174 326 240 C310 198 282 180 248 178 C214 176 184 190 170 222 Z" fill="#171717"/>
      <path d="M166 208 q58 -44 148 -8" stroke="#2b2b2b" stroke-width="8" fill="none" opacity=".6"/>`,
    headwear: `<g fill="#8d6e63" stroke="#4e342e" stroke-width="4">
      <path d="M174 194 Q112 138 124 48 Q162 96 196 152Z"/>
      <path d="M306 194 Q368 138 356 48 Q318 96 284 152Z"/>
    </g>
    <g fill="#ef5350" opacity=".7">
      <path d="M172 180 Q126 132 132 68 Q156 106 184 152Z"/>
      <path d="M308 180 Q354 132 348 68 Q324 106 296 152Z"/>
    </g>`,
    face: `${brows('#171717', true)}
      <path d="M184 248 Q205 240 224 252" stroke="#171717" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M256 252 Q275 240 296 248" stroke="#171717" stroke-width="8" fill="none" stroke-linecap="round"/>
      <ellipse cx="205" cy="258" rx="13" ry="9" fill="#fffdf7"/>
      <ellipse cx="276" cy="258" rx="13" ry="9" fill="#fffdf7"/>
      <ellipse cx="206" cy="260" rx="5" ry="7" fill="#b8860b"/>
      <ellipse cx="275" cy="260" rx="5" ry="7" fill="#b8860b"/>
      <path d="M176 246 l30 8 M306 246 l-30 8" stroke="#7a4b2a" stroke-width="3" opacity=".6"/>
      ${frown()}
      <path d="M196 328 Q240 356 284 328 Q270 380 240 384 Q210 380 196 328Z" fill="#171717" opacity=".9"/>
      <path d="M208 326 q32 26 64 0" fill="none" stroke="#2b2b2b" stroke-width="5"/>`,
    extras: `<path d="M310 260 l56 32 M308 276 l44 40" stroke="#a95f43" stroke-width="4" opacity=".8"/>
    <g fill="none" stroke="#ef5350" stroke-width="3" opacity=".55">
      <path d="M150 560 q30 -60 0 -120 M330 560 q-30 -60 0 -120"/>
    </g>`,
  });
}

// ------------------------------------------------------ sprites de batalla
// Lienzo 360x640, fondo transparente, baseline de pies y=620, sin marco.
// Se generan como archivos independientes <id>-battle.svg; los retratos
// existentes <id>.svg no se tocan.

const INK = '#0e1116';

const BATTLE_TORSO = 'M124 214 Q180 190 236 214 L242 262 Q238 292 230 306 L232 332 Q180 350 128 332 L130 306 Q122 292 118 262 Z';
const BATTLE_TORSO_BIG = 'M100 210 Q180 180 260 210 L268 268 Q262 296 254 312 L258 336 Q180 358 102 336 L106 312 Q98 296 92 268 Z';

function battleSvg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
<g stroke-linejoin="round" stroke-linecap="round">
${inner}
</g>
</svg>
`;
}

function bStroke(d, width, color) {
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width + 7}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function bHand(x, y, skin, r = 8.5) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;
}

function bArm(d, color, hx, hy, o = {}) {
  return `${bStroke(d, o.width || 15, color)}${bHand(hx, hy, o.skin || '#e8b07a', o.handR || 8.5)}`;
}

function bLegs(o = {}) {
  const thigh = o.thigh || '#2c313c';
  const shin = o.shin || thigh;
  const shoe = o.shoe || '#15181f';
  const sole = o.sole || '#080a0d';
  const sandal = !!o.sandal;
  const wide = !!o.wide;
  const g = wide
    ? {
        tl: 'M116 288 L180 288 L176 460 L122 460 Z',
        tr: 'M180 288 L244 288 L238 460 L184 460 Z',
        sl: 'M126 450 L174 450 L170 584 L132 584 Z',
        sr: 'M186 450 L234 450 L234 584 L196 584 Z',
        fl: 'M118 580 L174 580 L208 604 L208 620 L104 620 L104 598 Q104 582 118 580 Z',
        fr: 'M190 580 L242 580 L276 604 L276 620 L176 620 L176 598 Q176 582 190 580 Z',
      }
    : {
        tl: 'M126 294 L172 294 L168 460 L130 460 Z',
        tr: 'M190 294 L236 294 L232 460 L194 460 Z',
        sl: 'M134 452 L166 452 L164 584 L136 584 Z',
        sr: 'M196 452 L228 452 L230 584 L200 584 Z',
        fl: 'M134 580 L166 580 L190 604 L190 620 L116 620 L116 598 Q116 584 134 580 Z',
        fr: 'M196 580 L228 580 L254 604 L254 620 L180 620 L180 598 Q180 584 196 580 Z',
      };
  const footFill = sandal ? o.footColor || '#c98a58' : shoe;
  return `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <path d="${g.tl}" fill="${thigh}"/>
    <path d="${g.tr}" fill="${thigh}"/>
    <path d="${g.sl}" fill="${shin}"/>
    <path d="${g.sr}" fill="${shin}"/>
    <path d="${g.fl}" fill="${footFill}"/>
    <path d="${g.fr}" fill="${footFill}"/>
    <path d="${wide ? 'M104 612 H208 V620 H104 Z' : 'M116 612 H190 V620 H116 Z'}" fill="${sole}" stroke="none"/>
    <path d="${wide ? 'M176 612 H276 V620 H176 Z' : 'M180 612 H254 V620 H180 Z'}" fill="${sole}" stroke="none"/>
    ${
      sandal
        ? `<path d="M132 592 Q150 586 164 592 M198 592 Q212 586 226 592" stroke="#8a5a2c" stroke-width="5" fill="none"/>
      <path d="M146 584 V604 M212 584 V604" stroke="#8a5a2c" stroke-width="4" fill="none"/>`
        : `<path d="${wide ? 'M112 602 H196' : 'M126 602 H182'}" stroke="#ffffff" stroke-opacity=".12" stroke-width="3"/>`
    }
  </g>`;
}

function bEye(cx, cy, iris = '#2b211b', scale = 1) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${8.2 * scale}" ry="${6.6 * scale}" fill="#fffdf7"/>
  <circle cx="${cx + 1.2 * scale}" cy="${cy + 0.6}" r="${4.7 * scale}" fill="${iris}"/>
  <circle cx="${cx + 2.6 * scale}" cy="${cy - 2}" r="${1.5 * scale}" fill="#ffffff"/>`;
}

function bEyes(cy = 126, iris = '#2b211b', scale = 1) {
  return bEye(167, cy, iris, scale) + bEye(199, cy, iris, scale);
}

function bBrows(color = '#1b1b1b', angry = false, cy = 108) {
  return angry
    ? `<path d="M155 ${cy} Q166 ${cy + 4} 176 ${cy + 9}" stroke="${color}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
       <path d="M190 ${cy + 9} Q200 ${cy + 4} 211 ${cy}" stroke="${color}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
    : `<path d="M155 ${cy + 2} Q166 ${cy - 4} 176 ${cy}" stroke="${color}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
       <path d="M190 ${cy} Q200 ${cy - 4} 211 ${cy + 2}" stroke="${color}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
}

function bNose(shade) {
  return `<path d="M198 136 Q193 144 200 146" stroke="${shade}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
}

function bMouth(type = 'smile', color = '#6b2c28', y = 156) {
  if (type === 'grin') {
    return `<path d="M174 ${y - 4} Q190 ${y + 12} 206 ${y - 4} Q190 ${y + 2} 174 ${y - 4} Z" fill="${color}"/>
      <path d="M179 ${y - 1} Q190 ${y + 5} 201 ${y - 1}" stroke="#fffdf7" stroke-width="2" fill="none"/>`;
  }
  if (type === 'smirk') return `<path d="M176 ${y} Q192 ${y + 8} 207 ${y - 2}" stroke="${color}" stroke-width="3.5" fill="none"/>`;
  if (type === 'flat') return `<path d="M178 ${y} H202" stroke="${color}" stroke-width="3.5"/>`;
  if (type === 'frown') return `<path d="M176 ${y + 5} Q190 ${y - 3} 204 ${y + 5}" stroke="${color}" stroke-width="3.5" fill="none"/>`;
  return `<path d="M176 ${y} Q190 ${y + 10} 204 ${y}" stroke="${color}" stroke-width="3.5" fill="none"/>`;
}

function bHead(o) {
  const { skin, shade, ear, back = '', face = '', hair = '', hat = '' } = o;
  return `<rect x="164" y="150" width="32" height="46" rx="12" fill="${shade}" stroke="${INK}" stroke-width="3"/>
  <circle cx="137" cy="138" r="9" fill="${ear || skin}" stroke="${INK}" stroke-width="3"/>
  <circle cx="223" cy="138" r="9" fill="${ear || skin}" stroke="${INK}" stroke-width="3"/>
  ${back}
  <ellipse cx="180" cy="126" rx="42" ry="48" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  ${face}
  ${hair}
  ${hat}`;
}

function bKatana(x, y, angle, blade, handle) {
  return `<g transform="rotate(${angle} ${x} ${y})">
    <rect x="${x - 7}" y="${y - 236}" width="14" height="226" rx="5" fill="${blade}" stroke="${INK}" stroke-width="2.5"/>
    <path d="M${x - 2} ${y - 228} V${y - 24}" stroke="#8fa0ab" stroke-width="2" opacity=".55"/>
    <rect x="${x - 16}" y="${y - 18}" width="32" height="9" rx="4" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
    <rect x="${x - 7}" y="${y - 10}" width="14" height="58" rx="7" fill="${handle}" stroke="${INK}" stroke-width="2.5"/>
    <path d="M${x - 5} ${y + 6} h10 M${x - 5} ${y + 20} h10 M${x - 5} ${y + 34} h10" stroke="${INK}" stroke-width="1.5" opacity=".5"/>
  </g>`;
}

function luffyBattle() {
  const skin = '#e8b07a';
  const shade = '#c98a58';
  return battleSvg(`
  ${bLegs({ thigh: skin, shin: skin, sandal: true, footColor: skin, sole: '#7a4b2a' })}
  <path d="M124 294 L236 294 L240 372 L222 392 L204 380 L180 392 L156 380 L138 392 L120 372 Z" fill="#2f5fa8" stroke="${INK}" stroke-width="3"/>
  <path d="M180 296 V386" stroke="#1f4278" stroke-width="3" opacity=".55"/>
  <path d="${BATTLE_TORSO}" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  <path d="M118 262 Q122 234 132 212 Q152 200 172 212 L168 296 L152 330 L128 334 L130 306 Q124 292 118 262 Z" fill="#d32f2f" stroke="${INK}" stroke-width="3"/>
  <path d="M242 262 Q238 234 228 212 Q208 200 188 212 L192 296 L208 330 L232 334 L230 306 Q236 292 242 262 Z" fill="#d32f2f" stroke="${INK}" stroke-width="3"/>
  <path d="M172 212 L180 228 L188 212" fill="none" stroke="#a51c1c" stroke-width="5"/>
  <path d="M172 212 L168 296 M188 212 L192 296" stroke="#a51c1c" stroke-width="2.5" opacity=".8"/>
  <path d="M184 240 L206 264 M206 240 L184 264" stroke="#b5654a" stroke-width="3"/>
  <path d="M152 266 Q162 276 156 292 M208 266 Q198 276 204 292" stroke="#c98a58" stroke-width="3" fill="none" opacity=".7"/>
  ${bArm('M134 220 Q118 266 126 308 Q131 334 138 346', skin, 141, 350, { skin })}
  ${bArm('M226 220 Q242 264 238 304 Q234 330 226 344', skin, 224, 348, { skin })}
  ${bHead({
    skin,
    shade,
    back: `<path d="M146 118 L128 96 L152 98 L142 72 L166 84 L168 62 L188 78 L198 58 L210 82 L228 70 L226 96 L242 104 L222 118 Z" fill="#171717" stroke="${INK}" stroke-width="2"/>`,
    face: `${bBrows('#171717')}${bEyes(126, '#2b1d17')}${bNose(shade)}${bMouth('grin')}
      <path d="M196 142 l-3 9 M203 143 l-3 9" stroke="#b5654a" stroke-width="3" stroke-linecap="round"/>`,
    hair: `<path d="M138 128 Q134 94 158 82 Q180 70 202 82 Q226 94 222 128 Q214 108 196 102 Q180 96 162 104 Q146 112 138 128 Z" fill="#171717" stroke="${INK}" stroke-width="3"/>`,
    hat: `<ellipse cx="180" cy="96" rx="64" ry="15" fill="#e9c46a" stroke="${INK}" stroke-width="3"/>
      <path d="M142 92 C146 54 160 38 180 38 C200 38 214 54 218 92 Z" fill="#f0d27c" stroke="${INK}" stroke-width="3"/>
      <path d="M146 78 H214 V92 H146 Z" fill="#b3261e" stroke="${INK}" stroke-width="2"/>
      <path d="M150 101 Q164 95 178 101 M182 101 Q196 95 210 101" stroke="#a97a2e" stroke-width="2" fill="none" opacity=".6"/>`,
  })}
  `);
}

function zoroBattle() {
  const skin = '#dc9f6a';
  const shade = '#b97b46';
  return battleSvg(`
  ${bKatana(150, 338, -10, '#d7dee3', '#1b5e20')}
  ${bKatana(158, 338, -20, '#d7dee3', '#f5f5f5')}
  ${bKatana(166, 338, -30, '#d7dee3', '#b71c1c')}
  ${bLegs({ thigh: '#1c2430', shin: '#1c2430', shoe: '#101318' })}
  <path d="${BATTLE_TORSO}" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  <path d="M118 262 Q122 234 132 212 Q152 200 174 212 L170 292 L152 330 L128 334 L130 306 Q124 292 118 262 Z" fill="#1f4d33" stroke="${INK}" stroke-width="3"/>
  <path d="M242 262 Q238 234 228 212 Q208 200 186 212 L190 292 L208 330 L232 334 L230 306 Q236 292 242 262 Z" fill="#1f4d33" stroke="${INK}" stroke-width="3"/>
  <path d="M174 212 L180 226 L186 212" fill="none" stroke="#2f7d3b" stroke-width="4"/>
  <path d="M174 212 L170 292 M186 212 L190 292" stroke="#2f7d3b" stroke-width="2.5" opacity=".7"/>
  <path d="M168 214 L212 288" stroke="#a95f43" stroke-width="4" opacity=".75"/>
  <path d="M126 282 L234 282 L236 322 L124 322 Z" fill="#7cb342" stroke="${INK}" stroke-width="3"/>
  <path d="M126 292 H234 M125 306 H235" stroke="#558b2f" stroke-width="3" opacity=".7"/>
  <path d="M128 322 Q180 334 232 322" fill="none" stroke="${INK}" stroke-width="2" opacity=".35"/>
  <g>
    <g transform="rotate(-30 126 326)">
      <rect x="118" y="326" width="14" height="52" rx="7" fill="#1b5e20" stroke="${INK}" stroke-width="2.5"/>
      <rect x="112" y="318" width="26" height="9" rx="4" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
    </g>
    <g transform="rotate(-18 138 330)">
      <rect x="130" y="330" width="14" height="52" rx="7" fill="#f5f5f5" stroke="${INK}" stroke-width="2.5"/>
      <rect x="124" y="322" width="26" height="9" rx="4" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
    </g>
    <g transform="rotate(-6 150 334)">
      <rect x="142" y="334" width="14" height="52" rx="7" fill="#b71c1c" stroke="${INK}" stroke-width="2.5"/>
      <rect x="136" y="326" width="26" height="9" rx="4" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
    </g>
  </g>
  ${bArm('M134 220 Q118 266 126 310 Q130 334 138 344', skin, 148, 338, { skin })}
  ${bArm('M226 220 Q246 264 240 300 Q234 326 224 340', skin, 222, 344, { skin })}
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#1b5e20', true)}${bEye(167, 126, '#2b211b')}${bNose(shade)}
      <path d="M190 126 Q199 119 208 126" stroke="${INK}" stroke-width="3" fill="none"/>
      <path d="M199 106 L199 148" stroke="#a95f43" stroke-width="3"/>
      ${bMouth('smirk')}`,
    hair: `<path d="M138 128 Q134 92 158 78 Q180 66 204 78 Q226 92 222 128 Q216 104 198 98 Q180 92 162 100 Q146 108 138 128 Z" fill="#2f7d3b" stroke="${INK}" stroke-width="3"/>
      <path d="M146 96 L132 74 L154 84 Z" fill="#2f7d3b" stroke="${INK}" stroke-width="2"/>`,
    hat: `<g fill="#f5b82e" stroke="${INK}" stroke-width="2"><circle cx="134" cy="146" r="3.5"/><circle cx="132" cy="156" r="3.5"/><circle cx="133" cy="166" r="3.5"/></g>`,
  })}
  `);
}

function sanjiBattle() {
  const skin = '#f0c39a';
  const shade = '#cf9a71';
  return battleSvg(`
  ${bStroke('M152 298 L150 462 L146 576', 25, '#23232d')}
  ${bStroke('M206 298 Q244 372 258 444 Q272 512 276 574', 25, '#2c2c37')}
  <path d="M150 470 L148 570" stroke="#3c3c48" stroke-width="2.5" opacity=".7"/>
  <path d="M248 462 Q262 520 264 566" stroke="#3c3c48" stroke-width="2.5" opacity=".7"/>
  <path d="M126 576 L160 576 L186 600 L186 620 L112 620 L112 600 Q112 584 126 576 Z" fill="#0c0c12" stroke="${INK}" stroke-width="3"/>
  <path d="M252 574 L280 574 L314 602 L314 620 L238 620 L238 600 Q238 584 252 574 Z" fill="#0c0c12" stroke="${INK}" stroke-width="3"/>
  <path d="M112 612 H186 V620 H112 Z" fill="#050508" stroke="none"/>
  <path d="M238 612 H314 V620 H238 Z" fill="#050508" stroke="none"/>
  <path d="M148 320 L140 406 L170 400 L176 330 Z" fill="#0d0d15" stroke="${INK}" stroke-width="2.5"/>
  <path d="M212 320 L222 406 L190 400 L184 330 Z" fill="#0d0d15" stroke="${INK}" stroke-width="2.5"/>
  <path d="${BATTLE_TORSO}" fill="#14141c" stroke="${INK}" stroke-width="3"/>
  <path d="M166 206 L180 252 L194 206 L188 198 L180 214 L172 198 Z" fill="#f4f1ea" stroke="${INK}" stroke-width="1.5"/>
  <path d="M180 216 L187 252 L180 300 L173 252 Z" fill="#2f6fb0" stroke="${INK}" stroke-width="1.5"/>
  <path d="M166 206 L180 252 L172 302 L156 302 L160 230 Z" fill="#0b0b12" stroke="${INK}" stroke-width="2"/>
  <path d="M194 206 L180 252 L188 302 L204 302 L200 230 Z" fill="#0b0b12" stroke="${INK}" stroke-width="2"/>
  <circle cx="180" cy="266" r="2.5" fill="#b0b0b8"/>
  <circle cx="180" cy="284" r="2.5" fill="#b0b0b8"/>
  ${bArm('M134 220 Q116 262 124 306 Q130 332 142 344', '#14141c', 144, 348, { skin })}
  ${bArm('M226 220 Q246 264 240 302 Q234 328 216 336', '#14141c', 212, 338, { skin })}
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#c99b2e')}${bEyes(126, '#3a4a63')}${bNose(shade)}
      <path d="M190 104 q14 -10 24 2 q-10 6 -24 -2" stroke="#c99b2e" stroke-width="4" fill="none"/>
      <path d="M184 168 q6 12 12 0" stroke="#d9a13a" stroke-width="5" fill="none"/>
      ${bMouth('smirk')}
      <g transform="rotate(9 200 156)">
        <rect x="200" y="152" width="34" height="6" rx="3" fill="#f4f1ea" stroke="${INK}" stroke-width="1.5"/>
        <rect x="230" y="152" width="6" height="6" rx="3" fill="#ff7043" stroke="none"/>
      </g>
      <path d="M238 148 q10 -18 -2 -30 q-10 -12 4 -24" stroke="#e8e8e8" stroke-width="3" fill="none" opacity=".7"/>`,
    hair: `<path d="M138 128 Q134 90 158 76 Q182 64 204 78 Q226 92 222 128 Q214 104 196 100 Q178 96 162 106 L168 124 L150 116 L158 138 L140 132 Z" fill="#efc14e" stroke="${INK}" stroke-width="3"/>`,
  })}
  `);
}

function namiBattle() {
  const skin = '#f2c59a';
  const shade = '#d19b6e';
  return battleSvg(`
  <path d="M140 116 Q106 200 116 300 Q124 378 112 432 Q142 414 150 340 L154 214 Z" fill="#ef8a27" stroke="${INK}" stroke-width="3"/>
  <path d="M220 116 Q254 200 244 300 Q236 378 248 432 Q218 414 210 340 L206 214 Z" fill="#ef8a27" stroke="${INK}" stroke-width="3"/>
  ${bLegs({ thigh: skin, shin: skin, sandal: true, footColor: skin, sole: '#7a4b2a' })}
  <path d="M134 292 L226 292 L240 362 L226 374 L212 360 L200 376 L186 360 L172 376 L158 360 L146 376 L130 362 Z" fill="#2f6fb0" stroke="${INK}" stroke-width="3"/>
  <path d="M150 298 L146 358 M186 298 V368 M220 298 L226 358" stroke="#a7d3f5" stroke-width="3" opacity=".65"/>
  <path d="M130 214 Q180 194 230 214 L236 286 Q180 308 124 286 Z" fill="#f7f4ea" stroke="${INK}" stroke-width="3"/>
  <path d="M127 238 H235 M125 262 H237" stroke="#2f6fb0" stroke-width="7"/>
  <path d="M150 210 L180 242 L210 210" fill="none" stroke="#2f6fb0" stroke-width="4"/>
  <path d="M180 286 V298" stroke="#d19b6e" stroke-width="4"/>
  <g transform="rotate(-8 254 320)">
    <rect x="248" y="196" width="12" height="116" rx="6" fill="#4fc3f7" stroke="${INK}" stroke-width="3"/>
    <rect x="248" y="326" width="12" height="118" rx="6" fill="#4fc3f7" stroke="${INK}" stroke-width="3"/>
    <rect x="248" y="458" width="12" height="64" rx="6" fill="#4fc3f7" stroke="${INK}" stroke-width="3"/>
    <circle cx="254" cy="320" r="10" fill="#ffd54f" stroke="${INK}" stroke-width="3"/>
    <circle cx="254" cy="452" r="10" fill="#ffd54f" stroke="${INK}" stroke-width="3"/>
    <circle cx="254" cy="190" r="13" fill="#e8f7ff" stroke="${INK}" stroke-width="3"/>
  </g>
  ${bArm('M134 220 Q116 264 124 306 Q130 332 140 344', skin, 143, 348, { skin })}
  ${bArm('M228 220 Q250 258 254 292', skin, 254, 306, { skin })}
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#c56a12')}${bEyes(126, '#8a4a1c')}${bNose(shade)}${bMouth('smile')}
      <path d="M162 146 q10 6 20 0" stroke="#d19b6e" stroke-width="2" fill="none" opacity=".6"/>`,
    hair: `<path d="M138 128 Q134 90 158 76 Q182 64 204 78 Q226 92 222 128 Q212 104 194 98 Q176 94 160 104 L166 120 L150 114 L156 136 L142 130 Z" fill="#ef8a27" stroke="${INK}" stroke-width="3"/>`,
  })}
  `);
}

function lawBattle() {
  const skin = '#d8a272';
  const shade = '#b57c4c';
  return battleSvg(`
  <g transform="rotate(20 200 320)">
    <rect x="192" y="86" width="14" height="238" rx="6" fill="#cfd8dc" stroke="${INK}" stroke-width="3"/>
    <rect x="186" y="318" width="26" height="12" rx="6" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
    <rect x="194" y="328" width="12" height="58" rx="6" fill="#2a2a30" stroke="${INK}" stroke-width="2.5"/>
  </g>
  <path d="M104 218 Q180 186 256 218 L274 380 L264 526 L224 518 L216 340 L144 340 L136 518 L96 526 L86 380 Z" fill="#1b2534" stroke="${INK}" stroke-width="3"/>
  ${bLegs({ thigh: '#33506b', shin: '#33506b', shoe: '#2a1f1a' })}
  <path d="M132 212 Q180 194 228 212 L234 300 L126 300 Z" fill="#e8c34a" stroke="${INK}" stroke-width="3"/>
  <path d="M150 222 q18 20 0 40 q-16 -20 0 -40 Z" fill="#1f1f26"/>
  <path d="M210 226 q16 16 0 34 q-14 -16 0 -34 Z" fill="#1f1f26"/>
  <path d="M132 300 Q180 318 228 300" fill="none" stroke="${INK}" stroke-width="2" opacity=".35"/>
  <path d="M112 230 Q100 300 98 390 L106 508 L142 500 L146 330 L136 244 Z" fill="#1b2534" stroke="${INK}" stroke-width="3"/>
  <path d="M248 230 Q260 300 262 390 L254 508 L218 500 L214 330 L224 244 Z" fill="#1b2534" stroke="${INK}" stroke-width="3"/>
  <g fill="#f4f1e8" stroke="${INK}" stroke-width="2.5">
    <ellipse cx="134" cy="208" rx="20" ry="14"/><ellipse cx="160" cy="198" rx="18" ry="14"/>
    <ellipse cx="200" cy="198" rx="18" ry="14"/><ellipse cx="226" cy="208" rx="20" ry="14"/>
  </g>
  <g fill="#1f1f26" opacity=".8">
    <circle cx="134" cy="206" r="4"/><circle cx="160" cy="196" r="3.5"/>
    <circle cx="200" cy="196" r="3.5"/><circle cx="226" cy="206" r="4"/>
  </g>
  ${bArm('M134 220 Q118 264 126 308 Q131 334 140 346', '#1b2534', 143, 350, { skin, width: 17 })}
  ${bArm('M226 220 Q246 262 240 300 Q234 326 224 340', '#1b2534', 222, 344, { skin, width: 17 })}
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#1d1c20', true)}${bEyes(126, '#6b7c8f')}${bNose(shade)}
      <path d="M158 136 q9 6 18 0 M192 136 q9 6 18 0" stroke="#8f6a4a" stroke-width="2" fill="none" opacity=".55"/>
      ${bMouth('flat')}
      <path d="M180 164 q-6 8 2 12 q8 -2 6 -10" fill="#1d1c20" opacity=".85"/>`,
    hair: `<path d="M138 126 Q134 92 158 80 Q180 70 202 80 Q226 92 222 126 Q214 104 196 98 Q180 94 162 102 Q146 110 138 126 Z" fill="#1d1c20" stroke="${INK}" stroke-width="3"/>
      <path d="M140 118 q-6 26 0 44 M220 118 q6 26 0 44" stroke="#1d1c20" stroke-width="7" fill="none"/>`,
    hat: `<path d="M138 92 C138 58 156 42 180 42 C204 42 222 58 222 92 Z" fill="#f4f1e8" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="180" cy="94" rx="54" ry="12" fill="#ece7dc" stroke="${INK}" stroke-width="3"/>
      <path d="M142 86 H218 V94 H142 Z" fill="#d9d3c6" stroke="${INK}" stroke-width="1.5"/>
      <g fill="#1f1f26"><circle cx="158" cy="66" r="6"/><circle cx="188" cy="58" r="5"/><circle cx="206" cy="74" r="6"/><circle cx="174" cy="80" r="4"/></g>`,
  })}
  `);
}

function aceBattle() {
  const skin = '#dda066';
  const shade = '#b97a45';
  return battleSvg(`
  <path d="M104 208 Q82 156 96 106 Q106 148 120 160 Q112 118 134 96 Q136 140 148 168 Q162 138 174 120 Q172 176 152 206 Z" fill="#ff7a2f" opacity=".9" stroke="#e65100" stroke-width="2"/>
  <path d="M236 206 Q260 154 246 104 Q236 146 224 158 Q232 116 212 94 Q208 140 198 166 Q186 136 176 120 Q178 176 198 204 Z" fill="#ff7a2f" opacity=".9" stroke="#e65100" stroke-width="2"/>
  <path d="M118 200 Q104 160 114 126 Q120 156 130 168 Q128 132 142 116 Q144 156 150 176 Z" fill="#ffd54f" opacity=".9"/>
  <path d="M242 198 Q256 158 246 124 Q240 154 230 166 Q232 130 218 114 Q216 154 210 174 Z" fill="#ffd54f" opacity=".9"/>
  ${bLegs({ thigh: skin, shin: skin, shoe: '#2b2b33', sole: '#17171d' })}
  <path d="M126 290 L234 290 L240 386 L220 400 L204 388 L180 400 L156 388 L140 400 L120 386 Z" fill="#23232b" stroke="${INK}" stroke-width="3"/>
  <path d="M124 306 L236 306 L238 318 L122 318 Z" fill="#e65100" stroke="${INK}" stroke-width="2"/>
  <path d="M188 312 V380" stroke="#17171b" stroke-width="3" opacity=".8"/>
  <path d="${BATTLE_TORSO}" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  <path d="M168 230 Q180 300 172 330 M192 230 Q190 300 196 330" stroke="#b97a45" stroke-width="3" fill="none" opacity=".65"/>
  <path d="M164 268 h34 M166 288 h30" stroke="#b97a45" stroke-width="2.5" opacity=".5"/>
  <path d="M196 234 l11 -8 11 8 -11 9 Z" fill="#2f6fb0" opacity=".9"/>
  <g fill="#d32f2f" stroke="${INK}" stroke-width="2">
    <circle cx="154" cy="214" r="6"/><circle cx="166" cy="208" r="6"/><circle cx="179" cy="205" r="6"/>
    <circle cx="192" cy="208" r="6"/><circle cx="204" cy="214" r="6"/>
  </g>
  <path d="M154 220 Q180 240 204 220" fill="none" stroke="#8f1d1d" stroke-width="2" opacity=".7"/>
  ${bArm('M134 220 Q116 266 124 308 Q130 334 140 346', skin, 143, 350, { skin })}
  ${bArm('M226 220 Q246 262 242 300 Q238 328 230 344', skin, 227, 348, { skin })}
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#151515')}${bEyes(126, '#3a2a1c')}${bNose(shade)}${bMouth('grin')}
      <g fill="#9e5b32"><circle cx="160" cy="146" r="1.8"/><circle cx="168" cy="150" r="1.8"/><circle cx="156" cy="152" r="1.6"/>
      <circle cx="196" cy="146" r="1.8"/><circle cx="204" cy="150" r="1.8"/><circle cx="210" cy="152" r="1.6"/></g>`,
    hair: `<path d="M138 126 Q134 92 158 78 Q180 66 202 78 Q226 92 222 126 Q212 102 194 96 Q176 92 160 102 Q146 110 138 126 Z" fill="#151515" stroke="${INK}" stroke-width="3"/>
      <path d="M146 98 L132 82 L150 88 Z" fill="#151515" stroke="${INK}" stroke-width="2"/>`,
    hat: `<ellipse cx="180" cy="98" rx="62" ry="14" fill="#d96a24" stroke="${INK}" stroke-width="3"/>
      <path d="M144 94 C148 56 160 42 180 42 C200 42 212 56 216 94 Z" fill="#e5772c" stroke="${INK}" stroke-width="3"/>
      <path d="M148 80 H212 V94 H148 Z" fill="#b3261e" stroke="${INK}" stroke-width="2"/>
      <path d="M180 70 Q190 78 184 88 Q192 84 196 92 Q184 100 176 92 Q168 84 176 76 Q178 72 180 70 Z" fill="#ffd54f" stroke="${INK}" stroke-width="1.5"/>`,
  })}
  `);
}

function crocodileBattle() {
  const skin = '#d9a273';
  const shade = '#b07a4b';
  return battleSvg(`
  <path d="M100 218 Q180 184 260 218 L280 380 L270 528 L228 520 L218 340 L142 340 L134 520 L90 528 L80 380 Z" fill="#e6ddc8" stroke="${INK}" stroke-width="3"/>
  ${bLegs({ thigh: '#2c2a2a', shin: '#2c2a2a', shoe: '#3a2a22' })}
  <path d="M130 214 Q180 194 230 214 L236 302 L124 302 Z" fill="#3c2f2a" stroke="${INK}" stroke-width="3"/>
  <path d="M130 302 L236 302 L238 322 L128 322 Z" fill="#2a201d" stroke="${INK}" stroke-width="2"/>
  <path d="M124 302 Q180 320 236 302" fill="none" stroke="${INK}" stroke-width="2" opacity=".3"/>
  <path d="M108 232 Q96 320 96 420 L104 512 L144 504 L148 336 L134 240 Z" fill="#e6ddc8" stroke="${INK}" stroke-width="3"/>
  <path d="M252 232 Q264 320 264 420 L256 512 L216 504 L212 336 L226 240 Z" fill="#e6ddc8" stroke="${INK}" stroke-width="3"/>
  <path d="M106 218 Q116 194 140 200 Q152 184 180 190 Q208 184 220 200 Q244 194 254 218 Q242 232 226 226 Q212 240 196 230 Q180 242 164 230 Q148 240 134 226 Q118 232 106 218 Z" fill="#f6f0e2" stroke="${INK}" stroke-width="2.5"/>
  <path d="M132 206 q10 8 4 16 M156 198 q8 10 2 18 M180 196 q6 10 0 18 M204 198 q-2 12 2 18 M228 206 q-8 10 -2 16" stroke="#d7ccc8" stroke-width="2.5" fill="none" opacity=".8"/>
  ${bArm('M134 220 Q118 264 126 308 Q131 334 140 346', '#e6ddc8', 143, 350, { skin, width: 18 })}
  ${bArm('M226 220 Q246 262 240 300 Q236 326 232 338', '#e6ddc8', 236, 344, { skin, width: 18 })}
  <path d="M236 344 q20 4 24 22 q4 20 -12 27 q-15 5 -21 -9" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
  <path d="M236 344 q20 4 24 22 q4 20 -12 27 q-15 5 -21 -9" fill="none" stroke="#f5b82e" stroke-width="8" stroke-linecap="round"/>
  <path d="M241 352 q12 6 14 18" fill="none" stroke="#fff3c4" stroke-width="2.5" opacity=".7"/>
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#171513', true)}${bEyes(126, '#4e5a3a')}${bNose(shade)}
      <path d="M156 128 L208 140" stroke="#a95f43" stroke-width="3"/>
      <path d="M160 122 l-2 10 M174 125 l-2 9 M190 130 l-2 9" stroke="#a95f43" stroke-width="2" opacity=".8"/>
      ${bMouth('smirk')}
      <path d="M198 150 q14 4 28 0" stroke="#5d4037" stroke-width="6"/>
      <path d="M226 150 q10 0 12 0" stroke="#ff7043" stroke-width="4"/>
      <path d="M234 146 q10 -18 -2 -32 q-10 -12 2 -24" stroke="#e0e0e0" stroke-width="3" fill="none" opacity=".55"/>`,
    hair: `<path d="M134 128 Q130 84 158 72 Q180 62 202 72 Q230 84 226 128 Q218 96 200 90 L186 82 L180 94 L174 82 L160 94 Q144 104 134 128 Z" fill="#171513" stroke="${INK}" stroke-width="3"/>
      <path d="M148 88 Q170 76 198 86 M144 102 Q164 92 190 96" stroke="#2f2b28" stroke-width="3" fill="none" opacity=".8"/>
      <path d="M136 120 q-8 20 -2 38 M224 120 q8 20 2 38" stroke="#171513" stroke-width="8" fill="none"/>`,
  })}
  `);
}

function enelBattle() {
  const skin = '#dda76e';
  const shade = '#b8844b';
  const drum = (x, y, w, h) => `<g transform="translate(${x} ${y})">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="10" fill="#f5b82e" stroke="${INK}" stroke-width="3"/>
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="7" rx="3" fill="#c9992a" stroke="${INK}" stroke-width="1.5"/>
    <rect x="${-w / 2}" y="${h / 2 - 7}" width="${w}" height="7" rx="3" fill="#c9992a" stroke="${INK}" stroke-width="1.5"/>
    <path d="M${-w / 2 + 4} ${-h / 2 + 6} V${h / 2 - 6} M${w / 2 - 4} ${-h / 2 + 6} V${h / 2 - 6}" stroke="#8a5c0d" stroke-width="2" opacity=".55"/>
    <circle cx="0" cy="0" r="${h * 0.3}" fill="#3949ab" stroke="#fff176" stroke-width="3"/>
    <path d="M0 ${-h * 0.2} L${h * 0.06} ${-h * 0.05} L${h * 0.2} ${-h * 0.05} L${h * 0.09} ${h * 0.05} L${h * 0.13} ${h * 0.18} L0 ${h * 0.1} L${-h * 0.13} ${h * 0.18} L${-h * 0.09} ${h * 0.05} L${-h * 0.2} ${-h * 0.05} L${-h * 0.06} ${-h * 0.05} Z" fill="#fff176"/>
  </g>`;
  return battleSvg(`
  ${drum(86, 252, 76, 62)}
  ${drum(274, 252, 76, 62)}
  ${drum(108, 352, 58, 48)}
  ${drum(252, 352, 58, 48)}
  <g stroke="#fff59d" stroke-width="4" fill="none" opacity=".9">
    <path d="M60 150 L88 210 L70 206 L100 272"/>
    <path d="M298 140 L272 204 L292 198 L262 268"/>
    <path d="M44 330 L60 372 L48 370 L68 410"/>
  </g>
  ${bLegs({ thigh: '#f2f0e8', shin: '#f2f0e8', shoe: '#f5b82e', sole: '#8a5c0d' })}
  <path d="M125 300 L235 300 L237 328 L123 328 Z" fill="#f5b82e" stroke="${INK}" stroke-width="3"/>
  <path d="M125 314 H235" stroke="#fff176" stroke-width="3" opacity=".7"/>
  <path d="${BATTLE_TORSO}" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  <path d="M166 236 Q180 250 194 236 M166 256 Q180 270 194 256" stroke="#b8844b" stroke-width="3" fill="none" opacity=".6"/>
  <path d="M124 288 L236 288 L236 300 L124 300 Z" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
  ${bArm('M134 220 Q118 264 126 308 Q131 334 140 346', skin, 143, 350, { skin })}
  ${bArm('M226 220 Q246 262 240 300 Q234 326 224 340', skin, 222, 344, { skin })}
  <g fill="#f5b82e" stroke="${INK}" stroke-width="2">
    <rect x="130" y="336" width="24" height="12" rx="6"/>
    <rect x="208" y="330" width="24" height="12" rx="6"/>
  </g>
  ${bHead({
    skin,
    shade,
    back: `<path d="M138 120 Q130 70 158 54 Q180 44 202 56 Q230 72 224 120 Q212 96 194 90 Q176 86 158 96 Q146 104 138 120 Z" fill="#e8c24a" stroke="${INK}" stroke-width="3"/>`,
    face: `<path d="M136 142 q-12 28 -6 54 q4 12 12 6 q-2 -28 2 -50 Z" fill="${skin}" stroke="${INK}" stroke-width="3"/>
      <path d="M224 142 q12 28 6 54 q-4 12 -12 6 q2 -28 -2 -50 Z" fill="${skin}" stroke="${INK}" stroke-width="3"/>
      ${bBrows('#c9a227', true)}${bEyes(126, '#4a3a1a', 0.9)}${bNose(shade)}${bMouth('smirk')}
      <path d="M300 292 l0 0" stroke="none"/>`,
    hair: `<path d="M140 124 Q136 88 158 76 Q180 66 202 76 Q224 88 220 124 Q210 100 192 94 Q176 90 160 100 Q150 108 140 124 Z" fill="#e8c24a" stroke="${INK}" stroke-width="3"/>`,
    hat: `<path d="M142 96 H218 V110 H142 Z" fill="#f5b82e" stroke="${INK}" stroke-width="3"/>
      <g fill="#fff176" stroke="${INK}" stroke-width="2.5">
        <path d="M144 96 L152 54 L160 96 Z"/>
        <path d="M168 96 L178 42 L188 96 Z"/>
        <path d="M196 96 L206 46 L214 96 Z"/>
        <path d="M220 96 L228 58 L234 96 Z"/>
      </g>
      <circle cx="180" cy="103" r="6" fill="#3949ab" stroke="#fff176" stroke-width="2"/>`,
  })}
  `);
}

function doflamingoBattle() {
  const skin = '#eec39a';
  const shade = '#cf9a71';
  return battleSvg(`
  <path d="M92 218 Q180 176 268 218 L288 380 L276 520 L232 508 L222 330 L138 330 L128 508 L84 520 L72 380 Z" fill="#ec407a" stroke="${INK}" stroke-width="3"/>
  <g fill="#ec407a" stroke="${INK}" stroke-width="2">
    <ellipse cx="86" cy="250" rx="16" ry="40" transform="rotate(-25 86 250)"/>
    <ellipse cx="78" cy="312" rx="15" ry="42" transform="rotate(-20 78 312)"/>
    <ellipse cx="80" cy="374" rx="14" ry="44" transform="rotate(-15 80 374)"/>
    <ellipse cx="88" cy="436" rx="13" ry="46" transform="rotate(-10 88 436)"/>
    <ellipse cx="98" cy="492" rx="12" ry="40" transform="rotate(-5 98 492)"/>
    <ellipse cx="274" cy="250" rx="16" ry="40" transform="rotate(25 274 250)"/>
    <ellipse cx="282" cy="312" rx="15" ry="42" transform="rotate(20 282 312)"/>
    <ellipse cx="280" cy="374" rx="14" ry="44" transform="rotate(15 280 374)"/>
    <ellipse cx="272" cy="436" rx="13" ry="46" transform="rotate(10 272 436)"/>
    <ellipse cx="262" cy="492" rx="12" ry="40" transform="rotate(5 262 492)"/>
    <ellipse cx="118" cy="210" rx="24" ry="14" transform="rotate(-20 118 210)"/>
    <ellipse cx="146" cy="196" rx="22" ry="13" transform="rotate(-10 146 196)"/>
    <ellipse cx="180" cy="190" rx="22" ry="13"/>
    <ellipse cx="214" cy="196" rx="22" ry="13" transform="rotate(10 214 196)"/>
    <ellipse cx="242" cy="210" rx="24" ry="14" transform="rotate(20 242 210)"/>
    <ellipse cx="110" cy="282" rx="14" ry="36" transform="rotate(-30 110 282)"/>
    <ellipse cx="250" cy="282" rx="14" ry="36" transform="rotate(30 250 282)"/>
  </g>
  ${bLegs({ thigh: '#eeeae0', shin: '#eeeae0', shoe: '#141418' })}
  <path d="${BATTLE_TORSO}" fill="#2b1b2a" stroke="${INK}" stroke-width="3"/>
  <path d="M168 206 L180 244 L192 206" fill="none" stroke="#ec407a" stroke-width="5"/>
  <path d="M130 288 Q180 306 230 288" fill="none" stroke="#ec407a" stroke-width="4"/>
  <path d="M120 302 L240 302 L244 324 L116 324 Z" fill="#ec407a" stroke="${INK}" stroke-width="2"/>
  ${bArm('M134 220 Q116 266 124 308 Q130 334 140 346', '#2b1b2a', 143, 350, { skin, width: 16 })}
  ${bArm('M226 220 Q252 240 256 276', '#2b1b2a', 256, 288, { skin, width: 16 })}
  <g stroke="#f8bbd0" stroke-width="1.5" fill="none" opacity=".9">
    <path d="M244 272 L232 168 M250 270 L248 160 M256 272 L264 164 M262 278 L278 176"/>
  </g>
  <g fill="${skin}">
    <circle cx="256" cy="288" r="3"/><circle cx="262" cy="288" r="3"/><circle cx="250" cy="290" r="3"/>
  </g>
  ${bHead({
    skin,
    shade,
    face: `${bNose(shade)}
      <g>
        <rect x="152" y="116" width="26" height="18" rx="7" fill="#1b1b28" stroke="#90caf9" stroke-width="3"/>
        <rect x="182" y="116" width="26" height="18" rx="7" fill="#1b1b28" stroke="#90caf9" stroke-width="3"/>
        <path d="M178 122 h4" stroke="#90caf9" stroke-width="3"/>
        <path d="M152 121 h-10 M208 121 h10" stroke="#90caf9" stroke-width="3"/>
      </g>
      ${bMouth('grin', '#5b2020', 154)}`,
    hair: `<path d="M138 122 Q136 84 160 72 Q180 62 202 72 Q226 84 224 122 Q216 98 198 92 Q180 88 162 96 Q148 106 138 122 Z" fill="#e8c24a" stroke="${INK}" stroke-width="3"/>
      <path d="M146 92 L134 70 L154 80 Z M214 92 L226 70 L206 80 Z" fill="#e8c24a" stroke="${INK}" stroke-width="2"/>`,
  })}
  `);
}

function katakuriBattle() {
  const skin = '#e6b98c';
  const shade = '#c58f5f';
  return battleSvg(`
  <g transform="rotate(12 250 360)">
    <rect x="244" y="96" width="12" height="300" rx="6" fill="#5d4037" stroke="${INK}" stroke-width="3"/>
    <path d="M250 100 L224 56 M250 100 L276 56 M250 100 L250 44" stroke="#cfd8dc" stroke-width="8" stroke-linecap="round"/>
    <path d="M224 58 L218 40 M250 46 L250 30 M276 58 L282 40" stroke="#cfd8dc" stroke-width="8" stroke-linecap="round"/>
    <rect x="243" y="120" width="14" height="10" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
  </g>
  ${bLegs({ thigh: '#5d4037', shin: '#5d4037', shoe: '#2b1f18', wide: true })}
  <path d="${BATTLE_TORSO_BIG}" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  <path d="M130 232 Q180 210 230 232 M136 270 Q180 250 224 270" stroke="#c58f5f" stroke-width="3" fill="none" opacity=".6"/>
  <g stroke="#8d6e63" stroke-width="3" fill="none" opacity=".7">
    <path d="M126 250 q18 14 8 36 M234 250 q-18 14 -8 36"/>
    <path d="M112 240 q-6 30 4 56 M248 240 q6 30 -4 56"/>
  </g>
  <path d="M118 292 L242 292 L244 330 L116 330 Z" fill="#3e2723" stroke="${INK}" stroke-width="3"/>
  <path d="M120 306 H242" stroke="#5d4037" stroke-width="3"/>
  ${bArm('M112 222 Q94 276 104 320 Q110 350 120 364', skin, 122, 368, { skin, width: 19, handR: 10 })}
  ${bArm('M248 222 Q266 274 256 318 Q252 344 250 356', skin, 250, 360, { skin, width: 19, handR: 10 })}
  <g fill="#3e2723" stroke="${INK}" stroke-width="2">
    <path d="M256 314 q14 -6 18 6 q-8 8 -20 6 Z"/>
    <path d="M262 306 l4 -10 M270 312 l10 -6"/>
  </g>
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#5d4037', true)}${bEyes(126, '#6d4c41', 0.9)}${bNose(shade)}
      <path d="M156 136 q10 6 20 0" stroke="#c58f5f" stroke-width="2" fill="none" opacity=".5"/>`,
    hair: `<path d="M136 126 Q132 88 158 74 Q182 62 204 76 Q228 90 224 126 Q214 102 196 96 Q178 92 162 102 Q148 110 136 126 Z" fill="#7b1fa2" stroke="${INK}" stroke-width="3"/>
      <path d="M132 118 q-8 30 0 56 M228 118 q8 30 0 56" stroke="#7b1fa2" stroke-width="9" fill="none"/>`,
    hat: `<g fill="#f5f0e6" stroke="${INK}" stroke-width="2.5">
      <ellipse cx="146" cy="158" rx="22" ry="17"/><ellipse cx="170" cy="150" rx="22" ry="18"/>
      <ellipse cx="196" cy="150" rx="22" ry="18"/><ellipse cx="220" cy="158" rx="22" ry="17"/>
      <path d="M204 168 q26 18 18 46 q-22 -4 -30 -30 Z"/>
    </g>`,
  })}
  `);
}

function shanksBattle() {
  const skin = '#dda06a';
  const shade = '#ba7e47';
  return battleSvg(`
  <path d="M104 218 Q180 182 256 218 L272 380 L264 540 L224 528 L216 340 L144 340 L136 528 L96 540 L88 380 Z" fill="#101014" stroke="${INK}" stroke-width="3"/>
  ${bLegs({ thigh: '#1b1e26', shin: '#1b1e26', shoe: '#0c0c10' })}
  <path d="${BATTLE_TORSO}" fill="#f4f1ea" stroke="${INK}" stroke-width="3"/>
  <path d="M166 206 L180 250 L194 206 L186 198 L180 214 L174 198 Z" fill="${skin}"/>
  <path d="M118 262 Q122 234 132 212 Q150 202 166 212 L162 300 L146 330 L128 334 L130 306 Q124 292 118 262 Z" fill="#101014" stroke="${INK}" stroke-width="3"/>
  <path d="M242 262 Q238 234 228 212 Q210 202 194 212 L198 300 L214 330 L232 334 L230 306 Q236 292 242 262 Z" fill="#101014" stroke="${INK}" stroke-width="3"/>
  <path d="M166 212 L180 250 L198 212" stroke="#c62828" stroke-width="6" fill="none"/>
  <path d="M226 222 Q242 262 238 300 Q234 316 224 320 L214 318 Q226 288 216 230 Z" fill="#101014" stroke="${INK}" stroke-width="3"/>
  <g transform="rotate(-18 128 358)">
    <rect x="120" y="170" width="16" height="190" rx="7" fill="#cfd8dc" stroke="${INK}" stroke-width="3"/>
    <path d="M132 180 V348" stroke="#9fb0bb" stroke-width="2.5" opacity=".7"/>
    <rect x="110" y="352" width="36" height="12" rx="6" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
    <rect x="121" y="362" width="14" height="48" rx="7" fill="#5d4037" stroke="${INK}" stroke-width="2.5"/>
  </g>
  <circle cx="224" cy="228" r="5" fill="#f5b82e" stroke="${INK}" stroke-width="1.5"/>
  ${bArm('M134 220 Q118 266 124 314 Q126 342 130 352', '#f4f1ea', 130, 354, { skin })}
  ${bHead({
    skin,
    shade,
    face: `${bBrows('#7b1d15', true)}${bEyes(126, '#4a3423')}${bNose(shade)}
      <path d="M190 112 l8 28 M198 110 l8 28 M206 110 l8 26" stroke="#a95f43" stroke-width="3" stroke-linecap="round"/>
      <path d="M146 158 q34 26 68 0 q-8 20 -34 24 q-26 -4 -34 -24 Z" fill="#7b1d15" opacity=".32"/>
      <path d="M152 168 q28 16 56 0" stroke="#7b1d15" stroke-width="3" fill="none" opacity=".45"/>
      ${bMouth('smirk')}`,
    hair: `<path d="M132 124 Q126 84 154 68 Q180 54 206 70 Q232 84 228 124 Q220 96 200 90 Q180 86 160 96 Q142 106 132 124 Z" fill="#a52a1e" stroke="${INK}" stroke-width="3"/>
      <path d="M136 92 L118 74 L146 82 Z M158 70 L154 46 L174 64 Z M196 64 L214 42 L216 72 Z" fill="#a52a1e" stroke="${INK}" stroke-width="2"/>
      <path d="M134 112 q-10 30 -2 54 M226 112 q10 30 2 54" stroke="#a52a1e" stroke-width="8" fill="none"/>`,
  })}
  `);
}

function kaidoBattle() {
  const skin = '#d8b08a';
  const shade = '#b48660';
  return battleSvg(`
  <g transform="rotate(8 250 330)">
    <rect x="230" y="72" width="38" height="270" rx="14" fill="#37474f" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="249" cy="76" rx="19" ry="9" fill="#546e7a" stroke="${INK}" stroke-width="2.5"/>
    <path d="M236 90 Q249 78 262 90 L258 320 Q249 332 240 320 Z" fill="#546e7a" opacity=".7"/>
    <g fill="#b0bec5" stroke="${INK}" stroke-width="2">
      <path d="M230 116 l-22 -12 4 26 Z"/><path d="M268 116 l22 -12 -4 26 Z"/>
      <path d="M230 174 l-22 -12 4 26 Z"/><path d="M268 174 l22 -12 -4 26 Z"/>
      <path d="M230 232 l-22 -12 4 26 Z"/><path d="M268 232 l22 -12 -4 26 Z"/>
      <path d="M230 290 l-22 -12 4 26 Z"/><path d="M268 290 l22 -12 -4 26 Z"/>
    </g>
    <path d="M238 104 h22 M236 162 h26 M236 220 h26" stroke="#263238" stroke-width="4"/>
    <rect x="220" y="326" width="58" height="18" rx="9" fill="#f5b82e" stroke="${INK}" stroke-width="2"/>
  </g>
  ${bLegs({ thigh: '#243b2a', shin: '#243b2a', shoe: '#1b1b20', wide: true })}
  <path d="${BATTLE_TORSO_BIG}" fill="${skin}" stroke="${INK}" stroke-width="3"/>
  <path d="M126 236 Q156 220 180 236 Q204 220 234 236" stroke="#b48660" stroke-width="4" fill="none" opacity=".7"/>
  <path d="M150 262 q30 20 60 0 M152 288 q28 18 56 0" stroke="#b48660" stroke-width="3" fill="none" opacity=".55"/>
  <path d="M160 228 L206 300 M204 224 L158 296" stroke="#a95f43" stroke-width="3" opacity=".6"/>
  <path d="M104 294 L256 294 L258 334 L102 334 Z" fill="#e8dcc0" stroke="${INK}" stroke-width="3"/>
  <path d="M102 306 q20 10 40 0 t40 0 t40 0 t32 0 M102 322 q20 10 40 0 t40 0 t40 0 t32 0" stroke="#b8a882" stroke-width="3" fill="none"/>
  <path d="M126 334 L120 356 L132 350 L124 372 L138 362" fill="none" stroke="#f6f2e4" stroke-width="8" stroke-linejoin="round"/>
  <path d="M234 336 L240 358 L228 352 L236 374 L222 364" fill="none" stroke="#f6f2e4" stroke-width="8" stroke-linejoin="round"/>
  ${bArm('M112 222 Q92 278 102 324 Q108 354 120 368', skin, 122, 372, { skin, width: 20, handR: 10 })}
  ${bArm('M248 222 Q268 278 258 324 Q252 354 240 368', skin, 238, 372, { skin, width: 20, handR: 10 })}
  ${bHead({
    skin,
    shade,
    back: `<path d="M128 150 Q108 200 112 300 Q118 340 106 360 Q140 344 146 300 L150 190 Z" fill="#171717" stroke="${INK}" stroke-width="3"/>
      <path d="M232 150 Q252 200 248 300 Q242 340 254 360 Q220 344 214 300 L210 190 Z" fill="#171717" stroke="${INK}" stroke-width="3"/>`,
    face: `<path d="M144 142 Q180 186 216 142 Q212 180 180 184 Q148 180 144 142 Z" fill="${shade}" opacity=".35"/>
      ${bBrows('#171717', true, 106)}${bEyes(126, '#b8860b', 0.92)}${bNose(shade)}
      <path d="M158 148 Q180 142 202 148" stroke="#171717" stroke-width="5" fill="none"/>
      <path d="M156 150 Q144 158 138 170 M204 150 Q216 158 222 170" stroke="#171717" stroke-width="9" fill="none" stroke-linecap="round"/>
      ${bMouth('frown', '#6b2c28', 166)}
      <path d="M166 172 q14 10 28 0 q-4 12 -14 15 q-10 -3 -14 -15 Z" fill="#171717" opacity=".85"/>`,
    hair: `<path d="M132 124 Q128 82 158 68 Q180 58 202 68 Q232 82 228 124 Q218 96 196 90 Q176 86 158 96 Q142 106 132 124 Z" fill="#171717" stroke="${INK}" stroke-width="3"/>`,
    hat: `<path d="M160 98 Q120 76 106 28 Q128 62 144 88 Z" fill="#4e4038" stroke="${INK}" stroke-width="3"/>
    <path d="M200 98 Q240 76 254 28 Q232 62 216 88 Z" fill="#4e4038" stroke="${INK}" stroke-width="3"/>
    <path d="M156 88 Q134 74 120 44 Q112 30 108 28 Q126 56 140 80 Z" fill="#7a665a" opacity=".55"/>
    <path d="M204 88 Q226 74 240 44 Q248 30 252 28 Q234 56 220 80 Z" fill="#7a665a" opacity=".55"/>
    <g stroke="#2f2622" stroke-width="2.5" fill="none" opacity=".85">
      <path d="M144 82 Q140 74 138 66 M134 72 Q130 64 128 56"/>
      <path d="M216 82 Q220 74 222 66 M226 72 Q230 64 232 56"/>
    </g>`,
  })}
  `);
}

// ---------------------------------------------------------------- escenarios

function islaBackground() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" role="img" aria-label="Isla tropical al atardecer">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b4f72"/><stop offset=".45" stop-color="#5fa8c9"/>
      <stop offset=".72" stop-color="#f7c873"/><stop offset="1" stop-color="#f2994a"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b6f8f"/><stop offset="1" stop-color="#0a3548"/>
    </linearGradient>
    <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e8c98a"/><stop offset="1" stop-color="#b98a4a"/>
    </linearGradient>
    <radialGradient id="sun" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fff7d6"/><stop offset=".55" stop-color="#ffd27a"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>
  <circle cx="1180" cy="370" r="170" fill="url(#sun)"/>
  <circle cx="1180" cy="370" r="82" fill="#fff1c1" opacity=".92"/>
  <g fill="#fdf3dc" opacity=".7">
    <ellipse cx="280" cy="180" rx="130" ry="34"/><ellipse cx="380" cy="160" rx="90" ry="26"/>
    <ellipse cx="1350" cy="180" rx="150" ry="30"/><ellipse cx="1230" cy="210" rx="90" ry="22"/>
    <ellipse cx="760" cy="130" rx="110" ry="24"/>
  </g>
  <g fill="#0d3b4f" opacity=".55">
    <path d="M0 520 Q200 470 400 512 T800 505 T1200 512 T1600 498 V900 H0Z"/>
  </g>
  <rect y="520" width="1600" height="380" fill="url(#sea)"/>
  <g stroke="#8fd3e8" stroke-width="5" fill="none" opacity=".35">
    <path d="M60 590 q60 -22 120 0 t120 0"/><path d="M1220 610 q60 -22 120 0 t120 0"/>
    <path d="M520 660 q60 -22 120 0 t120 0"/><path d="M980 560 q50 -18 100 0 t100 0"/>
  </g>
  <g>
    <path d="M120 540 Q260 470 390 520 Q470 480 560 530 L520 560 Q380 520 240 566 Q170 570 120 540Z" fill="#1f5c4a"/>
    <path d="M160 520 Q260 470 360 515 Q300 500 250 520 Q200 505 160 520Z" fill="#2e7d5f"/>
    <g fill="#194a3a">
      <path d="M250 520 q-10 -90 30 -140 q-4 70 22 138Z"/>
      <path d="M330 520 q20 -70 70 -100 q-20 60 -18 104Z"/>
    </g>
    <g fill="#2e8b57">
      <path d="M282 384 q-70 -22 -110 10 q60 -2 104 20Z"/>
      <path d="M282 384 q-30 -54 20 -84 q-6 54 18 82Z"/>
      <path d="M400 424 q-40 -46 -100 -38 q48 10 74 48Z"/>
    </g>
  </g>
  <g>
    <path d="M1040 540 Q1180 480 1320 520 Q1440 490 1540 540 L1600 560 L1600 600 L1040 600Z" fill="#1a4f40"/>
    <g fill="#2e8b57">
      <path d="M1200 492 q-40 -100 10 -160 q0 80 30 156Z"/>
      <path d="M1240 496 q40 -70 100 -86 q-44 46 -60 92Z"/>
    </g>
  </g>
  <path d="M0 690 Q260 620 560 680 T1120 672 T1600 680 V900 H0Z" fill="url(#sand)"/>
  <g fill="#a8783f" opacity=".55">
    <ellipse cx="300" cy="790" rx="90" ry="16"/><ellipse cx="1260" cy="820" rx="120" ry="18"/>
    <ellipse cx="800" cy="850" rx="150" ry="22"/>
  </g>
  <g fill="#3c7a4a" opacity=".8">
    <path d="M80 900 q30 -110 110 -150 q-30 90 -20 150Z"/>
    <path d="M1540 900 q-34 -120 -120 -160 q40 100 30 160Z"/>
  </g>
  <rect width="1600" height="900" fill="none" stroke="#f5b82e" stroke-width="14" opacity=".35"/>
</svg>
`;
}

function arenaBackground() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" role="img" aria-label="Arena en el desierto">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3b2b52"/><stop offset=".35" stop-color="#b4534d"/>
      <stop offset=".62" stop-color="#f2a15c"/><stop offset="1" stop-color="#f6d08e"/>
    </linearGradient>
    <linearGradient id="dune1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e2b673"/><stop offset="1" stop-color="#b07c42"/>
    </linearGradient>
    <linearGradient id="dune2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c89355"/><stop offset="1" stop-color="#8a5a2c"/>
    </linearGradient>
    <radialGradient id="sun" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fff4d0"/><stop offset=".6" stop-color="#ffcf70"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>
  <circle cx="800" cy="430" r="240" fill="url(#sun)"/>
  <circle cx="800" cy="430" r="100" fill="#ffe7ad" opacity=".9"/>
  <g fill="#f6d8a8" opacity=".35">
    <ellipse cx="340" cy="250" rx="180" ry="26"/><ellipse cx="1280" cy="300" rx="210" ry="28"/>
  </g>
  <g fill="#5a3d55" opacity=".8">
    <path d="M80 560 L250 330 L420 560Z"/><path d="M1180 560 L1380 300 L1580 560Z"/>
    <path d="M420 560 L520 440 L620 560Z" opacity=".55"/>
  </g>
  <g fill="#8a5a2c" opacity=".65">
    <rect x="180" y="330" width="30" height="230"/><rect x="1360" y="310" width="30" height="250"/>
    <rect x="150" y="330" width="90" height="22"/><rect x="1330" y="310" width="90" height="22"/>
  </g>
  <path d="M0 600 Q300 520 620 590 T1200 575 T1600 600 V900 H0Z" fill="url(#dune1)"/>
  <path d="M0 730 Q260 650 560 720 T1160 700 T1600 740 V900 H0Z" fill="url(#dune2)"/>
  <g stroke="#a3753d" stroke-width="4" fill="none" opacity=".5">
    <path d="M120 680 q100 -30 200 0"/><path d="M1120 660 q100 -30 200 0"/>
    <path d="M560 800 q120 -30 240 0"/>
  </g>
  <g fill="#d9a463" opacity=".7">
    <ellipse cx="210" cy="780" rx="110" ry="18"/><ellipse cx="1380" cy="820" rx="150" ry="22"/>
  </g>
  <g fill="#6d4c41" opacity=".75">
    <path d="M700 640 h200 l24 90 h-248Z"/><path d="M724 730 h152 v90 h-152Z"/>
    <path d="M700 640 l40 -70 h120 l40 70Z"/>
  </g>
  <rect width="1600" height="900" fill="none" stroke="#f5b82e" stroke-width="14" opacity=".35"/>
</svg>
`;
}

function cieloBackground() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" role="img" aria-label="Islas del cielo entre nubes">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#123c63"/><stop offset=".45" stop-color="#4a8cba"/>
      <stop offset=".75" stop-color="#9fd3e8"/><stop offset="1" stop-color="#e8f4f8"/>
    </linearGradient>
    <linearGradient id="island" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7fb069"/><stop offset=".35" stop-color="#4f7d4a"/>
      <stop offset="1" stop-color="#2f4a3a"/>
    </linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".8"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>
  <circle cx="420" cy="220" r="260" fill="url(#glow)" opacity=".55"/>
  <g fill="#fdfefe" opacity=".85">
    <ellipse cx="300" cy="560" rx="240" ry="66"/><ellipse cx="470" cy="530" rx="160" ry="52"/>
    <ellipse cx="1280" cy="620" rx="260" ry="70"/><ellipse cx="1120" cy="590" rx="150" ry="48"/>
    <ellipse cx="820" cy="700" rx="300" ry="70"/>
  </g>
  <g opacity=".9">
    <g transform="translate(250 390)">
      <path d="M0 80 Q120 20 260 70 Q340 100 300 150 L-20 150 Q-80 110 0 80Z" fill="url(#island)"/>
      <path d="M0 150 L-30 300 L60 240 L120 340 L170 230 L240 320 L300 150Z" fill="#3d5c46"/>
      <g fill="#9ccc65">
        <path d="M80 90 q-10 -80 40 -120 q10 70 30 116Z"/>
        <path d="M210 96 q30 -70 90 -80 q-40 50 -46 92Z"/>
      </g>
      <g fill="#e8f4f8" opacity=".8">
        <ellipse cx="120" cy="60" rx="80" ry="20"/><ellipse cx="230" cy="80" rx="60" ry="16"/>
      </g>
    </g>
    <g transform="translate(1100 180) scale(.8)">
      <path d="M0 80 Q120 20 260 70 Q340 100 300 150 L-20 150 Q-80 110 0 80Z" fill="url(#island)"/>
      <path d="M0 150 L-30 290 L60 230 L120 330 L170 220 L240 310 L300 150Z" fill="#3d5c46"/>
      <path d="M120 90 q20 -90 80 -120 q-10 70 0 120Z" fill="#9ccc65"/>
    </g>
  </g>
  <g stroke="#ffe082" stroke-width="5" fill="none" opacity=".55">
    <path d="M140 120 L190 230 L150 218 L210 340"/>
    <path d="M1420 300 L1360 410 L1400 396 L1340 520"/>
  </g>
  <g fill="#ffffff" opacity=".4">
    <ellipse cx="700" cy="230" rx="120" ry="28"/><ellipse cx="1040" cy="150" rx="90" ry="22"/>
    <ellipse cx="600" cy="120" rx="70" ry="18"/>
  </g>
  <rect width="1600" height="900" fill="none" stroke="#f5b82e" stroke-width="14" opacity=".35"/>
</svg>
`;
}

// ------------------------------------------------------------------ escritura

const characters = [
  ['monkey-d-luffy', luffy],
  ['roronoa-zoro', zoro],
  ['sanji', sanji],
  ['nami', nami],
  ['trafalgar-law', law],
  ['portgas-d-ace', ace],
  ['crocodile', crocodile],
  ['enel', enel],
  ['donquixote-doflamingo', doflamingo],
  ['charlotte-katakuri', katakuri],
  ['shanks', shanks],
  ['kaido', kaido],
];

const battleSprites = [
  ['monkey-d-luffy', luffyBattle],
  ['roronoa-zoro', zoroBattle],
  ['sanji', sanjiBattle],
  ['nami', namiBattle],
  ['trafalgar-law', lawBattle],
  ['portgas-d-ace', aceBattle],
  ['crocodile', crocodileBattle],
  ['enel', enelBattle],
  ['donquixote-doflamingo', doflamingoBattle],
  ['charlotte-katakuri', katakuriBattle],
  ['shanks', shanksBattle],
  ['kaido', kaidoBattle],
];

const backgrounds = [
  ['isla', islaBackground],
  ['arena', arenaBackground],
  ['cielo', cieloBackground],
];

await mkdir(charactersDir, { recursive: true });
await mkdir(backgroundsDir, { recursive: true });

for (const [id, draw] of characters) {
  await writeFile(path.join(charactersDir, `${id}.svg`), draw(), 'utf8');
}

for (const [id, draw] of battleSprites) {
  await writeFile(path.join(charactersDir, `${id}-battle.svg`), draw(), 'utf8');
}

for (const [id, draw] of backgrounds) {
  await writeFile(path.join(backgroundsDir, `${id}.svg`), draw(), 'utf8');
}

console.log(`Generados ${characters.length} retratos, ${battleSprites.length} sprites de arena y ${backgrounds.length} escenarios en public/assets.`);
