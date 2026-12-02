#!/usr/bin/env python3
"""
Pelícano en bicicleta — generador de SVG animado (SMIL nativo).

Geometría paramétrica de la bicicleta + cinemática inversa de 2 eslabones
precomputada para que las patas sigan exactamente los pedales, volcada
como listas `values` de animateTransform.

Salidas:
  pelican-bicycle.svg        (animado, SMIL)
  pelican-bicycle-static.svg (pose fija en CRANK_ANGLE_STATIC)
"""
import math

# ---------------------------------------------------------------- constantes
W, H = 960, 600

R_WHEEL = 78.0                       # radio de rueda
REAR_HUB = (322.0, 440.0)            # buje trasero
FRONT_HUB = (614.0, 440.0)           # buje delantero
GROUND = REAR_HUB[1] + R_WHEEL       # 518 — línea de contacto

BB = (452.0, 454.0)                  # eje pedalier (bottom bracket)
CRANK = 32.0                         # longitud de biela
CHAINRING_R = 17.0                   # plato
COG_R = 9.0                          # piñón

SEAT_CLUSTER = (408.0, 330.0)        # unión sillín-tubo asiento
SADDLE = (404.0, 320.0)
HEAD_TUBE_TOP = (572.0, 326.0)
HEAD_TUBE_BOT = (580.0, 356.0)
GRIP = (552.0, 316.0)                # puño del manillar
STEM_TOP = (568.0, 306.0)

HIP = (412.0, 300.0)                 # cadera del pelícano (anclaje IK)
THIGH = 100.0                        # muslo
SHIN = 100.0                         # tibia
FOOT_OFFSET = (-7.0, -11.0)          # tobillo respecto al eje de pedal

T_CRANK = 2.2                        # s por vuelta de biela
T_WHEEL = T_CRANK * COG_R / CHAINRING_R   # la rueda gira más rápido
V_GROUND = 2 * math.pi * R_WHEEL / T_WHEEL  # px/s del suelo hacia la izquierda

N_SAMPLES = 24                       # muestras IK por ciclo (15°)
CRANK_ANGLE_STATIC = 55.0            # pose de la versión estática

# paleta (costa matinal: arena cálida, teal marino, bermellón de barca)
C = {
    "sky_top": "#FBF0DC", "sky_bot": "#FBDDB2",
    "sun": "#FFD28A", "sun_halo": "#FFDFA3",
    "cloud": "#FFFCF5",
    "sea_top": "#9AD1CE", "sea_bot": "#72B5B2", "wave": "#5FA8A4",
    "boat_hull": "#4A5E66", "boat_sail": "#FDF9F0",
    "sand": "#EFDBB6", "sand_edge": "#DCC49A",
    "road": "#E7D2AA", "dash": "#C8A87E", "pebble": "#CBB086",
    "body": "#FDF9F0", "body_shade": "#EFE3CE", "keyline": "#E3D2AF",
    "wing": "#F4E9D6", "wing_line": "#D9C6A4", "wing_far": "#EADFC9",
    "beak": "#F4A83F", "beak_dark": "#C77E22", "pouch": "#F7BE5B",
    "leg": "#ED9040", "leg_far": "#A8611F", "foot_far": "#B45E24",
    "frame": "#C4472C", "frame_dark": "#A03A24",
    "tire": "#423D36", "rim": "#D8CFBE", "spoke": "#B7AE9E", "hub": "#6E675D",
    "metal": "#8C857B",
    "leather": "#8A5A33", "leather_dark": "#6B431F",
    "basket": "#CE9E60", "basket_line": "#A87B41",
    "scarf": "#2E7F7C", "scarf_dark": "#256764",
    "fish": "#4E8E8E",
    "eye": "#3A2E20",
    "shadow": "#000000",
}

F = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")  # número compacto
P = lambda p: f"{F(p[0])} {F(p[1])}"              # punto compacto


def polar(c, r, deg):
    a = math.radians(deg)
    return (c[0] + r * math.cos(a), c[1] + r * math.sin(a))


# ---------------------------------------------------------------- IK 2 eslabones
def ik2(hip, target, l1, l2, bend=-1.0):
    """Devuelve (áng_muslo_abs, áng_tibia_rel, rodilla). bend -1 = rodilla adelante."""
    dx, dy = target[0] - hip[0], target[1] - hip[1]
    d = math.hypot(dx, dy)
    d = min(d, l1 + l2 - 0.01)
    base = math.atan2(dy, dx)
    off = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    t = base + bend * off
    knee = (hip[0] + l1 * math.cos(t), hip[1] + l1 * math.sin(t))
    s = math.atan2(target[1] - knee[1], target[0] - knee[0]) - t
    return t, s, knee


def pedal_pos(deg):
    """Posición del eje de pedal near en mundo (ángulo creciente = horario SVG)."""
    return (BB[0] + CRANK * math.cos(math.radians(deg)),
            BB[1] + CRANK * math.sin(math.radians(deg)))


def ankle_target(deg):
    p = pedal_pos(deg)
    return (p[0] + FOOT_OFFSET[0], p[1] + FOOT_OFFSET[1])


def foot_world_angle(deg):
    """Articulación de tobillo: pie casi horizontal, punta sube al final de la palada."""
    return 1.0 + 5.0 * math.sin(math.radians(deg - 40.0))


def leg_track(phase_deg):
    """Muestras (muslo, tibia, pie) para un ciclo completo con fase dada."""
    thigh_v, shin_v, foot_v = [], [], []
    for i in range(N_SAMPLES):
        deg = phase_deg + 360.0 * i / N_SAMPLES
        tgt = ankle_target(deg)
        t, s, _ = ik2(HIP, tgt, THIGH, SHIN)
        f = math.radians(foot_world_angle(deg)) - t - s
        thigh_v.append(math.degrees(t))
        shin_v.append(math.degrees(s))
        foot_v.append(math.degrees(f))
    return thigh_v, shin_v, foot_v


def values_str(vals):
    return ";".join(f"{v:.1f}" for v in vals + [vals[0]])


# ---------------------------------------------------------------- geometría bici
def chain_path():
    """Cadena como bucle cerrado: tangentes exteriores plato↔piñón + arcos."""
    ax, ay = BB
    bx, by = REAR_HUB
    d = math.hypot(bx - ax, by - ay)
    phi = math.atan2(by - ay, bx - ax)
    beta = math.acos((CHAINRING_R - COG_R) / d)
    # tangentes: phi ± beta (lado superior e inferior)
    ta_top = polar(BB, CHAINRING_R, math.degrees(phi + beta))
    tb_top = polar(REAR_HUB, COG_R, math.degrees(phi + beta))
    ta_bot = polar(BB, CHAINRING_R, math.degrees(phi - beta))
    tb_bot = polar(REAR_HUB, COG_R, math.degrees(phi - beta))
    # arco del plato del punto inferior al superior pasando por el frente (+x)
    a_bot = math.degrees(phi - beta)
    a_top = math.degrees(phi + beta)
    arc_front = f"A {F(CHAINRING_R)} {F(CHAINRING_R)} 0 0 1 {P(ta_top)}"
    # arco del piñón del punto superior al inferior por atrás (−x)
    arc_back = f"A {F(COG_R)} {F(COG_R)} 0 0 1 {P(tb_bot)}"
    return (f"M {P(ta_top)} L {P(tb_top)} {arc_back} "
            f"L {P(ta_bot)} {arc_front} Z")


def fender_arc(hub):
    """Salpicadera: arco sobre la rueda de 190° a −20°."""
    r = R_WHEEL + 9
    p1 = polar(hub, r, 190)
    p2 = polar(hub, r, -20)
    return f"M {P(p1)} A {F(r)} {F(r)} 0 0 1 {P(p2)}"


def tube(a, b, w, color, extra=""):
    return (f'<line x1="{F(a[0])}" y1="{F(a[1])}" x2="{F(b[0])}" y2="{F(b[1])}" '
            f'stroke="{color}" stroke-width="{F(w)}" stroke-linecap="round" {extra}/>')


# ---------------------------------------------------------------- capas
def svg_header():
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" \
width="{W}" height="{H}" role="img" aria-label="Pelícano pedaleando en una bicicleta por un camino costero">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="{C['sky_top']}"/><stop offset="1" stop-color="{C['sky_bot']}"/>
</linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="{C['sea_top']}"/><stop offset="1" stop-color="{C['sea_bot']}"/>
</linearGradient>
<radialGradient id="sunHalo">
<stop offset="0" stop-color="{C['sun_halo']}" stop-opacity="0.75"/>
<stop offset="1" stop-color="{C['sun_halo']}" stop-opacity="0"/>
</radialGradient>
</defs>
'''


def background(anim):
    a_cloud = ""
    if anim:
        a_cloud = f'''
<animateTransform attributeName="transform" type="translate" from="0 0" to="-1150 0" dur="47.9s" repeatCount="indefinite"/>'''
    cloud_shape = ('<path d="M0 46 Q10 28 32 30 Q40 12 64 16 Q88 6 104 22 Q128 16 138 34 '
                   'Q158 36 154 48 Q150 58 132 56 Q120 66 100 62 Q80 72 60 64 Q40 72 24 62 '
                   'Q4 62 0 46 Z" fill="{cloud}"/>').replace("{cloud}", C["cloud"])
    waves, sea_anim = "", ""
    if anim:
        sea_anim = f'''
<animateTransform attributeName="transform" type="translate" values="0 0;-14 1.5;0 0" dur="4.6s" repeatCount="indefinite"/>'''
    def wline(y, op):
        d = f"M-20 {y} " + " ".join(f"Q{x+30} {y-6} {x+60} {y}" for x in range(-60, 1000, 60))
        return (f'<path d="{d}" stroke="{C["wave"]}" stroke-width="2.4" fill="none" '
                f'stroke-linecap="round" opacity="{op}"/>')
    waves = wline(418, 0.55) + wline(441, 0.45) + wline(460, 0.35)

    boat_anim = ('<animateTransform attributeName="transform" type="translate" '
                 'from="0 0" to="-1080 0" dur="58s" repeatCount="indefinite"/>') if anim else ""
    bird_anim = ('<animateTransform attributeName="transform" type="translate" '
                 'from="0 0" to="-1250 0" dur="84s" repeatCount="indefinite"/>') if anim else ""

    return f'''
<!-- ===== fondo costero ===== -->
<rect width="{W}" height="470" fill="url(#sky)"/>
<circle cx="786" cy="98" r="86" fill="url(#sunHalo)"/>
<circle cx="786" cy="98" r="40" fill="{C['sun']}"/>
<g>{a_cloud}
  <g transform="translate(120 68) scale(0.9)">{cloud_shape}</g>
  <g transform="translate(1150 68) scale(0.9)">{cloud_shape}</g>
  <g transform="translate(520 128) scale(0.62)" opacity="0.9">{cloud_shape}</g>
  <g transform="translate(1670 128) scale(0.62)" opacity="0.9">{cloud_shape}</g>
  <g transform="translate(668 196) scale(0.45)" opacity="0.8">{cloud_shape}</g>
  <g transform="translate(1818 196) scale(0.45)" opacity="0.8">{cloud_shape}</g>
</g>
<g>{bird_anim}
  <g stroke="{C['sea_bot']}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="0.8">
    <path d="M180 128 q7 -7 14 0 q7 -7 14 0"/>
    <path d="M236 152 q6 -6 12 0 q6 -6 12 0"/>
    <path d="M142 172 q5 -5 10 0 q5 -5 10 0"/>
    <path d="M742 138 q7 -7 14 0 q7 -7 14 0"/>
    <path d="M708 158 q5 -5 10 0 q5 -5 10 0"/>
    <path d="M1992 138 q7 -7 14 0 q7 -7 14 0"/>
    <path d="M1958 158 q5 -5 10 0 q5 -5 10 0"/>
    <path d="M1430 128 q7 -7 14 0 q7 -7 14 0"/>
    <path d="M1486 152 q6 -6 12 0 q6 -6 12 0"/>
    <path d="M1392 172 q5 -5 10 0 q5 -5 10 0"/>
  </g>
</g>
<rect x="0" y="395" width="{W}" height="75" fill="url(#sea)"/>
<g>{sea_anim}
  {waves}
</g>
<g>{boat_anim}
  <g transform="translate(880 398)">
    <path d="M-14 6 L14 6 L9 12 L-9 12 Z" fill="{C['boat_hull']}"/>
    <path d="M0 6 L0 -12 L10 4 Z" fill="{C['boat_sail']}"/>
    <path d="M-1 6 L-1 -9 L-9 4 Z" fill="{C['boat_sail']}" opacity="0.85"/>
  </g>
</g>
<!-- ===== camino de arena ===== -->
<path d="M0 470 Q120 464 240 470 T480 470 T720 470 T960 470 L960 600 L0 600 Z" fill="{C['sand']}"/>
<path d="M0 470 Q120 464 240 470 T480 470 T720 470 T960 470" fill="none" stroke="{C['sand_edge']}" stroke-width="3"/>
<rect x="0" y="503" width="{W}" height="2.6" fill="{C['sand_edge']}" opacity="0.55"/>
'''


def road_marks(anim):
    """Filas de marcas viales con paralaje; v coincide en el plano de contacto."""
    rows = []
    specs = [
        # (y, alto, ancho, separación, factor de velocidad, color, opacidad)
        (498, 4.0, 18, 96,  0.62, C["pebble"], 0.5),
        (502.5, 5.0, 26, 118, 0.8, C["dash"], 0.55),
        (542, 7.5, 42, 126, 1.0, C["dash"], 0.95),
        (575, 5.5, 14, 168, 1.14, C["pebble"], 0.6),
    ]
    for (y, hh, ww, gap, k, col, op) in specs:
        dur = gap / (V_GROUND * k)
        marks = ""
        x = -gap
        while x < W + gap:
            marks += (f'<rect x="{F(x)}" y="{F(y)}" width="{F(ww)}" height="{F(hh)}" '
                      f'rx="{F(hh/2)}" fill="{col}" opacity="{op}"/>')
            x += gap
        an = (f'<animateTransform attributeName="transform" type="translate" '
              f'from="0 0" to="-{gap} 0" dur="{dur:.4f}s" repeatCount="indefinite"/>') if anim else ""
        rows.append(f'<g>{an}{marks}</g>')
    an = ""
    return "\n".join(rows)


def speed_fx(anim):
    if not anim:
        return ""
    streaks = ""
    for i, (x, y, ln, dur, beg) in enumerate((
            (150, 296, 74, 0.62, 0.0), (108, 366, 56, 0.5, 0.18), (176, 448, 88, 0.74, 0.36))):
        streaks += f'''
<g>
  <animateTransform attributeName="transform" type="translate" from="0 0" to="-170 0" dur="{dur}s" begin="{beg}s" repeatCount="indefinite"/>
  <line x1="{x}" y1="{y}" x2="{x+ln}" y2="{y}" stroke="#FFF7E6" stroke-width="5" stroke-linecap="round">
    <animate attributeName="opacity" values="0;0.32;0" dur="{dur}s" begin="{beg}s" repeatCount="indefinite"/>
  </line>
</g>'''
    puffs = ""
    for i, (dur, beg) in enumerate(((0.6, 0.0), (0.78, 0.22), (0.5, 0.4))):
        puffs += f'''
<g>
  <animateTransform attributeName="transform" type="translate" from="0 0" to="-84 -22" dur="{dur}s" begin="{beg}s" repeatCount="indefinite"/>
  <circle cx="243" cy="512" r="5" fill="{C['dash']}">
    <animate attributeName="r" values="3.5;9" dur="{dur}s" begin="{beg}s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.4;0" dur="{dur}s" begin="{beg}s" repeatCount="indefinite"/>
  </circle>
</g>'''
    return f'''
<!-- líneas de velocidad y polvo -->
{streaks}
{puffs}'''


def shadow(anim):
    an = ('<animateTransform attributeName="transform" type="scale" '
          'values="1 1;1.035 1;1 1" dur="1.1s" repeatCount="indefinite"/>') if anim else ""
    return f'''
<g transform="translate(470 524)">
  <g>{an}<ellipse rx="212" ry="14" fill="{C['shadow']}" opacity="0.17"/></g>
</g>
<ellipse cx="{F(REAR_HUB[0])}" cy="520" rx="32" ry="5.5" fill="{C['shadow']}" opacity="0.14"/>
<ellipse cx="{F(FRONT_HUB[0])}" cy="520" rx="32" ry="5.5" fill="{C['shadow']}" opacity="0.14"/>'''


def wheel(hub, anim, phase=0):
    cx, cy = hub
    spokes = ""
    for i in range(12):
        a = phase + i * 30.0
        p1 = polar((0, 0), 13, a)
        p2 = polar((0, 0), 63, a)
        spokes += f'<line x1="{F(p1[0])}" y1="{F(p1[1])}" x2="{F(p2[0])}" y2="{F(p2[1])}"/>'
    rot = (f'<animateTransform attributeName="transform" type="rotate" '
           f'from="0" to="360" dur="{T_WHEEL:.4f}s" repeatCount="indefinite"/>') if anim else ""
    return f'''
<g transform="translate({F(cx)} {F(cy)})">
  <circle r="{F(R_WHEEL)}" fill="none" stroke="{C['tire']}" stroke-width="11"/>
  <circle r="{F(R_WHEEL - 8)}" fill="none" stroke="{C['rim']}" stroke-width="5"/>
  <g stroke="{C['spoke']}" stroke-width="2.4">{rot}{spokes}</g>
  <rect x="-1.8" y="-46" width="3.6" height="7" rx="1.5" fill="{C['hub']}"/>
  <circle r="9" fill="{C['hub']}"/>
  <circle r="4" fill="{C['tire']}"/>
</g>'''


def crank_assembly(anim, near):
    """Biela + pedal. El pedal contrarrota para mantenerse horizontal."""
    dirx = "" if near else "-"
    if anim:
        rot = ('<animateTransform attributeName="transform" type="rotate" '
               f'from="0" to="360" dur="{T_CRANK}s" repeatCount="indefinite"/>')
        counter = ('<animateTransform attributeName="transform" type="rotate" '
                   f'from="0" to="-360" dur="{T_CRANK}s" repeatCount="indefinite"/>')
        wrap_tf = f"translate({F(BB[0])} {F(BB[1])})"
        pedal_tf = f"translate({dirx}{F(CRANK)} 0)"
    else:
        rot = counter = ""
        wrap_tf = f"translate({F(BB[0])} {F(BB[1])}) rotate({CRANK_ANGLE_STATIC})"
        pedal_tf = f"translate({dirx}{F(CRANK)} 0) rotate(-{CRANK_ANGLE_STATIC})"
    arm_c = C["frame_dark"] if near else C["metal"]
    arm = (f'<line x1="0" y1="0" x2="{dirx}{F(CRANK)}" y2="0" stroke="{arm_c}" '
           f'stroke-width="{7 if near else 6.5}" stroke-linecap="round"/>')
    bolt = f'<circle r="4.2" fill="{C["tire"]}"/>' if near else ""
    return f'''
<g transform="{wrap_tf}">
  <g>{rot}{arm}{bolt}
    <g transform="{pedal_tf}">
      <g>{counter}
        <rect x="-{'13' if near else '11.5'}" y="-{'3.8' if near else '3.6'}" width="{'26' if near else '23'}" height="{'7.6' if near else '7.2'}" rx="3.4" fill="{arm_c}"/>
      </g>
    </g>
  </g>
</g>'''


def far_side(anim):
    """Biela, pedal y pata del lado lejano (detrás del cuadro)."""
    leg = leg_group(anim, phase=180.0, dark=True)
    return f"{crank_assembly(anim, near=False)}\n{leg}"


def leg_group(anim, phase, dark):
    """Pata jerárquica: muslo (cadera) → tibia (rodilla) → pie (tobillo), IK precomputada.

    Cada articulación es <g translate(junta)><g rotate>…</g></g>: la animación
    vive en el <g> interno sin transform estático (additive=replace no lo pisa).
    """
    tv, sv, fv = leg_track(phase)
    if anim:
        a_thigh = (f'<animateTransform attributeName="transform" type="rotate" '
                   f'values="{values_str(tv)}" dur="{T_CRANK}s" repeatCount="indefinite"/>')
        a_shin = (f'<animateTransform attributeName="transform" type="rotate" '
                  f'values="{values_str(sv)}" dur="{T_CRANK}s" repeatCount="indefinite"/>')
        a_foot = (f'<animateTransform attributeName="transform" type="rotate" '
                  f'values="{values_str(fv)}" dur="{T_CRANK}s" repeatCount="indefinite"/>')
        open_thigh, open_shin, open_foot = f"<g>{a_thigh}", f"<g>{a_shin}", f"<g>{a_foot}"
    else:
        deg = CRANK_ANGLE_STATIC + phase
        t, s, _ = ik2(HIP, ankle_target(deg), THIGH, SHIN)
        f = math.radians(foot_world_angle(deg)) - t - s
        open_thigh = f'<g transform="rotate({math.degrees(t):.1f})">'
        open_shin = f'<g transform="rotate({math.degrees(s):.1f})">'
        open_foot = f'<g transform="rotate({math.degrees(f):.1f})">'
    leg_c = C["leg_far"] if dark else C["leg"]
    thigh = (f'<path d="M-9 -9 C 14 -12 52 -9 92 -4 C 98 -2 98 4 92 5 C 52 9 14 11 -9 9 '
             f'C -14 4 -14 -4 -9 -9 Z" fill="{leg_c}"/>')
    shin = (f'<path d="M-4 -5.5 L92 -2.5 C 97 -1.5 97 4.5 92 5.5 L-4 6.5 C -8 4 -8 -3 -4 -5.5 Z" fill="{leg_c}"/>'
            f'<circle cx="0" cy="0" r="4.8" fill="{leg_c}"/>')
    foot = foot_shape(leg_c)
    # jerarquía: cadera > muslo > rodilla > tibia > tobillo > pie (por niveles)
    foot_rot = f"{open_foot}{foot}</g>"
    ankle = f'<g transform="translate({F(SHIN)} 0)">{foot_rot}</g>'
    shin_rot = f"{open_shin}{shin}{ankle}</g>"
    knee = f'<g transform="translate({F(THIGH)} 0)">{shin_rot}</g>'
    thigh_rot = f"{open_thigh}{thigh}{knee}</g>"
    return f'\n<g transform="translate({F(HIP[0])} {F(HIP[1])})">{thigh_rot}</g>'


def foot_shape(col):
    """Pie palmeado apuntando a +x desde el tobillo (deja ver el pedal bajo él)."""
    return f'''<g fill="{col}">
  <path d="M-5 -2.6 C 5 -4.8 16 -4.2 24 -1.2 C 26.6 -0.4 26.6 2.4 24 3
           C 16 5.4 5 5.8 -5 4.2 C -7.6 2.6 -7.6 -1 -5 -2.6 Z"/>
  <path d="M24 -1.2 L31 -3.2 L27.6 1.4 Z"/>
  <path d="M22.6 3.4 L29.4 4.8 L24.6 6.4 Z" opacity="0.85"/>
</g>'''


def frame(anim):
    chain = chain_path()
    dash_period = 7.0
    chain_speed = 2 * math.pi * CHAINRING_R / T_CRANK
    chain_anim = (f'<animate attributeName="stroke-dashoffset" from="0" to="-{dash_period}" '
                  f'dur="{dash_period / chain_speed:.4f}s" repeatCount="indefinite"/>') if anim else ""
    bar = (f'<path d="M{F(STEM_TOP[0])} {F(STEM_TOP[1])} C {F(STEM_TOP[0]-4)} {F(STEM_TOP[1]-4)}, '
           f'{F(GRIP[0]+14)} {F(GRIP[1]-12)}, {F(GRIP[0])} {F(GRIP[1])}" fill="none" '
           f'stroke="{C["leather_dark"]}" stroke-width="7" stroke-linecap="round"/>')
    return f'''
<!-- ===== cuadro ===== -->
<g stroke="{C["frame"]}" stroke-linecap="round" fill="none">
  {tube(BB, SEAT_CLUSTER, 9, C["frame"])}
  {tube(HEAD_TUBE_BOT, BB, 9.5, C["frame"])}
  {tube(SEAT_CLUSTER, HEAD_TUBE_TOP, 8.5, C["frame"])}
  {tube(REAR_HUB, SEAT_CLUSTER, 6.5, C["frame"])}
  {tube(REAR_HUB, BB, 7, C["frame"])}
  {tube(HEAD_TUBE_BOT, FRONT_HUB, 7.5, C["frame"])}
</g>
<line x1="{F(HEAD_TUBE_TOP[0])}" y1="{F(HEAD_TUBE_TOP[1])}" x2="{F(HEAD_TUBE_BOT[0])}" y2="{F(HEAD_TUBE_BOT[1])}" stroke="{C["frame_dark"]}" stroke-width="11" stroke-linecap="round"/>
<path d="{fender_arc(REAR_HUB)}" fill="none" stroke="{C["rim"]}" stroke-width="9" stroke-linecap="round"/>
<path d="{fender_arc(FRONT_HUB)}" fill="none" stroke="{C["rim"]}" stroke-width="9" stroke-linecap="round"/>
<!-- transmisión -->
<path d="{chain}" fill="none" stroke="{C["metal"]}" stroke-width="3.6" stroke-dasharray="4 3">{chain_anim}</path>
<circle cx="{F(REAR_HUB[0])}" cy="{F(REAR_HUB[1])}" r="{F(COG_R)}" fill="{C["metal"]}"/>
<circle cx="{F(BB[0])}" cy="{F(BB[1])}" r="{F(CHAINRING_R)}" fill="{C["metal"]}"/>
<circle cx="{F(BB[0])}" cy="{F(BB[1])}" r="5" fill="{C["tire"]}"/>
<!-- sillín y manillar -->
<line x1="{F(SEAT_CLUSTER[0])}" y1="{F(SEAT_CLUSTER[1])}" x2="{F(SADDLE[0])}" y2="{F(SADDLE[1] + 4)}" stroke="{C["frame_dark"]}" stroke-width="6" stroke-linecap="round"/>
<path d="M366 324 C 375 314 424 312 434 320 C 430 331 376 333 366 324 Z" fill="{C["leather"]}"/>
<path d="M366 324 C 375 314 424 312 434 320 C 426 324 382 326 366 324 Z" fill="{C["leather_dark"]}" opacity="0.5"/>
<line x1="{F(HEAD_TUBE_TOP[0])}" y1="{F(HEAD_TUBE_TOP[1])}" x2="{F(STEM_TOP[0])}" y2="{F(STEM_TOP[1])}" stroke="{C["frame_dark"]}" stroke-width="7" stroke-linecap="round"/>
{bar}
<circle cx="{F(GRIP[0])}" cy="{F(GRIP[1])}" r="5.4" fill="{C["leather_dark"]}"/>
<circle cx="{F(STEM_TOP[0]+6)}" cy="{F(STEM_TOP[1]+6)}" r="4.6" fill="#D9A94A" stroke="#B08430" stroke-width="1.4"/>
<!-- puño lejano -->
<circle cx="{F(GRIP[0]+8)}" cy="{F(GRIP[1]-2)}" r="4.6" fill="{C["leather_dark"]}" opacity="0.85"/>
<!-- cesta de mimbre con pez -->
<g transform="translate(588 300)">
  <path d="M0 2 L6 26 L40 26 L46 2 Z" fill="{C["basket"]}"/>
  <path d="M2 9 L44 9 M4.5 17 L41.5 17 M7 24 L38.5 24" stroke="{C["basket_line"]}" stroke-width="2"/>
  <path d="M12 3 L15 25 M23 3 L23 25 M34 3 L31 25" stroke="{C["basket_line"]}" stroke-width="2"/>
  <path d="M-2 0 L48 0 L46 5 L0 5 Z" fill="{C["basket_line"]}"/>
  <path d="M30 -2 C 34 -14 44 -16 48 -10 C 42 -10 38 -6 36 0 Z" fill="{C["fish"]}"/>
  <circle cx="42.5" cy="-11.5" r="1.2" fill="{C["eye"]}"/>
</g>'''


def pelican(anim):
    bob = ('<animateTransform attributeName="transform" type="translate" '
           'values="0 0;0 2.6;0 0;0 2.6;0 0" keyTimes="0;0.25;0.5;0.75;1" '
           'calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1;0.4 0 0.6 1;0.4 0 0.6 1" '
           f'dur="{T_CRANK / 2}s" repeatCount="indefinite"/>') if anim else ""
    head_nod = ('<animateTransform attributeName="transform" type="rotate" '
                'values="-1.1;1.1;-1.1" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1" '
                f'dur="{T_CRANK / 2}s" repeatCount="indefinite"/>') if anim else ""
    scarf_an = ""
    if anim:
        k1 = "M484 244 C 468 244 454 238 440 230 C 448 238 442 246 432 248 C 444 250 454 256 458 266 C 464 256 474 248 484 244 Z"
        k2 = "M484 244 C 468 240 452 244 436 242 C 446 248 442 256 430 254 C 442 260 454 260 458 270 C 466 256 474 248 484 244 Z"
        k3 = "M484 244 C 468 248 456 250 444 256 C 452 252 448 260 436 262 C 448 256 458 252 460 262 C 464 254 474 246 484 244 Z"
        scarf_an = (f'<animate attributeName="d" values="{k1};{k2};{k3};{k1}" '
                    f'dur="{T_CRANK * 0.62:.2f}s" repeatCount="indefinite"/>')

    return f'''
<!-- ===== pelícano ===== -->
<g>{bob}
  <!-- cuerpo -->
  <path d="M290 264 C 300 236 332 219 374 217 C 404 216 434 221 454 232
           C 464 238 474 250 480 264 C 488 278 490 292 482 302
           C 472 310 450 316 424 316 C 388 318 344 312 322 302
           C 303 294 290 282 290 264 Z" fill="{C["body"]}" stroke="{C["keyline"]}" stroke-width="2.5"/>
  <!-- cola (solapada sobre el cuerpo, tono plumaje inferior) -->
  <path d="M312 272 L258 242 L278 256 L250 256 L274 266 L252 280 L310 278 Z" fill="{C["body_shade"]}"/>
  <path d="M322 302 C 344 311 388 316 424 314 C 450 314 472 308 482 301
           C 476 308 456 315 428 317 C 390 319 346 312 322 302 Z" fill="{C["body_shade"]}"/>
  <!-- ala lejana -->
  <path d="M446 250 C 486 254 522 272 552 302 C 556 308 554 312 546 311
           C 508 306 468 290 446 268 Z" fill="{C["wing_far"]}"/>
  <!-- cuello -->
  <path d="M446 236 C 458 216 464 196 484 178 L 508 190 C 494 210 490 236 480 262 Z" fill="{C["body"]}" stroke="{C["keyline"]}" stroke-width="2.5"/>
  <path d="M446 236 C 456 222 462 204 478 186 C 470 204 464 222 458 240 Z" fill="{C["body_shade"]}" opacity="0.6"/>
  <!-- bufanda -->
  <path d="M484 244 C 468 244 454 238 440 230 C 448 238 442 246 432 248 C 444 250 454 256 458 266 C 464 256 474 248 484 244 Z" fill="{C["scarf"]}">{scarf_an}</path>
  <circle cx="482" cy="246" r="7.5" fill="{C["scarf"]}"/>
  <path d="M478 242 C 474 236 478 230 484 228 C 490 230 492 236 490 242 Z" fill="{C["scarf_dark"]}"/>
  <!-- cabeza + pico -->
  <g transform="translate(500 196)"><g>{head_nod}
    <circle cx="16" cy="-24" r="24" fill="{C["body"]}" stroke="{C["keyline"]}" stroke-width="2.5"/>
    <path d="M-4 -42 C -12 -46 -20 -46 -26 -42 C -18 -44 -10 -42 -4 -38 Z" fill="{C["body_shade"]}"/>
    <path d="M-2 -36 C -10 -40 -18 -40 -24 -36 C -17 -37 -9 -35 -2 -32 Z" fill="{C["body_shade"]}"/>
    <!-- pico superior -->
    <path d="M34 -34 C 70 -40 108 -36 142 -24 C 146 -22.5 146 -19.5 142 -19
             C 106 -26 68 -28 36 -24 C 31 -27 30 -31 34 -34 Z" fill="{C["beak"]}"/>
    <path d="M142 -24 C 146 -22.5 146 -19.5 142 -19 C 145 -21 145 -23 142 -24 Z" fill="{C["beak_dark"]}"/>
    <path d="M40 -30.5 C 74 -34 108 -31 136 -22.5" stroke="{C["beak_dark"]}" stroke-width="1.6" fill="none" opacity="0.6"/>
    <!-- bolsa gular -->
    <path d="M28 -28 C 34 4 84 20 128 2 C 140 -2 146 -8 148 -18
             C 112 -8 70 -10 32 -22 Z" fill="{C["pouch"]}"/>
    <path d="M52 -16 C 66 0 92 8 118 -2" stroke="{C["beak_dark"]}" stroke-width="1.5" fill="none" opacity="0.45"/>
    <!-- ojo -->
    <circle cx="25" cy="-33" r="4.4" fill="{C["eye"]}"/>
    <circle cx="23.6" cy="-34.4" r="1.5" fill="#FFFFFF"/>
  </g></g>
  <!-- parche de unión cuello-cabeza (tapa la costura del keyline) -->
  <circle cx="494" cy="184" r="13" fill="{C["body"]}"/>
  <!-- ala cercana hacia el manillar -->
  <path d="M424 240 C 468 240 514 260 548 298 C 555 306 553 314 543 313
           C 496 310 448 288 424 264 C 417 254 415 246 424 240 Z" fill="{C["wing"]}"/>
  <path d="M432 252 C 470 258 512 278 542 304 M436 262 C 470 268 506 284 534 306" stroke="{C["wing_line"]}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <!-- dedos de ala envolviendo el puño -->
  <path d="M544 296 C 556 290 566 296 563 306 C 560 314 548 316 541 310 Z" fill="{C["wing"]}"/>
</g>'''


def near_side(anim):
    leg = leg_group(anim, phase=0.0, dark=False)
    return f'''
{leg}
<!-- biela y pedal cercanos (el pie descansa sobre el pedal) -->
{crank_assembly(anim, near=True)}'''


def belly_scallop():
    """Plumas del vientre solapando la raíz del muslo cercero."""
    return f'''<path d="M390 300 C 404 314 430 321 454 317 C 440 324 408 324 390 312 Z" fill="{C["body"]}"/>
<path d="M396 306 C 410 317 432 322 452 319" stroke="{C["body_shade"]}" stroke-width="1.6" fill="none" opacity="0.8"/>'''


def build(anim):
    parts = [svg_header(), background(anim), road_marks(anim), speed_fx(anim),
             shadow(anim),
             wheel(REAR_HUB, anim, phase=15), wheel(FRONT_HUB, anim, phase=40),
             far_side(anim), frame(anim), pelican(anim), near_side(anim),
             belly_scallop(),
             "</svg>\n"]
    return "\n".join(parts)


if __name__ == "__main__":
    import io, os
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with io.open(os.path.join(root, "pelican-bicycle.svg"), "w", encoding="utf-8") as f:
        f.write(build(True))
    with io.open(os.path.join(root, "pelican-bicycle-static.svg"), "w", encoding="utf-8") as f:
        f.write(build(False))
    # informe de IK
    tv, sv, _ = leg_track(0.0)
    print(f"T_crank={T_CRANK}s  T_wheel={T_WHEEL:.4f}s  v_ground={V_GROUND:.1f}px/s")
    print(f"muslo: min {min(tv):.1f}°  max {max(tv):.1f}°")
    print(f"tibia rel: min {min(sv):.1f}°  max {max(sv):.1f}°")
    for deg in (0, 90, 180, 270):
        p = pedal_pos(deg)
        t, s, k = ik2(HIP, ankle_target(deg), THIGH, SHIN)
        print(f"  pedal {deg:3d}° en ({p[0]:.1f},{p[1]:.1f})  rodilla ({k[0]:.1f},{k[1]:.1f})  muslo {math.degrees(t):6.1f}°  tibia {math.degrees(s):6.1f}°")
