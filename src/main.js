import * as d3 from 'd3'
import data from './data.json'

const svg = d3.select('#graph')
const width = window.innerWidth
const height = window.innerHeight

svg.attr('viewBox', [0, 0, width, height])

// Count collaborations per artist
const collabCount = {}
data.artists.forEach(a => { collabCount[a.id] = 0 })
data.collaborations.forEach(c => {
  collabCount[c.source] = (collabCount[c.source] || 0) + c.works.length
  collabCount[c.target] = (collabCount[c.target] || 0) + c.works.length
})

// Node radius based on collab count
const radiusScale = d3.scaleSqrt()
  .domain([0, d3.max(Object.values(collabCount))])
  .range([14, 36])

// Prepare data for D3
const nodes = data.artists.map(a => ({
  ...a,
  radius: radiusScale(collabCount[a.id] || 0)
}))

const links = data.collaborations.map(c => ({
  source: c.source,
  target: c.target,
  works: c.works
}))

// Force simulation
const simulation = d3.forceSimulation(nodes)
  .force('link', d3.forceLink(links).id(d => d.id).distance(140))
  .force('charge', d3.forceManyBody().strength(-400))
  .force('center', d3.forceCenter(width / 2, height / 2))
  .force('collision', d3.forceCollide().radius(d => d.radius + 20))

// Zoom
const g = svg.append('g')

const zoom = d3.zoom()
  .scaleExtent([0.3, 4])
  .on('zoom', (event) => {
    g.attr('transform', event.transform)
  })

svg.call(zoom)

// Draw links
const link = g.append('g')
  .selectAll('line')
  .data(links)
  .join('line')
  .attr('class', 'link')
  .attr('stroke-width', d => Math.max(1.5, d.works.length * 1.5))

// Draw nodes
const node = g.append('g')
  .selectAll('g')
  .data(nodes)
  .join('g')
  .attr('class', 'node')
  .call(drag(simulation))

node.append('circle')
  .attr('r', d => d.radius)

node.append('text')
  .text(d => d.name)
  .attr('dy', d => d.radius + 16)

// Tick
simulation.on('tick', () => {
  link
    .attr('x1', d => d.source.x)
    .attr('y1', d => d.source.y)
    .attr('x2', d => d.target.x)
    .attr('y2', d => d.target.y)

  node.attr('transform', d => `translate(${d.x},${d.y})`)
})

// Drag behavior
function drag(sim) {
  function dragstarted(event, d) {
    if (!event.active) sim.alphaTarget(0.3).restart()
    d.fx = d.x
    d.fy = d.y
  }
  function dragged(event, d) {
    d.fx = event.x
    d.fy = event.y
  }
  function dragended(event, d) {
    if (!event.active) sim.alphaTarget(0)
    d.fx = null
    d.fy = null
  }
  return d3.drag()
    .on('start', dragstarted)
    .on('drag', dragged)
    .on('end', dragended)
}

// --- Click interaction ---
const panel = document.getElementById('panel')
const panelName = document.getElementById('panelName')
const panelStat = document.getElementById('panelStat')
const panelCollabs = document.getElementById('panelCollabs')
const panelClose = document.getElementById('panelClose')

let selectedId = null

node.on('click', (event, d) => {
  event.stopPropagation()
  selectArtist(d.id)
})

svg.on('click', () => {
  clearSelection()
})

panelClose.addEventListener('click', () => {
  clearSelection()
})

function selectArtist(id) {
  selectedId = id
  const artist = data.artists.find(a => a.id === id)

  // Find collaborations
  const collabs = data.collaborations.filter(c => c.source === id || c.target === id)
  const connectedIds = new Set([id])
  collabs.forEach(c => {
    connectedIds.add(typeof c.source === 'string' ? c.source : c.source.id || c.source)
    connectedIds.add(typeof c.target === 'string' ? c.target : c.target.id || c.target)
  })

  // Highlight nodes
  node.classed('active', n => n.id === id)
  node.classed('dimmed', n => !connectedIds.has(n.id))

  // Highlight links
  link.classed('highlighted', l => {
    const sid = typeof l.source === 'string' ? l.source : l.source.id
    const tid = typeof l.target === 'string' ? l.target : l.target.id
    return sid === id || tid === id
  })
  link.style('stroke-opacity', l => {
    const sid = typeof l.source === 'string' ? l.source : l.source.id
    const tid = typeof l.target === 'string' ? l.target : l.target.id
    return (sid === id || tid === id) ? 1 : 0.1
  })

  // Panel content
  panelName.textContent = artist.name
  const totalWorks = collabs.reduce((sum, c) => sum + c.works.length, 0)
  panelStat.textContent = `${collabs.length} \u4eba\u3068\u30b3\u30e9\u30dc / ${totalWorks} \u66f2`

  panelCollabs.innerHTML = collabs.map(c => {
    const partnerId = c.source === id ? c.target : c.source
    const partnerIdStr = typeof partnerId === 'string' ? partnerId : partnerId.id
    const partner = data.artists.find(a => a.id === partnerIdStr)
    return `
      <div class="collab-item">
        <div class="collab-artist">${partner ? partner.name : partnerIdStr}</div>
        <div class="collab-works">${c.works.join(', ')}</div>
      </div>
    `
  }).join('')

  panel.classList.add('open')
}

function clearSelection() {
  selectedId = null
  node.classed('active', false)
  node.classed('dimmed', false)
  link.classed('highlighted', false)
  link.style('stroke-opacity', 0.6)
  panel.classList.remove('open')
}

// Handle window resize
window.addEventListener('resize', () => {
  const w = window.innerWidth
  const h = window.innerHeight
  svg.attr('viewBox', [0, 0, w, h])
  simulation.force('center', d3.forceCenter(w / 2, h / 2))
  simulation.alpha(0.3).restart()
})
