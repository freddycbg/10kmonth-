"""Reemplaza la voz de la primera frase del vídeo de campaña ("hubieron" -> "hubo") sin tocar la imagen.

Parte del vídeo final ya mezclado (v4) y rehace el audio de los primeros SEG segundos:
  fondo  = música (Cocktail.mp3) reconstruida desde el archivo original con la ganancia y el retardo medidos sobre
           la v4, más los golpes de transición tomados de la propia v4 (lo que queda al quitar voz y música);
  voz    = frase nueva grabada aparte, alineada a los labios y procesada para sonar como el micrófono del vídeo
           (ecualización por bandas contra la voz original, agudos recuperados por encima de 7.5 kHz, misma dinámica
           y el ambiente de fondo del lugar donde se grabó).
Después del tramo, el audio es el de la v4 sin cambios (unión con fundido cruzado de 30 ms).

Uso: /opt/whisper-venv/bin/python scripts/reemplazar_frase.py
Entradas en input/campana/: v4_final.mp4, video_campana.mov, frase_nueva.m4a; música en input/aimee_esposa/musica/.
Salida: out/campana_tres_decisiones_v6.mp4
"""
import subprocess

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

SR = 44100
SEG = 110 / 30  # primer tramo del A-roll: 0.54–4.2067 s del original, 110 fotogramas
N = round(SEG * SR)
IN = "input/campana"
MUSIC = "input/aimee_esposa/musica/cocktail.mp3"
SRC_START = 0.54  # inicio del tramo en el vídeo original


def load(path, ch, ss=None, to=None, af=None):
    cmd = ["ffmpeg", "-v", "error"]
    if ss is not None:
        cmd += ["-ss", str(ss)]
    if to is not None:
        cmd += ["-to", str(to)]
    cmd += ["-i", path]
    if af:
        cmd += ["-af", af]
    cmd += ["-f", "f32le", "-ac", str(ch), "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)


def lagged(x, K):
    cols = []
    for k in range(-K, K + 1):
        y = np.zeros_like(x)
        if k >= 0:
            y[k:] = x[: len(x) - k]
        else:
            y[:k] = x[-k:]
        cols.append(y)
    return np.stack(cols, 1)


def fir(x, h):
    K = (len(h) - 1) // 2
    return np.convolve(x, h)[K : K + len(x)]


def db(x):
    return 20 * np.log10(np.sqrt((x**2).mean()) + 1e-12)


def speech_rms(x, n=2048):
    r = np.array([np.sqrt((x[i : i + n] ** 2).mean()) for i in range(0, len(x) - n, n)])
    return np.sqrt((r[r > 0.1 * r.max()] ** 2).mean())


def ltas(x, nfft=4096):
    hop = nfft // 4
    fr = [x[i : i + nfft] * np.hanning(nfft) for i in range(0, len(x) - nfft, hop)]
    thr = 0.1 * max(np.sqrt((f**2).mean()) for f in fr)
    fr = [f for f in fr if np.sqrt((f**2).mean()) > thr]
    return np.fft.rfftfreq(nfft, 1 / SR), np.mean([np.abs(np.fft.rfft(f)) ** 2 for f in fr], 0)


def band_db(f, P, centers, width=1 / 6):
    return np.array([10 * np.log10(P[(f >= c * 2**-width) & (f < c * 2**width)].sum() + 1e-20) for c in centers])


def apply_curve(x, centers, gains_db):
    F = np.fft.rfftfreq(len(x), 1 / SR)
    curve = np.interp(np.log(np.maximum(F, 1)), np.log(centers), gains_db, left=gains_db[0], right=gains_db[-1])
    return np.fft.irfft(np.fft.rfft(x) * 10 ** (curve / 20), len(x))


def limiter(x, ceil, look=0.003, release=0.04):
    la = int(look * SR)
    env = np.pad(sliding_window_view(np.abs(x), 2 * la + 1).max(1), (la, la), mode="edge")
    g = np.minimum(1, ceil / np.maximum(env, 1e-9))
    rel = np.exp(-1 / (release * SR))
    out = np.empty_like(g)
    cur = 1.0
    for i, v in enumerate(g):
        cur = v if v < cur else cur * rel + (1 - rel) * v
        out[i] = cur
    return x * out


def fades(x, fi=0.01, fo=0.015):
    x = x.copy()
    a, b = int(fi * SR), int(fo * SR)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
    return x


# ---------- 1. medir cómo entraron voz, música y golpes en la v4 ----------
v4 = load(f"{IN}/v4_final.mp4", 2)
# voz vieja tal como la cortó build_corto (fundidos de 12/15 ms)
vo = load(f"{IN}/video_campana.mov", 1, SRC_START, SRC_START + SEG + 0.001,
          "aresample=48000,afade=t=in:d=0.012,afade=t=out:st=3.652:d=0.015")[:N, 0]
vo = np.pad(vo, (0, N - len(vo)))
mus = load(MUSIC, 2)[: N + SR]
ramp = np.clip(np.arange(len(mus)) / (2 / 30 * SR), 0, 1)
mus = mus * ramp[:, None]
KV, KM = 24, 3
SHUT_FROM = 2.12  # antes de esto no hay golpes; el residuo es solo un resto mínimo de la voz vieja
models = []
for ch in (0, 1):
    X = np.concatenate([lagged(vo, KV), lagged(mus[:N, ch], KM)], 1)
    w, *_ = np.linalg.lstsq(X, v4[:N, ch], rcond=None)
    hv, hm = w[: 2 * KV + 1], w[2 * KV + 1 :]
    # golpes de transición: lo que queda de la v4 al quitar voz y música, tal cual (la versión renderizada no
    # coincide muestra a muestra con el .wav, así que se toman directamente de la mezcla)
    res = v4[:N + SR, ch] - np.concatenate([fir(vo, hv), np.zeros(SR)]) - fir(mus[: N + SR, ch], hm)
    gate = np.clip((np.arange(len(res)) / SR - SHUT_FROM) / 0.02, 0, 1)
    models.append((hv, hm, res * gate))
    a = round(0.3 * SR)
    print(f"canal {ch}: resto de voz vieja antes de los golpes {db(res[a:round(2.0 * SR)]):.1f} dB"
          f" | voz {db(fir(vo, hv)[a:round(2.0 * SR)]):.1f} | golpes {db(res[round(2.2 * SR):N]):.1f}")

# ---------- 2. frase nueva alineada a los labios ----------
c1 = load(f"{IN}/frase_nueva.m4a", 1, 0.80, 2.16, "aresample=44100:resampler=soxr")[:, 0]
c2 = load(f"{IN}/frase_nueva.m4a", 1, 2.16, 4.36,
          "aresample=44100:resampler=soxr,rubberband=tempo=1.03:pitchq=quality")[:, 0]
new = np.zeros(N)
p1 = round(0.08 * SR)  # "Cuando" (0.88 s en la grabación) cae en 0.16 s, donde empieza a mover los labios
new[p1 : p1 + len(c1)] += fades(c1)
p2 = round((1.56 - 0.04 / 1.03) * SR)  # "tres" en 1.56 s, como en el original
c2 = c2[: N - p2 - 10]
new[p2 : p2 + len(c2)] += fades(c2)

# ---------- 3. que suene como el micrófono del vídeo ----------
# referencia: toda la voz de Freddy en el A-roll (las 6 frases), no solo la primera
keep = [(0.54, 4.22), (5.15, 7.6), (8.45, 11.86), (13.17, 15.84), (16.84, 22.86), (24.19, 30.3)]
ref = np.concatenate([load(f"{IN}/video_campana.mov", 1, a, b)[:, 0] for a, b in keep])
f, Pr = ltas(ref)
centers = 70 * 2 ** (np.arange(0, 48) / 6)
centers = centers[centers < 16000]
lo = centers < 7200
# 3a. ecualización fina por debajo de 7.2 kHz (la grabación nueva llega hasta 8 kHz)
f, Pn = ltas(new)
g = band_db(f, Pr, centers) - band_db(f, Pn, centers)
g = g - np.median(g[lo])
g_lo = np.convolve(np.pad(g[lo], 2, mode="edge"), np.ones(5) / 5, "valid")
g_lo = np.clip(g_lo, -10, 10)
eq = apply_curve(new, centers[lo], g_lo)
# 3b. dinámica: misma cresta que la voz original
eq *= speech_rms(ref) / speech_rms(eq)
eq = limiter(eq, np.abs(ref).max() * 0.92)
eq *= speech_rms(ref) / speech_rms(eq)
eq = limiter(eq, np.abs(ref).max() * 0.92)
# 3c. agudos (7.5–16 kHz): armónicos generados a partir de la banda 3–7.5 kHz, con la forma espectral del original
F = np.fft.rfftfreq(N, 1 / SR)
band = np.fft.irfft(np.fft.rfft(eq) * ((F > 3000) & (F < 7500)), N)
harm = np.abs(band)  # rectificar dobla la frecuencia: 3–7.5 kHz -> 6–15 kHz
harm = np.fft.irfft(np.fft.rfft(harm) * np.clip((F - 7300) / 400, 0, 1) * (F < 16500), N)
f, Pe = ltas(eq)
f, Ph = ltas(harm)
hi = (centers >= 7600) & (centers < 15500)
gh = band_db(f, Pr, centers[hi]) - band_db(f, Ph, centers[hi])
hf = apply_curve(harm, centers[hi], np.convolve(np.pad(gh, 2, mode="edge"), np.ones(5) / 5, "valid"))
# misma relación agudos/medios que el original
mid = (centers > 1000) & (centers < 4000)
f, Pe = ltas(eq)
f, Ph2 = ltas(hf)
target = (band_db(f, Pr, centers[hi]).mean() - band_db(f, Pr, centers[mid]).mean())
now = (band_db(f, Ph2, centers[hi]).mean() - band_db(f, Pe, centers[mid]).mean())
voice = eq + hf * 10 ** ((target - now) / 20)
# 3d. volumen tramo a tramo como la voz original (ventanas de 0.4 s): la nota de voz sube y baja distinto
def env(x, win=0.4, hop=0.02):
    w, h = round(win * SR), round(hop * SR)
    t = np.arange(0, len(x), h)
    return t, np.array([np.sqrt((x[max(0, i - w // 2) : i + w // 2] ** 2).mean()) + 1e-9 for i in t])
t, eo = env(vo)
_, en = env(voice)
speech = (eo > 0.1 * eo.max()) & (en > 0.1 * en.max())
gdb = np.where(speech, np.clip(20 * np.log10(eo / en), -8, 8), np.nan)
gdb = np.interp(np.arange(len(t)), np.flatnonzero(~np.isnan(gdb)), gdb[~np.isnan(gdb)])
gdb = np.convolve(np.pad(gdb, 5, mode="edge"), np.ones(11) / 11, "valid")  # suavizado ~0.2 s
voice = voice * 10 ** (np.interp(np.arange(N), t, gdb) / 20)
voice = limiter(voice, np.abs(ref).max() * 0.92)
print("ajuste de volumen por tramos (dB):", " ".join(f"{a / SR:.1f}:{b:+.1f}" for a, b in zip(t[::25], gdb[::25])))
# 3e. segunda pasada de ecualización (el ajuste por tramos cambia el peso de cada sílaba en el promedio)
f, Pv = ltas(voice)
g2 = band_db(f, Pr, centers) - band_db(f, Pv, centers)
g2 = g2 - np.median(g2[lo])
g2 = np.clip(np.convolve(np.pad(g2[lo], 2, mode="edge"), np.ones(5) / 5, "valid"), -5, 5)
before = speech_rms(voice)
voice = apply_curve(voice, np.append(centers[lo], 20000), np.append(g2, 0.0))
voice = limiter(voice * before / speech_rms(voice), np.abs(ref).max() * 0.92)
# 3f. ambiente del lugar: el ruido de fondo del original (antes de "Cuando") en bucle bajo la voz
amb = load(f"{IN}/video_campana.mov", 1, 0.0, 0.66)[:, 0]
xf = int(0.08 * SR)
loop = amb.copy()
while len(loop) < N:
    a = loop[-xf:] * np.linspace(1, 0, xf) + amb[:xf] * np.linspace(0, 1, xf)
    loop = np.concatenate([loop[:-xf], a, amb[xf:]])
voice = voice + loop[:N]

f, Pv = ltas(voice)
cmp_c = [125, 250, 500, 1000, 2000, 4000, 6000, 8000, 10000, 12000]
d = band_db(f, Pv, np.array(cmp_c), 1 / 3) - band_db(f, Pr, np.array(cmp_c), 1 / 3)
d -= np.median(d)
print("diferencia con la voz original (dB):", " ".join(f"{c}:{x:+.1f}" for c, x in zip(cmp_c, d)))

# ---------- 4. mezcla: fondo reconstruido + voz nueva; después, la v4 intacta ----------
out = v4.copy()
XF = int(0.03 * SR)
for ch, (hv, hm, shots) in enumerate(models):
    L = N + XF
    mix = fir(np.pad(voice, (0, XF)), hv) + fir(mus[:L, ch], hm) + shots[:L]
    # después de SEG el fondo reconstruido sigue igual que en la v4: fundido cruzado sin salto
    w = np.ones(L)
    w[N - XF // 2 : N + XF // 2] = np.linspace(1, 0, XF)[: len(w[N - XF // 2 : N + XF // 2])]
    w[N + XF // 2 :] = 0
    out[:L, ch] = mix * w + v4[:L, ch] * (1 - w)
    print(f"canal {ch}: salto en la unión {abs(mix[N] - v4[N, ch]):.4f}")
print("pico antes del limitador", round(np.abs(out).max(), 3))
L = N + XF
peak = np.abs(out[:L]).max(1)
out[:L] *= (limiter(peak, 0.97) / np.maximum(peak, 1e-9))[:, None]  # mismo recorte en ambos canales
print("pico", round(np.abs(out).max(), 3))
out = np.clip(out, -1, 1).astype(np.float32)
out.tofile("/tmp/mix_v6.f32")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "/tmp/mix_v6.f32",
                "-i", f"{IN}/v4_final.mp4", "-map", "1:v", "-map", "0:a", "-c:v", "copy", "-c:a", "aac", "-b:a",
                "256k", "-shortest", "-movflags", "+faststart", "out/campana_tres_decisiones_v6.mp4"], check=True)
print("ok out/campana_tres_decisiones_v6.mp4")
