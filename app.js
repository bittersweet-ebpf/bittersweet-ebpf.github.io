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
        const ebpfRegress = spEbpf != null && spEbpf < 1.0;

        const projHtml = p.repoUrl
          ? `<a class="proj-link" href="${esc(p.repoUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.project)}</a>`
          : `<span class="proj-link">${esc(p.project)}</span>`;

        const venueHtml = p.venueUrl
          ? `<a class="venue-tag" href="${esc(p.venueUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.venue)}</a>`
          : `<span class="venue-tag">${esc(p.venue)}</span>`;

        const renderMethodCell = (method, val, extraCls = "") => {
          const badge =
            p.paperMethod === method
              ? `<span class="paper-badge" title="Original paper method">Paper</span>`
              : "";
          return `<span class="cell-inline">${badge}<span class="sp-val tabular ${extraCls}">${fmtX(val)}</span></span>`;
        };

        const aegeanCell =
          spAegean != null
            ? `<span class="sp-val aegean tabular">${fmtX(spAegean)}</span>`
            : `<span class="pending-pill">Pending</span>`;

        return `
          <tr class="lb-row">
            <td class="col-proj">${projHtml}</td>
            <td class="col-venue">${venueHtml}</td>
            <td class="col-metric"><span class="metric-name">${esc(p.metric)}</span></td>
            <td class="col-ebpf" data-label="eBPF">${renderMethodCell("ebpf", spEbpf, ebpfRegress ? "regress" : "")}</td>
            <td class="col-kfunc" data-label="kfunc">${renderMethodCell("kfunc", spKfunc)}</td>
            <td class="col-aegean aegean-col" data-label="Aegean">${aegeanCell}</td>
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
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:#d93025;">Failed to load data/benchmarks.json (${esc(err.message)})</td></tr>`;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
