// pairs for {mn:{k:..},en:{k:..}} dictionaries, `cond ? 'mn' : 'en'`, on top of the first list
const ts=require('/opt/node-tools/node_modules/typescript'),fs=require('fs')
const root='/home/claude/apartment3d/',cyr=/[А-Яа-яЁёӨөҮү]/
let L=JSON.parse(fs.readFileSync('/tmp/texts.json'))
const lit=n=>n&&(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))?n.text:null
for(const f of new Set(L.filter(o=>o.kind!=='pair'&&/tsx?$/.test(o.f)).map(o=>o.f))){
 const src=fs.readFileSync(root+f,'utf8'),sf=ts.createSourceFile(f,src,99,true,f.endsWith('x')?4:3),m={}
 const put=(a,b)=>{if(a&&b&&cyr.test(a)&&!cyr.test(b))m[a]=b}
 const zip=(a,b)=>{if(!a||!b)return;if(ts.isParenthesizedExpression(a))a=a.expression;if(ts.isParenthesizedExpression(b))b=b.expression;const t=n=>lit(n)??(ts.isTemplateExpression(n)?n.getText(sf).slice(1,-1):null)
  if(ts.isObjectLiteralExpression(a)&&ts.isObjectLiteralExpression(b)){for(const p of a.properties){if(!p.name||!p.initializer)continue;const q=b.properties.find(q=>q.name&&q.name.getText(sf)===p.name.getText(sf));q&&zip(p.initializer,q.initializer)}}
  else if(ts.isArrayLiteralExpression(a)&&ts.isArrayLiteralExpression(b))a.elements.forEach((e,i)=>zip(e,b.elements[i]))
  else put(t(a),t(b))}
 ;(function v(n){if(ts.isObjectLiteralExpression(n)){const g=k=>n.properties.find(p=>p.name&&p.name.getText(sf)===k)?.initializer;zip(g('mn'),g('en'))}
  if(ts.isConditionalExpression(n))zip(n.whenTrue,n.whenFalse),zip(n.whenFalse,n.whenTrue);ts.forEachChild(n,v)})(sf)
 for(const o of L)if(o.f===f&&!o.en&&m[o.mn])o.en=m[o.mn]
}
fs.writeFileSync('/tmp/texts2.json',JSON.stringify(L))
for(const o of L)if(!o.en)console.log(o.f.split('/').pop()+':'+o.line+' '+o.mn.slice(0,90))
