import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import ts from 'typescript'
import {loadTypeScript} from './load-typescript.mjs'

const controls=await loadTypeScript(new URL('../src/lib/playerControls.ts',import.meta.url))
const source=await readFile(new URL('../src/components/PlayerProgress.tsx',import.meta.url),'utf8')
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText

function harness() {
  const slots=[];let cursor=0;const seeks=[]
  const effects=[]
  const frames=new Map()
  let frameId=0
  let now=1000
  const props={currentTime:10,duration:200,canSeek:true,onSeek:value=>{seeks.push(value);return true}}
  const react={useState(initial){const i=cursor++;slots[i]??={value:initial};return [slots[i].value,value=>{slots[i].value=value}]},
    useRef(initial){const i=cursor++;return slots[i]??={current:initial}},
    useLayoutEffect(effect,deps){
      const i=cursor++, old=slots[i]
      if(!old||deps.some((value,j)=>!Object.is(value,old.deps[j]))) effects.push(()=>{
        old?.cleanup?.()
        slots[i]={deps,cleanup:effect()}
      })
    }}
  const element=(type,props)=>({type,props})
  const module={exports:{}}
  new Function('require','module','exports','performance','requestAnimationFrame','cancelAnimationFrame',code)(name=>{
    if(name==='react')return react
    if(name==='react/jsx-runtime')return {jsx:element,jsxs:element}
    if(name==='../lib/playerControls')return controls
    throw new Error('Unexpected dependency: '+name)
  },module,module.exports,{now:()=>now},callback=>{frames.set(++frameId,callback);return frameId},id=>frames.delete(id))
  const captured=new Set(), attributes=new Map()
  const target={
    value:'10',
    getAttribute:name=>attributes.get(name),
    setAttribute:(name,value)=>attributes.set(name,value),
    setPointerCapture:id=>captured.add(id),
    hasPointerCapture:id=>captured.has(id),
    releasePointerCapture:id=>captured.delete(id),
  }
  let percentage=0
  const track={style:{setProperty(_name,value){percentage=parseFloat(value)}}}
  const event={pointerId:1,currentTarget:target}
  return {
    seeks,event,target,
    render(extra={}){
      Object.assign(props,extra)
      cursor=0
      const view=module.exports.default(props)
      const [input,fill]=view.props.children
      input.props.ref.current=target
      fill.props.ref.current=track
      effects.splice(0).forEach(effect=>effect())
      return {...input.props,value:Number(target.value)}
    },
    advance(ms){
      now+=ms
      const callbacks=[...frames.values()]
      frames.clear()
      callbacks.forEach(callback=>callback(now))
      return percentage
    },
    change(value){target.value=String(value);return {target}},
    get captured(){return captured.size},
  }
}

test('time labels preserve seconds, hours and unknown duration without invalid values',()=>{
  for(const [value,label] of [[0,'0:00'],[65.9,'1:05'],[3605,'1:00:05'],[-1,'--:--'],[NaN,'--:--'],[Infinity,'--:--']]) assert.equal(controls.formatPlaybackTime(value),label)
})

test('pointer scrubbing previews during polling and commits exactly once on release',()=>{
  const h=harness();h.render().onPointerDown(h.event)
  h.render().onChange(h.change(80))
  assert.equal(h.render({currentTime:15}).value,80);assert.deepEqual(h.seeks,[])
  assert.equal(h.render()['aria-valuetext'],'1:20 / 3:20')
  h.render().onPointerUp(h.event);h.render().onPointerUp(h.event)
  assert.deepEqual(h.seeks,[80]);assert.equal(h.captured,0)
})

test('pointer cancellation, capture loss, blur and Escape discard a drag without seeking',()=>{
  for(const event of ['onPointerCancel','onLostPointerCapture','onBlur','onKeyDown']) {
    const h=harness();h.render().onPointerDown(h.event);h.render().onChange(h.change(80))
    h.render()[event]({key:'Escape'})
    h.render().onPointerUp(h.event)
    assert.deepEqual(h.seeks,[]);assert.equal(h.render().value,10)
  }
})

test('keyboard changes seek directly; unknown durations and disabled controls never seek',()=>{
  const h=harness();h.render().onChange(h.change(60));assert.deepEqual(h.seeks,[60])
  assert.equal(h.render({canSeek:false}).disabled,true)
  h.render().onPointerDown(h.event);h.render().onChange(h.change(80));h.render().onPointerUp(h.event)
  assert.deepEqual(h.seeks,[60]);assert.equal(h.render().value,0)
  assert.equal(h.render({canSeek:true,duration:0})['aria-valuetext'],'0:00 / --:--')
})

test('a duration change disables an in-flight drag instead of sending a stale seek',()=>{
  const h=harness();h.render().onPointerDown(h.event);h.render().onChange(h.change(80))
  h.render({canSeek:false,duration:0}).onPointerUp(h.event)
  assert.deepEqual(h.seeks,[]);assert.equal(h.render().value,0)
})

test('track advances between official samples and blends small time corrections',()=>{
  const h=harness()
  h.render({advancing:true})
  assert.equal(h.advance(200),5.1)
  assert.equal(h.advance(800),5.5)
  h.render({currentTime:10.9})
  assert.equal(h.advance(0),5.5)
  assert(h.advance(250)>5.5)
  const stopped=h.advance(1500)
  assert.equal(h.advance(1500),stopped)
})

test('paused or buffering progress stands still and pointer preview overrides animation',()=>{
  const h=harness()
  h.render({advancing:true})
  h.advance(500)
  h.render({advancing:false,currentTime:10.5})
  assert.equal(h.advance(500),5.25)
  h.render({advancing:true}).onPointerDown(h.event)
  h.render().onChange(h.change(80))
  h.render()
  assert.equal(h.advance(500),40)
  h.render().onPointerUp(h.event)
  assert.deepEqual(h.seeks,[80])
})
