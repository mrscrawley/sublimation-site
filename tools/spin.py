# Ролик вращения на цветном фоне -> media/spin/<ключ>.mp4 (цвет сверху, маска снизу) и media/float2/<ключ>.webp (его первый кадр).
# Запуск: python spin.py ПАПКА_С_ИСХОДНИКАМИ ключ [ключ...]   (нужны numpy, scipy, pillow, ffmpeg)
import sys, subprocess, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1].rstrip('/') + '/'
M = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'media/')
BLUE = {'strawberry', 'apple', 'banana', 'peach', 'mango', 'apricot'}   # снято на синем, остальные на зелёном
S = 736; CRF = os.environ.get('H264', '31')
CROP = {'mango': (.05, .015, .90)}   # рамка в долях исходника: слева, сверху, сторона; манго при повороте поднимается выше остальных

def key(a, blue, n):
    if n == 'raspberry': a = np.clip(a * np.array([1., 1., 1.22], np.float32), 0, 1)
    if n == 'blackberry': a = np.where((a[..., 1] > a[..., 0] * 1.5)[..., None], a, np.clip(a * np.array([1.14, 1.1, 1.2], np.float32), 0, 1))
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    k, o = (b, np.maximum(r, g)) if blue else (g, np.maximum(r, b))
    A = 1 - np.clip((k - o) / .80, 0, 1); A = np.clip((A - .22) / .70, 0, 1)
    k2 = np.minimum(k, o if blue else b * 1.04 if n == 'raspberry' else np.maximum(b * 1.12, r * .78))
    c = np.stack([r, g, k2] if blue else [r, k2, b], -1)
    z = A.shape[0] / 576; solid = nd.binary_erosion(A > .98, iterations=max(1, round(1.5 * z)))
    d, i = nd.distance_transform_edt(~solid, return_indices=True); near = c[i[0], i[1]]; mean = c[solid].mean(0)
    f = np.clip((d - 5 * z) / (7 * z), 0, 1)[..., None]
    return np.where(solid[..., None], c, near * (1 - f) + mean * f), np.clip(nd.gaussian_filter(A, .8 * z) * 1.12 - .12, 0, 1)

def run(n):
    f = D + n + '.mp4'; X0, Y0, CW = CROP.get(n, (.09, .09, .82))
    N = int(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', f]).decode().strip().strip(','))
    vf = f'trim=end_frame={N-1},crop=iw*{CW}:ih*{CW}:iw*{X0}:ih*{Y0},scale={S}:{S}:flags=lanczos,setpts=PTS*1.6,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f, '-an', '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    fr = []
    while True:
        b = p.stdout.read(S * S * 3)
        if len(b) < S * S * 3: break
        c, A = key(np.frombuffer(b, np.uint8).reshape(S, S, 3).astype(np.float32) / 255, n in BLUE, n)
        fr.append((np.clip(np.vstack([c, np.repeat(A[..., None], 3, -1)]), 0, 1) * 255 + .5).astype(np.uint8))
    L = 16; T = len(fr); out = fr[L:T - L]                 # петля: последние кадры плавно перетекают в первые
    for q in range(L):
        t = (q + 1) / (L + 1); t = t * t * (3 - 2 * t); out.append((fr[T - L + q] * (1 - t) + fr[q] * t + .5).astype(np.uint8))
    e = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{S}x{2*S}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-profile:v', 'high', '-crf', CRF, '-preset', 'veryslow', '-bf', '2', '-g', '120', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', M + f'spin/{n}.mp4'], stdin=subprocess.PIPE)
    for o in out: e.stdin.write(o.tobytes())
    e.stdin.close(); e.wait()
    a = out[0]; Image.fromarray(np.dstack([a[:S], a[S:, :, 0]])).save(M + f'float2/{n}.webp', 'WEBP', quality=86, alpha_quality=95, method=6)
    u = lambda x: os.path.getsize(M + x) // 1024
    edge = max(int(max(o[S:, [0, -1], 0].max(), o[S:, :, 0][[0, -1]].max())) for o in out)
    print(n, len(out), 'кадров, ролик', u(f'spin/{n}.mp4'), 'КБ, фото', u(f'float2/{n}.webp'), 'КБ, маска у края', edge, flush=True)

with ThreadPoolExecutor(3) as ex: list(ex.map(run, sys.argv[2:]))
