const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../public',p),'utf8');
const locales=['ms','ms-MY','ms-BN','ms_MY','ms-SG','ms-MY-u-nu-latn'];
const scripts=s=>[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
function doc(){
  const nodes={};
  return {nodes,documentElement:{},querySelector(){return this.getElementById('store-list');},getElementById(id){return nodes[id]||=(
    {textContent:'',dataset:{},attrs:{'aria-disabled':'true'},classes:new Set(),
      setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];if(k==='href')delete this.href;},
      addEventListener(k,fn){this[k]=fn;},classList:{toggle(){}}});}};
}
test('Malay legal documents preserve English sections, fact markers and effective dates',()=>{
  function verifyStructure(ms, en) {
    const count = (source, pattern) => (source.match(pattern) || []).length;
    const facts = source => [...source.matchAll(/data-policy-fact="([^"]+)"/g)].map(match => match[1]).sort();
    for (const tag of [/<h2>[0-9]+\./g, /<h3>/g, /<li>/g, /<tr>/g]) {
      assert.equal(count(ms, tag), count(en, tag));
    }
    assert.equal(count(ms, /<h2>[0-9]+\./g), 15);
    assert.deepEqual(facts(ms), facts(en));
    assert.match(ms, /<html lang="ms">/);
    assert.match(ms, /<strong>Tarikh kuat kuasa:<\/strong> 27 Oktober 2026/);
    assert.match(ms, /Lemera/);
    assert.match(ms, /hos/);
    assert.doesNotMatch(ms, /\uFFFD|<html lang="en">/);
  }
  for(const suffix of ['','-eea-uk','-us-ca']){
    const ms=read(`privacy/ms/v1.4/ms${suffix}.html`), en=read(`privacy/en/v1.4/en${suffix}.html`);
    verifyStructure(ms,en);
    assert.match(ms,/<strong>Versi:<\/strong> 1\.4/);
    assert.match(ms,/Google ML Kit/);
    assert.match(ms,/ZXing-C\+\+/);
  }
  const terms=read('terms/ms/v1.2/index.html');
  verifyStructure(terms,read('terms/en/v1.2/index.html'));
  assert.match(terms,/<time datetime="2026-11-20">20 November 2026<\/time>/);
  assert.match(terms,/<strong>Versi:<\/strong> 1\.2/);
  assert.match(terms,/Free Host/);
});
test('Malay licenses preserve every package, version, scope, license and MPL/source target',()=>{
  const en=read('licenses/releases/android-1.1.0-13/en/index.html');
  const ms=read('licenses/releases/android-1.1.0-13/ms/index.html');
  const tbody=s=>s.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  assert.equal(tbody(ms),tbody(en));
  assert.equal((tbody(ms).match(/<tr>/g)||[]).length,235);
  const links=s=>[...s.matchAll(/href="(\.\.\/(?:data|sources)\/[^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(links(ms),links(en));
});
for(const locale of locales)test(`Malay ${locale}: directory routes and explicit chooser preserved`,()=>{
  for(const [page,target] of [['privacy','/privacy/ms/v1.4/'],['terms','/terms/ms/v1.2/'],['licenses','/licenses/releases/android-1.1.0-13/ms/']]){
    let destination; const location={search:'',replace:v=>destination=v};
    const env={navigator:{language:locale},location,window:{location},URLSearchParams};
    vm.runInNewContext(scripts(read(page+'/index.html'))[0],env);assert.equal(destination,target);
    destination=undefined;location.search='?choose=1';
    vm.runInNewContext(scripts(read(page+'/index.html'))[0],env);assert.equal(destination,undefined);
  }
});
for(const locale of locales)test(`Malay ${locale}: Home brand, legal links and switching back`,()=>{
  const document=doc(); const context={document,navigator:{language:locale},location:{search:''},URLSearchParams};
  scripts(read('index.html')).forEach(s=>vm.runInNewContext(s,context));
  assert.equal(document.documentElement.lang,'ms');assert.match(document.nodes['service-name-text'].textContent,/Lemera/);
  assert.equal(document.nodes.privacy.href,'/privacy/ms/v1.4/ms.html');
  assert.equal(document.nodes['nav-terms'].href,'/terms/ms/v1.2/');
  assert.equal(document.nodes['nav-home'].href,'/?lang=ms');
  assert.equal(document.nodes.language.attrs['aria-label'],'Bahasa');
  for(const language of ['ko','en','es','fr','pt','id','de','ja','hi','bn','mr','te','ta','tr','vi','ms']){
    document.nodes.language.value=language;document.nodes.language.change();
    assert.equal(document.documentElement.lang,language);
    assert.equal(document.nodes['service-name-link'].href,'/names/#'+language);
  }
});
for(const locale of locales)for(const userAgent of ['Android','iPhone','Macintosh'])test(`Malay ${locale} ${userAgent}: Join and Download preserve store readiness and local links`,()=>{
  const navigator={language:locale,userAgent,platform:'MacIntel',maxTouchPoints:0};
  const config={googlePlayUrl:'https://play.google.com/store/apps/details?id=com.meroviq.lemera',appStoreUrl:''};
  const join=require('../public/join/join.js'); const j=doc();join.mount(j,navigator,config,join);
  assert.equal(j.documentElement.lang,'ms');assert.equal(j.nodes.brand.textContent,'Lemera');
  assert.equal(j.nodes.play.href,config.googlePlayUrl);assert.equal(j.nodes.apple.href,undefined);
  assert.equal(j.nodes.privacy.href,'/privacy/ms/v1.4/');
  assert.equal(j.nodes.terms.href,'/terms/ms/v1.2/');
  assert.equal(j.nodes['join-title'].textContent,'Sertai kumpulan Lemera');
  assert.equal(j.nodes.brand.href,'/?lang=ms');
  assert.match(j.nodes['join-note'].textContent,/hos/);
  assert.equal(j.nodes.language.attrs['aria-label'],'Bahasa');
  const document=doc();vm.runInNewContext(read('download/download.js'),{document,navigator,window:{LEMERA_DOWNLOAD_CONFIG:config}});
  assert.equal(document.documentElement.lang,'ms');assert.equal(document.nodes['download-title'].textContent,'Muat turun Lemera');
  assert.equal(document.nodes['play-store-link'].href,config.googlePlayUrl);
  assert.equal(document.nodes['app-badge'].textContent,'Akan datang');
  assert.equal(document.nodes['download-foot-privacy'].href,'/privacy/ms/v1.4/');
  assert.equal(document.nodes['download-foot-terms'].href,'/terms/ms/v1.2/');
  assert.equal(document.nodes['download-foot-licenses'].href,'/licenses/ms/');
  assert.equal(document.nodes['download-brand'].href,'/?lang=ms');
  assert.equal(document.nodes['download-language'].attrs['aria-label'],'Bahasa');
  document.nodes['download-language'].value='en';document.nodes['download-language'].onchange();
  assert.equal(document.documentElement.lang,'en');assert.equal(document.nodes['play-store-link'].href,config.googlePlayUrl);
});

test('Malay can be selected from every existing current legal translation',()=>{
  for (const language of ['en','ko','es','fr','pt','id','de','ja','hi','bn','mr','te','ta','tr','vi']) {
    assert.ok(read(`terms/${language}/v1.2/index.html`).includes('href="/terms/ms/v1.2/">Bahasa Melayu'));
    for(const suffix of ['','-eea-uk','-us-ca']){
      const document=read(`privacy/${language}/v1.4/${language}${suffix}.html`);
      assert.ok(document.includes(`href="/privacy/ms/v1.4/ms${suffix}.html">Bahasa Melayu`));
    }
    assert.ok(read(`licenses/releases/android-1.1.0-13/${language}/index.html`).includes('href="../ms/">Bahasa Melayu'));
  }
});
