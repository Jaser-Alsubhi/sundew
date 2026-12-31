const percent = (x) => `${Math.round(x * 100)}%`;

fetch("/api/scores").then((r) => r.json()).then((scores) => {
  for (const [name, value] of Object.entries(scores)) {
    const row = document.getElementById("rows").insertRow();
    row.insertCell().textContent = name;
    row.insertCell().textContent = typeof value === "number" ? percent(value)
      : `${percent(value.gaps_caught)} of gaps caught, ${percent(value.alarms_that_were_right)} of alarms right`;
  }
});
