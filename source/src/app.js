import * as THREE from 'three'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import fontData from './font.json'

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const wide = matchMedia('(min-width: 900px)')
const root = document.documentElement
root.classList.add('js')
if (calm) $$('svg').forEach(s => s.pauseAnimations && s.pauseAnimations())

/* ---------- Page: progress bar, nav, reveals, copy ---------- */
const bar = $('.bar'), links = $$('nav a[href^="#"]')
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target) }
}), { rootMargin: '0px 0px -8% 0px' })
$$('.rise').forEach(e => seen.observe(e))

const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id))
}), { rootMargin: '-45% 0px -50% 0px' })
$$('section[id], footer[id]').forEach(s => spy.observe(s))

const copy = $('#copy')
copy.addEventListener('click', async () => {
  const mail = copy.dataset.mail
  let ok = true
  try { await navigator.clipboard.writeText(mail) } catch {
    const t = document.createElement('textarea')
    t.value = mail; document.body.append(t); t.select()
    ok = document.execCommand('copy'); t.remove(); copy.focus()
  }
  copy.textContent = ok ? 'Copied' : 'Copy failed'
  setTimeout(() => { copy.textContent = 'Copy email' }, 1800)
})

/* ---------- Risk map: contour lines ---------- */
{
  const ring = (cx, cy, r, seed) => {
    const n = 40, p = []
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2
      const k = r * (1 + .16 * Math.sin(a * 2 + seed) + .09 * Math.sin(a * 3 - seed * 2) + .05 * Math.cos(a * 5 + seed))
      p.push([cx + Math.cos(a) * k * 1.25, cy + Math.sin(a) * k])
    }
    return 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z'
  }
  let d = ''
  for (let i = 1; i < 13; i++) d += `<path d="${ring(215, 190, i * 22, 1 + i * .05)}"/>`
  for (let i = 1; i < 8; i++) d += `<path d="${ring(500, 235, i * 20, 3 + i * .07)}"/>`
  $('#contours').innerHTML = d
}

/* ---------- Work: fly through the projects ---------- */
const work = $('#work'), stage = $('.stage'), shots = $$('.shot'), pills = $$('.pills button')
let current = -1
const pinned = () => wide.matches && !calm && innerHeight >= 560
function layoutWork () {
  work.classList.toggle('fly', pinned())
  work.style.setProperty('--n', shots.length)
  if (!pinned()) shots.forEach(s => { s.style.cssText = ''; $('.card', s).style.cssText = ''; $('.copy', s).style.cssText = '' })
}
const track = $('.track')
const trackTop = () => track.getBoundingClientRect().top + scrollY
function flyWork () {
  if (!pinned()) return
  const span = track.offsetHeight - innerHeight
  const raw = clamp((scrollY - trackTop()) / span) * (shots.length - 1)
  // Rest on each project, then travel quickly to the next one.
  const base = Math.floor(raw), p = base + smooth(.22, .78, raw - base)
  shots.forEach((s, i) => {
    const d = i - p, a = Math.abs(d), card = $('.card', s), text = $('.copy', s)
    s.style.visibility = a < .98 ? 'visible' : 'hidden'
    s.style.zIndex = d < 0 ? 2 : 1
    card.style.transform = d >= 0
      ? `translate3d(${d * 90}px,${-d * 30}px,${-d * 1500}px) rotateY(${d * 26 + 9}deg)`
      : `translate3d(${d * 700}px,${-d * 60}px,${-d * 620}px) rotateY(${d * -34 + 9}deg)`
    card.style.opacity = d >= 0 ? 1 - smooth(.35, .95, d) : 1 - smooth(.3, .85, -d)
    text.style.opacity = 1 - smooth(.08, .45, a)
    text.style.transform = `translate3d(0,${d * 130}px,0)`
  })
  const n = Math.round(p)
  if (n !== current) { current = n; pills.forEach((b, i) => b.setAttribute('aria-current', i === n)) }
}
pills.forEach((b, i) => b.addEventListener('click', () => {
  if (pinned()) scrollTo({ top: trackTop() + (track.offsetHeight - innerHeight) * i / (shots.length - 1), behavior: 'smooth' })
  else shots[i].scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' })
}))
layoutWork()

/* ---------- Timeline and portrait tilt ---------- */
const line = $('.jobs'), tilt = $('.portrait')
const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
if (!calm && matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => {
  mouse.tx = e.clientX / innerWidth * 2 - 1
  mouse.ty = e.clientY / innerHeight * 2 - 1
}, { passive: true })

function onScroll () {
  bar.style.transform = `scaleX(${scrollY / Math.max(1, root.scrollHeight - innerHeight)})`
  const r = line.getBoundingClientRect()
  line.style.setProperty('--p', clamp((innerHeight * .62 - r.top) / r.height))
  flyWork()
}
addEventListener('scroll', onScroll, { passive: true })

/* ---------- 3D scene ---------- */
const INK = 0xf6f1ee, HOT = 0xff4d1c, BG = 0x0b090d
let scene3d = null
try { scene3d = build() } catch (e) { console.warn('3D is not available, showing the plain page.', e) }

function build () {
  const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NoToneMapping
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(BG)
  const cam = new THREE.PerspectiveCamera(35, 1, .1, 120)
  cam.position.z = 12

  scene.add(new THREE.AmbientLight(0xffffff, .55))
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-3, 4, 8); scene.add(key)
  const lamp = new THREE.PointLight(HOT, 4, 14, 1.6); scene.add(lamp)

  /* Wordmark */
  const font = new Font(fontData), word = new THREE.Group(), letters = []
  const white = new THREE.MeshStandardMaterial({ color: INK, roughness: .5, metalness: .05 })
  const side = new THREE.MeshStandardMaterial({ color: 0x8b7f86, roughness: .7 })
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .19, .03) })
  const hotSide = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc22d06) })
  let x = 0
  for (const ch of 'REIDA') {
    const lit = ch === 'I' || ch === 'A'
    const g = new TextGeometry(ch, { font, size: 2, depth: .5, curveSegments: 14, bevelEnabled: true, bevelSize: .035, bevelThickness: .05, bevelSegments: 4 })
    g.computeBoundingBox()
    const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y
    g.translate(-b.min.x - w / 2, -b.min.y - h / 2, -.25)
    if (ch === 'A') x -= .24 // kerning: the slanted A leaves a visual hole after the D
    const m = new THREE.Mesh(g, lit ? [hot, hotSide] : [white, side])
    m.userData = { x: x + w / 2, lit }
    x += w + .2
    letters.push(m); word.add(m)
  }
  const width = x - .2
  letters.forEach(m => { m.userData.x -= width / 2; m.position.x = m.userData.x })
  scene.add(word)

  /* Soft glows */
  const c = document.createElement('canvas'); c.width = c.height = 256
  const q = c.getContext('2d'), gr = q.createRadialGradient(128, 128, 0, 128, 128, 128)
  gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(.3, 'rgba(255,255,255,.26)'); gr.addColorStop(.65, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  q.fillStyle = gr; q.fillRect(0, 0, 256, 256)
  const glowMap = new THREE.CanvasTexture(c)
  const glow = (s, o) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: HOT, opacity: o, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    m.scale.setScalar(s); m.userData.o = o; return m
  }
  letters.filter(m => m.userData.lit).forEach(m => { const g = glow(8, .2); g.position.set(m.userData.x, 0, -1.2); word.add(g) })
  const halo = glow(13, .4); scene.add(halo)

  /* Particles: scattered space, then signals on a network, then a wave */
  const NODES = 150, nodes = [], edges = []
  for (let i = 0; i < NODES; i++) {
    const y = 1 - 2 * (i + .5) / NODES, r = Math.sqrt(1 - y * y), a = i * 2.399963
    nodes.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(i % 5 === 0 ? 1.35 : 2.35))
  }
  nodes.forEach((n, i) => nodes.map((m, j) => [n.distanceTo(m), j]).sort((a, b) => a[0] - b[0]).slice(1, 5).forEach(([, j]) => { if (j > i) edges.push([n, nodes[j]]) }))

  const N = innerWidth < 900 ? 1600 : 3600
  const pos = new Float32Array(N * 3), A = new Float32Array(N * 3), B = new Float32Array(N * 3), wave = new Float32Array(N * 3), rnd = new Float32Array(N)
  const cols = Math.ceil(Math.sqrt(N * 2.4)), rows = Math.ceil(N / cols)
  for (let i = 0; i < N; i++) {
    pos.set([(Math.random() - .5) * 34, (Math.random() - .5) * 20, -Math.random() * 26 + 6], i * 3)
    const e = edges[i % edges.length]
    A.set(e[0].toArray(), i * 3); B.set(e[1].toArray(), i * 3)
    wave.set([(i % cols / cols - .5) * 30, 0, -(Math.floor(i / cols) / rows) * 20 + 6], i * 3)
    rnd[i] = Math.random()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('a', new THREE.BufferAttribute(A, 3)); geo.setAttribute('b', new THREE.BufferAttribute(B, 3))
  geo.setAttribute('w', new THREE.BufferAttribute(wave, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 1))
  const uni = { t: { value: 0 }, net: { value: 0 }, sea: { value: 0 }, off: { value: new THREE.Vector3() }, spin: { value: 0 }, px: { value: 1 }, size: { value: 1 } }
  const dots = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 a,b,w; attribute float r; uniform float t,net,sea,spin,px,size; uniform vec3 off; varying float hot,al;
      void main(){
        vec3 p=position; p.y+=sin(t*.12+r*40.)*.35; p.x+=cos(t*.09+r*60.)*.35;
        float n=smoothstep(r*.45,r*.45+.55,net), s=smoothstep(r*.45,r*.45+.55,sea);
        vec3 e=mix(a,b,fract(r*7.+t*(.05+r*.1)))*size; float c=cos(spin),z=sin(spin);
        e=vec3(e.x*c+e.z*z,e.y,-e.x*z+e.z*c)+off;
        vec3 q=w; q.y=-2.6+sin(w.x*.55+t*.7)*.42+cos(w.z*.6+t*.5)*.42;
        p=mix(p,e,n); p=mix(p,q,s);
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        hot=max(n*step(.72,r),s*smoothstep(-2.9,-1.9,q.y)); al=mix(step(r,.3)*(.15+r),.85,max(n,s*.8));
        gl_PointSize=px*(1.+r*1.5)*mix(1.,1.25,n)*(13./-mv.z);
      }`,
    fragmentShader: `varying float hot,al; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard;
      gl_FragColor=vec4(mix(vec3(.95,.9,.9),vec3(1.5,.38,.12),hot),al*smoothstep(.5,.1,d)); }`
  }))
  dots.frustumCulled = false; scene.add(dots)

  const lp = new Float32Array(edges.length * 6)
  edges.forEach((e, i) => { lp.set(e[0].toArray(), i * 6); lp.set(e[1].toArray(), i * 6 + 3) })
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(lp, 3)),
    new THREE.LineBasicMaterial({ color: 0xd8a596, transparent: true, opacity: 0, depthWrite: false }))
  scene.add(web)

  /* Labels that travel with the network */
  const tags = $$('#tags span').map((el, i, all) => {
    const y = 1 - 2 * (i + .5) / all.length, r = Math.sqrt(1 - y * y), a = i * 2.399963
    return { el, v: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(2.75) }
  })

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, cam))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .55, .9)
  composer.addPass(bloom); composer.addPass(new OutputPass())

  let vw = 1, vh = 1, fit = 1
  function size () {
    const w = root.clientWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, wide.matches ? 1.5 : 1.25)
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false)
    composer.setPixelRatio(dpr); composer.setSize(w, h)
    uni.px.value = dpr * 1.5
    cam.aspect = w / h; cam.updateProjectionMatrix()
    vh = 2 * Math.tan(Math.PI * 17.5 / 180) * cam.position.z; vw = vh * cam.aspect
    fit = Math.min(vw * (wide.matches ? .66 : .88) / width, vh * .3 / 2)
  }
  size()

  const near = el => { // 1 while the section fills the screen, 0 when away
    const r = el.getBoundingClientRect(), h = innerHeight
    return smooth(h * .95, h * .25, r.top) * smooth(0, h * .5, r.bottom)
  }
  const skills = $('#skills'), contact = $('#contact'), start = performance.now()
  const v = new THREE.Vector3()

  function draw (now) {
    const t = calm ? 8 : (now - start) / 1000
    mouse.x += (mouse.tx - mouse.x) * .06; mouse.y += (mouse.ty - mouse.y) * .06
    const out = clamp(scrollY / innerHeight), big = wide.matches

    word.visible = out < 1
    if (word.visible) {
      word.scale.setScalar(fit)
      word.position.set(0, vh * (big ? .14 : .2) + out * vh * .62, 0)
      word.rotation.set(mouse.y * .1 + out * .5, mouse.x * .22 + Math.sin(t * .5) * .05, 0)
      letters.forEach((m, i) => {
        const k = calm ? 1 : 1 - Math.pow(1 - clamp((t - .15 - i * .11) / 1.1), 4)
        const s = i - 2
        m.position.set(m.userData.x + s * out * 1.4, (1 - k) * -5, (1 - k) * -9 + out * (i % 2 ? 4 : 1.5))
        m.rotation.set((1 - k) * 1.8, out * s * .5, out * s * -.12)
      })
      const fl = t < 1.4 && !calm ? smooth(.7, 1.4, t) * (Math.sin(t * 46) > -.3 ? 1 : .35) : 1
      hot.color.setRGB(4, .19, .03).multiplyScalar(.12 + .88 * fl)
      word.children.forEach(o => { if (o.isSprite) o.material.opacity = o.userData.o * fl * (1 - out) })
      lamp.position.set(word.position.x + 1, word.position.y - .4, 2.2); lamp.intensity = 4 * fl * (1 - out)
    } else lamp.intensity = 0

    const net = near(skills), sea = smooth(innerHeight, innerHeight * .25, contact.getBoundingClientRect().top)
    const r = big ? Math.min(1, vw / 13.5) : Math.min(.62, vw / 6.2)
    uni.t.value = t; uni.net.value = net; uni.sea.value = sea; uni.size.value = r
    uni.spin.value = t * .12 + mouse.x * .35
    uni.off.value.set(big ? vw * .245 : 0, big ? 0 : vh * .24, 0)
    web.position.copy(uni.off.value); web.rotation.y = uni.spin.value; web.scale.setScalar(r)
    web.material.opacity = net * net * .2 * (1 - sea); web.visible = net > .02
    halo.position.copy(uni.off.value); halo.position.z = -2
    if (sea > .02) halo.position.lerp(v.set(0, -3.4, -4), sea)
    halo.scale.set(13 + sea * 16, 13 * (big ? 1 : .7) - sea * 2, 1)
    halo.material.opacity = Math.max(net * .32, sea * .42)

    tags.forEach(({ el, v: p }) => {
      if (net < .5) { el.style.opacity = 0; return }
      v.copy(p).multiplyScalar(r).applyAxisAngle(THREE.Object3D.DEFAULT_UP, uni.spin.value).add(uni.off.value)
      const depth = clamp((v.z / r + 2.75) / 5.5)
      v.project(cam)
      el.style.transform = `translate(${(v.x + 1) / 2 * root.clientWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-50%) scale(${.8 + depth * .3})`
      el.style.opacity = smooth(.6, 1, net) * (1 - sea) * (.12 + smooth(.35, .8, depth) * .88)
    })
    composer.render()
  }
  // Compile and draw once before the plain wordmark is removed.
  draw(performance.now())
  root.classList.add('gl')
  $('#gl').addEventListener('webglcontextlost', () => root.classList.remove('gl'))
  return { draw, size }
}

function resize () { layoutWork(); scene3d && scene3d.size(); onScroll(); if (calm && scene3d) scene3d.draw(performance.now()) }
addEventListener('resize', resize)
onScroll()

function loop (now) {
  if (tilt && !calm) tilt.style.transform = `perspective(1100px) rotateY(${mouse.x * 7}deg) rotateX(${mouse.y * -5}deg)`
  scene3d && scene3d.draw(now)
  requestAnimationFrame(loop) // browsers pause this while the tab is hidden
}
if (calm) addEventListener('scroll', () => scene3d && scene3d.draw(performance.now()), { passive: true })
else requestAnimationFrame(loop)
