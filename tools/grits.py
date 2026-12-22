# Малина + горка зёрен: ягоды в ролике уменьшаются и поднимаются, снизу встаёт неподвижная горка.
# Запуск: python grits.py ИСХОДНЫЙ_РОЛИК ГОРКА_НА_ЗЕЛЁНОМ.png   -> media/spin/raspberry.mp4 и media/float2/raspberry.webp
import sys, subprocess, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
M = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'media/')
S = 736; K = .80; W = 620; BOT = 722          # масштаб ягод, ширина горки, её нижний край
g = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(np.float32) / 255
r, gg, b = g[..., 0], g[..., 1], g[..., 2]
A = np.clip((1 - np.clip((gg - np.maximum(r, b)) / .75, 0, 1) - .3) / .6, 0, 1)
lab, n = nd.label(A > .5); sz = nd.sum(A > .5, lab, range(1, n + 1))      # мелкий мусор убираем
A *= nd.binary_dilation(np.isin(lab, np.where(sz > 60)[0] + 1), iterations=2)
c = np.stack([r, np.minimum(gg, np.maximum(b * 1.04, r * .16)), b], -1)
solid = nd.binary_erosion(A > .97, iterations=4); i = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); c = np.where(solid[..., None], c, c[i[0], i[1]])
ys, xs = np.where(A > .5); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
h = round(W * (y1 - y0) / (x1 - x0)); f = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W, h), Image.LANCZOS)).astype(np.float32) / 255
hc, ha = f(c[y0:y1, x0:x1]), f(A[y0:y1, x0:x1])[..., None]; X = (S - W) // 2; Y = BOT - h
print('горка', W, h, 'верх', Y)
s = round(S * K); ox = (S - s) // 2; p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
e = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{S}x{2*S}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '28', '-preset', 'slow', '-bf', '2', '-g', '120', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', M + 'spin/raspberry.mp4'], stdin=subprocess.PIPE)
first = True
while True:
    q = p.stdout.read(S * S * 6)
    if len(q) < S * S * 6: break
    a = np.frombuffer(q, np.uint8).reshape(2 * S, S, 3)
    z = lambda t: np.asarray(Image.fromarray(t).resize((s, s), Image.LANCZOS)).astype(np.float32) / 255
    mk = z(a[S:])[..., :1]; mk = np.clip((mk - .04) / .92, 0, 1); co = z(a[:S])
    C = np.zeros((S, S, 3), np.float32) + co[mk[..., 0] > .95].mean(0); T = np.zeros((S, S, 1), np.float32)
    C[:s, ox:ox + s] = co; T[:s, ox:ox + s] = mk
    # горка впереди ягод; цвет под полупрозрачным краем остаётся ягодным
    t = T[Y:Y + h, X:X + W]; o = ha + t * (1 - ha); C[Y:Y + h, X:X + W] = np.where(o > .02, (hc * ha + C[Y:Y + h, X:X + W] * t * (1 - ha)) / np.maximum(o, .02), hc); T[Y:Y + h, X:X + W] = o
    e.stdin.write((np.clip(np.vstack([C, np.repeat(T, 3, -1)]), 0, 1) * 255 + .5).astype(np.uint8).tobytes())
    if first: Image.fromarray((np.dstack([C, T]).clip(0, 1) * 255 + .5).astype(np.uint8)).save(M + 'float2/raspberry.webp', 'WEBP', quality=88, alpha_quality=95, method=6); first = False
e.stdin.close(); e.wait(); print('ролик', os.path.getsize(M + 'spin/raspberry.mp4') // 1024, 'КБ, фото', os.path.getsize(M + 'float2/raspberry.webp') // 1024, 'КБ')
