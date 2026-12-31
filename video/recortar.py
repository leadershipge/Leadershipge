"""Separa a la persona del fondo, para que las palabras grandes pasen por detrás de la cabeza.
   medir:    recortar.py medir base.mp4 modelo.onnx              → JSON con dónde está la cabeza y qué tan claro es el fondo
   recortar: recortar.py recortar base.mp4 modelo.onnx ini fin alto salida.webm  → la persona sola, con fondo transparente
   Modelo: Robust Video Matting (mobilenetv3). Corre en el procesador, sin tarjeta gráfica y sin mandar la imagen a ninguna parte."""
import json, subprocess, sys
import cv2, numpy as np, onnxruntime as ort

W, H = 1080, 1920
def red(modelo, hilos=2):
    o = ort.SessionOptions(); o.intra_op_num_threads = hilos; o.log_severity_level = 3
    s = ort.InferenceSession(modelo, o, providers=['CPUExecutionProvider'])
    est = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    def paso(img, nuevo=False):
        if nuevo:                                              # otra toma: se olvida de la anterior
            est[:] = [np.zeros((1, 1, 1, 1), np.float32)] * 4
            for _ in range(3): paso(img)
        x = (cv2.resize(img, (360, 640), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32) / 255).transpose(2, 0, 1)[None]
        _, a, *est[:] = s.run(None, {'src': x, 'r1i': est[0], 'r2i': est[1], 'r3i': est[2], 'r4i': est[3], 'downsample_ratio': np.array([.6], np.float32)})
        return a[0, 0]
    return paso
class Tomas:
    """Avisa cuando la imagen cambia de golpe: ahí empieza otra toma."""
    ant = None
    def __call__(self, img):
        p = cv2.resize(img, (54, 96), interpolation=cv2.INTER_AREA).astype(np.float32); n = self.ant is None or float(np.abs(p - self.ant).mean()) > 24; self.ant = p; return n
def cuadros(f, filtros, w, h):
    c = ['ffmpeg', '-v', 'error', '-i', f, '-vf', filtros, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-']
    p = subprocess.Popen(c, stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(w * h * 3)
        if len(b) < w * h * 3: break
        yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    p.wait()

def medir(f, modelo):
    paso, R, toma, C, nuevo = red(modelo, 4), [], Tomas(), [], False
    for q, img in enumerate(cuadros(f, 'scale=360:640', 360, 640)):
        if toma(img):
            nuevo = True
            if q and (not C or q / 30 - C[-1] > .3): C.append(round(q / 30, 3))
        if q % 5: continue
        k = q / 5; a = paso(img, nuevo); nuevo = False; m = a > .5; g = img.mean(2); filas = m.sum(1)
        ys = np.where(filas > 14)[0]
        if not len(ys): R.append(dict(t=k / 6, top=None, luz=float(g[40:220].mean()), var=float(g[40:220].std()))); continue
        top = int(ys[0]); anc = 0; cx = 180.
        for y in range(top, min(640, top + 260)):            # el ancho de la cabeza: crece y luego se estrecha en el cuello
            if filas[y] > anc: anc = int(filas[y]); xs = np.where(m[y])[0]; cx = float(xs.mean())
            elif filas[y] < anc * .86 and y - top > anc * .7: break
        lib = (a[36:max(60, top + 20)] < .2); z = g[36:max(60, top + 20)][lib]
        if z.size < 400: z = g[:60].ravel()
        R.append(dict(t=k / 6, top=top * 3, ancho=anc * 3, cx=cx * 3, luz=float(z.mean()), var=float(z.std()), pecho=float(g[440:540, 60:300].mean())))
    print(json.dumps(dict(med=R, tomas=C)))

def recortar(f, modelo, ini, fin, alto, sal):
    paso = red(modelo, 2); i0, n = round(ini * 30), round((fin - ini) * 30)
    o = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{alto}', '-r', '30', '-i', '-', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', '16', '-b:v', '0', '-deadline', 'realtime', '-cpu-used', '7', '-row-mt', '1', '-g', '15', '-auto-alt-ref', '0', sal], stdin=subprocess.PIPE)
    toma = Tomas()
    for img in cuadros(f, f"select='between(n,{i0},{i0 + n - 1})'", W, H):    # por número de cuadro: si se corre uno solo, se ve un borde doble
        a = cv2.resize(paso(img, toma(img)), (W, H), interpolation=cv2.INTER_CUBIC)[:alto]
        a = np.clip((a - .12) / .8, 0, 1)
        o.stdin.write(np.dstack([img[:alto], (a * 255).astype(np.uint8)]).tobytes())
    o.stdin.close(); sys.exit(o.wait())

if __name__ == '__main__':
    q, a = sys.argv[1], sys.argv[2:]
    medir(*a) if q == 'medir' else recortar(a[0], a[1], float(a[2]), float(a[3]), int(a[4]), a[5])
