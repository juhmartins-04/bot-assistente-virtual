import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import redirect from '../cloudflare/legacy-redirect.js'

const repo = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')

test('vitrine e demonstrações distinguem página, conjunto e instalação no site existente', async () => {
  const fixture = await build({
    stdin: { contents: `export {default as Landing} from '${repo}/src/Landing.jsx';export {default as DemoPage} from '${repo}/src/DemoPage.jsx';export {TemaProvider} from '${repo}/src/useTema.js';`, resolveDir: repo },
    bundle: true, write: false, platform: 'node', format: 'esm',
    banner: { js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);" },
    external: ['react', 'react-dom', 'react-dom/client'],
    define: { 'import.meta.env': '{}' },
    plugins: [{ name: 'sem-css', setup(b) { b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' })) } }],
  })
  mkdirSync(repo + '/node_modules/.cache', { recursive: true })
  const path = repo + '/node_modules/.cache/demo-experiencias.mjs'
  writeFileSync(path, fixture.outputFiles[0].text)
  const previous = Object.fromEntries(['window', 'document', 'fetch', 'IS_REACT_ACT_ENVIRONMENT'].map(k => [k, globalThis[k]]))
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://pronto.example/' })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })
  let telaCompacta = false
  dom.window.matchMedia = query => ({ matches: query === '(max-width: 600px)' && telaCompacta, addEventListener() {}, removeEventListener() {} })
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  globalThis.fetch = () => { throw new Error('A demo não deve acessar a rede neste teste') }
  const { default: React, act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { Landing, DemoPage, TemaProvider } = await import('file://' + path)
  let root
  const mount = async Component => {
    if (root) await act(async () => root.unmount())
    root = createRoot(document.getElementById('root'))
    await act(async () => root.render(React.createElement(TemaProvider, null, React.createElement(Component))))
  }
  const button = text => [...document.querySelectorAll('button')].find(b => b.textContent === text)
  const click = async text => act(async () => button(text).click())
  try {
    await mount(Landing)
    assert.equal(document.querySelectorAll('#exemplos .pr-template-preview').length, 6)
    const cards = [...document.querySelectorAll('#exemplos .pr-template-grid article')]
    assert.deepEqual(cards.map(card => card.querySelector('h3').textContent), ['Pet & Carinho', 'Conecta Tech', 'Ateliê Linha & Ponto', 'Leve Lavanderia', 'Casa em Dia', 'Studio Aurora'])
    const paginas = cards.map(card => ({ url: card.querySelector('iframe').src, nome: card.querySelector('h3').textContent }))
    assert.equal(new Set(paginas.map(p => new URL(p.url).searchParams.get('segmento'))).size, 6)
    for (const frame of document.querySelectorAll('#exemplos iframe')) {
      assert.equal(new URL(frame.src).searchParams.get('experiencia'), 'pagina')
      assert.equal(frame.getAttribute('loading'), 'lazy')
    }
    await click('Só página')
    assert.match(document.querySelector('#demonstracao iframe').src, /experiencia=pagina/)
    assert.equal(button('Só página').getAttribute('aria-pressed'), 'true')
    await click('Só assistente')
    assert.equal(document.querySelector('#demonstracao select'), null)
    assert.match(document.querySelector('#demonstracao iframe').src, /experiencia=assistente/)
    assert.match(document.querySelector('#demonstracao [aria-live]').textContent, /Seu site continua/)
    await click('Página + assistente')
    assert.ok(document.querySelector('#demonstracao select'))

    const verDemo = button('Veja funcionar')
    await click('Veja funcionar')
    assert.ok(document.querySelector('dialog[open]'))
    assert.equal(document.body.style.overflow, 'hidden')
    assert.match(document.querySelector('dialog iframe').src, /abrir=1/)
    assert.equal(document.querySelector('dialog .pr-browser').getAttribute('aria-busy'), 'true')
    await act(async () => document.querySelector('dialog iframe').dispatchEvent(new dom.window.Event('load')))
    assert.equal(document.querySelector('dialog .pr-browser').getAttribute('aria-busy'), 'false')
    await act(async () => document.querySelector('[aria-label="Fechar demonstração"]').click())
    assert.equal(document.querySelector('dialog'), null)
    assert.equal(document.body.style.overflow, '')
    assert.equal(document.activeElement, verDemo)
    await click('Veja funcionar')
    await act(async () => document.querySelector('dialog').dispatchEvent(new dom.window.Event('cancel', { cancelable: true })))
    assert.equal(document.querySelector('dialog'), null)

    const form = document.querySelector('.pr-personalize-form')
    const input = form.querySelector('input[type="text"]')
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, 'Minha Oficina')
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
      form.querySelector('select').value = 'tecnica'
      form.querySelector('select').dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    })
    await act(async () => form.querySelectorAll('input[type="radio"]')[1].click())
    await act(async () => form.querySelector('button[type="submit"]').click())
    assert.match(document.querySelector('#demo-dialog-titulo').textContent, /Minha Oficina/)
    const previa = new URL(document.querySelector('dialog iframe').src)
    assert.equal(previa.searchParams.get('segmento'), 'tecnica')
    assert.equal(previa.searchParams.get('experiencia'), 'assistente')
    assert.equal(previa.searchParams.has('nome'), false)
    await act(async () => document.querySelector('[aria-label="Fechar demonstração"]').click())
    await click('Planos e valores')
    assert.match(document.querySelector('.pr-faq-items').textContent, /R\$ 97\/mês/)
    assert.match(document.querySelector('.pr-faq-items').textContent, /posso cancelar/)
    await click('No dia a dia')
    assert.match(document.querySelector('.pr-faq-items').textContent, /Não é um chat de inteligência artificial aberto/)

    for (const pagina of paginas) {
      dom.reconfigure({ url: pagina.url })
      await mount(DemoPage)
      assert.equal(document.querySelector('.biz-hero h1').textContent, pagina.nome)
      assert.equal(document.querySelector('script[src="/atendente-virtual-widget.js"]'), null)
    }

    for (const modo of ['pagina', 'assistente', 'completo']) {
      dom.reconfigure({ url: `https://pronto.example/demo?embed=1&experiencia=${modo}` })
      await mount(DemoPage)
      assert.equal(!!document.querySelector('script[src="/atendente-virtual-widget.js"]'), modo !== 'pagina')
      assert.equal(!!document.querySelector('.biz-page'), modo !== 'assistente')
      if (modo === 'pagina') {
        assert.equal(document.querySelector('.biz-assistant-note'), null)
        assert.equal(dom.window.ATENDENTE_CONFIG, undefined)
      } else {
        assert.equal(dom.window.ATENDENTE_CONFIG.capturarContato, false)
        assert.equal(dom.window.ATENDENTE_CONFIG.publicId, undefined)
      }
      if (modo === 'assistente') assert.match(document.body.textContent, /SIMULAÇÃO · SITE JÁ EXISTENTE/)
      if (modo === 'completo') {
        const original = document.querySelector('.biz-hero h1').textContent
        await act(async () => dom.window.dispatchEvent(new dom.window.MessageEvent('message', { origin: 'https://externo.invalid', source: dom.window.parent, data: { type: 'pronto:demo-personalizar', nome: 'Origem não permitida' } })))
        assert.equal(document.querySelector('.biz-hero h1').textContent, original)
        const nome = '<img src=x onerror=alert(1)>'
        await act(async () => dom.window.dispatchEvent(new dom.window.MessageEvent('message', { origin: dom.window.location.origin, source: dom.window.parent, data: { type: 'pronto:demo-personalizar', nome } })))
        assert.equal(document.querySelector('.biz-hero h1').textContent, nome)
        assert.equal(document.querySelector('.biz-hero img'), null)
        assert.equal(dom.window.ATENDENTE_CONFIG.nomeNegocio, nome)
      }
    }
    dom.reconfigure({ url: 'https://pronto.example/demo?experiencia=pagina&modelo=cartao' })
    await mount(DemoPage)
    await click('Só assistente')
    assert.match(document.querySelector('iframe').src, /experiencia=assistente/)
    await click('Celular')
    assert.equal(document.querySelector('iframe').style.width, '360px')
    await click('Só página')
    assert.match(document.querySelector('iframe').src, /modelo=cartao&experiencia=pagina/)

    // A experiência mobile abre diretamente o widget real, não uma animação.
    telaCompacta = true
    dom.reconfigure({ url: 'https://pronto.example/' })
    await mount(Landing)
    await click('Veja funcionar')
    assert.ok(document.querySelector('dialog details.pr-demo-customize:not([open])'))
    assert.match(document.querySelector('dialog iframe').src, /foco=assistente/)
    assert.ok(document.querySelector('dialog .pr-demo-next > a'))
    assert.equal(document.querySelector('.pr-demo-dialog-content .pr-demo-next'), null)
    await act(async () => {
      const seletor = document.querySelector('dialog select[aria-label="Segmento da demonstração"]')
      seletor.value = 'tecnica'
      seletor.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
      ;[...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Só página').click()
    })
    assert.match(document.querySelector('dialog iframe').src, /segmento=tecnica/)
    assert.doesNotMatch(document.querySelector('dialog iframe').src, /foco=assistente/)
    assert.match(new URL(document.querySelector('dialog .pr-demo-next a').href).searchParams.get('text'), /assistência técnica.*Só Página/)
    await act(async () => document.querySelector('[aria-label="Fechar demonstração"]').click())
    dom.reconfigure({ url: 'https://pronto.example/demo?experiencia=completo' })
    await mount(DemoPage)
    assert.equal(button('Celular').getAttribute('aria-pressed'), 'true')
    assert.equal(document.querySelector('iframe').style.width, '360px')
    dom.reconfigure({ url: 'https://pronto.example/demo?embed=1&experiencia=completo&foco=assistente' })
    await mount(DemoPage)
    assert.ok(document.querySelector('.pr-assistant-focus-page'))
    assert.ok(document.body.classList.contains('pr-demo-assistant-focus'))
    assert.equal(dom.window.ATENDENTE_CONFIG.abertoInicialmente, true)
    assert.equal(dom.window.ATENDENTE_CONFIG.capturarContato, false)
    assert.equal(dom.window.ATENDENTE_CONFIG.publicId, undefined)
    assert.ok(document.querySelector('script[src="/atendente-virtual-widget.js"]'))
    dom.reconfigure({ url: 'https://pronto.example/demo?embed=1&experiencia=pagina&foco=assistente' })
    await mount(DemoPage)
    assert.equal(document.querySelector('.pr-assistant-focus-page'), null)
    assert.equal(document.body.classList.contains('pr-demo-assistant-focus'), false)
    assert.equal(document.querySelector('script[src="/atendente-virtual-widget.js"]'), null)
  } finally {
    if (root) await act(async () => root.unmount())
    dom.window.close()
    Object.assign(globalThis, previous)
  }
})

test('endereço antigo preserva página e parâmetros sem permitir redirecionamento externo', () => {
  for (const path of ['/', '/p/identificador?utm_source=instagram', '/atendente-virtual-widget.js', '//evil.example/?redirect=https://evil.example']) {
    const response = redirect.fetch(new Request('https://bot-assistente-virtual.juuhhzinha2000.workers.dev' + path))
    const location = new URL(response.headers.get('Location'))
    assert.equal(response.status, 308)
    assert.equal(location.origin, 'https://pronto.juuhhzinha2000.workers.dev')
    assert.equal(location.pathname + location.search, path)
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  }
})
