#!/usr/bin/env python3
"""Собирает каталог: catalog/index.html и страницу каждого продукта. Запуск из корня сайта: python3 tools/build_catalog.py
Данные - из спецификаций заказчика от 22 и 24.12.2026 и прайса от 21.12.2026 (форматы, вес короба; цены сюда не вносим). Шапка и подвал берутся из index.html.
Формат без PDF (третье поле None) показывается с кнопкой «Запросить спецификацию»."""
import os, re, json, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://mrscrawley.github.io/sublimation-site/'
V = {'css': 4, 'js': 3}
W, P, S = 'whole', 'pieces', 'slices'
D = 'powder'
# ключ картинки, адрес, название, прилагательное, фон, цвет по спецификации, кг свежих на 1 кг, влага, форматы (вид, подпись, адрес формата, есть ли PDF)
def f(kind, label, slug, pdf=True): return dict(kind=kind, label=label, slug=slug, pdf=pdf)
Wh, Pw, Sl = (lambda pdf=True: f(W, 'Целая', 'celaya', pdf)), (lambda pdf=True: f(D, 'Порошок', 'poroshok', pdf)), (lambda pdf=True: f(S, 'Слайсы', 'slaysy', pdf))
def Pc(a, b, pdf=True): return f(P, f'{a}-{b} мм', f'{a}-{b}-mm', pdf)
ITEMS = [
 ('raspberry', 'malina', 'Малина', 'Сублимированная', '#f4c3d1', 'от тёмно-красного до малинового', 7, 5, [Wh(), Pc(3, 5), Pw()]),
 ('strawberry', 'klubnika', 'Клубника', 'Сублимированная', '#f7c6c0', 'от светло-красного до красного', None, 5, [Wh(), Pc(1, 5), Pc(5, 10), Sl(), Pw()]),
 ('blackberry', 'ezhevika', 'Ежевика', 'Сублимированная', '#dccbe6', 'от тёмно-фиолетового до чёрного', 8, 5, [Wh(), Pc(3, 5), Pw()]),
 ('cherry', 'vishnya', 'Вишня', 'Сублимированная', '#efc0c7', 'от красного до тёмно-красного', None, 5, [Wh(), Pc(1, 5), Pw()]),
 ('blueberry', 'chernika', 'Черника', 'Сублимированная', '#cfd6f0', 'тёмный, мякоть от белого до розового', 8, 5, [Wh(), Pw()]),
 ('blackcurrant', 'chernaya-smorodina', 'Чёрная смородина', 'Сублимированная', '#d9c9e3', 'тёмный', None, 5, [Wh(), Pw()]),
 ('redcurrant', 'krasnaya-smorodina', 'Красная смородина', 'Сублимированная', '#f6c2c6', 'от светло-красного до красного', 12, 5, [Wh()]),
 ('seabuckthorn', 'oblepiha', 'Облепиха', 'Сублимированная', '#fbd8b6', 'от оранжевого до янтарно-жёлтого', None, 5, [Wh()]),
 ('lingonberry', 'brusnika', 'Брусника', 'Сублимированная', '#f2c1c9', 'от светло-красного до красного', 8, 4, [Wh()]),
 ('cranberry', 'klyukva', 'Клюква', 'Сублимированная', '#f3bfc3', 'от светло-красного до красного', 12, 5, [Wh(), Pw()]),
 ('apple', 'yabloko', 'Яблоко', 'Сублимированное', '#efe7cb', 'от светло-жёлтого до жёлтого', 7, 5, [Pc(1, 5), Pc(5, 10), Pw()]),
 ('banana', 'banan', 'Банан', 'Сублимированный', '#f6ebbf', 'от белого до жёлтого', None, 5, [Pc(1, 5, False), Sl(False), Pw(False)]),
 # у манго и банана спецификации есть, но ссылаются на декларацию, в перечне которой этих фруктов нет - PDF не выкладываем до ответа заказчика
 ('plum', 'sliva', 'Слива', 'Сублимированная', '#e3cbd8', 'мякоть от жёлтого до тёмно-жёлтого, кожура фиолетовая', None, 4, [Pw()]),
 ('peach', 'persik', 'Персик', 'Сублимированный', '#fbd9bd', 'от жёлто-красного до бордового, мякоть от белого до жёлтого и красного', 7, 5, [Pc(1, 5)]),
 ('apricot', 'abrikos', 'Абрикос', 'Сублимированный', '#fcd3a8', 'мякоть от золотисто-жёлтого до насыщенно-оранжевого, кожура от жёлтого до оранжевого', 7, 5, [Pc(1, 5)]),
 ('mango', 'mango', 'Манго', 'Сублимированное', '#f8e3a6', 'мякоть жёлто-оранжевая, кожура от красно-зелёной до жёлтой', 7, 5, [Pc(1, 5, False)]),
]
# вес нетто одного короба, кг, по прайсу: ключ - адрес продукта, внутри вид формата или '*'
BOX = {'malina': {W: '3 или 5', '*': '4, 5 или 15'}, 'ezhevika': {'*': '3, 4, 5 или 15'}, 'vishnya': {'*': '3, 4, 5 или 15'},
 'klubnika': {D: '15', '*': '2, 3, 4 или 5'}, 'oblepiha': {'*': '3, 4 или 5'}, 'chernika': {W: '5', D: '15'}, 'chernaya-smorodina': {'*': '4, 5 или 15'},
 'krasnaya-smorodina': {'*': '4 или 5'}, 'brusnika': {'*': '4 или 5'}, 'klyukva': {'*': '4, 5 или 15'}, 'yabloko': {'*': '2, 3, 4, 5 или 15'},
 'banan': {P: '5', S: '2, 3, 4 или 5', D: '15'}, 'sliva': {'*': '15'}, 'persik': {'*': '5'}, 'abrikos': {'*': '5'}, 'mango': {'*': '5'}}
box = lambda slug, kind: BOX[slug].get(kind) or BOX[slug]['*']
ORIGIN = {'chernika': 'дикорастущая ягода', 'klyukva': 'дикорастущая ягода', 'oblepiha': 'культивируемая ягода'}
src = open(ROOT + '/index.html', encoding='utf-8').read()
HEADER = re.search(r'<header class="nav".*?</header>', src, re.S).group(0)
FOOTER = re.search(r'<footer class="foot">.*?</footer>', src, re.S).group(0)
ver = lambda n: re.search(re.escape(n) + r'\?v=\d+', src).group(0)

def rebase(h, up):
    h = h.replace('href="#top"', f'href="{up}"')
    h = re.sub(r'href="#', f'href="{up}#', h)
    return h.replace('href="catalog/"', f'href="{up}catalog/"').replace('<header class="nav"', '<header class="nav solid"')

def pic(key, x):   # своя картинка формата; у «целой» её нет - там вращается ролик
    if x['kind'] == 'whole': return {}
    if key == 'raspberry' and x['kind'] == 'pieces': return dict(img='../../media/grits/raspberry.webp?v=1', wide=1)
    if key == 'strawberry' and x['slug'] != '1-5-mm': return dict(img=f"../../media/fmt-{x['kind']}.webp?v=1")
    f = f"media/formats/{key}-{x['kind'] if x['kind'] != 'pieces' else x['slug']}.webp"
    assert os.path.exists(f'{ROOT}/{f}'), f
    return dict(img=f'../../{f}?v=1')

def page(path, up, title, desc, body, ld=None):
    url = SITE + path
    out = f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ТТ-Фудпак">
<meta property="og:locale" content="ru_RU">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{SITE}media/og-tt.jpg?v=1">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}favicon.svg" type="image/svg+xml">
<link rel="icon" href="{up}favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="{up}apple-touch-icon.png">
<link rel="stylesheet" href="{up}fonts/fonts.css?v=1">
<link rel="stylesheet" href="{up}{ver('style.css')}">
<link rel="stylesheet" href="{up}{ver('docs.css')}">
<link rel="stylesheet" href="{up}catalog/catalog.css?v={V['css']}">
<script>window.BASE='{up}';if(matchMedia('(max-width:900px),(hover:none) and (pointer:coarse)').matches)document.documentElement.classList.add('lite')</script>
</head>
<body class="cat">
<div class="atmo" aria-hidden="true"></div>

{rebase(HEADER, up)}

{body}

{rebase(FOOTER, up)}
<script src="{up}{ver('media/i18n.js')}"></script>
<script src="{up}{ver('spin.js')}"></script>
<script src="{up}{ver('docs.js')}"></script>
<script src="{up}catalog/catalog.js?v={V['js']}"></script>
</body>
</html>
'''
    d = os.path.join(ROOT, path); os.makedirs(d, exist_ok=True)
    open(d + 'index.html', 'w', encoding='utf-8').write(out)

def pdf(slug, x):
    p = f'docs/spec/{slug}-{x["slug"]}.pdf'
    if not x['pdf']: return None
    assert os.path.exists(f'{ROOT}/{p}'), p
    return p

# все PDF в папке должны быть привязаны к продукту
used = {pdf(i[1], x) for i in ITEMS for x in i[8]} - {None}
assert used == {'docs/spec/' + n for n in os.listdir(ROOT + '/docs/spec') if n.endswith('.pdf')}, 'есть непривязанные PDF'


# ───── список продуктов
cards = ''.join(f'''
    <li data-kinds="{' '.join(sorted({x['kind'] for x in i[8]}))}"><a href="{i[1]}/" style="--tone:{i[4]}"><span class="c-img" style="view-transition-name:f-{i[0]}"><img src="../media/float2/{i[0]}.webp?v=5" width="736" height="736" alt=""{'' if n < 8 else ' loading="lazy"'}></span><b>{i[2]}</b><span class="c-f mono">{''.join(f'<i>{x["label"].lower()}</i>' for x in i[8])}</span></a></li>''' for n, i in enumerate(ITEMS))
KINDS = [(W, 'Целые'), (P, 'Кусочки'), (S, 'Слайсы'), (D, 'Порошок')]
def cell(i, k):
    out = []
    for x in i[8]:
        if x['kind'] != k: continue
        t = {W: 'PDF', S: 'PDF', D: 'PDF'}.get(k, x['label'])
        name = html.escape(f'{i[2]}, {x["label"].lower()}')
        p = pdf(i[1], x)
        out.append(f'<a class="t-pdf" href="../{p}" target="_blank" rel="noopener" aria-label="{name}">{t}</a>' if p else f'<a class="t-ask" href="../?p={i[0]}&amp;f={k}#contact" aria-label="{name}">{x["label"] if k == P else "по запросу"}</a>')
    return ''.join(out) or '<span class="t-no" aria-hidden="true">-</span>'
rows = ''.join(f'<tr><th scope="row"><a href="{i[1]}/">{i[2]}</a></th>' + ''.join(f'<td data-l="{n}">{cell(i, k)}</td>' for k, n in KINDS) + '</tr>' for i in ITEMS)
page('catalog/', '../', 'Каталог сублимированных фруктов и ягод - ТТ-Фудпак', f'{len(ITEMS)} сублимированных фруктов и ягод: целые, кусочки, слайсы и порошок. Показатели и спецификации в PDF по каждому продукту.', f'''<main>
<section class="c-hero">
  <h1>Каталог</h1>
  <div class="c-side"><p class="lead">Откройте продукт, выберите формат и скачайте его спецификацию.</p>
  <div class="pick c-filter" id="filter" role="group" aria-label="Формат"><button type="button" data-k="" aria-pressed="true">Все</button>{''.join(f'<button type="button" data-k="{k}" aria-pressed="false">{n}</button>' for k, n in KINDS)}</div></div>
</section>
<section class="c-list"><ul id="cards">{cards}
  </ul></section>
<section class="c-table" id="specs">
  <div class="spec-head"><p class="mono">Для технолога</p><h2>Все <em>спецификации</em></h2></div>
  <table><thead><tr><th class="mono" scope="col">Продукт</th>{''.join(f'<th class="mono" scope="col">{n}</th>' for _, n in KINDS)}</tr></thead><tbody>{rows}</tbody></table>
</section>
</main>''')

# ───── страница продукта
dd = lambda t, v: f'<div><dt class="mono">{t}</dt><dd>{v}</dd></div>'
nb = '&nbsp;'
for n, i in enumerate(ITEMS):
    key, slug, name, adj, tone, color, fresh, wet, forms = i
    fm = []
    for x in forms:
        p = pdf(slug, x)
        fm.append(dict(slug=x['slug'], label=x['label'], kind=x['kind'], pdf='../../' + p if p else None, box=box(slug, x['kind']) + ' кг', **pic(key, x), kb=round(os.path.getsize(f'{ROOT}/{p}') / 1024) if p else 0))
    a = fm[0]
    # нет «целой» - страница сразу открывается картинкой первого формата, ролик с вращением не грузим
    hero = f'<img class="own on float" src="{a["img"]}" width="960" height="960" alt="{name}, сублимированная" fetchpriority="high">' if 'img' in a else f'<img class="fly on" src="../../media/float2/{key}.webp?v=5" width="736" height="736" alt="{name}, сублимированная" fetchpriority="high">'
    declared = key not in ('banana', 'mango')   # банана и манго нет в перечне декларации - ссылку на неё не ставим, пока заказчик не подтвердит
    tabs = ''.join(f'<button type="button" data-i="{k}" aria-pressed="{"true" if k == 0 else "false"}">{x["label"]}</button>' for k, x in enumerate(fm))
    around = [ITEMS[(n + k) % len(ITEMS)] for k in range(1, len(ITEMS))]
    others = ''.join(f'<li><a href="../{o[1]}/" style="--tone:{o[4]}"><img src="../../media/float2/{o[0]}.webp?v=5" width="736" height="736" alt="" loading="lazy"><span>{o[2]}</span></a></li>' for o in around)
    main_rows = [dd('Состав', f'{name}, 100{nb}%'), dd('Остаточная влажность', f'не более {wet}{nb}%'), dd('Цвет', color)]
    if slug in ORIGIN: main_rows.insert(1, dd('Происхождение', ORIGIN[slug]))
    if fresh: main_rows.append(dd('На 1 кг продукта', f'около {fresh}{nb}кг свежего сырья'))
    main_rows.append(dd('Чистый состав', 'без ГМО, красителей и консервантов'))
    main_rows += [dd('Упаковка', f'вакуумные барьерные пакеты по 2,5{nb}кг, в коробах'),
        '<div><dt class="mono">Короб, нетто</dt><dd id="box">' + a['box'] + '</dd></div>',
        dd('Хранение', f'при температуре не выше +25{nb}°C и влажности воздуха не более 70{nb}%'),
        dd('Срок хранения', f'не более 24{nb}месяцев со дня изготовления'), dd('После вскрытия', 'рекомендуем использовать в течение 1 часа'), dd('Отгрузка', 'Елец или Воскресенск, Московская область')]
    micro = [dd('КМАФАнМ', 'менее 50 000 КОЕ/г'), dd('Плесень', 'менее 100 КОЕ/г'), dd('БГКП (колиформы)', 'отсутствие в 0,1 г'), dd('Кишечная палочка', 'отсутствие в 0,1 г'), dd('Сальмонелла', 'отсутствие в 25 г')]
    cert = '<button type="button" class="doc-l" data-doc="deklaraciya-eaes">Декларация о соответствии ЕАЭС</button>' if declared else ''
    many = len(fm) > 1
    page(f'catalog/{slug}/', '../../', f'{name} сублимационной сушки: форматы и спецификации - ТТ-Фудпак',
         f'{adj} {name.lower()}: {", ".join(x["label"].lower() for x in forms)}. Влажность не более {wet} %, срок хранения 24 месяца, {"спецификация по каждому формату" if used & {pdf(slug, x) for x in forms} else "спецификация по запросу"}.', f'''<main>
<section class="p-hero" style="--tone:{tone}">
  <div class="p-copy">
    <a class="p-back mono" href="../"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Каталог</span></a>
    <h1{' class="long"' if len(name) > 9 else ''}>{name}</h1>
    <p class="p-adj">{adj}</p>
    <div class="p-form"><span class="mono">Формат</span><div class="pick" id="forms" role="group" aria-label="Формат">{tabs}</div></div>
    <div class="p-act"><a class="send" id="getPdf" href="{a['pdf'] or f'../../?p={key}&amp;f={a["kind"]}#contact'}"{' target="_blank" rel="noopener"' if a['pdf'] else ''}><span id="getT">{'Спецификация PDF' if a['pdf'] else 'Запросить спецификацию'}</span></a><a class="p-ask mono" id="ask" href="../../?p={key}&amp;f={a['kind']}#contact">Запросить образец</a></div>
    <p class="p-note" id="note">{'PDF, ' + str(a['kb']) + ' КБ' if a['pdf'] else 'Пришлём спецификацию на этот формат по запросу'}</p>
  </div>
  <div class="vitrine p-vit" id="vitrine" data-key="{key}" style="--tone:{tone}"><div class="vimg" style="view-transition-name:f-{key}"><div class="aura"></div>{hero}</div></div>
</section>
<section class="spec p-spec"><div class="spec-head"><p class="mono">Продукт</p><h2>Показатели</h2></div><dl class="spec-list">{''.join(main_rows)}</dl></section>
<section class="spec p-spec"><div class="spec-head"><p class="mono">Контроль</p><h2>Безопасность</h2><div class="p-docs">{cert}<button type="button" class="doc-l" data-doc="sertifikat-hassp">Сертификат ХАССП</button></div></div><dl class="spec-list">{''.join(micro)}</dl></section>
<section class="p-more"><h2>Другие <em>продукты</em></h2><ul>{others}</ul></section>
</main>
<script type="application/json" id="data">{json.dumps(dict(key=key, forms=fm), ensure_ascii=False)}</script>''')
print('страниц', len(ITEMS) + 1, 'PDF', len(used))
