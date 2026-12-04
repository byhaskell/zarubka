// Ciphertext effects for the download page. Without this script every word is still there.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0]
const ACCENT = '111, 181, 157'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

const textNodes = (el) => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  return nodes
}

// scrambled glyphs are wider or narrower than the real letters; fixed word boxes keep lines still
function lockWords(el) {
  for (const node of textNodes(el)) {
    const parts = node.data.split(/(\s+)/)
    const frag = document.createDocumentFragment()
    for (const part of parts) {
      if (part === '') continue
      if (/^\s+$/.test(part)) frag.append(part)
      else {
        const word = document.createElement('span')
        word.className = 'fx-word'
        word.textContent = part
        frag.append(word)
      }
    }
    node.replaceWith(frag)
  }
  const words = [...el.querySelectorAll('.fx-word')]
  for (const w of words) w.style.width = `${w.getBoundingClientRect().width}px`
  return () => {
    for (const w of words) w.style.width = ''
  }
}

/** Resolves the element's text from random glyphs, left to right. */
function decrypt(el, duration) {
  if (el.dataset.fxBusy) return Promise.resolve()
  el.dataset.fxBusy = '1'
  const unlock = lockWords(el)
  const items = textNodes(el).map((n) => ({ n, text: n.data }))
  const total = items.reduce((sum, it) => sum + it.text.length, 0) || 1
  const start = performance.now()
  return new Promise((resolve) => {
    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration)
      let offset = 0
      for (const it of items) {
        let out = ''
        for (let i = 0; i < it.text.length; i++) {
          const c = it.text[i]
          out += c.trim() === '' || (offset + i) / total < t ? c : glyph()
        }
        it.n.data = out
        offset += it.text.length
      }
      if (t < 1) requestAnimationFrame(frame)
      else {
        unlock()
        delete el.dataset.fxBusy
        resolve()
      }
    }
    requestAnimationFrame(frame)
  })
}

function cipherField() {
  const canvas = document.createElement('canvas')
  canvas.className = 'cipher-field'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  const ctx = canvas.getContext('2d')
  const CELL_W = 15
  const CELL_H = 24
  const RADIUS = 170
  let cols = 0
  let rows = 0
  let grid = []
  let lit = new Map()
  const pointer = { x: 0, y: 0, at: -1e9 }

  const draw = (c, r, glow) => {
    const x = c * CELL_W
    const y = r * CELL_H
    ctx.clearRect(x, y, CELL_W, CELL_H)
    ctx.fillStyle = `rgba(${ACCENT}, ${0.07 + glow * 0.5})`
    ctx.fillText(grid[r * cols + c], x + 2, y + CELL_H - 7)
  }

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const { width, height } = canvas.getBoundingClientRect()
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = `13px ${MONO}`
    cols = Math.ceil(width / CELL_W)
    rows = Math.ceil(height / CELL_H)
    grid = Array.from({ length: cols * rows }, glyph)
    lit = new Map()
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) draw(c, r, 0)
  }

  // with no recent pointer (touch screens, idle mouse) the lens drifts on its own
  const focus = (now) => {
    if (now - pointer.at < 2500) return pointer
    const { width, height } = canvas.getBoundingClientRect()
    return {
      x: width * (0.62 + 0.3 * Math.sin(now / 5300)),
      y: height * (0.38 + 0.22 * Math.sin(now / 3900))
    }
  }

  const tick = (now) => {
    for (let i = 0; i < cols * rows * 0.012; i++) {
      const k = (Math.random() * grid.length) | 0
      grid[k] = glyph()
      if (!lit.has(k)) draw(k % cols, (k / cols) | 0, 0)
    }
    const { x, y } = focus(now)
    const next = new Map()
    const c0 = Math.max(0, Math.floor((x - RADIUS) / CELL_W))
    const c1 = Math.min(cols - 1, Math.ceil((x + RADIUS) / CELL_W))
    const r0 = Math.max(0, Math.floor((y - RADIUS) / CELL_H))
    const r1 = Math.min(rows - 1, Math.ceil((y + RADIUS) / CELL_H))
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const d = Math.hypot(c * CELL_W + CELL_W / 2 - x, r * CELL_H + CELL_H / 2 - y)
        if (d < RADIUS) next.set(r * cols + c, (1 - d / RADIUS) ** 2)
      }
    for (const k of lit.keys()) if (!next.has(k)) draw(k % cols, (k / cols) | 0, 0)
    for (const [k, glow] of next) draw(k % cols, (k / cols) | 0, glow)
    lit = next
  }

  resize()
  if (reduced) return
  let visible = true
  let last = 0
  const loop = (now) => {
    if (visible && !document.hidden && now - last > 66) {
      last = now
      tick(now)
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
  }).observe(canvas)
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const top = canvas.getBoundingClientRect().top
    pointer.x = e.clientX
    pointer.y = e.clientY - top
    pointer.at = performance.now()
  })
  let resizing = 0
  addEventListener('resize', () => {
    clearTimeout(resizing)
    resizing = setTimeout(resize, 150)
  })
}

/** A tile of faint glyphs, used under the veil that covers the main screenshot. */
function cipherTile() {
  const tile = document.createElement('canvas')
  tile.width = 720
  tile.height = 480
  const ctx = tile.getContext('2d')
  ctx.font = `13px ${MONO}`
  for (let y = 18; y < tile.height; y += 24)
    for (let x = 2; x < tile.width; x += 15) {
      ctx.fillStyle = `rgba(${ACCENT}, ${0.1 + Math.random() * 0.35})`
      ctx.fillText(glyph(), x, y)
    }
  return tile.toDataURL()
}

function veil(shot) {
  const cover = document.createElement('div')
  cover.className = 'veil'
  cover.setAttribute('aria-hidden', 'true')
  cover.style.backgroundImage = `url(${cipherTile()})`
  const label = document.createElement('span')
  label.className = 'veil-label'
  label.textContent = 'AES-256-GCM · ciphertext'
  const scan = document.createElement('div')
  scan.className = 'scan'
  scan.setAttribute('aria-hidden', 'true')
  cover.append(label)
  shot.append(cover, scan)
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      label.textContent = 'decrypting…'
      setTimeout(() => shot.classList.add('open'), 350)
    },
    { threshold: 0.45 }
  )
  io.observe(shot)
}

function reveals() {
  const groups = document.querySelectorAll('.facts, .gallery, .security > pre, .first-run ul')
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        io.unobserve(e.target)
        e.target.classList.add('in')
        const heading = e.target.querySelector('h2, h3')
        if (heading && e.target.closest('.security')) decrypt(heading, 700)
      }
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  )
  for (const group of groups) {
    const items = group.matches('pre, ul') ? [group] : [...group.children]
    items.forEach((item, i) => {
      item.classList.add('reveal')
      item.style.transitionDelay = `${(i % 3) * 90}ms`
      io.observe(item)
    })
  }
  for (const h of document.querySelectorAll('.security > h2')) {
    const hio = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      hio.disconnect()
      decrypt(h, 900)
    })
    hio.observe(h)
  }
}

cipherField()
if (!reduced) {
  const h1 = document.querySelector('h1')
  h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim())
  h1.classList.add('fx-live')
  decrypt(h1, 1400)
  veil(document.querySelector('.hero + .shot'))
  reveals()
  for (const a of document.querySelectorAll('.downloads a'))
    a.addEventListener('pointerenter', () => decrypt(a, 380))
}
