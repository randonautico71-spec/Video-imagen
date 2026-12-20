# Pantalla del móvil del plano 13 (fotograma a fotograma, 540×1170): chat genérico sin marca ni @.
# Escribe el mensaje, se pulsa enviar en ENVIO, sube la burbuja, ✓ → ✓✓ azul, «Enviado ✓✓» y emojis ✉️ 📩 ❤️ que suben.
import sys, os, math
from PIL import Image, ImageDraw, ImageFont
AQUI = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(AQUI, 'ui'), exist_ok=True)
N = 210; ENVIO = 96; W, H = 540, 1170
F = '/usr/share/fonts/opentype/inter/'
f_tit = ImageFont.truetype(F + 'Inter-SemiBold.otf', 30); f_txt = ImageFont.truetype(F + 'Inter-Regular.otf', 27)
f_peq = ImageFont.truetype(F + 'Inter-Regular.otf', 19); f_env = ImageFont.truetype(F + 'Inter-Bold.otf', 34)
EMO = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 109)
MSG = 'Antes del año, ni una gota de miel en el chupete. Es peligroso para el bebé 🍯🚫'
CACHE = {}


def emoji(ch, tam):
    if (ch, tam) not in CACHE:
        im = Image.new('RGBA', (136, 128), (0, 0, 0, 0)); ImageDraw.Draw(im).text((0, 0), ch, font=EMO, embedded_color=True)
        CACHE[(ch, tam)] = im.crop(im.getbbox()).resize((tam, tam), Image.LANCZOS)
    return CACHE[(ch, tam)]


def texto_con_emojis(img, d, xy, s, font, color):
    x, y = xy
    for ch in s:
        if ord(ch) > 0x2600:
            e = emoji(ch, 30); img.alpha_composite(e, (int(x), int(y + 1))); x += 33
        else:
            d.text((x, y), ch, font=font, fill=color); x += d.textlength(ch, font=font)


def envolver(d, s, font, ancho):
    lineas, actual = [], ''
    for p in s.split(' '):
        prueba = (actual + ' ' + p).strip()
        lon = sum(33 if ord(c) > 0x2600 else d.textlength(c, font=font) for c in prueba)
        if lon > ancho and actual: lineas.append(actual); actual = p
        else: actual = prueba
    if actual: lineas.append(actual)
    return lineas


def burbuja(img, d, x, y, w, lineas, fondo, propio, checks=None):
    h = 22 + 36 * len(lineas) + (22 if propio else 0)
    d.rounded_rectangle((x, y, x + w, y + h), 22, fill=fondo)
    for i, l in enumerate(lineas): texto_con_emojis(img, d, (x + 18, y + 12 + 36 * i), l, f_txt, (20, 25, 30))
    if propio:
        d.text((x + w - 105, y + h - 28), '21:47', font=f_peq, fill=(90, 100, 130))
        if checks: d.text((x + w - 45, y + h - 29), checks[0], font=f_peq, fill=checks[1])
    return h


def ease(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def cuadro(f):
    img = Image.new('RGBA', (W, H), (236, 229, 221, 255)); d = ImageDraw.Draw(img)
    for yy in range(0, H, 60):                                    # fondo de chat con motivo suave
        for xx in range(-30 + (yy // 60 % 2) * 30, W, 60): d.ellipse((xx, yy, xx + 6, yy + 6), fill=(226, 218, 208))
    d.rectangle((0, 0, W, 44), fill=(52, 62, 150)); d.text((24, 10), '21:47', font=f_peq, fill='white')
    d.rectangle((0, 44, W, 140), fill=(72, 84, 190))
    d.ellipse((70, 60, 130, 120), fill=(240, 200, 170)); d.text((88, 70), 'A', font=f_env, fill=(150, 80, 60))
    d.text((150, 66), 'Abuela', font=f_tit, fill='white'); d.text((150, 102), 'en línea', font=f_peq, fill=(215, 220, 255))
    d.polygon([(30, 92), (46, 76), (46, 108)], fill='white')
    y = 170
    y += burbuja(img, d, 24, y, 360, ['¿Qué tal ha dormido hoy?'], (255, 255, 255), False) + 14
    y += burbuja(img, d, 24, y, 380, ['Le he puesto miel en el chupete', 'y se ha calmado enseguida 😊'], (255, 255, 255), False) + 30
    lineas = envolver(d, MSG, f_txt, 380)
    # campo de escritura
    escrito = MSG[:int(len(MSG) * ease((f - 4) / 78))] if f < ENVIO else ''
    d.rounded_rectangle((16, H - 92, W - 100, H - 26), 33, fill='white')
    if escrito:
        ult = envolver(d, escrito, f_txt, 380)[-1]
        texto_con_emojis(img, d, (40, H - 77), ult[-26:], f_txt, (20, 25, 30))
        if f % 16 < 9: d.line((40 + d.textlength(ult[-26:], font=f_txt) + 3, H - 76, 40 + d.textlength(ult[-26:], font=f_txt) + 3, H - 44), fill=(72, 84, 190), width=3)
    else:
        d.text((40, H - 75), 'Mensaje', font=f_txt, fill=(150, 150, 150))
    pulsado = ENVIO - 2 <= f <= ENVIO + 3
    r = 33 if not pulsado else 28
    d.ellipse((W - 84 + 33 - r, H - 92 + 33 - r, W - 84 + 33 + r, H - 92 + 33 + r), fill=(72, 84, 190) if not pulsado else (45, 55, 140))
    d.polygon([(W - 66, H - 72), (W - 28, H - 59), (W - 66, H - 46), (W - 60, H - 59)], fill='white')
    # burbuja enviada: sube desde el campo
    if f >= ENVIO:
        t = ease((f - ENVIO) / 12); yb = int((H - 180) + (y - (H - 180)) * t)
        chk = ('✓', (120, 130, 125)) if f < ENVIO + 20 else ('✓✓', (40, 150, 240))
        burbuja(img, d, W - 24 - 420, yb, 420, lineas, (214, 226, 255), True, chk)
    # «Enviado ✓✓»
    if f >= ENVIO + 28:
        a = ease((f - ENVIO - 28) / 10); ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        od.rounded_rectangle((W // 2 - 140, 620, W // 2 + 140, 690), 35, fill=(72, 84, 190, int(235 * a)))
        od.text((W // 2 - 108, 634), 'Enviado ✓✓', font=f_env, fill=(255, 255, 255, int(255 * a)))
        img.alpha_composite(ov)
    # emojis que suben desde el botón de enviar
    for i, ch in enumerate(('✉️'[0], '📩', '❤️'[0])):
        t0 = ENVIO + 4 + i * 8
        if f >= t0:
            t = (f - t0) / 45.0
            if t <= 1.0:
                tam = int(60 + 30 * math.sin(min(1, t * 3) * math.pi / 2))
                e = emoji(ch, tam).copy(); al = e.getchannel('A').point(lambda v: int(v * (1 - max(0, t - 0.7) / 0.3)))
                e.putalpha(al)
                x = int(W - 90 - i * 120 - 40 * t + 20 * math.sin(t * 6 + i)); yy = int(H - 150 - 520 * ease(t))
                img.alpha_composite(e, (x, yy))
    return img.convert('RGB')


if __name__ == '__main__':
    for f in range(1, N + 1): cuadro(f).save(os.path.join(AQUI, 'ui', f'f{f:04d}.png'))
