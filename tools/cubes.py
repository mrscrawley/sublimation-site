# Кусочки: ровные кубики из исходников (номера ниже), а для малины и ежевики - круглые зёрнышки, вырезанные по одному из снимка целой ягоды; всё раскладывается россыпью, без клиньев и крошки.
# Запуск: python tools/cubes.py ПАПКА_С_PNG [имя ...]   -> media/formats/<имя>.webp, для клубники 5-10 - media/fmt-pieces.webp
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from multiprocessing import Pool
M = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'media/'); D = sys.argv[1] + '/' if len(sys.argv) > 1 else ''
PEACH = [1, 2, 3, 4, 6, 10, 11, 12, 13, 15, 17, 22, 25, 30, 37]
CLEAR = [1, 2, 4, 6, 10, 11, 12, 13, 15, 22, 25, 30, 37]
# имя: исходник, номера кубиков по убыванию площади, сторона крупного кубика, доля самого мелкого, сколько штук, цвета тень - середина - свет
SET = {
 'peach-1-5-mm':      ('cubes/peach', PEACH, 112, .42, 84, None),
 'apricot-1-5-mm':    ('cubes/peach', CLEAR, 112, .42, 84, [(.58, .24, .06), (.91, .52, .17), (1, .80, .48)]),
 'mango-1-5-mm':      ('cubes/peach', CLEAR, 112, .42, 84, [(.68, .40, .05), (.96, .70, .18), (1, .90, .55)]),
 'banana-1-5-mm':     ('cubes/banana', [1, 4, 6, 11, 12, 14, 19, 21, 29, 38, 44], 112, .42, 84, None),
 'cherry-1-5-mm':     ('cubes/peach', CLEAR, 112, .42, 84, [(.15, .01, .03), (.50, .07, .12), (.86, .36, .37)]),
 'apple-1-5-mm':      ('cubes/apple-1-5-mm', [1, 3, 4, 6, 7, 10, 12, 14, 17, 18, 21, 40, 42, 44], 112, .42, 84, None),
 'apple-5-10-mm':     ('cubes/apple-5-10-mm', [1, 2, 3, 4, 5, 6, 7, 9, 11, 16, 18], 150, .74, 24, None),
 'strawberry-1-5-mm': ('cubes/strawberry-1-5-mm', [1, 3, 4, 6, 11, 13, 14, 19, 21, 29, 42], 112, .42, 84, None),
 'raspberry-3-5-mm':  ('zerna', None, 66, .58, 170, [(.42, .03, .09), (.85, .26, .34), (1, .67, .69)]),
 'blackberry-3-5-mm': ('zerna', None, 66, .58, 170, [(.05, .01, .05), (.27, .09, .20), (.68, .46, .60)]),
 'fmt-pieces':        ('cubes/strawberry-1-5-mm', [1, 3, 4, 6, 11, 13, 14, 19, 21], 150, .74, 24, None)}
# зёрнышки на снимке целой ежевики: центр, полуоси, наклон; h - с открытой серединкой
Z = [(317, 173, 53, 47, -35), (387, 127, 47, 38, 10), (405, 216, 44, 40, 15), (340, 261, 41, 38, 20), (286, 302, 36, 33, 10), 
     (231, 558, 51, 51, 0, 'h'), (311, 513, 45, 41, 15, 'h'), (315, 609, 40, 50, 0, 'h'), (236, 658, 42, 44, 0), 
     (612, 717, 48, 40, 5), (652, 824, 50, 56, 15), (573, 785, 46, 47, 10), (552, 882, 46, 42, 0), (693, 698, 36, 36, 0), (722, 785, 40, 49, 5), 
     (760, 426, 46, 45, -15), (706, 491, 46, 40, 10), (842, 388, 30, 40, -10), (822, 467, 40, 37, -30), (632, 487, 32, 34, 0)]
def zerna():
    g = np.asarray(Image.open(D + 'cubes/ezhevika-celaya.png').convert('RGB')).astype(np.float32) / 255; R = np.random.default_rng(3); out = []
    for cx, cy, a, b, ang, *h in Z:
        r = int(max(a, b)) + 6; y, x = np.mgrid[-r:r + 1, -r:r + 1].astype(np.float32); c = g[cy - r:cy + r + 1, cx - r:cx + r + 1]; q = np.deg2rad(ang)
        u, v = (x * np.cos(q) + y * np.sin(q)) / a, (-x * np.sin(q) + y * np.cos(q)) / b; th = np.arctan2(v, u)
        k = 1 + sum(R.uniform(-.022, .022) * np.cos(n * th + R.uniform(0, 6.3)) for n in (2, 3, 4, 5, 7)); d = np.sqrt(u * u + v * v) / k   # край чуть неровный
        A = np.clip((1 - d) * min(a, b) / 1.6, 0, 1); L = c @ np.array([.45, .40, .15], np.float32)
        low = nd.gaussian_filter(L, min(a, b) * .30); tex = (L / np.maximum(low, .02)).clip(.4, 2.2) ** .6                                  # фактура без света со снимка
        z = np.sqrt(np.clip(1 - d * d, 0, 1)); s = np.maximum(d, 1e-3); nx, ny = x / r, y / r
        lit = .16 + .84 * np.clip(-.45 * nx - .55 * ny + .70 * z, 0, 1) - .10 * np.clip(d - .80, 0, .2) / .2                                      # один свет для всех: слева сверху
        if h: m = nd.gaussian_filter(L, 3); lit = lit * np.clip(m / np.median(m[d < .8]), .25, 1.25) ** .8                                     # серединка остаётся тёмной
        hue = c / np.maximum(L[..., None], .03); hue = nd.gaussian_filter(hue, (1.5, 1.5, 0)); hue = (hue / np.median(hue[d < .9], 0)).clip(.7, 1.4)
        out.append(np.dstack([hue * (lit * tex)[..., None], A]).astype(np.float32))
    return out
def kit(src):   # кубики из исходника: отдельные пятна на зелёном, крупные вперёд
    g = np.asarray(Image.open(D + src + '.png').convert('RGB').resize((2048, 2048), 3)).astype(np.float32) / 255; r, gg, b = g[..., 0], g[..., 1], g[..., 2]
    A = np.clip((1 - np.clip((gg - np.maximum(r, b)) / .95, 0, 1) - .3) / .6, 0, 1); c = np.stack([r, np.minimum(gg, np.maximum(r, b)), b], -1); s = nd.binary_erosion(A > .97, iterations=3)
    i = nd.distance_transform_edt(~s, return_distances=False, return_indices=True); c = np.where(s[..., None], c, c[i[0], i[1]]); lab, n = nd.label(A > .1); P = []
    for j, t in enumerate(nd.find_objects(lab)):
        m = lab[t] == j + 1
        if m.sum() >= 1500: P.append(np.dstack([c[t], A[t] * m]))
    return sorted(P, key=lambda p: -(p[..., 3] > .5).sum())
def paint(p, pal, tone, k):   # новый цвет по светлоте; переливы исходника остаются, тон у каждого кусочка чуть свой
    c, s = p[..., :3], p[..., 3] > .9; L = c @ np.array([.45, .40, .15], np.float32); u = np.percentile(L[s], (3, 50, 97)); u[1:] = np.maximum(u[1:], u[:-1] + .02)
    v = c / np.maximum(L[..., None], .05); v = (v / np.median(v[s], 0)).clip(.6, 1.5) ** (.4 if k[:5] == 'black' else .12 if k[:4] == 'rasp' else .2)
    return np.dstack([np.stack([np.interp(L, u, [t[j] for t in pal]) for j in range(3)], -1) * v * tone, p[..., 3]])
def make(k):
    src, ix, S, lo, num, pal = SET[k]; N = 960; K = 2 * N; P = zerna() if src == 'zerna' else kit(src); ix = ix or range(len(P)); R = np.random.default_rng(11 + len(k)); P = [paint(P[j], pal, (1 + (R.uniform(-.16, .12) if src == 'zerna' else R.uniform(-.06, .07))) * (1 + R.uniform(-.012, .012, 3)), k) if pal else P[j] for j in ix]
    I = [Image.fromarray((p.clip(0, 1) * 255).astype(np.uint8)) for p in P]; o = np.zeros((K, K, 4), np.float32); o[..., :3] = np.concatenate([p[p[..., 3] > .9][:, :3] for p in P]).mean(0); busy = np.zeros((K, K), bool); done = 0; last = -1
    for z in np.linspace(1, 0, num) ** 1.25 * (1 - lo) + lo:   # сначала крупные, потом мельче
        j = int(R.integers(len(I)));  j = (j + 1) % len(I) if j == last else j; side = 2 * S * z; fit = lambda j: side / np.sqrt((P[j][..., 3] > .5).sum()) * .98
        top = 2.6 if src == 'zerna' else 1.35
        while fit(j) > top and any(fit(q) <= top for q in range(len(I))): j = int(R.integers(len(I)))   # мелкий исходник сильно не увеличиваем
        last = j; m = I[j]; f = fit(j); e = R.uniform(.90, 1.10) if src == 'zerna' else 1; m = m.resize((max(8, round(m.width * f * e)), max(8, round(m.height * f / e))), 3)
        for _ in range(900):
            t = np.asarray(m.rotate(float(R.uniform(-42, 42)), 3, expand=True)).astype(np.float32) / 255 if _ % 30 == 0 else t; h, w = t.shape[:2]
            a, q = R.random() * 6.283, (K / 2 - side * .72) * (1 - .22 * z * R.random()) * R.random() ** .5; y, x = int(K / 2 + q * np.sin(a) - h / 2), int(K / 2 + q * np.cos(a) - w / 2)
            if y < 0 or x < 0 or y + h > K or x + w > K: continue
            v = np.s_[y:y + h, x:x + w]; e = t[..., 3] > .02
            if (busy[v] & e).any(): continue
            aa = t[..., 3:]; o[v] = np.dstack([np.where(aa > .02, t[..., :3], o[v][..., :3]), np.maximum(o[v][..., 3:], aa)])
            y0, x0 = max(y - 12, 0), max(x - 12, 0); vv = np.s_[y0:y + h + 12, x0:x + w + 12]; z0 = np.zeros(busy[vv].shape, bool); z0[y - y0:y - y0 + h, x - x0:x - x0 + w] = e; busy[vv] |= nd.binary_dilation(z0, iterations=int(R.integers(5, 11))); done += 1; break
    out, n = (M + 'fmt-pieces.webp', 640) if k == 'fmt-pieces' else (M + f'formats/{k}.webp', N)
    Image.fromarray((o.clip(0, 1) * 255 + .5).astype(np.uint8)).resize((n, n), Image.LANCZOS).save(out, 'WEBP', quality=66, alpha_quality=75, method=6)
    return f'{k}: кубиков {done} из {num}, {os.path.getsize(out) // 1024} КБ'
if __name__ == '__main__':
    with Pool(5) as p:
        for s in p.imap_unordered(make, sys.argv[2:] or list(SET)): print(s)
