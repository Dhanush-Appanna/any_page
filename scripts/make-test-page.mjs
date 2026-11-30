// Makes a realistic "textbook page" photo for end-to-end testing (dist/test-page.png). Not part of the app.
import { Resvg } from '@resvg/resvg-js'
import { writeFileSync, existsSync } from 'node:fs'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <rect width="1200" height="1600" fill="#f4efe4"/>
  <text x="90" y="140" font-family="Segoe UI" font-weight="700" font-size="56" fill="#1a1a1a">Chapter 4: The Water Cycle</text>
  <text font-family="Segoe UI" font-size="32" fill="#222">
    <tspan x="90" y="240">Water on Earth is always moving. The sun heats water in</tspan>
    <tspan x="90" y="290">rivers, lakes and oceans, and it turns into water vapour.</tspan>
    <tspan x="90" y="340">This is called evaporation. The vapour rises, cools, and</tspan>
    <tspan x="90" y="390">forms tiny droplets that make clouds. This is condensation.</tspan>
    <tspan x="90" y="470">When the droplets become heavy, they fall as rain, snow or</tspan>
    <tspan x="90" y="520">hail. This is called precipitation. The water flows back</tspan>
    <tspan x="90" y="570">into rivers and oceans, and the cycle starts again.</tspan>
  </text>
  <g font-family="Segoe UI" font-size="30" fill="#111">
    <rect x="120" y="680" width="260" height="110" rx="14" fill="#cfe3f7" stroke="#336" stroke-width="3"/><text x="160" y="745">Evaporation</text>
    <rect x="820" y="680" width="270" height="110" rx="14" fill="#e6e6e6" stroke="#336" stroke-width="3"/><text x="850" y="745">Condensation</text>
    <rect x="820" y="980" width="270" height="110" rx="14" fill="#d7ecd2" stroke="#336" stroke-width="3"/><text x="845" y="1045">Precipitation</text>
    <rect x="120" y="980" width="260" height="110" rx="14" fill="#cfe3f7" stroke="#336" stroke-width="3"/><text x="165" y="1045">Collection</text>
    <path d="M380 735 H810" stroke="#333" stroke-width="5" marker-end="url(#a)"/>
    <path d="M955 790 V970" stroke="#333" stroke-width="5" marker-end="url(#a)"/>
    <path d="M820 1035 H390" stroke="#333" stroke-width="5" marker-end="url(#a)"/>
    <path d="M250 980 V800" stroke="#333" stroke-width="5" marker-end="url(#a)"/>
  </g>
  <defs><marker id="a" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#333"/></marker></defs>
  <text x="300" y="1180" font-family="Segoe UI" font-style="italic" font-size="28" fill="#444">Fig 4.1 The water cycle</text>
  <text font-family="Segoe UI" font-size="32" fill="#222">
    <tspan x="90" y="1290">Exercise: 1. What is evaporation?  2. What forms clouds?</tspan>
  </text>
</svg>`
const fonts = ['C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/segoeuii.ttf'].filter(existsSync)
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Segoe UI' } }).render().asPng()
writeFileSync('dist/test-page.png', png)
console.log('wrote dist/test-page.png')
