document.addEventListener("DOMContentLoaded", function () {
  const charts = {};
  window.fullData = {}; // Make accessible to modal logic

  function getColor(prop) {
    return getComputedStyle(document.body).getPropertyValue(prop).trim() || '#ccc';
  }

  function loadChartData() {
    console.log("Fetching chart data...");
    fetch('/dashboard/api/chart-data')
      .then(response => response.json())
      .then(data => {
        console.log("Chart data loaded:", data);
        window.fullData = data;
        renderAllThumbnails(data);
      })
      .catch(err => console.error('Error loading charts:', err));
  }

  function renderAllThumbnails(data) {
    const options = {
      responsive: true,
      animation: { duration: 1000 },
      plugins: { legend: { labels: { color: getColor('--text-color') } } },
      scales: {
        x: { ticks: { color: getColor('--text-color') } },
        y: { ticks: { color: getColor('--text-color') } }
      }
    };

    const createChart = (id, config) => {
      const ctx = document.getElementById(id)?.getContext("2d");
      if (ctx) charts[id] = new Chart(ctx, config);
      else console.warn(`Canvas with id ${id} not found`);
    };

    if (data.funding_over_time?.length) {
      createChart("fundingChart", {
        type: 'line',
        data: {
          labels: data.funding_over_time.map(r => r.CallDecisionYear),
          datasets: [
            {
              label: "Total Funding",
              data: data.funding_over_time.map(r => r.AmountGrantedAllSets),
              backgroundColor: "rgba(78,115,223,0.2)",
              borderColor: "#4e73df",
              tension: 0.3,
              fill: true
            }
          ]
        },
        options
      });
    }

    if (data.institution_trend && Object.keys(data.institution_trend).length > 0) {
      createChart("institutionsChart", {
        type: 'line',
        data: {
          labels: Object.values(data.institution_trend)[0].map(e => e.year),
          datasets: Object.entries(data.institution_trend).map(([name, values]) => ({
            label: name,
            data: values.map(e => e.amount),
            borderColor: '#' + Math.floor(Math.random() * 16777215).toString(16),
            tension: 0.4
          }))
        },
        options
      });
    }

    if (data.discipline_distribution?.length) {
      createChart("disciplineChart", {
        type: 'doughnut',
        data: {
          labels: data.discipline_distribution.map(d => d.MainDiscipline),
          datasets: [
            {
              data: data.discipline_distribution.map(d => d.Count),
              backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#66BB6A', '#BA68C8', '#FFA726', '#42A5F5', '#26A69A']
            }
          ]
        },
        options
      });
    }

    if (data.avg_funding?.length) {
      createChart("avgFundingChart", {
        type: 'bar',
        data: {
          labels: data.avg_funding.map(r => r.CallDecisionYear),
          datasets: [
            {
              label: "Average Funding",
              data: data.avg_funding.map(r => r.AmountGrantedAllSets),
              backgroundColor: "#f6c23e"
            }
          ]
        },
        options
      });
    }

    if (data.grants_per_year?.labels?.length) {
      createChart("grantsPerYearChart", {
        type: 'bar',
        data: {
          labels: data.grants_per_year.labels,
          datasets: [
            {
              label: "Number of Grants",
              data: data.grants_per_year.data,
              backgroundColor: "#17a2b8"
            }
          ]
        },
        options
      });
    }

    if (data.top_researchers?.labels?.length) {
      createChart("topResearchersChart", {
        type: 'bar',
        data: {
          labels: data.top_researchers.labels,
          datasets: [
            {
              label: "Total Funding",
              data: data.top_researchers.data,
              backgroundColor: "#28a745"
            }
          ]
        },
        options
      });
    }

    if (data.top_institutions?.labels?.length) {
      createChart("topInstitutionsChart", {
        type: 'bar',
        data: {
          labels: data.top_institutions.labels,
          datasets: [
            {
              label: "Total Funding",
              data: data.top_institutions.data,
              backgroundColor: "#ffc107"
            }
          ]
        },
        options
      });
    }
  }

  window.loadAllCharts = loadChartData;
});

function drawFilteredChart(chartId, selected) {
  const canvas = document.getElementById("fullChartCanvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Clear previous chart
  if (window.currentModalChart) {
    window.currentModalChart.destroy();
  }

  const dataKey = {
    'fundingChart': 'funding_over_time',
    'institutionsChart': 'institution_trend',
    'disciplineChart': 'discipline_distribution',
    'avgFundingChart': 'avg_funding',
    'grantsPerYearChart': 'grants_per_year',
    'topResearchersChart': 'top_researchers',
    'topInstitutionsChart': 'top_institutions'
  }[chartId];

  const data = fullData[dataKey];
  if (!data) return;

  let config;

  if (chartId === "fundingChart" || chartId === "avgFundingChart") {
    const filtered = selected === 'all' ? data :
      data.filter(r => {
        const year = parseInt(r.CallDecisionYear);
        if (selected === "2015-2017") return year >= 2015 && year <= 2017;
        if (selected === "2018-2020") return year >= 2018 && year <= 2020;
        if (selected === "2021-2023") return year >= 2021 && year <= 2023;
        return true;
      });

    config = {
      type: chartId === "fundingChart" ? 'line' : 'bar',
      data: {
        labels: filtered.map(r => r.CallDecisionYear),
        datasets: [{
          label: chartId === "fundingChart" ? "Total Funding" : "Average Funding",
          data: filtered.map(r => r.AmountGrantedAllSets),
          backgroundColor: chartId === "fundingChart" ? "rgba(78,115,223,0.2)" : "#f6c23e",
          borderColor: "#4e73df",
          fill: chartId === "fundingChart",
          tension: 0.3
        }]
      }
    };
  } else if (chartId === "institutionsChart") {
    const filteredInst = selected === 'all' ? Object.keys(data) : [selected];
    const datasets = filteredInst.map(name => ({
      label: name,
      data: data[name].map(d => d.amount),
      borderColor: '#' + Math.floor(Math.random() * 16777215).toString(16),
      tension: 0.4
    }));

    config = {
      type: 'line',
      data: {
        labels: data[filteredInst[0]].map(d => d.year),
        datasets
      }
    };
  } else if (chartId === "disciplineChart") {
    const filtered = selected === 'all' ? data : data.filter(d => d.MainDiscipline === selected);
    config = {
      type: 'doughnut',
      data: {
        labels: filtered.map(d => d.MainDiscipline),
        datasets: [{
          data: filtered.map(d => d.Count),
          backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#66BB6A', '#BA68C8', '#FFA726', '#42A5F5', '#26A69A']
        }]
      }
    };
  } else if (chartId === "grantsPerYearChart") {
    config = {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: [{
          label: "Number of Grants",
          data: data.data,
          backgroundColor: "#17a2b8"
        }]
      }
    };
  } else if (chartId === "topResearchersChart") {
    const labels = fullData.top_researchers.labels;
    const values = fullData.top_researchers.data;
    const filteredIndices = selected === 'all' ? labels.map((_, i) => i) : labels.map((r, i) => r === selected ? i : -1).filter(i => i >= 0);

    config = {
      type: 'bar',
      data: {
        labels: filteredIndices.map(i => labels[i]),
        datasets: [{
          label: "Total Funding",
          data: filteredIndices.map(i => values[i]),
          backgroundColor: "#28a745"
        }]
      }
    };
  } else if (chartId === "topInstitutionsChart") {
    config = {
      type: 'bar',
      data: {
        labels: fullData.top_institutions.labels,
        datasets: [{
          label: "Total Funding",
          data: fullData.top_institutions.data,
          backgroundColor: "#ffc107"
        }]
      }
    };
  }

  if (config) {
    window.currentModalChart = new Chart(ctx, config);
  }
}
