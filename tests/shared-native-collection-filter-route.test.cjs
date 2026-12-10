'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const root=path.resolve(process.env.ATLAS_SOURCE || path.join(__dirname,'..'));
const core=require(path.join(root,'core.js'));
const cfg={technologies:{file:'technologies.js',keys:['tech-search','tech-section','tech-tag','tech-stage'],results:'tech-results',reset:'tech-reset',ids:['TECH-0001','TECH-0002'],init:`records.push(...fixtureRows); for(const [id,field] of [['tech-section','section'],['tech-tag','tags'],['tech-stage','stages']]) for(const v of [...new Set(records.flatMap(r=>r[field]))]) $(id).add(new Option(v,v)); catalogReady=true; card=r=>r; if(typeof restoreCollectionFilters==='function')restoreCollectionFilters(); render(); navigateRecordHash(); globalThis.result=()=>matches.map(r=>r.id);`},playbooks:{file:'playbooks.js',keys:['search','tag'],results:'playbook-results',reset:'reset',ids:['PB-01','PB-02'],init:`records=fixtureRows; for(const v of [...new Set(records.flatMap(r=>r.tags))]) $('tag').add(new Option(v,v)); catalogReady=true; drawRecord=r=>r; if(typeof restoreCollectionFilters==='function')restoreCollectionFilters(); render(); navigateRecordHash(); globalThis.result=()=>matching.map(r=>r.id);`}};
function fixture(kind,href,{pending=null,shared=core}={}){
 const c=cfg[kind],location=new URL(href),fields=new Map(),events={},state={atlasNativeSearchQuery:'keep me',other:42}; let writes=0,opened=[];
 const get=id=>{if(c.ids.includes(id))return {querySelector(){return {set open(v){if(v)opened.push(id)}}},scrollIntoView(){}};if(!fields.has(id)){const options=[{value:''}];fields.set(id,{value:'',tagName:c.keys.slice(1).includes(id)?'SELECT':'INPUT',options,add(o){options.push(o)},events:{},addEventListener(n,f){this.events[n]=f},replaceChildren(...rows){this.rows=rows},append(r){this.rows.push(r)}})}return fields.get(id)};
 const fixtureRows=c.ids.map((id,i)=>({id,name:i?'Beta':'Alpha',title:i?'Beta':'Alpha',what:'Example',edge:'Advantage',section:i?'Other':'Core',tags:[i?'Second':'First'],stages:[i?'Evaluate':'Train'],alternatives:[],technologies:[],problem:'Test',rationale:'Test',first_step:'Test',validation:'Test',caveat:'Test'}));
 const history={state,replaceState(next,_title,href){assert.equal(next,state);location.href=href;writes++}};
 const raw=fs.readFileSync(path.join(root,c.file),'utf8');
 const startup=raw.match(/catalogReady = true;\s*if \(collectionFilterPending\) \{[^}]+\}\s*else \{[^}]+\}\s*navigateRecordHash\(\);/);
 const initialize=startup ? c.init.replace(/catalogReady=true;.*?globalThis.result=/, (kind==='technologies'?'card=r=>r; ':'drawRecord=r=>r; ')+(pending===null?'':`$(${JSON.stringify(c.keys[0])}).value=pending; applyCollectionFilters(); `)+startup[0]+' globalThis.result=') : c.init;
 const source=raw.replace(/(?:start|load)\(\);\s*\}\)\(\);\s*$/,initialize+'\n})();');
 const context={location,history,URL,URLSearchParams,fixtureRows,Option:class{constructor(label,value){this.label=label;this.value=value}},pending,window:{AtlasCore:shared,addEventListener(name,fn){events[name]=fn}},document:{getElementById:get,createElement(){return {}}}};
 vm.runInNewContext(source,context);
 return {c,location,history,get,result:()=>Array.from(context.result()),writes:()=>writes,opened,events,filter(query,facet){get(c.keys[0]).value=query;get(c.keys[0]).events.input();if(facet!==undefined){const id=c.keys[kind==='technologies'?2:1];get(id).value=facet;get(id).events.change()}},reset(){get(c.reset).onclick()}};
}
for(const kind of Object.keys(cfg)){
 const c=cfg[kind],base='https://aiupdates.app/'+c.file.replace('.js','.html');
 test(kind+' preserves filters and unrelated query/history state through reload and reset',()=>{
  const f=fixture(kind,base+'?keep=yes'); f.filter(c.ids[0],'First'); assert.deepEqual(f.result(),[c.ids[0]]);assert.equal(f.location.searchParams.get('q'),c.ids[0]);assert.equal(f.location.searchParams.get('tag'),'First');assert.equal(f.location.searchParams.get('keep'),'yes');
  const reopened=fixture(kind,f.location.href); assert.deepEqual(reopened.result(),[c.ids[0]]);assert.equal(reopened.get(c.keys[0]).value,c.ids[0]);reopened.reset();assert.deepEqual(reopened.result(),c.ids);assert.equal(reopened.location.search,'?keep=yes');
 });
 test(kind+' stale record fragments do not erase an ordinary filtered view on reload',()=>{
  const f=fixture(kind,base+'#'+c.ids[0]);f.filter(c.ids[1]);assert.equal(f.location.hash,'');assert.deepEqual(fixture(kind,f.location.href).result(),[c.ids[1]]);
 });
 test(kind+' explicit known record link wins if restored filters hide it',()=>{
  const f=fixture(kind,base+'?q='+c.ids[1]+'#'+c.ids[0]);assert.deepEqual(f.result(),c.ids);assert.equal(f.location.hash,'#'+c.ids[0]);assert.equal(f.location.searchParams.has('q'),false);assert.ok(f.opened.includes(c.ids[0]));
 });
 test(kind+' preserves user-entered search while the catalog is loading',()=>{
  const f=fixture(kind,base+'?q='+c.ids[0]+'&keep=yes',{pending:c.ids[1]}); assert.deepEqual(f.result(),[c.ids[1]]);assert.equal(f.location.searchParams.get('q'),c.ids[1]);assert.equal(f.location.searchParams.get('keep'),'yes');
 });
 test(kind+' keeps ordinary filtering usable if an older shared core is cached',()=>{
  const f=fixture(kind,base,{shared:{matches:core.matches}});f.filter(c.ids[0]);assert.deepEqual(f.result(),[c.ids[0]]);f.reset();assert.deepEqual(f.result(),c.ids);
 });
 test(kind+' ignores duplicate search parameters and invalid facet without altering the supplied URL',()=>{
  const f=fixture(kind,base+'?q=Alpha&q=Beta&tag=invalid#main');assert.deepEqual(f.result(),c.ids);assert.equal(f.writes(),0);assert.equal(f.location.hash,'#main');
 });
}
