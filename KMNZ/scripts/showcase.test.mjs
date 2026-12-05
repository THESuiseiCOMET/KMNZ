import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
import ts from 'typescript'
import {loadTypeScript} from './load-typescript.mjs'
const require=createRequire(import.meta.url)
const {createElement}=require('react')
const {renderToStaticMarkup}=require('react-dom/server')
const siteRules=await loadTypeScript(new URL('../src/lib/siteRoute.ts',import.meta.url))
const locationRules=await loadTypeScript(new URL('../src/lib/musicLocation.ts',import.meta.url))
const rules=await loadTypeScript(new URL('../src/lib/showcase.ts',import.meta.url))
const hookSource=await readFile(new URL('../src/hooks/useShowcase.ts',import.meta.url),'utf8')
const compile=(source,jsx=false)=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,...(jsx?{jsx:ts.JsxEmit.ReactJSX}:{})}}).outputText

function harness({page='home',saved=null,reduced=false,mobile=false,unavailable=false}={}){
  let cursor=0;const slots=[],pending=[],timers=new Map(),listeners=new Set();let serial=0
  const storage={getItem(){if(unavailable)throw Error('unavailable');return saved},setItem(key,value){assert.equal(key,rules.showcaseSessionKey);if(unavailable)throw Error('unavailable');saved=value}}
  const doc={documentElement:{style:{overflow:'clip'}},body:{},activeElement:null,getElementById:()=>main,querySelector:()=>menu}
  class Element{isConnected=true;visible=true;getClientRects(){return this.visible?[{}]:[]};focus(options){assert.equal(options.preventScroll,true);doc.activeElement=this}}
  const main=new Element(),enter=new Element(),back=new Element(),menu=new Element()
  doc.activeElement=doc.body
  const media={matches:reduced,addEventListener(name,fn){assert.equal(name,'change');listeners.add(fn)},removeEventListener(name,fn){listeners.delete(fn)}}
  const mobileListeners = new Set()
  const phone = {
    matches: mobile,
    addEventListener(name,fn){assert.equal(name,'change');mobileListeners.add(fn)},
    removeEventListener(name,fn){mobileListeners.delete(fn)},
  }
  const win={get sessionStorage(){if(unavailable)throw Error('unavailable');return storage},matchMedia:query=>query.includes('prefers-reduced-motion')?media:phone,setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial},clearTimeout:id=>timers.delete(id)}
  const react={
    useState(initial){const i=cursor++;slots[i]??={value:typeof initial==='function'?initial():initial};return[slots[i].value,next=>{slots[i].value=typeof next==='function'?next(slots[i].value):next}]},
    useRef(initial){const i=cursor++;return slots[i]??={current:initial}},
    useCallback(fn,deps){const i=cursor++;if(!slots[i]||deps.some((v,j)=>!Object.is(v,slots[i].deps[j])))slots[i]={fn,deps};return slots[i].fn},
    useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j])))pending.push(()=>{old?.cleanup?.();slots[i]={deps,effect:fn,cleanup:fn()}})}
  }
  react.useLayoutEffect=react.useEffect
  const module={exports:{}}
  new Function('require','module','exports','window','document','HTMLElement',compile(hookSource))(name=>name==='react'?react:rules,module,module.exports,win,doc,Element)
  return {
    render(nextPage=page, readingComic=false){cursor=0;const value=module.exports.useShowcase(nextPage,readingComic);value.enterButton.current=enter;value.returnButton.current=back;pending.splice(0).forEach(fn=>fn());return value},
    expire(){const jobs=[...timers.values()];timers.clear();jobs.forEach(job=>job.fn())},
    reduce(){media.matches=true;[...listeners].forEach(fn=>fn())},
    resizePhone(matches){phone.matches=matches;[...mobileListeners].forEach(fn=>fn())},
    mobileListeners,
    unmount(){slots.forEach(slot=>slot?.cleanup?.())},
    replayEffects(){slots.forEach(slot=>{if(slot?.effect){slot.cleanup?.();slot.cleanup=slot.effect()}})},
    doc,main,enter,back,menu,timers,listeners,storage,stored:()=>saved
  }
}

test('ordinary first visit opens showcase; entered sessions and explicit content routes bypass it',()=>{
  assert.equal(rules.initialShowcasePhase('home'), 'showcase')
  assert.equal(rules.initialShowcasePhase('home',{getItem:()=>{throw Error()}}),'showcase')
  assert.equal(rules.initialShowcasePhase('home',{getItem:()=> '1'}),'console')
  for(const page of ['music','member-1','member-4','about','history'])assert.equal(rules.initialShowcasePhase(page),'console')
})
test('members deep link opens the showcase even in an entered session',()=>{
  assert.equal(rules.initialShowcasePhase('members'),'showcase')
  assert.equal(rules.initialShowcasePhase('members',{getItem:()=> '1'}),'showcase')
})

test('phone visits open SHOWCASE with poster-only slide transition and disable spray',()=>{
  for (const page of ['home','members']) {
    const h=harness({page,mobile:true})
    const initial=h.render()
    assert.equal(initial.enabled,true)
    assert.equal(initial.sprayEnabled,false)
    assert.equal(initial.phase,'showcase')
    assert.equal(initial.blocked,true)
    initial.enter()
    const entering=h.render()
    assert.equal(entering.phase,'entering')
    assert.equal(h.timers.size,1)
    assert.equal([...h.timers.values()][0].ms,rules.showcasePosterExitDuration)
    h.expire()
    assert.equal(h.render().phase,'console')
    assert.equal(h.doc.documentElement.style.overflow,'clip')
    h.unmount();assert.equal(h.mobileListeners.size,0)
  }
})

test('the phone logo can open SHOWCASE on demand and ENTER returns with poster-only slide',()=>{
  const h=harness({page:'music',mobile:true})
  h.back.focus({preventScroll:true})
  h.render().showOnDemand()
  let view=h.render()
  assert.equal(view.enabled,true)
  assert.equal(view.sprayEnabled,false)
  assert.equal(view.phase,'returning')
  assert.equal(view.blocked,true)
  assert.equal([...h.timers.values()][0].ms,rules.showcasePosterExitDuration)
  h.expire()
  view=h.render()
  assert.equal(view.phase,'showcase')
  assert.equal(h.doc.activeElement,h.enter)
  view.enter()
  view=h.render()
  assert.equal(view.phase,'entering')
  assert.equal([...h.timers.values()][0].ms,rules.showcasePosterExitDuration)
  h.expire()
  view=h.render()
  assert.equal(view.phase,'console')
  assert.equal(view.blocked,false)
  assert.equal(h.doc.activeElement,h.back)
  h.unmount()
})

test('resizing to a phone disables spray without dismissing SHOWCASE',()=>{
  const h=harness()
  let view=h.render()
  assert.equal(view.sprayEnabled,true)
  assert.equal(view.phase,'showcase')
  h.resizePhone(true)
  view=h.render()
  assert.equal(view.enabled,true)
  assert.equal(view.sprayEnabled,false)
  assert.equal(view.phase,'showcase')
  view.enter()
  view=h.render()
  assert.equal(view.phase,'entering')
  assert.equal([...h.timers.values()][0].ms,rules.showcasePosterExitDuration)
  h.expire()
  assert.equal(h.render().phase,'console')
  h.resizePhone(false)
  const desktop=h.render()
  assert.equal(desktop.sprayEnabled,true)
  desktop.show()
  assert.equal(h.render().phase,'returning')
  assert.equal([...h.timers.values()][0].ms,rules.showcaseDuration)
  h.unmount()
})

test('transition state ignores repeated, opposing and stale finish actions',()=>{
  let phase='showcase'
  phase=rules.showcaseStep(phase,'enter');assert.equal(phase,'entering')
  for(const action of ['enter','return'])assert.equal(rules.showcaseStep(phase,action),phase)
  phase=rules.showcaseStep(phase,'finish');assert.equal(phase,'console')
  assert.equal(rules.showcaseStep(phase,'finish'),'console')
  phase=rules.showcaseStep(phase,'return');assert.equal(phase,'returning')
  for(const action of ['enter','return'])assert.equal(rules.showcaseStep(phase,action),phase)
  assert.equal(rules.showcaseStep(phase,'finish'),'showcase')
})
test('entering is immediate, writes only a session flag and unlocks/focuses console after 3000ms',()=>{
  const h=harness();let v=h.render();assert.equal(v.blocked,true);assert.equal(h.doc.activeElement,h.enter);assert.equal(h.doc.documentElement.style.overflow,'hidden')
  v.enter();v.enter();v.show();v=h.render();assert.equal(v.phase,'entering');assert.equal(h.stored(),'1');assert.equal(h.timers.size,1);assert.equal([...h.timers.values()][0].ms,3000)
  h.expire();v=h.render();assert.equal(v.phase,'console');assert.equal(v.blocked,false);assert.equal(h.doc.documentElement.style.overflow,'clip');assert.equal(h.doc.activeElement,h.main);assert.equal(h.listeners.size,0)
  h.unmount()
})
test('manual return preserves original page and restores originating keyboard focus',()=>{
  const h=harness({page:'music'});let v=h.render();h.back.focus({preventScroll:true});v.show();v.show();v.enter();v=h.render();assert.equal(v.phase,'returning')
  h.expire();v=h.render();assert.equal(v.phase,'showcase');assert.equal(h.doc.activeElement,h.enter)
  v.enter();h.render();h.expire();v=h.render('member-1');assert.equal(v.phase,'console');assert.equal(h.doc.activeElement,h.back)
  assert.equal(h.doc.documentElement.style.overflow,'clip');h.unmount()
})
test('missing session storage never blocks ENTER and refresh skips only after an actual ENTER',()=>{
  const h=harness({unavailable:true});let v=h.render();v.enter();h.render();h.expire();assert.equal(h.render().phase,'console');h.unmount()
  const session=harness();session.render().enter();assert.equal(harness({saved:session.stored()}).render().phase,'console');session.unmount()
  const reopened=harness({page:'music',saved:'1'});reopened.render().show();assert.equal(reopened.stored(),'0');assert.equal(harness({page:'music',saved:reopened.stored()}).render().phase,'showcase');reopened.unmount()
})
test('reduced motion uses short fade and changing preference completes a running transition',()=>{
  const h=harness({reduced:true});h.render().enter();h.render();assert.equal([...h.timers.values()][0].ms,180);h.unmount();assert.equal(h.timers.size,0)
  const changed=harness();changed.render().enter();changed.render();changed.reduce();assert.equal(changed.render().phase,'console');assert.equal(changed.timers.size,0);changed.unmount()
})
test('unmount cancels transitions, media listeners and restores original scroll style',()=>{
  const h=harness();h.render().enter();h.render();assert.equal(h.timers.size,1);h.unmount();assert.equal(h.timers.size,0);assert.equal(h.listeners.size,0);assert.equal(h.doc.documentElement.style.overflow,'clip')
})
test('StrictMode effect replay leaves one timer/listener and restores scroll on cleanup',()=>{
  const h=harness();h.render().enter();h.render();h.replayEffects();assert.equal(h.timers.size,1);assert.equal(h.listeners.size,1);assert.equal(h.doc.documentElement.style.overflow,'hidden');h.expire();assert.equal(h.render().phase,'console');h.unmount();assert.equal(h.timers.size,0);assert.equal(h.listeners.size,0);assert.equal(h.doc.documentElement.style.overflow,'clip')
})
async function loadShowcase() {
  const source = await readFile(new URL('../src/components/Showcase.tsx', import.meta.url), 'utf8')
  const art = await readFile(new URL('../src/data/showcaseMemberArt.ts', import.meta.url), 'utf8')
  const artModule = { exports: {} }
  new Function('require', 'module', 'exports', compile(art))(name => name, artModule, artModule.exports)
  const module = { exports: {} }
  const stub = { __esModule: true, default: () => null }
  const dependencies = {
    react: require('react'),
    'react/jsx-runtime': require('react/jsx-runtime'),
    '../lib/showcase': rules,
    '../lib/showcaseImages': { preloadShowcaseGalleries() {} },
    '../data/showcaseMemberArt': artModule.exports,
    './ShowcaseMusic': stub,
    './ShowcaseComicsReader': stub,
    './ShowcaseMemberGallery': { ...stub, stickerPeelDuration: 180 },
  }
  new Function('require', 'module', 'exports', compile(source, true))(name => dependencies[name] ?? name, module, module.exports)
  return module.exports
}

test('showcase DOM uses supplied art, interactive stickers and an independent comics trigger',async()=>{
  const { default: Showcase } = await loadShowcase()
  const render = phase => renderToStaticMarkup(createElement(Showcase, { phase, onEnter() {}, enterRef: { current: null } }))
  assert.equal(render('console'), '')
  const html = render('showcase')
  assert.match(html,/LITALIZ.jpg/);assert.match(html,/kmnz2.avif/);assert.match(html,/KMNZLOGOW.webp/)
  assert.match(html,/srcSet="[^\"]*LITALIZ-1600\.avif 1600w, [^\"]*LITALIZ-2400\.avif 2400w, [^\"]*LITALIZ\.jpg 2795w"/i)
  assert.match(html,/srcSet="[^\"]*new-era-1600\.avif 1600w, [^\"]*new-era-2400\.avif 2400w, [^\"]*kmnz2\.avif 3500w"/i)
  assert.match(html,/type="button"/);assert.doesNotMatch(html,/<iframe|<audio|<video|MEMBERS/)
  const classicStickers = html.match(/class="showcase-classic-stickers"[^>]*>(.*?)<\/div>/)?.[1]
  const newStickers = html.match(/class="showcase-stickers"[^>]*>(.*?)<\/div>/)?.[1]
  assert.deepEqual([...classicStickers.matchAll(/showcase-sticker-(lita|liz|nero|tina)\b/g)].map(match => match[1]), ['lita', 'liz'])
  assert.deepEqual([...newStickers.matchAll(/showcase-sticker-(lita-new|lita|liz|nero|tina)\b/g)].map(match => match[1]), ['lita-new', 'nero', 'tina'])
  assert.match(classicStickers, /撕开 LITA 旧时期 贴纸查看图片/)
  assert.match(newStickers, /撕开 LITA 新时期 贴纸查看图片/)
  assert.doesNotMatch(html, /data-groove="(?:logo|yellow|black|white)"/)
  assert(html.indexOf('showcase-classic')<html.indexOf('showcase-new'))
  for (const member of ['LIZ', 'NERO', 'TINA']) assert(html.includes('撕开 ' + member + ' 贴纸查看图片'))
  assert.doesNotMatch(html, /<dialog|showcase-person-tag/)
  assert.equal((html.match(/aria-haspopup="dialog"/g) ?? []).length, 5)
  assert.match(html, /<svg class="showcase-bottom"[^>]*aria-hidden="true"/)
  assert.match(html, /<clipPath id="showcase-bottom-hit" clipPathUnits="objectBoundingBox">/)
  assert.match(html, /<button type="button" class="showcase-comics-trigger" aria-label="打开漫画"><span class="showcase-comics-label">COMICS<img[^>]*arrow-up-right/)
  const busy = render('entering')
  assert.match(busy,/inert=""/)
  assert.match(busy, /class="showcase-comics-trigger" disabled=""/)
})
test('comic reader places the six chapter headings before their numbered original pages', async () => {
  const url=new URL('../src/components/ShowcaseComicsReader.tsx',import.meta.url)
  const comics=await loadTypeScript(new URL('../src/data/showcaseComics.ts',import.meta.url))
  const chalk={exports:{}}
  const chalkSource=await readFile(new URL('../src/components/NavChalkRing.tsx',import.meta.url),'utf8')
  new Function('require','module','exports',compile(chalkSource,true))(require,chalk,chalk.exports)
  const module={exports:{}}
  new Function('require','module','exports',compile(await readFile(url,'utf8'),true))(
    name=>name==='../data/showcaseComics'?comics:name==='./NavChalkRing'?chalk.exports:name.endsWith('.svg')?{__esModule:true,default:name}:require(name),module,module.exports)
  const html=renderToStaticMarkup(createElement(module.exports.default,{active:true,comicId:'our-days',onSelect(){},onBack(){}}))
  assert.match(html,/<section[^>]*class="showcase-comics-page"[^>]*aria-label="KMNZ 漫画"/);assert.doesNotMatch(html,/<dialog/);assert.match(html,/aria-label="MAINPAGE，返回 SHOWCASE"/)
  const tabs=[...html.matchAll(/role="tab"[^>]*aria-selected="(true|false)"[^>]*>[\s\S]*?(「[^」]+」)<\/span><\/button>/g)]
  assert.equal((html.match(/class="nav-chalk-ring"/g) ?? []).length,1)
  assert.match(html,/aria-selected="true"[^>]*><span class="showcase-comics-tab-label"><span class="nav-chalk-ring"/)
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length,3)
  assert.doesNotMatch(html,/src="\.\/comics\/(rebirthday|area111)\//)
  assert.deepEqual(tabs.map(tab=>[tab[1],tab[2]]),[
    ['true','「OUR DAYS ON THE KMNSTREET」'],['false','「KMNZREBIRTHDAY」'],['false','「The story to AREA111」'],
  ])
  assert.match(html, /class="showcase-comics-back"[^>]*><span class="showcase-comics-label">MAINPAGE<img[^>]*arrow-up-right\.svg/)
  assert.doesNotMatch(html, /class="showcase-comics-chapter"|上一话|下一话/)
  const names = Array.from({ length: 63 }, (_, index) => (index + 1) + (index < 42 ? '.png' : '.jpg'))
  const images = [...html.matchAll(/<img[^>]*src="\.\/comics\/our-days\/([^"]+)"[^>]*loading="(eager|lazy)" decoding="async"/g)]
  assert.deepEqual(images.map(image => image[1]), names)
  assert.deepEqual(images.map(image => image[2]), names.map((_,index)=>index===0?'eager':'lazy'))
  const headings = [...html.matchAll(/<h2 class="showcase-comics-chapter-title">([^<]+)<\/h2><div[^>]*><img[^>]*src="\.\/comics\/our-days\/([^"]+)"/g)]
  assert.deepEqual(headings.map(heading => heading.slice(1)), [
    ['第1話「来打个招呼吧」', '1.png'], ['第2話「Ollie」', '8.png'],
    ['第3話「KMNDay」', '18.png'], ['第4話「狂风呼啸般的Punchline」', '28.png'],
    ['第5話「赌上AJ1」', '40.png'], ['最終話「预感」', '54.jpg'],
  ])
  const assets = await readdir(new URL('../public/comics/our-days/', import.meta.url))
  assert.deepEqual(assets.sort(), [...names].sort())
  for (const value of ['研そうげん', 'HBK', 'moon3779', 'https://www.bilibili.com/opus/849374424708677634']) assert(html.includes(value))
  assert.doesNotMatch(html, /<dt>校对<\/dt>/)

  const rebirthday = comics.showcaseComics.find(comic => comic.id === 'rebirthday')
  const rebirthdayNames = Array.from({ length: 49 }, (_, index) => (index + 1) + '.png')
  assert.deepEqual(rebirthday.chapters.flatMap(chapter => chapter.pages.map(page => page.src.split('/').at(-1))), rebirthdayNames)
  assert.deepEqual((await readdir(new URL('../public/comics/rebirthday/', import.meta.url))).sort(), rebirthdayNames.sort())
  assert.deepEqual([rebirthday.credits.translation, rebirthday.credits.proofreading, rebirthday.credits.lettering], ['不爱看山茶花', 'simizu1', '烧了个丙'])
})

test('AREA111 references all 19 numbered originals and the supplied credits', async () => {
  const {showcaseComics} = await loadTypeScript(new URL('../src/data/showcaseComics.ts', import.meta.url))
  const comic = showcaseComics.find(entry => entry.id === 'area111')
  const pages = comic.chapters.flatMap(chapter => chapter.pages)
  const names = Array.from({length: 19}, (_, index) => (index + 1) + (index === 4 ? '.png' : '.jpg'))
  assert.deepEqual(pages.map(page => page.src.split('/').at(-1)), names)
  assert.deepEqual((await readdir(new URL('../public/comics/area111/', import.meta.url))).sort(), [...names].sort())
  assert.deepEqual(pages.filter(page => page.src.endsWith('/5.png')).map(page => [page.width, page.height]), [[2402, 4096]])
  assert.equal(comic.credits.artist.name, '研そうげん')
  assert.equal(comic.credits.translation, '红叶天妇罗、六十夜咲夜、多樣体')
  assert.equal(comic.credits.lettering, '零崎玖识、烧了个丙')
  assert.equal(comic.credits.sourceUrl, 'https://www.bilibili.com/opus/1074807650215002121')
})

test('comic links explicitly open SHOWCASE on phones that skip the intro', () => {
  const h=harness({page:'music',mobile:true})
  try {
    assert.equal(h.render('music',true).phase,'showcase')
    h.resizePhone(true)
    assert.equal(h.render('music',true).phase,'showcase')
    const view=h.render('music',false)
    view.enter()
    assert.equal(h.render('music',false).phase,'entering')
    h.expire()
    assert.equal(h.render('music',false).phase,'console')
    h.render('music',true)
    assert.equal(h.render('music',true).phase,'showcase')
  } finally { h.unmount() }
})

test('gallery preloads wait for both posters, prioritize one card per sticker, and stop scheduling on exit', async () => {
  const {preloadShowcaseGalleries}=await loadTypeScript(new URL('../src/lib/showcaseImages.ts',import.meta.url))
  const originalImage=globalThis.Image
  const requests=[]
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  globalThis.Image=class {
    set src(src) { requests.push({src, priority:this.fetchPriority, finish:()=>this.onload()}) }
  }
  try {
    const classic=Promise.withResolvers(), modern=Promise.withResolvers()
    const posters=[{decode:()=>classic.promise},{decode:()=>modern.promise}]
    const galleries=['lita','liz','lita-new','nero','tina'].map(name=>({name,images:[
      {kind:'portrait',src:name+'-portrait'}, {kind:'design',src:name+'-design'},
    ]}))
    const stop=preloadShowcaseGalleries(posters,galleries)
    classic.resolve();await flush()
    assert.equal(requests.length,0)
    modern.resolve();await flush()
    assert.deepEqual(requests.map(({src,priority})=>[src,priority]),[['lita-portrait','low'],['liz-portrait','low']])
    requests[0].finish();requests[1].finish();await flush()
    assert.deepEqual(requests.slice(2).map(({src})=>src),['lita-new-portrait','nero-portrait'])
    stop()
    requests[2].finish();requests[3].finish();await flush()
    assert.equal(requests.length,4)
    const stopReturn=preloadShowcaseGalleries(posters,galleries)
    await flush()
    assert.deepEqual(requests.slice(4).map(({src})=>src),['tina-portrait','lita-design'])
    stopReturn()
    requests[4].finish();requests[5].finish();await flush()
  } finally { globalThis.Image=originalImage }
})

test('sticker gallery shows the member tag and deals four images without category controls', async () => {
  const source = await readFile(new URL('../src/components/ShowcaseMemberGallery.tsx', import.meta.url), 'utf8')
  const module = { exports: {} }
  const artLabels = { portrait: '立绘', design: '设定图', detail: '初版服装设定', illustration: '插画' }
  new Function('require', 'module', 'exports', compile(source, true))(
    name => name === '../data/showcaseMemberArt' ? { showcaseArtLabels: artLabels } : require(name),
    module,
    module.exports
  )
  const html = renderToStaticMarkup(createElement(module.exports.default, {
    gallery: { name: 'LIZ', images: [
      { kind: 'portrait', src: '/portrait.png' }, { kind: 'design', src: '/design.jpg' },
      { kind: 'detail', src: '/detail.png' }, { kind: 'illustration', src: '/illustration.jpg' },
    ] },
    onClose() {},
  }))
  assert.deepEqual([...html.matchAll(/data-art="([^"]+)" style="animation-delay:(\d+)ms"/g)].map(match => match.slice(1)), [
    ['portrait', '0'], ['design', '145'], ['detail', '290'], ['illustration', '435'],
  ])
  assert.doesNotMatch(html, /<button\b/)
  assert(html.includes('class="showcase-person-tag" data-member="LIZ">LIZ</span>'))
  assert.doesNotMatch(html, /NEW ERA|aria-pressed=/)
})

test('the right poster and its stickers slide out together before the spray reveal', async () => {
  const css = await readFile(new URL('../src/showcase.css', import.meta.url), 'utf8')
  assert.match(css, /\.showcase\[data-phase="entering"\] \.showcase-new,\s*\.showcase\[data-phase="entering"\] \.showcase-stickers\s*\{\s*animation:\s*showcase-right-out var\(--showcase-exit-time\) both;/)
})

test('returning artwork waits for the reverse spray before it animates', async () => {
  const css = await readFile(new URL('../src/showcase.css', import.meta.url), 'utf8')
  assert.match(css, /\.showcase\[data-phase="returning"\] \.showcase-artwork > \[class\],\s*\.showcase\[data-phase="returning"\] \.showcase-logo-sticker\s*\{\s*animation-delay: var\(--showcase-return-delay\)/)
  assert.match(css, /\.showcase\[data-phase="showcase"\]\[data-comics-open\] \.showcase-track\s*\{\s*transform: translateY\(-100%\)/)
})

test('App keeps the console and current player in the same reconciliation position for every phase',async()=>{
  const source=await readFile(new URL('../src/App.tsx',import.meta.url),'utf8'),module={exports:{}}
  let phase='showcase',visualization=null,pending=false,showcaseEnabled=true
  const events=[]
  const entry={id:'yt-existing',platform:'youtube'},queue={requestId:27,mode:'off'},route={page:'music',music:{}}
  const react={useMemo:fn=>fn(),useState:initial=>[typeof initial==='function'?initial():initial,()=>{}],useRef:value=>({current:value}),useCallback:fn=>fn,useReducer:()=>[queue,()=>{}],useEffect(){}}
  const deps={react,'./lib/siteRoute':siteRules,'./lib/musicLocation':locationRules,
    './hooks/useShowcase':{useShowcase:()=>({enabled:showcaseEnabled,sprayEnabled:showcaseEnabled,phase,blocked:phase!=='console',enter(){},show(){},showOnDemand(){},enterButton:{current:null},returnButton:{current:null}})},
    './hooks/usePageTransition':{usePageTransition:()=>()=>{}},'./hooks/useSiteRoute':{useSiteRoute:()=>({route,navigate(page){events.push(['navigate',page])}})},
    './hooks/useAudioVisualizer':{useAudioVisualizer:()=>({session:visualization,pending,start(){events.push(['start']);return new Promise(()=>{})},stop(){events.push(['stop'])}})},'./hooks/useNavigationControl':{useNavigationControl:()=>({})},'./hooks/useNavigationMotion':{useNavigationMotion(){}},'./hooks/useGrooveStandby':{useGrooveStandby:()=>false},
    './hooks/usePlaybackPersistence':{usePlaybackPersistence:()=>()=>{}},'./lib/playbackSession':{readPlaybackSession:()=>null},
    './data/members':{members:[]},'./data/music':{musicCatalog:[entry]},'./data/musicLibrary':{musicLibrary:{schemaVersion:1,songs:[],releases:[],sources:[]}},
    './lib/playbackQueue':{currentQueueItem:()=>({sourceId:entry.id}),emptyQueue:queue,queueAvailability:()=>({previous:true,next:true})}}
  new Function('require','module','exports','document',compile(source,true))(name=>name==='react/jsx-runtime'?require(name):deps[name]??{__esModule:true,default:name},module,module.exports,{documentElement:{dataset:{theme:'dark'}}})
  let playerIndex
  for(const value of ['showcase','entering','console','returning','showcase']){
    phase=value;const result=module.exports.default(),children=result.props.children,app=children[1]
    assert.match(app.props.className,/with-music-player/);assert.equal(app.props.inert,value!=='console')
    assert.equal(app.props.style?.opacity,value==='showcase'?0:undefined,'the first SHOWCASE commit hides the mounted console; spray phases remain visible')
    const index=app.props.children.findIndex(child=>child?.type==='./components/PlayerDock')
    assert(index>=0,JSON.stringify(app.props.children.map(child=>child&&({type:child.type,keys:Object.keys(child.props??{})}))))
    playerIndex??=index;assert.equal(index,playerIndex);assert.equal(app.props.children[index].props.entry,entry);assert.equal(app.props.children[index].props.requestId,27)
    assert.equal(app.props.children.filter(child=>child?.type==='main').length,1)
  }
  function mainView(){const app=module.exports.default().props.children[1];return {app,main:app.props.children.find(child=>child?.type==='main')}}
  for(const page of ['home','members']){
    route.page=page;const {app,main}=mainView()
    assert(main.props.children.some(child=>child?.type==='./pages/Music'))
    assert(!main.props.children.some(child=>child?.type==='./pages/Home'||child?.type==='./pages/Members'))
    assert(!app.props.children.some(child=>child?.props?.className==='showcase-return'))
    const header=app.props.children.find(child=>child?.type==='./components/Header')
    assert.equal(header.props.page,'music');assert.equal(typeof header.props.onShowcase,'function');assert(header.props.showcaseButtonRef)
  }
  showcaseEnabled=false;phase='console';route.page='members'
  const mobile=module.exports.default().props.children
  assert.equal(mobile[0],false);assert.equal(mobile[2],false)
  assert.equal(mobile[1].props.inert,false)
  assert.equal(typeof mobile[1].props.children.find(child=>child?.type==='./components/Header').props.onShowcase,'function')
  showcaseEnabled=true
  const controls=()=>mainView().app.props.children.find(child=>child?.type==='./components/Header').props.playbackControls.props
  route.page='music';controls().onStartVisualization()
  assert.deepEqual(events.splice(0),[['start'],['navigate','mv']], 'navigate immediately without waiting for capture permission')
  for(const page of ['home','music','about','history','mv']){
    route.page=page;visualization={analyser:{}}
    const {app,main}=mainView()
    assert.equal(app.props.children.some(child=>child?.props?.className==='mv-visualizer'),page==='mv')
    const glass = app.props.children.find(child=>child?.props?.className==='playback-content-glass')
    assert.equal(glass.props['data-visible'],page!=='mv')
    assert.equal(app.props.children[playerIndex].type,'./components/PlayerDock')
    assert(!main.props.children.some(child=>child?.type==='./components/AudioVisualizer'))
    if(page==='mv'){
      assert(main.props.children.some(child=>child?.type==='./pages/Music'))
      assert.equal(main.props.inert,true)
    }
  }
  route.page='about';controls().onStartVisualization()
  assert.deepEqual(events.splice(0),[['navigate','mv']], 'existing capture is reused when returning from another page')
  visualization=null;pending=true;route.page='mv'
  const view=mainView();assert(view.app.props.children.some(child=>child?.props?.className==='mv-visualizer'))
  assert.equal(view.app.props.children.find(child=>child?.type==='./components/Header').props.canOpenMV,true)
  controls().onStartVisualization();assert.deepEqual(events.splice(0),[['navigate','mv']], 'pending capture cannot start twice')
  controls().onStopVisualization();assert.deepEqual(events.splice(0),[['stop']])
})

test('reference texture is clipped to paper and ink footer; full-size posters and navigation logo retain their source assets',async()=>{
  const { default: Showcase, showcaseArtwork } = await loadShowcase()
  const header=await readFile(new URL('../src/components/Header.tsx',import.meta.url),'utf8')
  const logoPath=header.match(/import logoWhite from '([^']+)'/)[1]
  assert.equal(showcaseArtwork.logo,logoPath)
  assert.equal(showcaseArtwork.classic,'../assets/showcase/LITALIZ.jpg')
  assert.equal(showcaseArtwork.modern,'../assets/images/kmnz2.avif')
  const html = renderToStaticMarkup(createElement(Showcase, { phase: 'showcase', onEnter() {}, enterRef: { current: null } }))
  const textures=html.match(/<image[^>]+>/g)
  assert.equal(textures.length,2)
  for(const image of textures) {
    assert.match(image,/paper-texture\.webp/)
    assert.match(image,/clip-path="url\(#showcase-(paper|bottom)-cut\)"/)
  }
  assert.equal((html.match(/<figure/g)||[]).length,2)
  assert.match(html,/showcase-logo-sticker/);assert.match(html,/logo-sticker\.svg/);assert.doesNotMatch(html,/ink-sticker\.svg/)
  assert.doesNotMatch(html,/assets\/showcase\/KMNZ-logo.svg/)
})

test('handlers remain stable across player polling renders; resize finish is guarded',()=>{
  const h=harness();const first=h.render();first.enter();let value=h.render()
  for(let i=0;i<20;i++){
    assert.equal(value.enter,first.enter);assert.equal(value.show,first.show);assert.equal(value.finish,first.finish)
    value=h.render()
  }
  assert.equal(h.timers.size,1);value.finish();value=h.render();assert.equal(value.phase,'console');assert.equal(h.timers.size,0)
  value.finish();assert.equal(h.render().phase,'console');h.unmount()
})


test('return from showcase restores the visible mobile menu trigger when MEMBERS is in a closed menu',()=>{
 const h=harness({page:'music'});let v=h.render();h.back.focus({preventScroll:true});v.show();h.render();h.expire();v=h.render()
 h.back.visible=false;v.enter();h.render();h.expire();h.render();assert.equal(h.doc.activeElement,h.menu);h.unmount()
})
