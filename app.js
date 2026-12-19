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
        const hasPending = spAegean == null;

        // Reserve right headroom when Aegean is pending so the single track visually hints upcoming gain
        const maxSp = Math.max(1, spEbpf || 0, spKfunc || 0, spAegean || 0) * (hasPending ? 1.35 : 1);
        const pct = (x) => Math.max(8, Math.min(100, (x / maxSp) * 100));

        // Sort largest -> smallest so every layer stays visible on one single horizontal track
        const layers = [
          spAegean != null ? { cls: "aegean", val: spAegean } : null,
          spKfunc != null ? { cls: "kfunc", val: spKfunc } : null,
          spEbpf != null ? { cls: `ebpf${ebpfRegress ? " regress" : ""}`, val: spEbpf } : null
        ]
          .filter(Boolean)
          .sort((a, b) => b.val - a.val);

        const barHtml = layers
          .map((l) => `<span class="track-layer ${l.cls}" style="width:${pct(l.val).toFixed(1)}%"></span>`)
          .join("");

        const tip = `eBPF ${fmtX(spEbpf)} · kfunc ${fmtX(spKfunc)} · Aegean ${spAegean != null ? fmtX(spAegean) : "Pending"}`;

        const aegeanCell =
          spAegean != null
            ? `<span class="sp-val aegean tabular">${fmtX(spAegean)}</span>`
            : `<span class="pending-pill">Pending</span>`;

        const renderMethodCell = (method, val, extraCls = "") => {
          const badge =
            p.paperMethod === method
              ? `<span class="paper-badge" title="Original paper method">Paper</span>`
              : "";
          return `<span class="cell-inline">${badge}<span class="sp-val tabular ${extraCls}">${fmtX(val)}</span></span>`;
        };

        return `
          <tr class="lb-row">
            <td><a class="proj-link" href="${esc(p.repoUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.project)}</a></td>
            <td><a class="venue-tag" href="${esc(p.venueUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.venue)}</a></td>
            <td><span class="metric-name">${esc(p.metric)}</span></td>
            <td class="num">${renderMethodCell("ebpf", spEbpf, ebpfRegress ? "regress" : "")}</td>
            <td class="num">${renderMethodCell("kfunc", spKfunc)}</td>
            <td class="num">${aegeanCell}</td>
            <td>
              <div class="single-track ${hasPending ? "has-pending" : ""}" title="${esc(tip)}">
                ${barHtml}
              </div>
            </td>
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
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:20px;color:#d93025;">Failed to load data/benchmarks.json (${esc(err.message)})</td></tr>`;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
