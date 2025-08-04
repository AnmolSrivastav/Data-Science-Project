document.addEventListener("DOMContentLoaded", function () {
  const charts = {};
  window.fullDiversityData = {};

  function getColor(prop) {
    return getComputedStyle(document.body).getPropertyValue(prop).trim() || "#ccc";
  }

  function loadDiversityData() {
    fetch("/diversity-data")
      .then((res) => res.json())
      .then((data) => {
        console.log("Funding trend data:", data.funding_trend);
        console.log("Funding by gender:", data.funding_by_gender);
        window.fullDiversityData = data;
        renderDiversityThumbnails(data);
      })
      .catch((err) => console.error("Diversity data error:", err));
  }

  function renderDiversityThumbnails(data) {
    const diversityTab = document.getElementById("diversity-charts");
    diversityTab.innerHTML = "";

    const createChart = (id, config) => {
      setTimeout(() => {
        const ctx = document.getElementById(id)?.getContext("2d");
        if (ctx) charts[id] = new Chart(ctx, config);
        else console.warn(`Canvas with id '${id}' not found.`);
      }, 100);
    };

    // --- Chart 1: Funding Trend Over Time by Gender ---
    const grouped = {};
    data.funding_trend.forEach(d => {
  const gender = d.Gender || d.gender || "Unknown";
  if (!grouped[gender]) grouped[gender] = [];
  grouped[gender].push({ x: +d.year, y: +d.total });
});


    const fundingDatasets = Object.entries(grouped).map(([gender, points]) => ({
      label: gender,
      data: points,
      fill: false,
      tension: 0.3,
      borderColor: gender === "Female" ? "purple" : gender === "Male" ? "teal" : "gray",
      backgroundColor: "rgba(0,0,0,0.1)"
    }));

    createCard("lineTrend", "Funding Trend Over Time by Gender");
    createChart("lineTrend", {
      type: "line",
      data: {
        datasets: fundingDatasets
      },
      options: getChartOptions("line")
    });

    // --- Chart 2: Pie Chart ---
    createCard("disciplinePie", `Gender Distribution in ${data.pie_discipline}`);
    createChart("disciplinePie", {
      type: "pie",
      data: {
        labels: Object.keys(data.gender_distribution),
        datasets: [{
          label: "Gender Share",
          data: Object.values(data.gender_distribution),
          backgroundColor: ["#FFB300", "#F4511E"]
        }]
      },
      options: getChartOptions("pie")
    });

    // --- Chart 3: Bar Chart ---
    createCard("fundingByGender", "Total Funding by Gender");
    createChart("fundingByGender", {
      type: "bar",
      data: {
        labels: data.funding_by_gender.map((d) => d.Gender),
        datasets: [{
          label: "Funding (CHF)",
          data: data.funding_by_gender.map((d) => parseFloat(d.total)),
          backgroundColor: ["#FDD835", "#FB8C00"]
        }]
      },
      options: getChartOptions("bar")
    });
  }

  function createCard(id, title) {
    const container = document.getElementById("diversity-charts");
    const card = document.createElement("div");
    card.className = "col-md-6 mb-4";
    card.innerHTML = `
      <div class="card h-100" onclick="showDiversityChart('${id}')">
        <div class="card-body">
          <h6 class="text-center">${title}</h6>
          <canvas id="${id}" style="max-height:250px; width:100%;"></canvas>
        </div>
      </div>`;
    container.appendChild(card);
  }

  function getChartOptions(type) {
    return {
      responsive: true,
      animation: { duration: 1000 },
      plugins: {
        legend: {
          position: type === "bar" ? "top" : "bottom",
          labels: { color: getColor('--text-color') }
        }
      },
      scales: (type === "bar" || type === "line") ? {
        x: { ticks: { color: getColor('--text-color') } },
        y: {
          beginAtZero: true,
          ticks: {
            color: getColor('--text-color')grouped[gender],
            callback: function (value) {
              if (type === "bar") {
                return 'CHF ' + (value / 1e9).toFixed(1) + 'B';
              }
              return value;
            }
          }
        }
      } : {}
    };
  }

  window.showDiversityChart = function (chartId) {
    const chartTitleMap = {
      "lineTrend": "Funding Trend Over Time by Gender",
      "disciplinePie": `Gender Distribution in ${fullDiversityData.pie_discipline}`,
      "fundingByGender": "Total Funding by Gender"
    };

    const modal = new bootstrap.Modal(document.getElementById("fullChartModal"));
    document.getElementById("chartModalTitle").textContent = chartTitleMap[chartId] || "Chart";

    const oldCanvas = document.getElementById("fullChartCanvas");
    if (oldCanvas) oldCanvas.remove();

    const newCanvas = document.createElement("canvas");
    newCanvas.id = "fullChartCanvas";
    newCanvas.height = 400;
    newCanvas.style.maxHeight = "400px";
    newCanvas.style.width = "100%";
    document.querySelector("#fullChartModal .modal-body").insertBefore(newCanvas, document.getElementById("chartSummary"));

    const ctx = newCanvas.getContext("2d");
    if (window.currentModalChart) window.currentModalChart.destroy();

    let config;

    if (chartId === "lineTrend") {
      const grouped = {};
      fullDiversityData.funding_trend.forEach(d => {
          const gender = d.Gender || d.gender || "Unknown";
          if (!grouped[gender]) grouped[gender] = [];
          grouped[gender].push({ x: d.year, y: d.total });
        });
      const datasets = Object.entries(grouped).map(([gender, points]) => ({
        label: gender,
        data: points,
        fill: false,
        tension: 0.3,
        borderColor: gender === "Female" ? "purple" : gender === "Male" ? "teal" : "gray",
        backgroundColor: "rgba(0,0,0,0.1)"
      }));

      config = {
        type: "line",
        data: { datasets },
        options: getChartOptions("line")
      };
    } else if (chartId === "disciplinePie") {
      config = {
        type: "pie",
        data: {
          labels: Object.keys(fullDiversityData.gender_distribution),
          datasets: [{
            data: Object.values(fullDiversityData.gender_distribution),
            backgroundColor: ["#FFB300", "#F4511E"]
          }]
        },
        options: getChartOptions("pie")
      };
    } else if (chartId === "fundingByGender") {
      config = {
        type: "bar",
        data: {
          labels: fullDiversityData.funding_by_gender.map((d) => d.Gender),
          datasets: [{
            label: "Funding (CHF)",
            data: fullDiversityData.funding_by_gender.map((d) => parseFloat(d.total)),
            backgroundColor: ["#FDD835", "#FB8C00"]
          }]
        },
        options: getChartOptions("bar")
      };
    }

    if (config) {
      window.currentModalChart = new Chart(ctx, config);
      modal.show();
    }
  };

  loadDiversityData();
  window.loadDiversityCharts = loadDiversityData;
});
