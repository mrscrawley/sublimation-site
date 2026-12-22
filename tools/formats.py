# Картинки форматов (порошок, кусочки, слайсы) для страниц продуктов: вырезает зелёный фон и кладёт в media/formats/.
# Запуск: python formats.py ПАПКА_С_PNG [имя ...]   имя файла = ключ продукта + формат: banana-powder.png, apple-3-6-mm.png
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'media/formats/'); os.makedirs(OUT, exist_ok=True)
N = 960
# сливовый и бежевый порошок от зелёного фона не отделить: берём форму малинового (его же файл под другим именем) и красим по палитре тень - середина - свет
CREAM = {'plum-powder': [(.33, .12, .16), (.66, .34, .37), (.90, .66, .64)], 'banana-powder': [(.70, .52, .24), (.94, .82, .52), (1, .96, .80)], 'apple-powder': [(.70, .56, .38), (.93, .84, .67), (1, .97, .89)]}
TINT = {'blackberry-3-5-mm': (.60, .62, .80)}                                      # модель сделала ежевику слишком красной
DROP = {'blackberry-3-5-mm': [(.32, .185), (.142, .435), (.685, .17)]}             # лишние целые ягодки: доли ширины и высоты готовой картинки
for f in sorted(glob.glob(sys.argv[1] + '/*.png')):
    k = os.path.basename(f)[:-4]
    if k.startswith('ref') or sys.argv[2:] and k not in sys.argv[2:]: continue
    g = np.asarray(Image.open(f).convert('RGB').resize((N * 3 // 2,) * 2, Image.LANCZOS)).astype(np.float32) / 255
    r, gg, b = g[..., 0], g[..., 1], g[..., 2]; powder = k.endswith('powder')
    if powder:
        # пыль полупрозрачная: G = a*Fg + (1-a). Какими бывают Fg и Fb при данном Fr, узнаём из плотной середины и решаем относительно a
        m = N * 3 // 4; q = np.s_[m - 190:m + 190, m - 190:m + 190]; R0 = r[q].ravel(); d0, d1 = np.percentile(R0, (2, 98)); xs = np.linspace(d0, d1, 14)
        lut = [np.array([np.median(ch[q].ravel()[np.abs(R0 - x) < .04]) for x in xs]) for ch in (gg, b)]
        pal = lambda R: np.stack([R, np.interp(R, xs, lut[0]), np.interp(R, xs, lut[1])], -1)
        a = np.ones_like(r)
        for _ in range(6): fr = np.clip(r / np.maximum(a, .1), d0, d1); a = np.clip((1 - gg) / np.maximum(1 - np.interp(fr, xs, lut[0]), .05), 0, 1)
        A = np.clip((a - .05) / .87, 0, 1); c = pal(fr); w = np.clip((a - .92) / .08, 0, 1)[..., None]
        c = w * np.stack([r, np.minimum(gg, c[..., 1] + .03), b], -1) + (1 - w) * c; s = A > .97
        c = np.where((A > .02)[..., None], c, c[s].mean(0))
    else:
        A = np.clip((1 - np.clip((gg - np.maximum(r, b)) / .95, 0, 1) - .3) / .6, 0, 1)
        lab, n = nd.label(A > .5); sz = nd.sum(A > .5, lab, range(1, n + 1)); A *= nd.binary_dilation(np.isin(lab, np.where(sz > 12)[0] + 1), iterations=2)
        c = np.stack([r, np.minimum(gg, np.maximum(r, b)), b], -1); s = nd.binary_erosion(A > .97, iterations=3)
        i = nd.distance_transform_edt(~s, return_distances=False, return_indices=True); c = np.where(s[..., None], c, c[i[0], i[1]])   # цвет края из плотной части, иначе ободок
    if k in CREAM: L = c @ np.array([.5, .3, .2], np.float32); u = np.percentile(L[s], (2, 50, 98)); c = np.stack([np.interp(L, u, [t[j] for t in CREAM[k]]) for j in range(3)], -1)
    if k in TINT: c = c * np.array(TINT[k], np.float32)
    ys, xs = np.where(A > .3); p = 8; y0, y1, x0, x1 = ys.min() - p, ys.max() + p, xs.min() - p, xs.max() + p
    q = max(y1 - y0, x1 - x0); cy, cx = (y0 + y1) // 2, (x0 + x1) // 2; o = np.zeros((q, q, 4), np.float32); o[..., :3] = c[s].mean(0)
    Y, X = cy - q // 2, cx - q // 2; a0, a1, b0, b1 = max(Y, 0), min(Y + q, len(A)), max(X, 0), min(X + q, len(A))
    o[a0 - Y:a1 - Y, b0 - X:b1 - X] = np.dstack([c, A])[a0:a1, b0:b1]
    if k in DROP:
        lab, n = nd.label(o[..., 3] > .1)
        for x, y in DROP[k]: j = lab[int(y * q), int(x * q)]; o[..., 3] *= ~nd.binary_dilation(lab == j, iterations=3) if j else 1
        # пустоту засыпаем отдельными зёрнами из этого же облака
        lab, n = nd.label(o[..., 3] > .02); box = nd.find_objects(lab); g0 = q / 960
        kit = [np.where((lab[t] == j + 1)[..., None], o[t], 0) for j, t in enumerate(box) if 900 * g0 * g0 < (lab[t] == j + 1).sum() < 5200 * g0 * g0]
        rnd = np.random.default_rng(4); busy = nd.binary_dilation(o[..., 3] > .1, iterations=int(5 * g0))
        for _ in range(6000):
            t = np.rot90(kit[rnd.integers(len(kit))], rnd.integers(4)); ang, rad = rnd.random() * 6.283, .44 * q * rnd.random() ** .5
            y, x = int(q / 2 + rad * np.sin(ang) - t.shape[0] / 2), int(q / 2 + rad * np.cos(ang) - t.shape[1] / 2); w = np.s_[y:y + t.shape[0], x:x + t.shape[1]]; m = t[..., 3] > .02
            if y < 0 or x < 0 or o[w].shape != t.shape or (busy[w] & m).any(): continue
            o[w][m] = t[m]; e = np.zeros((q, q), bool); e[w] = m; busy |= nd.binary_dilation(e, iterations=int(6 * g0))
    Image.fromarray((o.clip(0, 1) * 255 + .5).astype(np.uint8)).resize((N, N), Image.LANCZOS).save(OUT + k + '.webp', 'WEBP', quality=74 if powder else 80, alpha_quality=70 if powder else 85, method=6)
    print(k, os.path.getsize(OUT + k + '.webp') // 1024, 'КБ')
