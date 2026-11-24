"""Builds src/data/menu.original.json from the mess's October 19-31 menu (MESS_MENU_OCT_19-31_1.xlsx), hand-mapped to the dish library.
New dishes (not in the v3 library) carry ESTIMATED nutrition and take-rates; flagged estimate=true. Refine with the kitchen."""
import json
v3 = json.load(open('src/data/menu.generated.json')); W3 = v3['week']; D3 = v3['dishes']
DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
# portion (g per person): reuse the g from the v3 menu when the dish appears there, else the dish's usual portion
G = {}
for w in W3.values():
    for meal in w.values():
        for it in meal: G.setdefault(it['d'], it['g'])
NEW = {  # id: (name, cat, kcal/100g, protein, fibre, take, usualG, unit label, unit g, emoji)
 'aloo-paratha': ('Aloo paratha', 'Breakfast main', 260, 6, 3, .9, 140, 'paratha', 140, '🫓'),
 'onion-rice': ('Onion rice', 'Rice', 150, 3, 1, .7, 160, 'scoop', 80, '🍚'),
 'beans-aloo-fry': ('Beans-aloo fry', 'Veg curry', 90, 2, 3, .8, 90, 'bowl', 90, '🫛'),
 'aloo-bhujiya': ('Aloo bhujiya', 'Veg curry', 120, 2, 2, .75, 90, 'bowl', 90, '🥔'),
 'aloo-chokha-fry': ('Aloo chokha fry', 'Veg curry', 110, 2, 2, .75, 90, 'bowl', 90, '🥔'),
 'aloo-tomato-sabji': ('Aloo tomato sabji', 'Veg curry', 90, 2, 2, .8, 100, 'bowl', 100, '🍅'),
 'dry-aloo-capsicum': ('Dry aloo capsicum', 'Veg curry', 100, 2, 2, .75, 100, 'bowl', 100, '🫑'),
 'papdi-chat': ('Papdi chat + imli chutney + dahi', 'Snack', 190, 5, 3, .7, 150, 'bowl', 150, '🥙'),
 'mayo-veg-sandwich': ('Mayo veg sandwich', 'Snack', 230, 6, 3, .8, 120, 'sandwich', 120, '🥪'),
 'aloo-sandwich': ('Aloo sandwich', 'Snack', 220, 5, 3, .8, 120, 'sandwich', 120, '🥪'),
 'aloo-bonda': ('Aloo bonda', 'Snack', 250, 4, 2, .8, 100, 'bonda', 50, '🥔'),
 'aloo-tikki': ('Aloo tikki', 'Snack', 200, 4, 3, .8, 100, 'tikki', 50, '🥔'),
 'jalebi-rabdi': ('Jalebi rabdi', 'Sweet', 350, 5, 0.5, .6, 80, 'serving', 80, '🍥'),
}
dishes = {}
for k, (n, c, kc, p, f, t, ug, ul, uw, em) in NEW.items():
    dishes[k] = dict(id=k, name=n, emoji=em, cat=c, diet='veg', kcal=kc, protein=p, fibre=f, take=t, usualG=ug,
                     unit=dict(kind='piece' if ul in ('paratha', 'sandwich', 'bonda', 'tikki') else ('serving' if ul == 'serving' else 'bowl' if ul == 'bowl' else 'serving'), label=ul, g=uw),
                     usualQty=round(ug / uw, 2), estimate=True)
def g(d): return G.get(d) or (dishes[d]['usualG'] if d in dishes else D3[d]['usualG'])
def it(d, slot, grams=None): return dict(d=d, slot=slot, g=grams if grams else g(d))

BF = {  # main items, extra items
 'Mon': ([('uttapam-loaded-with-veg', 'Main')], [('tomato-chutney', 'Extra')]),
 'Tue': ([('paneer-paratha', 'Main')], [('curd-plain', 'Extra'), ('green-chutney', 'Extra')]),
 'Wed': ([('idli', 'Main'), ('vada', 'Main'), ('omelette-1-egg', 'Main')], [('sambhar', 'Extra'), ('coconut-chutney', 'Extra')]),
 'Thu': ([('besan-chila', 'Main')], [('red-green-chutney', 'Extra')]),
 'Fri': ([('indori-poha-with-peanuts', 'Main'), ('omelette-1-egg', 'Main')], [('onion-sev-garnish', 'Extra')]),
 'Sat': ([('aloo-paratha', 'Main')], [('curd-plain', 'Extra'), ('green-chutney', 'Extra')]),
 'Sun': ([('masala-dosa-minimal-potato', 'Main')], [('sambhar', 'Extra'), ('coconut-chutney', 'Extra')]),
}
LUNCH = {  # rice, veg1, veg2, dal(s), curd
 'Mon': ('jeera-rice', 'mix-vegetable', 'green-pumpkin-chatpata', ['dal-tadka-arhar'], 'chaach'),
 'Tue': ('plain-rice-cooked', 'rajma-masala', 'beans-aloo-fry', ['navratan-dal', 'sambhar-extra-with-dal'], 'curd-plain'),
 'Wed': ('plain-rice-cooked', 'kadi-baked-pakore', 'aloo-bhujiya', ['dal-tadka-arhar'], 'raita'),
 'Thu': ('onion-rice', 'chole', 'cabbage-matar', ['dal-tadka-arhar'], 'chaach'),
 'Fri': ('plain-rice-cooked', 'rajma-masala', 'lauki-chana', ['dal-makhni'], 'curd-plain'),
 'Sat': ('plain-rice-cooked', 'aloo-chokha-fry', 'sev-tamatar', ['chana-dal', 'sambhar-extra-with-dal'], 'lassi'),
 'Sun': ('onion-rice', 'soyabean-curry-chunks-little-aloo', 'dahi-tirkari', ['dal-tadka-arhar'], 'raita'),
}
SALAD_L = {'Mon': ['cucumber-carrot-salad', 'onion-laccha'], 'Tue': ['cucumber-carrot-salad', 'onion-laccha'], 'Wed': ['cucumber-carrot-salad'],
           'Thu': ['cucumber-carrot-salad', 'onion-laccha'], 'Fri': ['cucumber-carrot-salad'], 'Sat': ['cucumber-carrot-salad', 'onion-laccha'], 'Sun': ['cucumber-carrot-salad']}
SNK = {'A': ['papdi-chat', 'pav-bhaji-whole-wheat-pav', 'mayo-veg-sandwich', 'aloo-sandwich', 'samosa-chat', 'whole-wheat-red-pasta-with-veg', 'aloo-bonda'],
       'B': ['veg-hakka-noodles-with-tofu', 'chole-kulche', 'aloo-tikki', 'misal-pav', 'sweet-potato-chat', 'whole-wheat-white-sauce-pasta-with-veg', 'pani-puri-sprouts-filling']}
DIN = {  # rice, veg1 (slot), veg2, dal, salads, extras, sweet
 'Mon': ('jeera-rice', ('cabbage-matar', 'Veg 1'), 'chole-curry', 'navratan-dal', ['chickpea-salad'], ['thecha', 'appalam'], 'jalebi-rabdi'),
 'Tue': ('plain-rice-cooked', ('aloo-tomato-sabji', 'Veg 1'), 'black-chana-masala', 'akha-masoor-dal', ['onion-laccha'], ['tomato-chutney'], None),
 'Wed': ('veg-biryani', ('chicken-biryani', 'Non-veg'), 'paneer-lababdar', 'chana-dal', ['vinegar-onion', 'raita'], [], 'gulab-jamun'),
 'Thu': ('plain-rice-cooked', ('dry-aloo-capsicum', 'Veg 1'), 'lobiya-curry', 'dalma', ['cucumber-carrot-salad'], ['garlic-chutney', 'appalam'], None),
 'Fri': ('onion-rice', ('hyderabadi-chicken', 'Non-veg'), 'kadhai-paneer', 'akha-masoor-dal', ['cucumber-carrot-salad'], [], 'fruit-custard'),
 'Sat': ('veg-fried-rice', ('kadhai-mushroom', 'Veg 1'), 'soya-chilli', 'moong-dal', ['chickpea-salad'], ['schezwan-chutney'], None),
 'Sun': ('plain-rice-cooked', ('mughlai-chicken', 'Non-veg'), 'paneer-amritsari', 'dal-tadka-arhar', ['onion-laccha'], ['appalam'], 'ice-cream'),
}
week = {}
for d in DAYS:
    fixed = [i for i in W3[d]['breakfast'] if i['slot'] in ('Fixed', 'Fruit')]
    main, extra = BF[d]
    breakfast = [dict(i) for i in fixed] + [it(x, s) for x, s in main + extra]
    r, v1, v2, dals, curd = LUNCH[d]
    lunch = [it('roti-whole-wheat', 'Roti', 120)] + [it(s, 'Salad') for s in SALAD_L[d]] + [it('pickle', 'Extra'), it('papad-roasted', 'Extra'),
             it(r, 'Rice'), it(v1, 'Veg 1'), it(v2, 'Veg 2')] + [it(x, 'Dal') for x in dals] + [it(curd, 'Curd')]
    r, (v1, s1), v2, dal, sal, ext, sw = DIN[d]
    dinner = [it('roti-whole-wheat', 'Roti', 120), it(r, 'Rice'), it(v1, s1), it(v2, 'Veg 2'), it(dal, 'Dal')] + [it(s, 'Salad') for s in sal] + [it(x, 'Extra') for x in ext]
    if sw: dinner.append(it(sw, 'Sweet'))
    tea = it('tea-coffee-with-milk-and-sugar', 'Beverage', 150); i = DAYS.index(d)
    week[d] = dict(breakfast=breakfast, lunch=lunch, dinner=dinner, snacksA=[it(SNK['A'][i], 'Snack'), tea], snacksB=[it(SNK['B'][i], 'Snack'), tea])
allids = set(D3) | set(dishes)
bad = [x['d'] for w in week.values() for m in w.values() for x in m if x['d'] not in allids]
assert not bad, bad
json.dump(dict(dishes=dishes, week=week), open('src/data/menu.original.json', 'w'), indent=1)
print('new dishes', len(dishes), 'items', sum(len(m) for w in week.values() for m in w.values()))
