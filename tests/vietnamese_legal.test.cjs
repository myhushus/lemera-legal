const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../public',p),'utf8');
const locales=['vi','vi-VN','vi-VN-u-nu-latn','vi_VN','vi-US'];
const scripts=s=>[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
function doc(){
  const nodes={};
  return {nodes,documentElement:{},querySelector(){return this.getElementById('store-list');},getElementById(id){return nodes[id]||=(
    {textContent:'',dataset:{},attrs:{'aria-disabled':'true'},classes:new Set(),
      setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];if(k==='href')delete this.href;},
      addEventListener(k,fn){this[k]=fn;},classList:{toggle(){}}});}};
}
test('Vietnamese legal documents preserve English sections, fact markers and effective dates',()=>{
  function verifyStructure(vi, en) {
    const count = (source, pattern) => (source.match(pattern) || []).length;
    const facts = source => [...source.matchAll(/data-policy-fact="([^"]+)"/g)].map(match => match[1]).sort();
    for (const tag of [/<h2>[0-9]+\./g, /<h3>/g, /<li>/g, /<tr>/g]) {
      assert.equal(count(vi, tag), count(en, tag));
    }
    assert.equal(count(vi, /<h2>[0-9]+\./g), 15);
    assert.deepEqual(facts(vi), facts(en));
    assert.match(vi, /<html lang="vi">/);
    assert.match(vi, /27 tháng 10 năm 2026/);
    assert.match(vi, /Lemera/);
    assert.match(vi, /Chủ nhóm/);
    assert.doesNotMatch(vi, /\uFFFD|<html lang="en">/);
  }
  for(const suffix of ['','-eea-uk','-us-ca']){
    const vi=read(`privacy/vi/v1.4/vi${suffix}.html`), en=read(`privacy/en/v1.4/en${suffix}.html`);
    verifyStructure(vi,en);
    assert.match(vi,/Google ML Kit/);
  }
  const terms=read('terms/vi/v1.2/index.html');
  verifyStructure(terms,read('terms/en/v1.2/index.html'));
  assert.match(terms,/<time datetime="2026-11-20">20 tháng 11 năm 2026<\/time>/);
  assert.match(terms,/Free Host/);
});
test('Vietnamese licenses preserve every package, version, scope, license and MPL/source target',()=>{
  const en=read('licenses/releases/android-1.1.0-13/en/index.html');
  const vi=read('licenses/releases/android-1.1.0-13/vi/index.html');
  const tbody=s=>s.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  assert.equal(tbody(vi),tbody(en));
  assert.equal((tbody(vi).match(/<tr>/g)||[]).length,235);
  const links=s=>[...s.matchAll(/href="(\.\.\/(?:data|sources)\/[^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(links(vi),links(en));
});
for(const locale of locales)test(`Vietnamese ${locale}: directory routes and explicit chooser preserved`,()=>{
  for(const [page,target] of [['privacy','/privacy/vi/v1.4/'],['terms','/terms/vi/v1.2/'],['licenses','/licenses/releases/android-1.1.0-13/vi/']]){
    let destination; const location={search:'',replace:v=>destination=v};
    const env={navigator:{language:locale},location,window:{location},URLSearchParams};
    vm.runInNewContext(scripts(read(page+'/index.html'))[0],env);assert.equal(destination,target);
    destination=undefined;location.search='?choose=1';
    vm.runInNewContext(scripts(read(page+'/index.html'))[0],env);assert.equal(destination,undefined);
  }
});
for(const locale of locales)test(`Vietnamese ${locale}: Home brand, legal links and switching back`,()=>{
  const document=doc(); const context={document,navigator:{language:locale},location:{search:''},URLSearchParams};
  scripts(read('index.html')).forEach(s=>vm.runInNewContext(s,context));
  assert.equal(document.documentElement.lang,'vi');assert.match(document.nodes['service-name-text'].textContent,/Lemera/);
  assert.equal(document.nodes.privacy.href,'/privacy/vi/v1.4/vi.html');
  assert.equal(document.nodes['nav-terms'].href,'/terms/vi/v1.2/');
  assert.equal(document.nodes['nav-home'].href,'/?lang=vi');
  assert.equal(document.nodes.language.attrs['aria-label'],'Ngôn ngữ');
  for(const language of ['ko','en','es','fr','pt','id','de','ja','hi','bn','mr','te','ta','tr','vi']){
    document.nodes.language.value=language;document.nodes.language.change();
    assert.equal(document.documentElement.lang,language);
    assert.equal(document.nodes['service-name-link'].href,'/names/#'+language);
  }
});
for(const locale of locales)for(const userAgent of ['Android','iPhone','Macintosh'])test(`Vietnamese ${locale} ${userAgent}: Join and Download preserve store readiness and local links`,()=>{
  const navigator={language:locale,userAgent,platform:'MacIntel',maxTouchPoints:0};
  const config={googlePlayUrl:'https://play.google.com/store/apps/details?id=com.meroviq.lemera',appStoreUrl:''};
  const join=require('../public/join/join.js'); const j=doc();join.mount(j,navigator,config,join);
  assert.equal(j.documentElement.lang,'vi');assert.equal(j.nodes.brand.textContent,'Lemera');
  assert.equal(j.nodes.play.href,config.googlePlayUrl);assert.equal(j.nodes.apple.href,undefined);
  assert.equal(j.nodes.privacy.href,'/privacy/vi/v1.4/');
  assert.equal(j.nodes.brand.href,'/?lang=vi');
  assert.match(j.nodes['join-note'].textContent,/Chủ nhóm/);
  assert.equal(j.nodes.language.attrs['aria-label'],'Ngôn ngữ');
  const document=doc();vm.runInNewContext(read('download/download.js'),{document,navigator,window:{LEMERA_DOWNLOAD_CONFIG:config}});
  assert.equal(document.documentElement.lang,'vi');assert.equal(document.nodes['download-title'].textContent,'Tải Lemera');
  assert.equal(document.nodes['play-store-link'].href,config.googlePlayUrl);
  assert.equal(document.nodes['app-badge'].textContent,'Sắp ra mắt');
  assert.equal(document.nodes['download-foot-privacy'].href,'/privacy/vi/v1.4/');
  assert.equal(document.nodes['download-brand'].href,'/?lang=vi');
  assert.equal(document.nodes['download-language'].attrs['aria-label'],'Ngôn ngữ');
  document.nodes['download-language'].value='en';document.nodes['download-language'].onchange();
  assert.equal(document.documentElement.lang,'en');assert.equal(document.nodes['play-store-link'].href,config.googlePlayUrl);
});

test('Vietnamese can be selected from every existing current legal translation',()=>{
  for (const language of ['en','ko','es','fr','pt','id','de','ja','hi','bn','mr','te','ta','tr']) {
    assert.ok(read(`terms/${language}/v1.2/index.html`).includes('href="/terms/vi/v1.2/">Tiếng Việt'));
    for(const suffix of ['','-eea-uk','-us-ca']){
      const document=read(`privacy/${language}/v1.4/${language}${suffix}.html`);
      assert.ok(document.includes(`href="/privacy/vi/v1.4/vi${suffix}.html">Tiếng Việt`));
    }
    assert.ok(read(`licenses/releases/android-1.1.0-13/${language}/index.html`).includes('href="../vi/">Tiếng Việt'));
  }
});
