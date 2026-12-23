import json,re,os,glob
R='/home/claude/apartment3d/'
L=json.load(open('/tmp/texts2.json'))
src={f:open(f).read() for f in glob.glob(R+'src/**/*.ts*',recursive=True)}
allsrc='\n'.join(src.values())
dead=[]
def used(o):
    f=o['f']; k=o['key'].strip("'\"")
    if f=='src/i18n.ts' and o['kind']=='pair':
        rest='\n'.join(v for p,v in src.items() if not p.endswith('src/i18n.ts'))
        return bool(re.search(r"['\"`]"+re.escape(k)+r"['\"`]",rest)) or any(k.startswith(x) for x in ('status','season','style','f_','w_'))
    if o['kind']=='pair' and re.search(r'(pages/|Nav|Footer|SideMenu|SiteSpin)',f):
        t=src[R+f]
        if re.search(r'\bTX\b',t) and re.search(r'^  '+re.escape(k)+r':',t,re.M):
            return len(re.findall(r'\b(?:TX|NAV|N)\.'+re.escape(k)+r'\b',allsrc))>0 or not re.search(r'const TX = \{[^}]*?\b'+re.escape(k)+r':',t,re.S)
    return True
WH=[ # order, file test, tab, place
 ('Nav.tsx','Menu and footer'),('SideMenu','Menu and footer'),('Footer.tsx','Menu and footer'),
 ('HomePage','Home page (for developers)'),('ProjectPage','Project page'),('SiteSpin','Project page: rotating view'),
 ('content/site.ts','Project facts, FAQ, loans, About'),
 ('i18n.ts','3D viewer and shared words'),('Panel.tsx','3D viewer: apartment panel'),('SceneLabels','3D viewer and shared words'),('PlanSvg','3D viewer and shared words'),('data/building.ts','3D viewer and shared words'),('data/real.ts','Project facts, FAQ, loans, About'),
 ('content/tours.ts','360° tours'),('ReservePage','Online reservation'),('SavedPage','Saved apartments'),('ContactPage','Contact page'),('AboutPage','About page'),('Settings','3D viewer and shared words'),('index.html','Browser tab title'),
 ('AdminPage','Admin: requests and apartments'),('ReservationsTab','Admin: reservations'),('ProjectsTab','Admin: projects'),('QrPage','QR brochure page'),('worker','Telegram messages')]
staff=('Admin','QR','Telegram')
rows=[]
def place(f):
    for i,(a,b) in enumerate(WH):
        if a in f: return i,b
for o in L:
    if re.search(r'Editor|ImportPage|sample\.ts|unitTypes',o['f']): continue
    if o['kind'] in('template','jsx'): continue
    if not o['mn'].strip() or o['mn'] in('МН','Монгол','м²','Баяр'): continue
    if o['mn'].startswith('<title>'): o['mn']=re.sub('<.*?>','',o['mn'])
    if o['mn'].strip().startswith('Зураг') and False: pass
    p=place(o['f'])
    if not p: print('NOPLACE',o['f']); continue
    if o['f'].endswith('content/site.ts') and any(a<=o['line']<=b for a,b in [(57, 74), (118, 122), (90, 92)]): dead.append(o['f']+' | '+o['mn']); continue
    if not used(o): dead.append(o['f']+' '+o['key']+' | '+o['mn']); continue
    rows.append((p[0],p[1],o['mn'].strip(),o['en'].strip(),f"{o['f']}:{o['line']}"))
def man(f,mn,en,ref=None):
    p=place(f); rows.append((p[0],p[1],mn,en,(ref or f)+' (template)'))
man('ReservePage','Талууд: «{компани}» (цаашид «Гүйцэтгэгч») болон {нэр} (цаашид «Захиалагч»).','Parties: "{company}" (the Developer) and {name} (the Buyer).','src/site/pages/ReservePage.tsx:72')
man('data/building.ts','{n} тэрбум ₮','{n} billion ₮','src/data/building.ts:248'); man('data/building.ts','{n} сая ₮','{n} million ₮','src/data/building.ts:249')
a='src/admin/AdminPage.tsx:'
for mn,en,l in [('Төрлийг Secret болгоод ADMIN_PASSWORD нэртэй урт нууц үг нэмнэ. Энэ нь энэ хуудасны нууц үг.','Set the type to Secret and add a long password named ADMIN_PASSWORD. It is the password of this page.',537),
 ('Telegram (заавал биш): Telegram дээр @BotFather-д /newbot гэж бичээд бот үүсгэнэ, өгсөн token-ийг TELEGRAM_BOT_TOKEN нэрээр нэмнэ. Ботоо хүсэлт хүлээн авах группт нэмээд, группын chat id-г TELEGRAM_CHAT_ID нэрээр нэмнэ.','Telegram (optional): write /newbot to @BotFather, add the token as TELEGRAM_BOT_TOKEN, add the bot to your group and the group chat id as TELEGRAM_CHAT_ID.',540),
 ('Хадгалсны дараа хуудсаа шинэчилнэ.','Refresh this page after saving.',543)]: man('AdminPage',mn,en,a+str(l))
w='worker/index.ts:'
for mn,en,l in [('🏠 Шинэ хүсэлт: {хаана}','🏠 New request: {where}',169),('📝 Онлайн захиалга (туршилт) {дугаар}: {хаана}','📝 Online reservation (test) {ref}: {where}',226),('🌍 Гадаадад: {улс}','🌍 Abroad: {country}',226),('ТҮРЭЭС: үйлчилгээний төв, {талбай}','LEASE: service centre, {unit}',168),('{n}-р байр, {тоот} тоот','Building {n}, apartment {unit}',168)]: man('worker',mn,en,w+str(l))
EN={'хөгжүүлэгч / компани':'developer / company','төслийн ерөнхий асуулт':'general question about the project','ерөнхий':'general','Жишээ Констракшн ХХК':'Sample Construction LLC (placeholder company)','Жишээ хотхон':'Sample complex (placeholder project name)','Bayasakh3D — 3D орон сууц':'Bayasakh3D — 3D apartments','Шинэ':'New','Холбогдсон':'Contacted','Үзлэг товлосон':'Viewing booked','Гэрээ хийсэн':'Contract signed','Татгалзсан':'Declined','Боломжтой':'Available','Захиалагдсан':'Reserved','Зарагдсан':'Sold'}
RM=dict(re.findall(r"\[/\^(.+?)/i, '(.+?)'\]",open(R+'src/i18n.ts').read()))
rm={}
for k,v in RM.items(): rm.setdefault(v,re.sub(r"\\\+",'+',k).replace('teachers.{0,2}\\s*room','teachers’ room').replace('children.s','children’s').capitalize())
seen={};order=[]
for i,pl,mn,en,ref in sorted(rows,key=lambda r:(r[0])):
    en=en or EN.get(mn) or rm.get(mn,'')
    tab='Staff pages' if pl.startswith(staff) else 'Website'
    k=(tab,mn)
    if k in seen: s=seen[k]; s['refs'].append(ref); (pl in s['where']) or s['where'].append(pl); en and en not in s['en'] and s['en'].append(en)
    else: seen[k]={'tab':tab,'mn':mn,'en':[en] if en else [],'where':[pl],'refs':[ref]}; order.append(k)
from openpyxl import Workbook
from openpyxl.styles import Alignment,PatternFill,Font
wb=Workbook(); wb.remove(wb.active); m=[]
for tab,pre in(('Website','W'),('Staff pages','S')):
    ws=wb.create_sheet(tab); ws.append(['No.','Text now','Your correction','English','Where'])
    n=0
    for k in order:
        if k[0]!=tab: continue
        n+=1; s=seen[k]; s['id']=f'{pre}{n}'; m.append(s)
        ws.append([s['id'],s['mn'],None,' / '.join(s['en']),', '.join(s['where'])])
        for c in ws[ws.max_row]: c.alignment=Alignment(wrap_text=True,vertical='top'); c.data_type=='f' and setattr(c,'data_type','s')
        ws.cell(ws.max_row,3).fill=PatternFill('solid',fgColor='FFF9E5')
    for c in ws[1]: c.fill=PatternFill('solid',fgColor='F3F3F3')
    for c,wd in zip('ABCDE',(7,42,42,40,26)): ws.column_dimensions[c].width=wd
    ws.freeze_panes='A2'; ws.auto_filter.ref=f'A1:E{ws.max_row}'
    print(tab,n)
wb.save('/home/claude/ext/texts.xlsx')
json.dump(m,open(R+'tools/texts/mongolian_texts.json','w'),ensure_ascii=False,indent=1)
print('no english:',[s['mn'] for s in m if not s['en']]); print('DEAD',len(dead)); print('\n'.join(dead))
for s in m: 
    if s['tab']=='Website': print(s['id'],'|',s['mn'],'|',' / '.join(s['en'])[:60])
