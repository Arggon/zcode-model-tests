#!/usr/bin/env python3
"""Build the animated pelican-on-a-bicycle SVG (SMIL) plus baked preview renders.

The static art mirrors pelican-bicycle.svg.  Animation driven by SMIL:
spinning wheels, rotating cranks, pedals + webbed feet riding the crank
circle, two-link-IK pedalling legs, creeping chain dashes, scrolling road,
drifting clouds, speed lines, and small touches (rider bob, head sway, beak
pouch jiggle, wing flutter, eye blink, sun pulse, shadow pulse).

usage:
  python3 make_pelican_animation.py svg               # -> pelican-bicycle-animated.svg
  python3 make_pelican_animation.py pose <t> <name>   # baked pose at t s -> <name>.svg/.png
  python3 make_pelican_animation.py video             # 6 s @ 30 fps -> mp4 + gif
"""
import math
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# ----------------------------------------------------------------- geometry
CX, CY = 330.0, 428.0                     # crank axle
R_CRANK = math.hypot(26.0, 30.0)          # pedal-circle radius (matches art)
TH0 = math.atan2(30.0, 26.0)             # near-pedal phase at t=0
HIPS = {"near": (283.0, 272.0), "far": (299.0, 262.0)}
L1, L2 = 100.0, 110.0                     # thigh / shin link lengths
ANKLE = {"near": (-1.0, -8.0), "far": (1.0, -12.0)}
NKEY = 24                                 # leg/foot keyframes per crank turn

DUR = {"crank": 3.0, "wheel": 1.5, "chain": 0.24, "road": 0.2, "bob": 1.5,
       "blink": 4.5, "sun": 6.0, "cloud": 26.0}
SPEEDLINES = [("M36 300 H820", "70 510", 580.0, 1.10, 0.0),
              ("M20 344 H820", "55 465", 520.0, 0.95, -0.35),
              ("M48 388 H820", "62 498", 560.0, 1.25, -0.80)]
SPL4 = "0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1"
SPL2 = "0.42 0 0.58 1;0.42 0 0.58 1"
KTS5 = [0.0, 0.25, 0.5, 0.75, 1.0]
KTS3 = [0.0, 0.5, 1.0]
KTS_BLINK = [0.0, 0.88, 0.92, 0.96, 1.0]


def pedal(theta):
    return (CX + R_CRANK * math.cos(theta), CY + R_CRANK * math.sin(theta))


def leg_d(hip, foot):
    """Leg path hip -> knee -> ankle.  Two-link IK, knee bends forward (+x)."""
    dx, dy = foot[0] - hip[0], foot[1] - hip[1]
    dist = math.hypot(dx, dy)
    d = min(max(dist, abs(L1 - L2) + 2.0), L1 + L2 - 0.5)
    ux, uy = dx / dist, dy / dist
    a = (L1 * L1 - L2 * L2 + d * d) / (2.0 * d)
    h = math.sqrt(max(0.0, L1 * L1 - a * a))
    kx = hip[0] + a * ux + h * uy          # + (uy,-ux) perp -> forward knee
    ky = hip[1] + a * uy - h * ux
    return (f"M{hip[0]:.1f} {hip[1]:.1f} "
            f"Q{(hip[0] + kx) / 2:.1f} {(hip[1] + ky) / 2:.1f} {kx:.1f} {ky:.1f} "
            f"Q{(kx + foot[0]) / 2:.1f} {(ky + foot[1]) / 2:.1f} {foot[0]:.1f} {foot[1]:.1f}")


def leg_at(phase, which):
    px, py = pedal(phase)
    ax, ay = ANKLE[which]
    return leg_d(HIPS[which], (px + ax, py + ay))


DELTA = 2.0 * math.pi / NKEY
KEYTIMES = ";".join(f"{i / NKEY:.7f}" for i in range(NKEY + 1))
LEG_NEAR = [leg_at(TH0 + i * DELTA, "near") for i in range(NKEY + 1)]
LEG_FAR = [leg_at(TH0 + math.pi + i * DELTA, "far") for i in range(NKEY + 1)]


def _foot_vals(phase0):
    bx, by = pedal(phase0)
    out = []
    for i in range(NKEY + 1):
        px, py = pedal(phase0 + i * DELTA)
        out.append(f"{px - bx:.2f} {py - by:.2f}")
    return out


FOOT_NEAR = _foot_vals(TH0)
FOOT_FAR = _foot_vals(TH0 + math.pi)


def piece(phase, kts, vals, smooth=False):
    """Evaluate a keyframed wave at phase in [0,1)."""
    for j in range(len(kts) - 1):
        if phase <= kts[j + 1] or j == len(kts) - 2:
            u = (phase - kts[j]) / (kts[j + 1] - kts[j])
            u = min(1.0, max(0.0, u))
            if smooth:
                u = 0.5 - 0.5 * math.cos(math.pi * u)
            return vals[j] + (vals[j + 1] - vals[j]) * u
    return vals[-1]


def pouch_d(w):
    y1, y2, y3 = 152 + 6 * w, 150 + 5 * w, 146 + 3 * w
    return (f"M408 104 Q462 108 517 121 Q506 {y1:.1f} 466 {y2:.1f} "
            f"Q430 {y3:.1f} 406 124 Q402 112 408 104 Z")


POUCH_REST, POUCH_BULGE = pouch_d(0.0), pouch_d(1.0)

# ------------------------------------------------------------ SMIL snippets
def anim_d(vals, dur="3s"):
    v = ";".join(vals)
    return ('<animate attributeName="d" dur="' + dur + '" repeatCount="indefinite" '
            'calcMode="linear" keyTimes="' + KEYTIMES + '" values="' + v + '"/>')


def anim_translate(vals, dur="3s"):
    v = ";".join(vals)
    return ('<animateTransform attributeName="transform" type="translate" '
            'dur="' + dur + '" repeatCount="indefinite" calcMode="linear" '
            'keyTimes="' + KEYTIMES + '" values="' + v + '"/>')


A_BOB = ('<animateTransform attributeName="transform" type="translate" dur="1.5s" '
         'repeatCount="indefinite" calcMode="spline" '
         'keyTimes="0;0.25;0.5;0.75;1" keySplines="' + SPL4 + '" '
         'values="0 0;0 2.2;0 0;0 2.2;0 0"/>')
A_SWAY = ('<animateTransform attributeName="transform" type="rotate" dur="1.5s" '
          'repeatCount="indefinite" calcMode="spline" '
          'keyTimes="0;0.25;0.5;0.75;1" keySplines="' + SPL4 + '" '
          'values="0 330 177;1.4 330 177;0 330 177;-1 330 177;0 330 177"/>')
A_WING = ('<animateTransform attributeName="transform" type="rotate" dur="1.5s" '
          'repeatCount="indefinite" calcMode="spline" '
          'keyTimes="0;0.25;0.5;0.75;1" keySplines="' + SPL4 + '" '
          'values="0 245 222;-1.6 245 222;0 245 222;1 245 222;0 245 222"/>')
A_POUCH = ('<animate attributeName="d" dur="1.5s" repeatCount="indefinite" '
           'calcMode="spline" keyTimes="0;0.5;1" keySplines="' + SPL2 + '" '
           'values="' + POUCH_REST + ';' + POUCH_BULGE + ';' + POUCH_REST + '"/>')
A_EYE = ('<animate attributeName="r" dur="4.5s" repeatCount="indefinite" '
         'keyTimes="0;0.88;0.92;0.96;1" values="4.5;4.5;0.7;4.5;4.5"/>')
A_HL = ('<animate attributeName="r" dur="4.5s" repeatCount="indefinite" '
        'keyTimes="0;0.88;0.92;0.96;1" values="1.5;1.5;0.2;1.5;1.5"/>')
A_SUN = ('<animate attributeName="r" dur="6s" repeatCount="indefinite" '
         'calcMode="spline" keyTimes="0;0.5;1" keySplines="' + SPL2 + '" '
         'values="50;56;50"/>')
A_SHADOW = ('<animate attributeName="rx" dur="1.5s" repeatCount="indefinite" '
            'calcMode="spline" keyTimes="0;0.5;1" keySplines="' + SPL2 + '" '
            'values="240;247;240"/>')
A_CLOUDS = ('<animateTransform attributeName="transform" type="translate" '
            'dur="26s" repeatCount="indefinite" values="0 0;-800 0"/>')
A_ROAD = ('<animate attributeName="stroke-dashoffset" dur="0.2s" '
          'repeatCount="indefinite" values="0;64"/>')
A_CHAIN_T = ('<animate attributeName="stroke-dashoffset" dur="0.24s" '
             'repeatCount="indefinite" values="0;8"/>')
A_CHAIN_B = ('<animate attributeName="stroke-dashoffset" dur="0.24s" '
             'repeatCount="indefinite" values="0;-8"/>')
A_WHEEL = ('<animateTransform attributeName="transform" type="rotate" '
           'dur="1.5s" repeatCount="indefinite" values="0;360"/>')
A_CRANK = ('<animateTransform attributeName="transform" type="rotate" '
           'dur="3s" repeatCount="indefinite" values="0 330 428;360 330 428"/>')


def speed_anim(period, dur, begin):
    return ('<animate attributeName="stroke-dashoffset" dur="' + f"{dur:g}" + 's" '
            'begin="' + f"{begin:g}" + 's" repeatCount="indefinite" '
            'values="0;' + f"{period:g}" + '"/>')


# ------------------------------------------------------------------- builder
def build(t=None):
    """t=None -> SMIL master; else a static pose baked at time t seconds."""
    anim = t is None

    if anim:
        bob_y = sway_a = wing_a = eye_r = hl_r = sun_r = shadow_rx = None
        cloud_tx = road_off = chain_t = chain_b = crank_ang = wheel_ang = None
        leg_near_now, leg_far_now = LEG_NEAR[0], LEG_FAR[0]
        fn_dx = fn_dy = ff_dx = ff_dy = 0.0
        pouch_now = POUCH_REST
        spd_off = [0.0] * len(SPEEDLINES)
    else:
        mb = (t / DUR["bob"]) % 1.0
        bob_y = piece(mb, KTS5, [0.0, 2.2, 0.0, 2.2, 0.0], True)
        sway_a = piece(mb, KTS5, [0.0, 1.4, 0.0, -1.0, 0.0], True)
        wing_a = piece(mb, KTS5, [0.0, -1.6, 0.0, 1.0, 0.0], True)
        shadow_rx = piece(mb, KTS3, [240.0, 247.0, 240.0], True)
        pouch_now = pouch_d(piece(mb, KTS3, [0.0, 1.0, 0.0], True))
        bl = (t / DUR["blink"]) % 1.0
        eye_r = piece(bl, KTS_BLINK, [4.5, 4.5, 0.7, 4.5, 4.5])
        hl_r = piece(bl, KTS_BLINK, [1.5, 1.5, 0.2, 1.5, 1.5])
        sun_r = piece((t / DUR["sun"]) % 1.0, KTS3, [50.0, 56.0, 50.0], True)
        cloud_tx = -800.0 * ((t / DUR["cloud"]) % 1.0)
        road_off = 64.0 * ((t / DUR["road"]) % 1.0)
        ch = (t / DUR["chain"]) % 1.0
        chain_t, chain_b = 8.0 * ch, -8.0 * ch
        crank_ang = 360.0 * ((t / DUR["crank"]) % 1.0)
        wheel_ang = (360.0 * t / DUR["wheel"]) % 360.0
        cph = ((t / DUR["crank"]) % 1.0) * 2.0 * math.pi
        leg_near_now = leg_at(TH0 + cph, "near")
        leg_far_now = leg_at(TH0 + math.pi + cph, "far")
        nb, nn = pedal(TH0), pedal(TH0 + cph)
        fn_dx, fn_dy = nn[0] - nb[0], nn[1] - nb[1]
        fb, fn = pedal(TH0 + math.pi), pedal(TH0 + math.pi + cph)
        ff_dx, ff_dy = fn[0] - fb[0], fn[1] - fb[1]
        spd_off = [sp[2] * (((t - sp[4]) / sp[3]) % 1.0) for sp in SPEEDLINES]

    S = []
    A = S.append

    A('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">')
    A('  <title>Pelican riding a bicycle</title>')
    A('  <desc>Cartoon pelican pedalling a bicycle. Wheels, cranks, legs, feet,')
    A('    chain and scenery are animated with SMIL; legs are two-link IK keyed')
    A('    to the crank so the feet stay glued to the pedals.</desc>')
    A('  <defs>')
    A('    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">')
    A('      <stop offset="0" stop-color="#bfe3f2"/>')
    A('      <stop offset="1" stop-color="#f3fafd"/>')
    A('    </linearGradient>')
    A('    <g id="clouds" fill="#ffffff" opacity="0.95">')
    A('      <ellipse cx="120" cy="108" rx="44" ry="16"/>')
    A('      <ellipse cx="92" cy="98" rx="24" ry="13"/>')
    A('      <ellipse cx="150" cy="96" rx="26" ry="14"/>')
    A('      <ellipse cx="560" cy="64" rx="36" ry="13"/>')
    A('      <ellipse cx="536" cy="56" rx="18" ry="10"/>')
    A('      <ellipse cx="584" cy="54" rx="20" ry="11"/>')
    A('    </g>')
    A('    <g id="wheel">')
    A('      <circle r="78" fill="none" stroke="#2f2f2f" stroke-width="9"/>')
    A('      <circle r="64" fill="none" stroke="#b9bec4" stroke-width="5"/>')
    A('      <path d="M-64 0H64 M-55.4 -32 55.4 32 M-32 -55.4 32 55.4 M0 -64V64 M-32 55.4 32 -55.4 M-55.4 32 55.4 -32" stroke="#c9ced3" stroke-width="2.5"/>')
    A('      <circle r="9" fill="#7c8288" stroke="#2f2f2f" stroke-width="2.5"/>')
    A('    </g>')
    A('  </defs>')
    A('')
    A('  <!-- sky and sun -->')
    A('  <rect width="800" height="600" fill="url(#sky)"/>')
    if anim:
        A('  <circle cx="688" cy="88" r="50" fill="#ffd76a" opacity="0.35">' + A_SUN + '</circle>')
    else:
        A(f'  <circle cx="688" cy="88" r="{sun_r:.2f}" fill="#ffd76a" opacity="0.35"/>')
    A('  <circle cx="688" cy="88" r="34" fill="#ffd76a"/>')
    A('')
    A('  <!-- clouds: two copies scroll left and wrap seamlessly -->')
    if anim:
        A('  <g>')
        A('    ' + A_CLOUDS)
        A('    <use href="#clouds"/>')
        A('    <use href="#clouds" x="800"/>')
        A('  </g>')
    else:
        A(f'  <g transform="translate({cloud_tx:.2f} 0)">')
        A('    <use href="#clouds"/>')
        A('    <use href="#clouds" x="800"/>')
        A('  </g>')
    A('')
    A('  <!-- ground and road -->')
    A('  <rect y="498" width="800" height="102" fill="#cfc7ae"/>')
    A('  <rect y="498" width="800" height="70" fill="#a9a396"/>')
    if anim:
        A('  <line x1="0" y1="533" x2="800" y2="533" stroke="#f2edda" stroke-width="5" stroke-dasharray="34 30">' + A_ROAD + '</line>')
    else:
        A(f'  <line x1="0" y1="533" x2="800" y2="533" stroke="#f2edda" stroke-width="5" stroke-dasharray="34 30" stroke-dashoffset="{road_off:.2f}"/>')
    A('')
    A('  <!-- speed lines: one dash per line, endlessly sliding left -->')
    A('  <g stroke="#a8cfdf" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8">')
    for i, (d, da, period, dur, begin) in enumerate(SPEEDLINES):
        if anim:
            A(f'    <path d="{d}" stroke-dasharray="{da}">' + speed_anim(period, dur, begin) + '</path>')
        else:
            A(f'    <path d="{d}" stroke-dasharray="{da}" stroke-dashoffset="{spd_off[i]:.2f}"/>')
    A('  </g>')
    A('')
    A('  <!-- shadow -->')
    if anim:
        A('  <ellipse cx="360" cy="499" rx="240" ry="9" fill="#1c1c1c" opacity="0.1">' + A_SHADOW + '</ellipse>')
    else:
        A(f'  <ellipse cx="360" cy="499" rx="{shadow_rx:.2f}" ry="9" fill="#1c1c1c" opacity="0.1"/>')
    A('')
    A('  <!-- wheels -->')
    if anim:
        A('  <g transform="translate(190 420)"><g>' + A_WHEEL + '<use href="#wheel"/></g></g>')
        A('  <g transform="translate(530 420)"><g>' + A_WHEEL + '<use href="#wheel"/></g></g>')
    else:
        A(f'  <use href="#wheel" transform="translate(190 420) rotate({wheel_ang:.2f})"/>')
        A(f'  <use href="#wheel" transform="translate(530 420) rotate({wheel_ang:.2f})"/>')
    A('')
    A('  <!-- drivetrain: rear cog, chain (dashes creep), chainring -->')
    A('  <circle cx="190" cy="420" r="10" fill="none" stroke="#4b4b4b" stroke-width="4"/>')
    if anim:
        A('  <path d="M330 414 190 412" stroke="#4b4b4b" stroke-width="3.5" stroke-dasharray="5 3" fill="none">' + A_CHAIN_T + '</path>')
        A('  <path d="M330 443 190 428" stroke="#4b4b4b" stroke-width="3.5" stroke-dasharray="5 3" fill="none">' + A_CHAIN_B + '</path>')
    else:
        A(f'  <path d="M330 414 190 412" stroke="#4b4b4b" stroke-width="3.5" stroke-dasharray="5 3" fill="none" stroke-dashoffset="{chain_t:.2f}"/>')
        A(f'  <path d="M330 443 190 428" stroke="#4b4b4b" stroke-width="3.5" stroke-dasharray="5 3" fill="none" stroke-dashoffset="{chain_b:.2f}"/>')
    A('  <circle cx="330" cy="428" r="16" fill="none" stroke="#4b4b4b" stroke-width="4"/>')
    A('  <circle cx="330" cy="428" r="4" fill="#4b4b4b"/>')
    A('')
    A('  <!-- tail (bobs with the rider) -->')
    if anim:
        A('  <g>' + A_BOB)
    else:
        A(f'  <g transform="translate(0 {bob_y:.2f})">')
    A('    <path d="M200 211 146 176 162 200 138 202 165 224 150 236 200 246 Z" fill="#f1f4f7" stroke="#2f2f2f" stroke-width="3" stroke-linejoin="round"/>')
    A('  </g>')
    A('')
    A('  <!-- far leg + far foot ride the far pedal (behind the frame) -->')
    if anim:
        A('  <g>')
        A(f'    <path d="{LEG_FAR[0]}" fill="none" stroke="#2f2f2f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">{anim_d(LEG_FAR)}</path>')
        A(f'    <path d="{LEG_FAR[0]}" fill="none" stroke="#e8923a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{anim_d(LEG_FAR)}</path>')
        A('  </g>')
        A('  <g>')
        A('    ' + anim_translate(FOOT_FAR))
    else:
        A('  <g>')
        A(f'    <path d="{leg_far_now}" fill="none" stroke="#2f2f2f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>')
        A(f'    <path d="{leg_far_now}" fill="none" stroke="#e8923a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>')
        A('  </g>')
        A(f'  <g transform="translate({ff_dx:.2f} {ff_dy:.2f})">')
    A('    <rect x="290" y="393" width="28" height="10" rx="3" fill="#2b2b2b"/>')
    A('    <path d="M288 394 Q304 380 322 390 L318 397 292 398 Z" fill="#e8923a" stroke="#2f2f2f" stroke-width="2.5" stroke-linejoin="round"/>')
    A('  </g>')
    A('')
    A('  <!-- frame, stem, handlebar -->')
    A('  <g stroke="#d64545" stroke-width="8" stroke-linecap="round" fill="none">')
    A('    <path d="M330 428 504 334"/>')
    A('    <path d="M297 298 492 302"/>')
    A('    <path d="M330 428 294 290"/>')
    A('    <path d="M190 420 296 300"/>')
    A('    <path d="M190 420 330 428"/>')
    A('    <path d="M494 300 506 336" stroke-width="10"/>')
    A('    <path d="M506 336 530 420"/>')
    A('  </g>')
    A('  <path d="M494 300 482 268" stroke="#333333" stroke-width="6" stroke-linecap="round"/>')
    A('  <path d="M462 262 C482 250 508 252 524 266" stroke="#333333" stroke-width="7" stroke-linecap="round" fill="none"/>')
    A('  <circle cx="524" cy="266" r="5" fill="#333333"/>')
    A('')
    A('  <!-- crank arms rotate; pedals live in the foot groups below -->')
    if anim:
        A('  <g>' + A_CRANK)
    else:
        A(f'  <g transform="rotate({crank_ang:.2f} 330 428)">')
    A('    <path d="M330 428 304 398" stroke="#333333" stroke-width="7" stroke-linecap="round"/>')
    A('    <path d="M330 428 356 458" stroke="#333333" stroke-width="7" stroke-linecap="round"/>')
    A('  </g>')
    A('')
    A('  <!-- saddle -->')
    A('  <rect x="258" y="281" width="62" height="13" rx="6.5" fill="#3a3a3a" transform="rotate(-6 289 288)"/>')
    A('')
    A('  <!-- near leg + near foot ride the near pedal -->')
    if anim:
        A('  <g>')
        A(f'    <path d="{LEG_NEAR[0]}" fill="none" stroke="#2f2f2f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">{anim_d(LEG_NEAR)}</path>')
        A(f'    <path d="{LEG_NEAR[0]}" fill="none" stroke="#e8923a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{anim_d(LEG_NEAR)}</path>')
        A('  </g>')
        A('  <g>')
        A('    ' + anim_translate(FOOT_NEAR))
    else:
        A('  <g>')
        A(f'    <path d="{leg_near_now}" fill="none" stroke="#2f2f2f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>')
        A(f'    <path d="{leg_near_now}" fill="none" stroke="#e8923a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>')
        A('  </g>')
        A(f'  <g transform="translate({fn_dx:.2f} {fn_dy:.2f})">')
    A('    <rect x="342" y="453" width="28" height="10" rx="3" fill="#2b2b2b"/>')
    A('    <path d="M338 456 Q358 442 378 452 L372 464 342 464 Z" fill="#e8923a" stroke="#2f2f2f" stroke-width="2.5" stroke-linejoin="round"/>')
    A('  </g>')
    A('')
    A('  <!-- pelican: body bobs with each pedal stroke -->')
    if anim:
        A('  <g>' + A_BOB)
    else:
        A(f'  <g transform="translate(0 {bob_y:.2f})">')
    A('    <path d="M330 177 C342 152 348 122 396 106" fill="none" stroke="#2f2f2f" stroke-width="30" stroke-linecap="round"/>')
    A('    <path d="M330 177 C342 152 348 122 396 106" fill="none" stroke="#fdfdfd" stroke-width="22" stroke-linecap="round"/>')
    A('    <!-- head + beak sway about the neck base -->')
    if anim:
        A('    <g>' + A_SWAY)
    else:
        A(f'    <g transform="rotate({sway_a:.2f} 330 177)">')
    A('      <circle cx="398" cy="98" r="24" fill="#fdfdfd" stroke="#2f2f2f" stroke-width="4"/>')
    A('      <path d="M386 76 Q380 64 368 66 Q377 72 375 80" fill="none" stroke="#2f2f2f" stroke-width="2.5" stroke-linecap="round"/>')
    if anim:
        A(f'      <path d="{POUCH_REST}" fill="#ef8440" stroke="#2f2f2f" stroke-width="3" stroke-linejoin="round">{A_POUCH}</path>')
    else:
        A(f'      <path d="{pouch_now}" fill="#ef8440" stroke="#2f2f2f" stroke-width="3" stroke-linejoin="round"/>')
    A('      <path d="M406 88 Q468 90 522 113 Q525 118 517 120 Q460 105 404 103 Z" fill="#f7a938" stroke="#2f2f2f" stroke-width="3" stroke-linejoin="round"/>')
    A('      <path d="M416 94 Q430 95 444 97" fill="none" stroke="#2f2f2f" stroke-width="2"/>')
    if anim:
        A('      <circle cx="407" cy="90" r="4.5" fill="#222222">' + A_EYE + '</circle>')
        A('      <circle cx="408.7" cy="88.3" r="1.5" fill="#ffffff">' + A_HL + '</circle>')
    else:
        A(f'      <circle cx="407" cy="90" r="{eye_r:.2f}" fill="#222222"/>')
        A(f'      <circle cx="408.7" cy="88.3" r="{hl_r:.2f}" fill="#ffffff"/>')
    A('    </g>')
    A('    <ellipse cx="278" cy="220" rx="88" ry="62" transform="rotate(-12 278 220)" fill="#fdfdfd" stroke="#2f2f2f" stroke-width="4"/>')
    A('    <!-- folded wing flutters slightly -->')
    if anim:
        A('    <g>' + A_WING)
    else:
        A(f'    <g transform="rotate({wing_a:.2f} 245 222)">')
    A('      <path d="M222 205 Q258 182 302 196 Q330 212 312 240 Q282 262 246 252 Q218 238 222 205 Z" fill="#e7edf1" stroke="#2f2f2f" stroke-width="3"/>')
    A('      <g fill="none" stroke="#c2ccd4" stroke-width="2.5" stroke-linecap="round">')
    A('        <path d="M238 218 Q268 206 298 216"/>')
    A('        <path d="M234 232 Q268 224 300 234"/>')
    A('        <path d="M240 246 Q272 240 296 246"/>')
    A('      </g>')
    A('    </g>')
    A('  </g>')
    A('</svg>')
    return "\n".join(S) + "\n"


# ----------------------------------------------------------------- commands
def cmd_svg():
    path = os.path.join(HERE, "pelican-bicycle-animated.svg")
    with open(path, "w") as fh:
        fh.write(build(None))
    print("wrote", path)


def cmd_pose(t, name):
    svg_path = os.path.join(HERE, name + ".svg")
    png_path = os.path.join(HERE, name + ".png")
    with open(svg_path, "w") as fh:
        fh.write(build(t))
    subprocess.run(["rsvg-convert", "-w", "800", "-h", "600", "-o", png_path, svg_path],
                   check=True)
    print("wrote", svg_path, "+", png_path)


def cmd_video():
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found")
    if not shutil.which("rsvg-convert"):
        sys.exit("rsvg-convert not found")
    frames = os.path.join(HERE, "frames")
    os.makedirs(frames, exist_ok=True)
    fps, secs = 30, 6
    n = fps * secs
    for i in range(n):
        t = i / fps
        fsvg = os.path.join(frames, f"f_{i:04d}.svg")
        fpng = os.path.join(frames, f"f_{i:04d}.png")
        with open(fsvg, "w") as fh:
            fh.write(build(t))
        subprocess.run(["rsvg-convert", "-w", "800", "-h", "600", "-o", fpng, fsvg],
                       check=True)
        os.remove(fsvg)
        if (i + 1) % 30 == 0:
            print(f"  baked {i + 1}/{n} frames")
    mp4 = os.path.join(HERE, "pelican-bicycle-animated.mp4")
    subprocess.run(["ffmpeg", "-y", "-framerate", str(fps),
                    "-i", os.path.join(frames, "f_%04d.png"),
                    "-c:v", "libx264", "-preset", "medium", "-crf", "19",
                    "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4],
                   check=True, capture_output=True)
    print("wrote", mp4)
    gif = os.path.join(HERE, "pelican-bicycle-animated.gif")
    subprocess.run(["ffmpeg", "-y", "-i", mp4,
                    "-vf", "fps=15,scale=560:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse",
                    "-loop", "0", gif], check=True, capture_output=True)
    print("wrote", gif)
    shutil.rmtree(frames)
    print("cleaned frames/")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "svg"
    if mode == "svg":
        cmd_svg()
    elif mode == "pose":
        cmd_pose(float(sys.argv[2]), sys.argv[3])
    elif mode == "video":
        cmd_video()
    else:
        sys.exit(__doc__)
