const ts=require('/opt/node-tools/node_modules/typescript'),fs=require('fs'),path=require('path')
const root='/home/claude/apartment3d/',cyr=/[А-Яа-яЁёӨөҮү]/
const files=[];(function w(d){for(const f of fs.readdirSync(root+d,{withFileTypes:true})){const p=d+'/'+f.name;if(f.isDirectory())w(p);else if(/\.(tsx?|json)$/.test(p)&&!/city\.json/.test(p))files.push(p)}})('src');(function w(d){if(!fs.existsSync(root+d))return;for(const f of fs.readdirSync(root+d,{withFileTypes:true})){const p=d+'/'+f.name;if(f.isDirectory())w(p);else if(/\.tsx?$/.test(p))files.push(p)}})('worker')
const out=[];const lit=n=>n&&(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))?n.text:null
for(const f of files){const src=fs.readFileSync(root+f,'utf8')
 if(f.endsWith('.json')){const seen=new Set();(function j(o,k){if(typeof o==='string'){if(cyr.test(o)&&!seen.has(o)){seen.add(o);out.push({f,line:0,mn:o,en:'',key:k,kind:'json'})}}else if(o&&typeof o==='object')for(const i in o)j(o[i],i)})(JSON.parse(src),'');continue}
 const sf=ts.createSourceFile(f,src,99,true,f.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
 const nameOf=n=>{for(let p=n.parent;p;p=p.parent){if(ts.isPropertyAssignment(p))return p.name.getText(sf);if(ts.isVariableDeclaration(p))return p.name.getText(sf)}return ''}
 const add=(n,mn,en,kind)=>out.push({f,line:sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1,mn,en:en||'',key:nameOf(n),kind})
 ;(function v(n){
  if(ts.isCallExpression(n)&&n.arguments.length===2&&lit(n.arguments[0])!==null&&lit(n.arguments[1])!==null&&cyr.test(lit(n.arguments[0]))){add(n,lit(n.arguments[0]),lit(n.arguments[1]),'pair');return}
  if(ts.isObjectLiteralExpression(n)){const g=k=>{const p=n.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(sf)===k);return p&&lit(p.initializer)};if(g('mn')!=null&&g('en')!=null){add(n,g('mn'),g('en'),'pair');return}}
  const s=lit(n);if(s!==null&&cyr.test(s))add(n,s,'','lone')
  else if(ts.isTemplateExpression(n)&&cyr.test(n.getText(sf)))add(n,n.getText(sf).slice(1,-1),'','template')
  else if(ts.isJsxText(n)&&cyr.test(n.text))add(n,n.text.trim().replace(/\s+/g,' '),'','jsx')
  ts.forEachChild(n,v)})(sf)}
const h=fs.readFileSync(root+'index.html','utf8');h.split('\n').forEach((l,i)=>cyr.test(l)&&out.push({f:'index.html',line:i+1,mn:l.trim(),en:'',key:'',kind:'html'}))
fs.writeFileSync('/tmp/texts.json',JSON.stringify(out,null,1))
const c={};out.forEach(o=>{const k=o.f+' '+o.kind;c[k]=(c[k]||0)+1});console.log(out.length,JSON.stringify(c,null,1))
for(const o of out)if(o.kind!=='pair')console.log(o.f.split('/').pop()+':'+o.line+' ['+o.kind+'] '+o.key+' | '+o.mn.slice(0,130))
