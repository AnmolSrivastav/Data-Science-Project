document.addEventListener('DOMContentLoaded', function () {
  const graphs = [
    { id: 'graph1', file: 'grant_person.json', title: 'Grant vs Person' },
    { id: 'graph2', file: 'grant_discipline.json', title: 'Grant vs Discipline' },
    { id: 'graph3', file: 'person_institution.json', title: 'Person vs Institution' }
  ];

  graphs.forEach(graph => {
    fetch(`/static/sna/${graph.file}`)
      .then(res => res.json())
      .then(data => renderGraph(data, graph.id))
      .catch(err => console.error(`Failed to load ${graph.title}:`, err));
  });
});

function renderGraph(data, containerId) {
  const width = 800, height = 600;
  const labelVisible = { value: false };

  const groupMap = {};
  let clusterId = 0;
  data.nodes.forEach(d => {
    if (!(d.group in groupMap)) {
      groupMap[d.group] = clusterId++;
    }
    d.cluster = groupMap[d.group];
  });

  const clusterColors = d3.schemePastel1;
  const nodeColors = {
    grant: "#007bff",
    person: "#28a745",
    institution: "#ff6f61",
    discipline: "#ffa500"
  };

  const tooltip = d3.select("body").append("div")
    .attr("class", "tooltip")
    .style("position", "absolute")
    .style("padding", "4px 8px")
    .style("background", "#333")
    .style("color", "#fff")
    .style("border-radius", "4px")
    .style("font-size", "12px")
    .style("display", "none");

  const toggleButton = d3.select(`#${containerId}`)
    .append("button")
    .text("Toggle Labels")
    .style("margin-bottom", "5px")
    .on("click", () => {
      labelVisible.value = !labelVisible.value;
      label.style("display", labelVisible.value ? "block" : "none");
    });

  const svg = d3.select(`#${containerId}`)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .call(d3.zoom().scaleExtent([0.2, 5]).on("zoom", event => {
      svgGroup.attr("transform", event.transform);
    }));

  const svgGroup = svg.append("g");

  const markerId = `arrow-${containerId}`;
  svgGroup.append("defs").append("marker")
    .attr("id", markerId)
    .attr("viewBox", "0 -5 10 10")
    .attr("refX", 12)
    .attr("refY", 0)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,-5L10,0L0,5")
    .attr("fill", "#f00");

  const clusterGroups = d3.groups(data.nodes, d => d.cluster);
  const clusterCenters = clusterGroups.map(([, nodes], i) => ({
    cluster: i,
    x: width / 2 + 250 * Math.cos((2 * Math.PI * i) / clusterGroups.length),
    y: height / 2 + 250 * Math.sin((2 * Math.PI * i) / clusterGroups.length)
  }));

  const simulation = d3.forceSimulation(data.nodes)
    .force("link", d3.forceLink(data.links).id(d => d.id).distance(80))
    .force("charge", d3.forceManyBody().strength(-100))
    .force("center", d3.forceCenter(width / 2, height / 2))
    .force("collision", d3.forceCollide().radius(15))
    .force("x", d3.forceX().x(d => clusterCenters[d.cluster].x).strength(0.2))
    .force("y", d3.forceY().y(d => clusterCenters[d.cluster].y).strength(0.2));

  svgGroup.selectAll(".cluster-circle")
    .data(clusterCenters)
    .enter().append("circle")
    .attr("r", 80)
    .attr("cx", d => d.x)
    .attr("cy", d => d.y)
    .attr("fill", d => clusterColors[d.cluster % clusterColors.length])
    .attr("opacity", 0.15);

  const link = svgGroup.append("g")
    .attr("stroke", "#333")
    .attr("stroke-opacity", 0.9)
    .selectAll("line")
    .data(data.links)
    .enter().append("line")
    .attr("stroke-width", 2.5)
    .attr("marker-end", `url(#${markerId})`);

  const edgeLabels = svgGroup.append("g")
    .selectAll("text")
    .data(data.links)
    .enter().append("text")
    .text(d => d.type || d.value || "")
    .attr("font-size", "0.6rem")
    .attr("fill", "#444");

  const node = svgGroup.append("g")
    .selectAll("circle")
    .data(data.nodes)
    .enter().append("circle")
    .attr("r", 6)
    .attr("fill", d => nodeColors[d.group] || "#ccc")
    .attr("stroke", "#fff")
    .attr("stroke-width", 1)
    .on("mouseover", function (event, d) {
      tooltip.style("display", "block").text(d.id);
      node.style("opacity", n => (n === d || isConnected(d, n)) ? 1 : 0.2);
      link.style("stroke", l => (l.source === d || l.target === d) ? "#f00" : "#999");
    })
    .on("mousemove", function (event) {
      tooltip.style("left", (event.pageX + 10) + "px")
             .style("top", (event.pageY - 20) + "px");
    })
    .on("mouseout", function () {
      tooltip.style("display", "none");
      node.style("opacity", 1);
      link.style("stroke", "#333");
    })
    .call(d3.drag()
      .on("start", dragStarted)
      .on("drag", dragged)
      .on("end", dragEnded));

  const label = svgGroup.append("g")
    .selectAll("text")
    .data(data.nodes)
    .enter().append("text")
    .text(d => d.id.length > 20 ? d.id.slice(0, 20) + "…" : d.id)
    .attr("font-size", "0.6rem")
    .attr("x", 8)
    .attr("y", "0.35em")
    .style("pointer-events", "none")
    .style("display", "none");

  simulation.on("tick", () => {
    link
      .attr("x1", d => d.source.x).attr("y1", d => d.source.y)
      .attr("x2", d => d.target.x).attr("y2", d => d.target.y);

    edgeLabels
      .attr("x", d => (d.source.x + d.target.x) / 2)
      .attr("y", d => (d.source.y + d.target.y) / 2);

    node
      .attr("cx", d => d.x)
      .attr("cy", d => d.y);

    label
      .attr("x", d => d.x + 8)
      .attr("y", d => d.y);
  });

  function dragStarted(event, d) {
    if (!event.active) simulation.alphaTarget(0.3).restart();
    d.fx = d.x; d.fy = d.y;
  }

  function dragged(event, d) {
    d.fx = event.x; d.fy = event.y;
  }

  function dragEnded(event, d) {
    if (!event.active) simulation.alphaTarget(0);
    d.fx = null; d.fy = null;
  }

  function isConnected(a, b) {
    return data.links.some(l => (l.source === a && l.target === b) || (l.source === b && l.target === a));
  }

  const legend = d3.select(`#${containerId}`)
    .append("div")
    .attr("class", "legend")
    .style("margin-top", "10px")
    .style("font-size", "0.8rem");

  Object.entries(nodeColors).forEach(([key, color]) => {
    legend.append("div")
      .style("display", "flex")
      .style("align-items", "center")
      .style("margin-bottom", "4px")
      .html(`<span style="display:inline-block;width:12px;height:12px;background:${color};margin-right:6px;border-radius:50%;"></span>${key}`);
  });
}
