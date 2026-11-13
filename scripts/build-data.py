import json, re, sys
raw = json.load(open(sys.argv[1]))
out = sys.argv[2]

def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')

PIECE = {  # name: (label, grams per unit)
 'Roti (whole wheat)':('roti',40),'Boiled egg':('egg',50),'Omelette (1 egg)':('omelette',60),
 'Idli':('idli',50),'Vada':('vada',60),'Paneer paratha':('paratha',140),'Methi/mixed-veg paratha':('paratha',140),
 'Masala dosa (minimal potato)':('dosa',180),'Uttapam (loaded with veg)':('uttapam',100),'Besan chila':('chila',75),
 'Bread (brown/white)':('slice',30),'Banana':('banana',100),'Orange':('orange',130),'Mosambi':('mosambi',130),
 'Guava':('guava',100),'Watermelon':('slice',200),'Musk melon':('slice',150),'Papad (roasted)':('papad',8),
 'Appalam':('appalam',8),'Gulab jamun':('piece',50),'Ice cream':('scoop',60),'Dhokla':('piece',50),
 'Moong dal tikki':('tikki',50),'Paneer-veg brown-bread sandwich':('sandwich',120),'Egg or chana sandwich':('sandwich',120),
 'Tea/coffee with milk and sugar':('cup',150),'Milk (toned)':('glass',150),'Chaach':('glass',150),'Lassi':('glass',200),
 'Plain rice (cooked)':('scoop',80),'Jeera rice':('scoop',80),'Veg fried rice':('scoop',80),
}
EMO = [('roti','🫓'),('paratha','🫓'),('omelette','🍳'),('egg','🥚'),('biryani','🍛'),('rice','🍚'),('chicken','🍗'),
 ('paneer','🧀'),('salad','🥗'),('banana','🍌'),('orange','🍊'),('mosambi','🍊'),('guava','🍐'),('watermelon','🍉'),
 ('musk','🍈'),('milk','🥛'),('tea','☕'),('bread','🍞'),('butter','🧈'),('jam','🍓'),('cornflakes','🥣'),('sprouts','🌱'),
 ('idli','🥟'),('dosa','🥞'),('uttapam','🥞'),('chila','🥞'),('poha','🥘'),('vada','🍩'),('samosa','🥟'),('sandwich','🥪'),
 ('pasta','🍝'),('noodles','🍜'),('pav','🍛'),('dhokla','🍱'),('chutney','🌿'),('thecha','🌶️'),('pickle','🥒'),('papad','🍘'),
 ('appalam','🍘'),('gulab','🍮'),('ice cream','🍨'),('custard','🍧'),('chaach','🥛'),('lassi','🥛'),('raita','🥣'),
 ('pani puri','🥙'),('chole','🫘'),('rajma','🫘'),('soya','🫘'),('soyabean','🫘'),('chana','🫘'),('lobiya','🫘'),
 ('mushroom','🍄'),('sweet potato','🍠'),('baingan','🍆'),('bhindi','🥒'),('cabbage','🥬'),('pumpkin','🎃'),('beans','🫛'),
 ('dal','🍲'),('dalma','🍲'),('sambhar','🍲'),('kadi','🥣'),('curd','🥣'),('onion','🧅'),('mix veg','🥕'),('veg','🥕'),('sev','🍅'),
 ('curry','🍛'),('masala','🍛'),('kulche','🫓'),('misal','🍛'),('tikki','🥔')]
def emoji(n):
    l=n.lower()
    for k,e in EMO:
        if k in l: return e
    return '🍽️'
COLOR_CAT = {}
dishes={}
for l in raw['lib']:
    if l['dish'].startswith('Note:') or l['kcal'] is None: continue
    n=l['dish']; g=l['gpt']
    if n in PIECE: kind='piece'; label,ug=PIECE[n]
    elif g<=40: kind='serving'; label='serving'; ug=g
    else: kind='bowl'; label='bowl'; ug=g
    q=round((g/ug)*2)/2 or 1
    diet='nonveg' if l['diet'] in ('Non-veg',) else ('egg' if l['diet']=='Egg' else 'veg')
    dishes[slug(n)]=dict(id=slug(n),name=n,emoji=emoji(n),cat=l['cat'],diet=diet,
        kcal=l['kcal'],protein=l['protein'],fibre=l['fibre'],take=l['take'],usualG=g,unit=dict(kind=kind,label=label,g=ug),usualQty=q)
# Sambhar etc. fine
week={}
for m in raw['menu']:
    d=m['day']; meal=m['meal']; sid=slug(m['dish'])
    if sid not in dishes: print('missing',m['dish']); continue
    w=week.setdefault(d,dict(breakfast=[],lunch=[],dinner=[],snacksA=[],snacksB=[]))
    key={'Breakfast':'breakfast','Lunch':'lunch','Dinner':'dinner','Snacks W1':'snacksA','Snacks W2':'snacksB'}[meal]
    w[key].append(dict(d=sid,slot=m['slot'],g=m['gpt']))
json.dump(dict(dishes=dishes,week=week),open(out,'w'),ensure_ascii=False,indent=1)
print(len(dishes),{k:{kk:len(vv) for kk,vv in v.items()} for k,v in list(week.items())[:2]})
