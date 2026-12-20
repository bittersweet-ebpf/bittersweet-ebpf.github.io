(() => {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const speedup = (val, base, dir) => {
    if (val == null || base == null || val === 0 || base === 0) return null;
    return dir === "lower" ? base / val : val / base;
  };

  const fmtX = (x) => (x == null ? "—" : `${x.toFixed(2)}×`);

  function render(data) {
    const tbody = document.getElementById("lb-tbody");
    if (!tbody || !data) return;

    tbody.innerHTML = (data.projects || [])
      .map((p) => {
        const v = p.values;
        const dir = p.direction;
        const spEbpf = speedup(v.ebpf, v.vanilla, dir);
        const spKfunc = speedup(v.kfunc, v.vanilla, dir);
        const spAegean = speedup(v.aegean, v.vanilla, dir);

        const candidates = [spEbpf, spKfunc, spAegean].filter((x) => x != null);
        const bestVal = candidates.length ? Math.max(...candidates) : null;
        const isBest = (x) => x != null && bestVal != null && Math.abs(x - bestVal) < 1e-9;

        const projHtml = p.repoUrl
          ? `<a class="proj-link" href="${esc(p.repoUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.project)}</a>`
          : `<span class="proj-link">${esc(p.project)}</span>`;

        const venueHtml = p.venueUrl
          ? `<a class="venue-tag" href="${esc(p.venueUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.venue)}</a>`
          : `<span class="venue-tag">${esc(p.venue)}</span>`;

        const renderSpeedup = (val) => {
          if (val == null) return `<span class="pending-val">—</span>`;
          return `<span class="sp-val tabular${isBest(val) ? " best" : ""}">${fmtX(val)}</span>`;
        };

        return `
          <tr class="lb-row">
            <td class="col-proj">${projHtml}</td>
            <td class="col-venue">${venueHtml}</td>
            <td class="col-metric"><span class="metric-name">${esc(p.metric)}</span></td>
            <td class="col-ebpf" data-label="eBPF">${renderSpeedup(spEbpf)}</td>
            <td class="col-kfunc" data-label="kfunc">${renderSpeedup(spKfunc)}</td>
            <td class="col-aegean aegean-col" data-label="Aegean">${renderSpeedup(spAegean)}</td>
          </tr>
        `;
      })
      .join("");
  }

  async function boot() {
    try {
      const res = await fetch("data/benchmarks.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      render(await res.json());
    } catch (err) {
      const tbody = document.getElementById("lb-tbody");
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:#6e6e73;">Failed to load data/benchmarks.json (${esc(err.message)})</td></tr>`;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
