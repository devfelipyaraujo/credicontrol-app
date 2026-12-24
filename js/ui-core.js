/* =========================================================================
 * CrediControl — Utilitários de UI, Ícones SVG, Gráficos, Modais e Toast
 * ========================================================================= */

window.CrediUI = (function () {
  const AVATAR_COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'];

  const ICONS = {
    dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
    clients: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    cobrancas: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
    back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`,
    money: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>`,
    phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z"/></svg>`,
    whatsapp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>`,
    file: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/></svg>`,
    download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    more: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>`,
    chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    cashflow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    userPlus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(value) {
    const num = Number(value) || 0;
    const moeda = CrediStorage.getState().settings?.moeda || 'BRL';
    const locale = moeda === 'USD' ? 'en-US' : moeda === 'EUR' ? 'de-DE' : 'pt-BR';
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency: moeda }).format(num);
    } catch {
      return `R$ ${num.toFixed(2).replace('.', ',')}`;
    }
  }

  function fmtDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  function fmtDateInput(ts) {
    const d = new Date(ts || Date.now());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function parseDateInput(str) {
    if (!str) return Date.now();
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getTime();
  }

  function initials(name) {
    const parts = (name || '?').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function avatarColor(seed) {
    const idx = Math.abs(Number(seed) || 0) % AVATAR_COLORS.length;
    return AVATAR_COLORS[idx];
  }

  function statusBadge(status) {
    const map = {
      PAGO: ['badge-pago', 'Quitado'],
      PENDENTE: ['badge-pendente', 'Em aberto'],
      PARCIAL: ['badge-parcial', 'Parcial'],
      ATRASADO: ['badge-atrasado', 'Atrasado']
    };
    const [cls, text] = map[status] || ['badge-pendente', status || 'Pendente'];
    return `<span class="badge ${cls}">${escapeHtml(text)}</span>`;
  }

  function riskBadge(scoreObj) {
    const cls = scoreObj.risco === 'ALTO' ? 'badge-alto' : scoreObj.risco === 'MEDIO' ? 'badge-medio' : 'badge-baixo';
    return `<span class="badge ${cls}">${escapeHtml(scoreObj.label)} (${scoreObj.score})</span>`;
  }

  function openWhatsApp(phone, text = '') {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) {
      toast('Cliente sem WhatsApp cadastrado.');
      return;
    }
    const full = digits.length <= 11 ? `55${digits}` : digits;
    const url = `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    window.open(url, '_blank', 'noopener');
  }

  function openCall(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) {
      toast('Cliente sem telefone cadastrado.');
      return;
    }
    window.location.href = `tel:${digits}`;
  }

  function copyText(text, label = 'Copiado!') {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(label)).catch(() => toast(label));
    } else {
      toast(label);
    }
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('snackbar');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) {
      root.classList.add('hidden');
      root.innerHTML = '';
    }
  }

  function showModal({ title, bodyHtml, actionsHtml, onMount }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="modal-sheet" role="dialog" aria-modal="true">
        <h3 class="modal-title">${escapeHtml(title)}</h3>
        <div class="modal-body">${bodyHtml}</div>
        ${actionsHtml ? `<div class="modal-actions">${actionsHtml}</div>` : ''}
      </div>
    `;
    root.classList.remove('hidden');
    root.onclick = (e) => {
      if (e.target === root) closeModal();
    };
    if (onMount) onMount(root.querySelector('.modal-sheet'));
  }

  function confirmModal({ title, message, confirmLabel = 'Confirmar', danger = false, requireWord = '', onConfirm }) {
    const inputHtml = requireWord
      ? `<div class="field" style="margin-top:10px;">
           <label>Digite <strong>${escapeHtml(requireWord)}</strong> para confirmar:</label>
           <input id="modal-confirm-word" class="input" placeholder="${escapeHtml(requireWord)}" autocomplete="off" />
         </div>`
      : '';

    showModal({
      title,
      bodyHtml: `<p style="margin:0;color:var(--text-secondary);font-size:13px;">${escapeHtml(message)}</p>${inputHtml}`,
      actionsHtml: `
        <button class="btn btn-outline btn-sm" id="modal-cancel">Cancelar</button>
        <button class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'} btn-sm" id="modal-ok" ${requireWord ? 'disabled' : ''}>${escapeHtml(confirmLabel)}</button>
      `,
      onMount: (sheet) => {
        const btnOk = sheet.querySelector('#modal-ok');
        const btnCancel = sheet.querySelector('#modal-cancel');
        const input = sheet.querySelector('#modal-confirm-word');
        if (input) {
          input.addEventListener('input', () => {
            btnOk.disabled = input.value.trim().toUpperCase() !== requireWord.toUpperCase();
          });
        }
        btnCancel.onclick = closeModal;
        btnOk.onclick = () => {
          closeModal();
          if (onConfirm) onConfirm();
        };
      }
    });
  }

  // ---------- Gráficos SVG (sem dependência externa) ----------
  function renderBarChart(labels, values) {
    const maxVal = Math.max(1, ...values);
    const width = 340;
    const height = 148;
    const padX = 12;
    const padTop = 16;
    const padBottom = 26;
    const chartH = height - padTop - padBottom;
    const barGap = 8;
    const count = Math.max(1, labels.length);
    const barW = Math.max(10, (width - padX * 2 - barGap * (count - 1)) / count);

    const bars = labels.map((lbl, i) => {
      const val = values[i] || 0;
      const h = Math.max(4, (val / maxVal) * chartH);
      const x = padX + i * (barW + barGap);
      const y = padTop + chartH - h;
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="url(#barGrad)" />
        <text x="${(x + barW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="#78909C" font-size="10">${escapeHtml(lbl)}</text>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" class="chart-wrap">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4A90E8"/>
            <stop offset="100%" stop-color="#6C63FF"/>
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${padTop + chartH}" x2="${width - padX}" y2="${padTop + chartH}" stroke="#1E3D5F" stroke-width="1"/>
        ${bars}
      </svg>
    `;
  }

  function renderDonutChart(segments) {
    const total = segments.reduce((s, x) => s + x.value, 0) || 1;
    const r = 40;
    const c = 2 * Math.PI * r;
    let offset = 0;

    const circles = segments.map((seg) => {
      const len = (seg.value / total) * c;
      const html = `<circle cx="52" cy="52" r="${r}" fill="none" stroke="${seg.color}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 52 52)"/>`;
      offset += len;
      return html;
    }).join('');

    const legend = segments.map((seg) => {
      const pct = Math.round((seg.value / total) * 100);
      return `
        <div class="legend-item">
          <div class="legend-left">
            <span class="legend-dot" style="background:${seg.color}"></span>
            <span>${escapeHtml(seg.label)}</span>
          </div>
          <strong>${seg.value} (${pct}%)</strong>
        </div>
      `;
    }).join('');

    return `
      <div class="donut-row">
        <svg viewBox="0 0 104 104" width="104" height="104" style="flex-shrink:0;">
          <circle cx="52" cy="52" r="${r}" fill="none" stroke="#1E3D5F" stroke-width="14"/>
          ${circles}
          <text x="52" y="56" text-anchor="middle" fill="currentColor" font-size="14" font-weight="700">${segments.reduce((s, x) => s + x.value, 0)}</text>
        </svg>
        <div class="donut-legend">${legend}</div>
      </div>
    `;
  }

  return {
    icon,
    escapeHtml,
    fmtMoney,
    fmtDate,
    fmtDateInput,
    parseDateInput,
    initials,
    avatarColor,
    statusBadge,
    riskBadge,
    openWhatsApp,
    openCall,
    copyText,
    toast,
    showModal,
    closeModal,
    confirmModal,
    renderBarChart,
    renderDonutChart
  };
})();
