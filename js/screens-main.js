/* =========================================================================
 * CrediControl — Telas Principais (Login, Dashboard, Início, Clientes, Cobranças)
 * ========================================================================= */

window.CrediScreensMain = (function () {
  const {
    icon, escapeHtml, fmtMoney, fmtDate, initials, avatarColor,
    statusBadge, riskBadge, openWhatsApp, openCall, toast,
    renderBarChart, renderDonutChart
  } = window.CrediUI;

  const uiState = {
    dashboardPeriod: 30,
    clientsQuery: '',
    clientsFilter: 'TODOS',
    clientsSort: 'NOME_AZ',
    homeSort: 'SALDO_DESC'
  };

  function startOfDay(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  // =========================================================================
  // 1. LOGIN SCREEN (100% local)
  // =========================================================================
  function renderLogin(root) {
    const user = CrediStorage.getState().session.user;
    let isRegister = false;

    function draw() {
      root.innerHTML = `
        <div class="login-wrap">
          <div class="login-brand">
            <img src="icons/logo.png" alt="CrediControl" class="login-logo" />
            <h1 class="login-title">CrediControl</h1>
            <p class="login-sub">Controle Financeiro e Empréstimos • Modo Local</p>
          </div>

          <div class="card">
            <h2 style="margin:0 0 4px;font-size:17px;">${isRegister ? 'Criar perfil local' : 'Bem-vindo de volta'}</h2>
            <p class="text-muted" style="margin:0 0 14px;font-size:12px;">
              Seus dados ficam salvos localmente no dispositivo com exportação JSON/CSV.
            </p>
            <form id="login-form" class="list-stack">
              ${isRegister ? `
                <div class="field">
                  <label>Seu nome</label>
                  <input id="login-name" class="input" placeholder="Ex: Felipe Silva" value="${escapeHtml(user.name)}" required />
                </div>
              ` : ''}
              <div class="field">
                <label>E-mail ou usuário</label>
                <input id="login-email" class="input" type="text" placeholder="voce@email.com" value="${escapeHtml(user.email)}" required />
              </div>
              <div class="field">
                <label>Senha local (opcional)</label>
                <input id="login-pass" class="input" type="password" placeholder="••••••••" />
              </div>
              <button type="submit" class="btn btn-primary btn-block" style="margin-top:4px;">
                ${isRegister ? 'Criar Perfil e Entrar' : 'Entrar no CrediControl'}
              </button>
            </form>

            <div style="margin-top:12px;text-align:center;">
              <button id="toggle-register" class="section-link" type="button">
                ${isRegister ? 'Já tenho perfil — Entrar' : 'Personalizar nome / criar novo perfil'}
              </button>
            </div>
          </div>

          <button id="btn-demo-enter" class="btn btn-outline btn-block" type="button">
            Entrar com dados de exemplo
          </button>
        </div>
      `;

      root.querySelector('#toggle-register').onclick = () => {
        isRegister = !isRegister;
        draw();
      };

      root.querySelector('#login-form').onsubmit = (e) => {
        e.preventDefault();
        const email = root.querySelector('#login-email').value.trim();
        const nameEl = root.querySelector('#login-name');
        CrediStorage.login({
          email: email || 'admin@credicontrol.app',
          name: nameEl ? nameEl.value.trim() : user.name
        });
        toast('Bem-vindo ao CrediControl!');
        CrediApp.navigate('dashboard', {}, true);
      };

      root.querySelector('#btn-demo-enter').onclick = () => {
        CrediStorage.login({ email: user.email || 'admin@credicontrol.app', name: user.name || 'Administrador' });
        if (CrediStorage.getClientes().length === 0) {
          CrediStorage.seedSampleData();
          toast('Dados de exemplo carregados!');
        }
        CrediApp.navigate('dashboard', {}, true);
      };
    }

    draw();
  }

  // =========================================================================
  // 2. DASHBOARD SCREEN
  // =========================================================================
  function renderDashboard(root) {
    const user = CrediStorage.getState().session.user;
    const clientes = CrediStorage.getClientes();
    const emprestimos = CrediStorage.getEmprestimos();
    const pagamentos = CrediStorage.getPagamentos();
    const notifsUnread = CrediStorage.getNotificacoes().filter((n) => !n.lida).length;

    const totalEmprestado = emprestimos.reduce((s, e) => s + (e.valorOriginal || 0), 0);
    const totalRecebido = pagamentos.reduce((s, p) => s + (p.valor || 0), 0);
    const totalEmAberto = emprestimos.reduce((s, e) => s + (e.valorRestante || 0), 0);
    const totalComJuros = emprestimos.reduce((s, e) => s + (e.valorOriginal || 0) * (1 + (e.juros || 0) / 100), 0);
    const lucroPrevisto = Math.max(0, totalComJuros - totalEmprestado);

    const ativos = emprestimos.filter((e) => e.status !== 'PAGO');
    const atrasados = emprestimos.filter((e) => e.status === 'ATRASADO');
    const pagos = emprestimos.filter((e) => e.status === 'PAGO');
    const parciais = emprestimos.filter((e) => e.status === 'PARCIAL');
    const pendentes = emprestimos.filter((e) => e.status === 'PENDENTE');

    const inadimplentesIds = new Set(atrasados.map((e) => e.clienteId));

    // Evolução de recebimentos nos últimos N dias (agrupado em 6 colunas)
    const days = uiState.dashboardPeriod;
    const now = Date.now();
    const bucketCount = 6;
    const bucketMs = (days * 86400000) / bucketCount;
    const labels = [];
    const values = [];
    for (let i = bucketCount - 1; i >= 0; i--) {
      const end = now - i * bucketMs;
      const start = end - bucketMs;
      const d = new Date(end);
      labels.push(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
      const sum = pagamentos
        .filter((p) => p.data >= start && p.data <= end)
        .reduce((s, p) => s + (p.valor || 0), 0);
      values.push(sum);
    }

    // Top 5 maiores devedores + risco agregado
    const devedores = clientes.map((c) => {
      const emps = emprestimos.filter((e) => e.clienteId === c.id);
      const pags = pagamentos.filter((p) => emps.some((e) => e.id === p.emprestimoId));
      const saldo = emps.reduce((s, e) => s + (e.valorRestante || 0), 0);
      const score = CrediRisk.calcular(emps, pags);
      return { cliente: c, saldo, score };
    });

    const topDevedores = devedores
      .filter((x) => x.saldo > 0)
      .sort((a, b) => b.saldo - a.saldo)
      .slice(0, 5);

    const riscoMedio = devedores.length
      ? Math.round(devedores.reduce((s, x) => s + x.score.score, 0) / devedores.length)
      : 0;
    const riscoLabel = riscoMedio < 20 ? 'Carteira Saudável' : riscoMedio < 50 ? 'Atenção Moderada' : 'Risco Elevado';
    const riscoColor = riscoMedio < 20 ? '#10B981' : riscoMedio < 50 ? '#F59E0B' : '#EF4444';

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <img src="icons/logo.png" alt="" style="width:32px;height:32px;border-radius:9px;" />
          <div>
            <h1 class="topbar-title">Olá, ${escapeHtml(user.name || 'Usuário')}</h1>
            <p class="topbar-sub">Visão executiva da carteira</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="icon-btn" id="dash-notif" aria-label="Notificações">
            ${icon('cobrancas')}
            ${notifsUnread > 0 ? `<span class="badge-dot">${notifsUnread}</span>` : ''}
          </button>
          <button class="icon-btn" id="dash-cashflow" aria-label="Fluxo de Caixa">${icon('cashflow')}</button>
        </div>
      </header>

      <div class="page">
        <!-- Hero Card -->
        <div class="card card-hero">
          <div class="flex-between">
            <div>
              <div style="font-size:12px;opacity:0.85;">Saldo em aberto na carteira</div>
              <div style="font-size:26px;font-weight:700;margin-top:2px;">${fmtMoney(totalEmAberto)}</div>
            </div>
            <button class="btn btn-sm" style="background:rgba(255,255,255,0.18);color:#fff;" id="dash-novo-emp">
              ${icon('plus')} Novo
            </button>
          </div>
          <div class="grid-3" style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.18);">
            <div>
              <div style="font-size:10.5px;opacity:0.8;">Emprestado</div>
              <div style="font-size:13px;font-weight:600;">${fmtMoney(totalEmprestado)}</div>
            </div>
            <div>
              <div style="font-size:10.5px;opacity:0.8;">Recebido</div>
              <div style="font-size:13px;font-weight:600;">${fmtMoney(totalRecebido)}</div>
            </div>
            <div>
              <div style="font-size:10.5px;opacity:0.8;">Lucro juros</div>
              <div style="font-size:13px;font-weight:600;">${fmtMoney(lucroPrevisto)}</div>
            </div>
          </div>
        </div>

        <!-- KPIs secundários -->
        <div class="grid-3">
          <div class="kpi-card">
            <span class="kpi-label">Clientes</span>
            <span class="kpi-value">${clientes.length}</span>
            <span class="kpi-sub">cadastrados</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Em aberto</span>
            <span class="kpi-value text-blue">${ativos.length}</span>
            <span class="kpi-sub">contratos</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Inadimplentes</span>
            <span class="kpi-value ${inadimplentesIds.size > 0 ? 'text-red' : 'text-green'}">${inadimplentesIds.size}</span>
            <span class="kpi-sub">${atrasados.length} atrasado(s)</span>
          </div>
        </div>

        <!-- Gráfico de Recebimentos -->
        <div class="card">
          <div class="flex-between" style="margin-bottom:10px;">
            <h3 class="section-title">Recebimentos (${days} dias)</h3>
            <div class="flex-row">
              ${[7, 30, 90].map((p) => `
                <button class="chip ${uiState.dashboardPeriod === p ? 'active' : ''}" data-period="${p}" style="padding:4px 9px;font-size:11px;">${p}d</button>
              `).join('')}
            </div>
          </div>
          ${renderBarChart(labels, values)}
        </div>

        <!-- Distribuição por status -->
        <div class="card">
          <h3 class="section-title" style="margin-bottom:10px;">Distribuição de Empréstimos</h3>
          ${emprestimos.length === 0
            ? `<p class="text-muted" style="margin:0;font-size:12.5px;">Nenhum empréstimo cadastrado ainda.</p>`
            : renderDonutChart([
                { label: 'Em aberto', value: pendentes.length, color: '#4A90E8' },
                { label: 'Parciais', value: parciais.length, color: '#F59E0B' },
                { label: 'Atrasados', value: atrasados.length, color: '#EF4444' },
                { label: 'Quitados', value: pagos.length, color: '#10B981' }
              ])
          }
        </div>

        <!-- Risco Agregado -->
        <div class="card">
          <div class="flex-between" style="margin-bottom:8px;">
            <h3 class="section-title">Risco Agregado da Carteira</h3>
            <span style="font-size:12px;font-weight:700;color:${riscoColor};">${riscoLabel} (${riscoMedio}/100)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${riscoMedio}%;background:${riscoColor};"></div>
          </div>
        </div>

        <!-- Top 5 Devedores -->
        <div class="section-header">
          <h3 class="section-title">Top 5 Maiores Saldos Devedores</h3>
          <button class="section-link" id="dash-ver-clientes">Ver todos</button>
        </div>
        ${topDevedores.length === 0 ? `
          <div class="card empty-state" style="padding:20px;">
            <p class="empty-desc">Nenhum saldo devedor em aberto no momento.</p>
          </div>
        ` : `
          <div class="list-stack">
            ${topDevedores.map(({ cliente, saldo, score }) => `
              <div class="card card-clickable row-item" data-open-cliente="${cliente.id}">
                <div class="avatar" style="background:${avatarColor(cliente.id)}">${initials(cliente.nome)}</div>
                <div class="row-body">
                  <div class="row-title">${escapeHtml(cliente.nome)}</div>
                  <div class="row-sub">${riskBadge(score)}</div>
                </div>
                <div class="row-right">
                  <div class="row-amount text-blue">${fmtMoney(saldo)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    root.querySelector('#dash-notif').onclick = () => CrediApp.navigate('notificacoes');
    root.querySelector('#dash-cashflow').onclick = () => CrediApp.navigate('fluxo_caixa');
    root.querySelector('#dash-novo-emp').onclick = () => CrediApp.navigate('novo_emprestimo');
    root.querySelector('#dash-ver-clientes').onclick = () => CrediApp.navigate('clients');
    root.querySelectorAll('[data-period]').forEach((btn) => {
      btn.onclick = () => {
        uiState.dashboardPeriod = Number(btn.dataset.period);
        renderDashboard(root);
      };
    });
    root.querySelectorAll('[data-open-cliente]').forEach((el) => {
      el.onclick = () => CrediApp.navigate('cliente_detail', { clienteId: Number(el.dataset.openCliente) });
    });
  }

  // =========================================================================
  // 3. HOME SCREEN (Centro Operacional)
  // =========================================================================
  function renderHome(root) {
    const hoje = startOfDay(Date.now());
    const em7Dias = hoje + 7 * 86400000;
    const emprestimos = CrediStorage.getEmprestimos();
    const atividades = CrediStorage.getAtividades(8);

    const ativos = emprestimos.filter((e) => e.status !== 'PAGO');
    const recebeHoje = ativos
      .filter((e) => startOfDay(e.dataVencimento) === hoje)
      .reduce((s, e) => s + e.valorRestante, 0);
    const recebeSemana = ativos
      .filter((e) => {
        const v = startOfDay(e.dataVencimento);
        return v >= hoje && v <= em7Dias;
      })
      .reduce((s, e) => s + e.valorRestante, 0);
    const totalAtrasadas = ativos
      .filter((e) => e.status === 'ATRASADO')
      .reduce((s, e) => s + e.valorRestante, 0);
    const totalAberto = ativos.reduce((s, e) => s + e.valorRestante, 0);

    const proximos = [...ativos]
      .sort((a, b) => a.dataVencimento - b.dataVencimento)
      .slice(0, 5);

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <div>
            <h1 class="topbar-title">Centro Operacional</h1>
            <p class="topbar-sub">Resumo do dia • ${fmtDate(Date.now())}</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="icon-btn" id="home-relatorios" aria-label="Relatórios">${icon('file')}</button>
        </div>
      </header>

      <div class="page">
        <!-- Resumo operacional 2x2 -->
        <div class="grid-2">
          <div class="kpi-card">
            <span class="kpi-label">Recebe hoje</span>
            <span class="kpi-value text-green">${fmtMoney(recebeHoje)}</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Esta semana</span>
            <span class="kpi-value text-blue">${fmtMoney(recebeSemana)}</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Atrasadas</span>
            <span class="kpi-value text-red">${fmtMoney(totalAtrasadas)}</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Total em aberto</span>
            <span class="kpi-value">${fmtMoney(totalAberto)}</span>
          </div>
        </div>

        <!-- 4 Ações Rápidas -->
        <div class="grid-4">
          <button class="quick-action" data-qa="novo_emprestimo">
            <span class="qa-ico bg-blue-soft">${icon('plus')}</span>
            <span>Empréstimo</span>
          </button>
          <button class="quick-action" data-qa="novo_cliente">
            <span class="qa-ico bg-purple-soft">${icon('userPlus')}</span>
            <span>Cliente</span>
          </button>
          <button class="quick-action" data-qa="registrar_pagamento">
            <span class="qa-ico bg-green-soft">${icon('money')}</span>
            <span>Pagamento</span>
          </button>
          <button class="quick-action" data-qa="cobrancas">
            <span class="qa-ico bg-amber-soft">${icon('cobrancas')}</span>
            <span>Cobrar</span>
          </button>
        </div>

        <!-- Próximos 5 Vencimentos -->
        <div class="section-header">
          <h3 class="section-title">Próximos Vencimentos</h3>
          <button class="section-link" id="home-ver-cobrancas">Ver cobranças</button>
        </div>
        ${proximos.length === 0 ? `
          <div class="card empty-state" style="padding:22px;">
            <p class="empty-desc">Nenhum vencimento pendente. Use o botão + para registrar um novo empréstimo.</p>
          </div>
        ` : `
          <div class="list-stack">
            ${proximos.map((emp) => {
              const cli = CrediStorage.getClienteById(emp.clienteId);
              return `
                <div class="card card-clickable row-item" data-open-emp="${emp.id}">
                  <div class="avatar" style="background:${avatarColor(emp.clienteId)}">${initials(cli?.nome || '?')}</div>
                  <div class="row-body">
                    <div class="row-title">${escapeHtml(cli?.nome || 'Cliente')}</div>
                    <div class="row-sub">${escapeHtml(emp.codigo)} • Vence ${fmtDate(emp.dataVencimento)}</div>
                  </div>
                  <div class="row-right">
                    <div class="row-amount">${fmtMoney(emp.valorRestante)}</div>
                    ${statusBadge(emp.status)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}

        <!-- Atividades Recentes -->
        <div class="section-header">
          <h3 class="section-title">Atividades Recentes</h3>
          <button class="section-link" id="home-ver-fluxo">Fluxo de caixa</button>
        </div>
        ${atividades.length === 0 ? `
          <div class="card empty-state" style="padding:20px;">
            <p class="empty-desc">As movimentações e contatos aparecerão aqui.</p>
          </div>
        ` : `
          <div class="card list-stack" style="gap:12px;">
            ${atividades.map((a) => {
              const cli = CrediStorage.getClienteById(a.clienteId);
              const badgeCls = a.tipo === 'PAGAMENTO' ? 'text-green' : a.tipo === 'EMPRESTIMO' ? 'text-blue' : 'text-amber';
              return `
                <div class="flex-between" style="border-bottom:1px solid rgba(30,61,95,0.4);padding-bottom:8px;">
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:600;">${escapeHtml(cli?.nome || 'Cliente')}</div>
                    <div class="text-muted" style="font-size:11.5px;">${escapeHtml(a.descricao)}</div>
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    ${a.valor > 0 ? `<div class="${badgeCls}" style="font-size:12.5px;font-weight:700;">${fmtMoney(a.valor)}</div>` : ''}
                    <div class="text-muted" style="font-size:10.5px;">${fmtDate(a.data)}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    root.querySelector('#home-relatorios').onclick = () => CrediApp.navigate('relatorios');
    root.querySelector('#home-ver-cobrancas').onclick = () => CrediApp.navigate('cobrancas');
    root.querySelector('#home-ver-fluxo').onclick = () => CrediApp.navigate('fluxo_caixa');
    root.querySelectorAll('[data-qa]').forEach((btn) => {
      btn.onclick = () => {
        const action = btn.dataset.qa;
        if (action === 'novo_emprestimo') CrediApp.navigate('novo_emprestimo');
        else if (action === 'novo_cliente') CrediApp.navigate('editar_cliente', { clienteId: -1 });
        else if (action === 'registrar_pagamento') CrediApp.openPagamentoSelector();
        else if (action === 'cobrancas') CrediApp.navigate('cobrancas');
      };
    });
    root.querySelectorAll('[data-open-emp]').forEach((el) => {
      el.onclick = () => CrediApp.navigate('emprestimo_detail', { emprestimoId: Number(el.dataset.openEmp) });
    });
  }

  // =========================================================================
  // 4. CLIENTS SCREEN
  // =========================================================================
  function renderClients(root) {
    const clientes = CrediStorage.getClientes();
    const emprestimos = CrediStorage.getEmprestimos();
    const pagamentos = CrediStorage.getPagamentos();

    const enriched = clientes.map((c) => {
      const emps = emprestimos.filter((e) => e.clienteId === c.id);
      const pags = pagamentos.filter((p) => emps.some((e) => e.id === p.emprestimoId));
      const saldo = emps.reduce((s, e) => s + (e.valorRestante || 0), 0);
      const temAtraso = emps.some((e) => e.status === 'ATRASADO');
      const score = CrediRisk.calcular(emps, pags);
      return { c, emps, saldo, temAtraso, score };
    });

    let filtered = enriched.filter(({ c, saldo, temAtraso }) => {
      if (uiState.clientsQuery) {
        const q = uiState.clientsQuery.toLowerCase();
        const match = c.nome.toLowerCase().includes(q) ||
          (c.whatsapp || '').includes(q) ||
          (c.cpf || '').includes(q);
        if (!match) return false;
      }
      if (uiState.clientsFilter === 'ATRASADOS') return temAtraso;
      if (uiState.clientsFilter === 'DEVEDORES') return saldo > 0;
      if (uiState.clientsFilter === 'EM_DIA') return !temAtraso;
      return true;
    });

    filtered.sort((a, b) => {
      switch (uiState.clientsSort) {
        case 'NOME_ZA': return b.c.nome.localeCompare(a.c.nome);
        case 'SALDO_DESC': return b.saldo - a.saldo;
        case 'SALDO_ASC': return a.saldo - b.saldo;
        case 'RECENTE': return b.c.createdAt - a.c.createdAt;
        default: return a.c.nome.localeCompare(b.c.nome);
      }
    });

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <div>
            <h1 class="topbar-title">Clientes (${clientes.length})</h1>
            <p class="topbar-sub">Carteira e score de risco</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="icon-btn" id="cli-add" aria-label="Novo cliente">${icon('userPlus')}</button>
        </div>
      </header>

      <div class="page">
        <div class="search-box">
          ${icon('search')}
          <input id="cli-search" class="input" placeholder="Buscar por nome, WhatsApp ou CPF..." value="${escapeHtml(uiState.clientsQuery)}" />
        </div>

        <div class="flex-between" style="gap:8px;">
          <div class="chips-row" style="flex:1;">
            ${[
              ['TODOS', 'Todos'],
              ['DEVEDORES', 'Devedores'],
              ['ATRASADOS', 'Atrasados'],
              ['EM_DIA', 'Em dia']
            ].map(([k, lbl]) => `
              <button class="chip ${uiState.clientsFilter === k ? 'active' : ''}" data-cfilter="${k}">${lbl}</button>
            `).join('')}
          </div>
          <select id="cli-sort" class="select" style="width:auto;padding:6px 8px;font-size:11.5px;">
            <option value="NOME_AZ" ${uiState.clientsSort === 'NOME_AZ' ? 'selected' : ''}>A → Z</option>
            <option value="NOME_ZA" ${uiState.clientsSort === 'NOME_ZA' ? 'selected' : ''}>Z → A</option>
            <option value="SALDO_DESC" ${uiState.clientsSort === 'SALDO_DESC' ? 'selected' : ''}>Maior saldo</option>
            <option value="SALDO_ASC" ${uiState.clientsSort === 'SALDO_ASC' ? 'selected' : ''}>Menor saldo</option>
            <option value="RECENTE" ${uiState.clientsSort === 'RECENTE' ? 'selected' : ''}>Mais recente</option>
          </select>
        </div>

        ${filtered.length === 0 ? `
          <div class="card empty-state">
            <div class="empty-ico">${icon('clients')}</div>
            <h4 class="empty-title">Nenhum cliente encontrado</h4>
            <p class="empty-desc">Cadastre seu primeiro cliente ou ajuste os filtros de busca.</p>
            <button class="btn btn-primary btn-sm" id="cli-empty-add">${icon('plus')} Novo Cliente</button>
          </div>
        ` : `
          <div class="list-stack">
            ${filtered.map(({ c, emps, saldo, temAtraso, score }) => `
              <div class="card card-clickable row-item" data-open-cli="${c.id}">
                <div class="avatar" style="background:${avatarColor(c.id)}">${initials(c.nome)}</div>
                <div class="row-body">
                  <div class="row-title">${escapeHtml(c.nome)}</div>
                  <div class="row-sub">${escapeHtml(c.whatsapp || 'Sem WhatsApp')} • ${emps.length} empréstimo(s)</div>
                  <div style="margin-top:4px;">${riskBadge(score)}</div>
                </div>
                <div class="row-right">
                  <div class="row-amount ${temAtraso ? 'text-red' : saldo > 0 ? 'text-blue' : 'text-green'}">${fmtMoney(saldo)}</div>
                  <div class="row-sub">${temAtraso ? 'Em atraso' : saldo > 0 ? 'Em aberto' : 'Quitado'}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    root.querySelector('#cli-add').onclick = () => CrediApp.navigate('editar_cliente', { clienteId: -1 });
    const emptyBtn = root.querySelector('#cli-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => CrediApp.navigate('editar_cliente', { clienteId: -1 });

    const searchInput = root.querySelector('#cli-search');
    searchInput.oninput = () => {
      uiState.clientsQuery = searchInput.value;
      renderClients(root);
      const nextInput = root.querySelector('#cli-search');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    };

    root.querySelector('#cli-sort').onchange = (e) => {
      uiState.clientsSort = e.target.value;
      renderClients(root);
    };

    root.querySelectorAll('[data-cfilter]').forEach((btn) => {
      btn.onclick = () => {
        uiState.clientsFilter = btn.dataset.cfilter;
        renderClients(root);
      };
    });

    root.querySelectorAll('[data-open-cli]').forEach((el) => {
      el.onclick = () => CrediApp.navigate('cliente_detail', { clienteId: Number(el.dataset.openCli) });
    });
  }

  // =========================================================================
  // 5. COBRANÇAS SCREEN
  // =========================================================================
  function renderCobrancas(root) {
    const hoje = startOfDay(Date.now());
    const amanha = hoje + 86400000;
    const emprestimos = CrediStorage.getEmprestimos().filter((e) => e.status !== 'PAGO');
    const pagamentos = CrediStorage.getPagamentos();

    const vencemHoje = [];
    const vencemAmanha = [];
    const atrasados = [];
    const altoRisco = [];

    for (const emp of emprestimos) {
      const cli = CrediStorage.getClienteById(emp.clienteId);
      if (!cli) continue;
      const v = startOfDay(emp.dataVencimento);
      const item = { emp, cli };
      if (v < hoje) atrasados.push(item);
      else if (v === hoje) vencemHoje.push(item);
      else if (v === amanha) vencemAmanha.push(item);
    }

    for (const cli of CrediStorage.getClientes()) {
      const emps = emprestimos.filter((e) => e.clienteId === cli.id);
      if (emps.length === 0) continue;
      const pags = pagamentos.filter((p) => emps.some((e) => e.id === p.emprestimoId));
      const score = CrediRisk.calcular(emps, pags);
      if (score.risco === 'ALTO') {
        altoRisco.push({ cli, emp: emps[0], score, saldo: emps.reduce((s, e) => s + e.valorRestante, 0) });
      }
    }

    function renderGroup(title, items, badgeClass) {
      if (items.length === 0) return '';
      return `
        <div class="section-header">
          <h3 class="section-title">${title}</h3>
          <span class="badge ${badgeClass}">${items.length}</span>
        </div>
        <div class="list-stack">
          ${items.map(({ emp, cli }) => `
            <div class="card">
              <div class="row-item" style="cursor:pointer;" data-open-emp="${emp.id}">
                <div class="avatar" style="background:${avatarColor(cli.id)}">${initials(cli.nome)}</div>
                <div class="row-body">
                  <div class="row-title">${escapeHtml(cli.nome)}</div>
                  <div class="row-sub">${escapeHtml(emp.codigo)} • Vence ${fmtDate(emp.dataVencimento)}</div>
                </div>
                <div class="row-right">
                  <div class="row-amount text-red">${fmtMoney(emp.valorRestante)}</div>
                </div>
              </div>
              <div class="grid-3" style="margin-top:10px;">
                <button class="btn btn-sm btn-ghost" data-wpp="${cli.id}" data-emp="${emp.id}">${icon('whatsapp')} WhatsApp</button>
                <button class="btn btn-sm btn-outline" data-call="${cli.id}">${icon('phone')} Ligar</button>
                <button class="btn btn-sm btn-primary" data-contato="${cli.id}">${icon('check')} Contato</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    const totalPendencias = atrasados.length + vencemHoje.length + vencemAmanha.length + altoRisco.length;

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <div>
            <h1 class="topbar-title">Cobranças</h1>
            <p class="topbar-sub">Ações rápidas de recebimento</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="icon-btn" id="cob-registrar" aria-label="Registrar cobrança">${icon('plus')}</button>
        </div>
      </header>

      <div class="page">
        ${totalPendencias === 0 ? `
          <div class="card empty-state">
            <div class="empty-ico">${icon('check')}</div>
            <h4 class="empty-title">Tudo em dia!</h4>
            <p class="empty-desc">Não há cobranças vencendo hoje, amanhã ou em atraso.</p>
          </div>
        ` : `
          ${renderGroup('Atrasados', atrasados, 'badge-atrasado')}
          ${renderGroup('Vencem Hoje', vencemHoje, 'badge-parcial')}
          ${renderGroup('Vencem Amanhã', vencemAmanha, 'badge-pendente')}
          ${altoRisco.length > 0 ? `
            <div class="section-header">
              <h3 class="section-title">Clientes de Alto Risco</h3>
              <span class="badge badge-alto">${altoRisco.length}</span>
            </div>
            <div class="list-stack">
              ${altoRisco.map(({ cli, score, saldo }) => `
                <div class="card card-clickable row-item" data-open-cli="${cli.id}">
                  <div class="avatar" style="background:${avatarColor(cli.id)}">${initials(cli.nome)}</div>
                  <div class="row-body">
                    <div class="row-title">${escapeHtml(cli.nome)}</div>
                    <div class="row-sub">${riskBadge(score)}</div>
                  </div>
                  <div class="row-right">
                    <div class="row-amount text-red">${fmtMoney(saldo)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        `}
      </div>
    `;

    root.querySelector('#cob-registrar').onclick = () => CrediApp.navigate('registrar_cobranca');
    root.querySelectorAll('[data-open-emp]').forEach((el) => {
      el.onclick = () => CrediApp.navigate('emprestimo_detail', { emprestimoId: Number(el.dataset.openEmp) });
    });
    root.querySelectorAll('[data-open-cli]').forEach((el) => {
      el.onclick = () => CrediApp.navigate('cliente_detail', { clienteId: Number(el.dataset.openCli) });
    });
    root.querySelectorAll('[data-wpp]').forEach((btn) => {
      btn.onclick = () => {
        const cli = CrediStorage.getClienteById(btn.dataset.wpp);
        const emp = CrediStorage.getEmprestimoById(btn.dataset.emp);
        if (!cli) return;
        const msg = `Olá ${cli.nome}, tudo bem? Passando para lembrar do empréstimo ${emp?.codigo || ''} no valor de ${fmtMoney(emp?.valorRestante || 0)} com vencimento em ${fmtDate(emp?.dataVencimento)}.`;
        openWhatsApp(cli.whatsapp, msg);
      };
    });
    root.querySelectorAll('[data-call]').forEach((btn) => {
      btn.onclick = () => {
        const cli = CrediStorage.getClienteById(btn.dataset.call);
        if (cli) openCall(cli.whatsapp);
      };
    });
    root.querySelectorAll('[data-contato]').forEach((btn) => {
      btn.onclick = () => CrediApp.navigate('registrar_cobranca', { clienteId: Number(btn.dataset.contato) });
    });
  }

  return {
    renderLogin,
    renderDashboard,
    renderHome,
    renderClients,
    renderCobrancas
  };
})();
