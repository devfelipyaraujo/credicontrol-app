/* =========================================================================
 * CrediControl — Telas Extras (Fluxo de Caixa, Relatórios, Notificações, Config)
 * ========================================================================= */

window.CrediScreensExtra = (function () {
  const { icon, escapeHtml, fmtMoney, fmtDate, toast, confirmModal } = window.CrediUI;

  // =========================================================================
  // 1. FLUXO DE CAIXA SCREEN
  // =========================================================================
  function renderFluxoCaixa(root) {
    let periodo = 'MES';

    function draw() {
      const now = Date.now();
      const d = new Date(now);
      let inicio = 0;
      if (periodo === 'HOJE') {
        d.setHours(0, 0, 0, 0);
        inicio = d.getTime();
      } else if (periodo === 'SEMANA') {
        inicio = now - 7 * 86400000;
      } else if (periodo === 'MES') {
        inicio = now - 30 * 86400000;
      } else if (periodo === 'ANO') {
        inicio = now - 365 * 86400000;
      }

      const pagamentos = CrediStorage.getPagamentos().filter((p) => p.data >= inicio);
      const emprestimos = CrediStorage.getEmprestimos().filter((e) => e.dataEmprestimo >= inicio);

      const entradas = pagamentos.reduce((s, p) => s + (p.valor || 0), 0);
      const saidas = emprestimos.reduce((s, e) => s + (e.valorOriginal || 0), 0);
      const saldo = entradas - saidas;

      const movs = [
        ...pagamentos.map((p) => {
          const emp = CrediStorage.getEmprestimoById(p.emprestimoId);
          const cli = emp ? CrediStorage.getClienteById(emp.clienteId) : null;
          return { tipo: 'ENTRADA', titulo: cli?.nome || 'Recebimento', sub: `${p.metodo} • ${emp?.codigo || ''}`, valor: p.valor, data: p.data };
        }),
        ...emprestimos.map((e) => {
          const cli = CrediStorage.getClienteById(e.clienteId);
          return { tipo: 'SAIDA', titulo: cli?.nome || 'Empréstimo', sub: `Saída ${e.codigo} • ${e.metodo}`, valor: e.valorOriginal, data: e.dataEmprestimo };
        })
      ].sort((a, b) => b.data - a.data);

      root.innerHTML = `
        <header class="topbar">
          <div class="topbar-left">
            <button class="icon-btn" id="fc-back">${icon('back')}</button>
            <h1 class="topbar-title">Fluxo de Caixa</h1>
          </div>
        </header>

        <div class="page">
          <div class="chips-row">
            ${[['HOJE', 'Hoje'], ['SEMANA', '7 dias'], ['MES', '30 dias'], ['ANO', 'Ano'], ['TUDO', 'Tudo']].map(([k, lbl]) => `
              <button class="chip ${periodo === k ? 'active' : ''}" data-fcp="${k}">${lbl}</button>
            `).join('')}
          </div>

          <div class="grid-3">
            <div class="kpi-card">
              <span class="kpi-label">Entradas</span>
              <span class="kpi-value text-green" style="font-size:14px;">${fmtMoney(entradas)}</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Saídas</span>
              <span class="kpi-value text-red" style="font-size:14px;">${fmtMoney(saidas)}</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Saldo</span>
              <span class="kpi-value ${saldo >= 0 ? 'text-blue' : 'text-red'}" style="font-size:14px;">${fmtMoney(saldo)}</span>
            </div>
          </div>

          <h3 class="section-title">Movimentações (${movs.length})</h3>
          ${movs.length === 0 ? `
            <div class="card empty-state"><p class="empty-desc">Sem movimentações nesse período.</p></div>
          ` : `
            <div class="list-stack">
              ${movs.map((m) => `
                <div class="card flex-between">
                  <div>
                    <div style="font-weight:600;font-size:13.5px;">${escapeHtml(m.titulo)}</div>
                    <div class="text-muted" style="font-size:11.5px;">${escapeHtml(m.sub)} • ${fmtDate(m.data)}</div>
                  </div>
                  <strong class="${m.tipo === 'ENTRADA' ? 'text-green' : 'text-red'}">
                    ${m.tipo === 'ENTRADA' ? '+' : '-'}${fmtMoney(m.valor)}
                  </strong>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;

      root.querySelector('#fc-back').onclick = () => CrediApp.goBack();
      root.querySelectorAll('[data-fcp]').forEach((btn) => {
        btn.onclick = () => { periodo = btn.dataset.fcp; draw(); };
      });
    }

    draw();
  }

  // =========================================================================
  // 2. RELATÓRIOS SCREEN
  // =========================================================================
  function renderRelatorios(root) {
    const clientes = CrediStorage.getClientes();
    const emprestimos = CrediStorage.getEmprestimos();
    const pagamentos = CrediStorage.getPagamentos();
    const totalAberto = emprestimos.reduce((s, e) => s + (e.valorRestante || 0), 0);
    const totalRecebido = pagamentos.reduce((s, p) => s + (p.valor || 0), 0);

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="rel-back">${icon('back')}</button>
          <h1 class="topbar-title">Relatórios & CSV</h1>
        </div>
      </header>

      <div class="page">
        <div class="grid-2">
          <div class="kpi-card">
            <span class="kpi-label">Total Recebido</span>
            <span class="kpi-value text-green">${fmtMoney(totalRecebido)}</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Em Aberto</span>
            <span class="kpi-value text-blue">${fmtMoney(totalAberto)}</span>
          </div>
        </div>

        <div class="card list-stack">
          <h3 class="section-title">Exportar Planilhas (CSV)</h3>
          <button class="settings-item" id="exp-completo">
            <div>
              <div style="font-weight:600;">Relatório Completo</div>
              <div class="text-muted" style="font-size:11.5px;">Clientes + Empréstimos + Pagamentos</div>
            </div>
            ${icon('download')}
          </button>
          <button class="settings-item" id="exp-clientes">
            <div>
              <div style="font-weight:600;">Lista de Clientes (${clientes.length})</div>
              <div class="text-muted" style="font-size:11.5px;">Nome, WhatsApp, CPF e endereço</div>
            </div>
            ${icon('download')}
          </button>
          <button class="settings-item" id="exp-emprestimos">
            <div>
              <div style="font-weight:600;">Carteira de Empréstimos (${emprestimos.length})</div>
              <div class="text-muted" style="font-size:11.5px;">Valores, juros, vencimentos e status</div>
            </div>
            ${icon('download')}
          </button>
          <button class="settings-item" id="exp-pagamentos">
            <div>
              <div style="font-weight:600;">Histórico de Pagamentos (${pagamentos.length})</div>
              <div class="text-muted" style="font-size:11.5px;">Datas, formas e valores recebidos</div>
            </div>
            ${icon('download')}
          </button>
        </div>
      </div>
    `;

    root.querySelector('#rel-back').onclick = () => CrediApp.goBack();
    root.querySelector('#exp-completo').onclick = () => { CrediExport.exportarRelatorioCompleto(); toast('Relatório completo exportado!'); };
    root.querySelector('#exp-clientes').onclick = () => { CrediExport.exportarClientes(); toast('CSV de clientes exportado!'); };
    root.querySelector('#exp-emprestimos').onclick = () => { CrediExport.exportarEmprestimos(); toast('CSV de empréstimos exportado!'); };
    root.querySelector('#exp-pagamentos').onclick = () => { CrediExport.exportarPagamentos(); toast('CSV de pagamentos exportado!'); };
  }

  // =========================================================================
  // 3. NOTIFICAÇÕES SCREEN
  // =========================================================================
  function renderNotificacoes(root) {
    let filtro = 'TODAS';

    function draw() {
      const todas = CrediStorage.getNotificacoes();
      const lista = todas.filter((n) => {
        if (filtro === 'NAO_LIDAS') return !n.lida;
        if (filtro === 'ATRASO') return n.tipo === 'ATRASO';
        return true;
      });

      root.innerHTML = `
        <header class="topbar">
          <div class="topbar-left">
            <button class="icon-btn" id="nt-back">${icon('back')}</button>
            <h1 class="topbar-title">Notificações</h1>
          </div>
          <div class="topbar-actions">
            <button class="section-link" id="nt-mark-all">Marcar lidas</button>
          </div>
        </header>

        <div class="page">
          <div class="chips-row">
            ${[['TODAS', `Todas (${todas.length})`], ['NAO_LIDAS', 'Não lidas'], ['ATRASO', 'Atrasos']].map(([k, lbl]) => `
              <button class="chip ${filtro === k ? 'active' : ''}" data-ntf="${k}">${lbl}</button>
            `).join('')}
          </div>

          ${lista.length === 0 ? `
            <div class="card empty-state">
              <div class="empty-ico">${icon('cobrancas')}</div>
              <h4 class="empty-title">Nenhuma notificação</h4>
              <p class="empty-desc">Alertas automáticos de vencimento e atraso aparecem aqui.</p>
            </div>
          ` : `
            <div class="list-stack">
              ${lista.map((n) => `
                <div class="card card-clickable" data-nt-open="${n.id}" data-cli="${n.clienteId}" style="${n.lida ? 'opacity:0.65;' : 'border-color:var(--primary-blue);'}">
                  <div class="flex-between">
                    <span class="badge ${n.tipo === 'ATRASO' ? 'badge-atrasado' : 'badge-parcial'}">${n.tipo}</span>
                    <span class="text-muted" style="font-size:11px;">${fmtDate(n.data)}</span>
                  </div>
                  <div style="font-weight:600;margin-top:6px;">${escapeHtml(n.titulo)}</div>
                  <div class="text-muted" style="font-size:12px;margin-top:2px;">${escapeHtml(n.mensagem)}</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;

      root.querySelector('#nt-back').onclick = () => CrediApp.goBack();
      root.querySelector('#nt-mark-all').onclick = () => {
        CrediStorage.marcarTodasNotificacoesLidas();
        toast('Todas marcadas como lidas.');
        draw();
      };
      root.querySelectorAll('[data-ntf]').forEach((btn) => {
        btn.onclick = () => { filtro = btn.dataset.ntf; draw(); };
      });
      root.querySelectorAll('[data-nt-open]').forEach((el) => {
        el.onclick = () => {
          CrediStorage.marcarNotificacaoLida(el.dataset.ntOpen);
          CrediApp.navigate('cliente_detail', { clienteId: Number(el.dataset.cli) });
        };
      });
    }

    draw();
  }

  // =========================================================================
  // 4. SETTINGS SCREEN
  // =========================================================================
  function renderSettings(root) {
    const state = CrediStorage.getState();
    const user = state.session.user;
    const settings = state.settings;
    const cloud = window.CrediCloud ? CrediCloud.getState() : { user: null, status: 'disconnected', lastSyncedAt: null, lastError: null };
    const statusLabel = {
      synced: 'Sincronizado',
      syncing: 'Sincronizando...',
      offline: 'Offline (aguardando rede)',
      error: 'Erro na sincronização',
      disconnected: 'Desconectado (somente local)'
    }[cloud.status] || 'Desconectado';
    const statusBadgeCls = cloud.status === 'synced' ? 'badge-pago' : cloud.status === 'error' ? 'badge-atrasado' : 'badge-parcial';

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <h1 class="topbar-title">Configurações</h1>
        </div>
      </header>

      <div class="page">
        <!-- Sincronização na Nuvem (Google / Firebase) -->
        <div class="card list-stack">
          <div class="flex-between">
            <h3 class="section-title">Nuvem & Conta Google</h3>
            <span class="badge ${statusBadgeCls}">${statusLabel}</span>
          </div>
          ${cloud.user ? `
            <div style="font-size:12.5px;">
              <div><strong>${escapeHtml(cloud.user.displayName)}</strong></div>
              <div class="text-muted">${escapeHtml(cloud.user.email)}</div>
              ${cloud.lastSyncedAt ? `<div class="text-muted" style="font-size:11px;margin-top:2px;">Último sync: ${new Date(cloud.lastSyncedAt).toLocaleTimeString('pt-BR')}</div>` : ''}
            </div>
            ${cloud.lastError ? `<div class="text-red" style="font-size:11.5px;">${escapeHtml(cloud.lastError)}</div>` : ''}
            <div class="grid-2">
              <button id="st-sync-now" class="btn btn-primary btn-sm">Sincronizar Agora</button>
              <button id="st-disconnect-google" class="btn btn-outline btn-sm">Desconectar</button>
            </div>
          ` : `
            <p class="text-muted" style="margin:0;font-size:12px;">
              Conecte sua conta Google para sincronizar automaticamente todos os clientes, empréstimos e pagamentos entre dispositivos.
            </p>
            <button id="st-connect-google" class="btn btn-block" style="background:#FFFFFF;color:#1E293B;font-weight:600;">
              Conectar com Google
            </button>
          `}
        </div>

        <!-- Perfil -->
        <div class="card list-stack">
          <h3 class="section-title">Perfil do Usuário</h3>
          <div class="grid-2">
            <div class="field">
              <label>Nome</label>
              <input id="st-name" class="input" value="${escapeHtml(user.name)}" />
            </div>
            <div class="field">
              <label>Telefone</label>
              <input id="st-phone" class="input" value="${escapeHtml(user.phone || '')}" placeholder="(11) 99999-9999" />
            </div>
          </div>
          <div class="field">
            <label>E-mail</label>
            <input id="st-email" class="input" value="${escapeHtml(user.email || '')}" />
          </div>
          <button id="st-save-profile" class="btn btn-primary btn-sm">Salvar Perfil</button>
        </div>

        <!-- Financeiro -->
        <div class="card list-stack">
          <h3 class="section-title">Parâmetros Financeiros</h3>
          <div class="grid-3">
            <div class="field">
              <label>Juros padrão %</label>
              <input id="st-juros" class="input" type="number" step="0.1" value="${settings.jurosPadrao}" />
            </div>
            <div class="field">
              <label>Multa %</label>
              <input id="st-multa" class="input" type="number" step="0.1" value="${settings.multaPadrao}" />
            </div>
            <div class="field">
              <label>Moeda</label>
              <select id="st-moeda" class="select">
                <option value="BRL" ${settings.moeda === 'BRL' ? 'selected' : ''}>BRL (R$)</option>
                <option value="USD" ${settings.moeda === 'USD' ? 'selected' : ''}>USD ($)</option>
                <option value="EUR" ${settings.moeda === 'EUR' ? 'selected' : ''}>EUR (€)</option>
              </select>
            </div>
          </div>
          <button id="st-save-fin" class="btn btn-outline btn-sm">Salvar Parâmetros</button>
        </div>

        <!-- Atalhos de Módulos -->
        <div class="card">
          <h3 class="section-title" style="margin-bottom:8px;">Módulos & Análises</h3>
          <button class="settings-item" id="st-fluxo">
            <span>Fluxo de Caixa</span>${icon('chevronRight')}
          </button>
          <button class="settings-item" id="st-relatorios">
            <span>Relatórios & Exportação CSV</span>${icon('chevronRight')}
          </button>
          <button class="settings-item" id="st-notifs">
            <span>Central de Notificações</span>${icon('chevronRight')}
          </button>
        </div>

        <!-- Aparência & Backup Local -->
        <div class="card">
          <h3 class="section-title" style="margin-bottom:8px;">Aparência & Backup Local</h3>
          <button class="settings-item" id="st-theme">
            <div>
              <div style="font-weight:600;">Tema: ${settings.tema === 'light' ? 'Claro' : 'Escuro (Fintech)'}</div>
              <div class="text-muted" style="font-size:11.5px;">Toque para alternar</div>
            </div>
            ${icon('chevronRight')}
          </button>
          <button class="settings-item" id="st-backup-json">
            <div>
              <div style="font-weight:600;">Exportar Backup Completo (.JSON)</div>
              <div class="text-muted" style="font-size:11.5px;">Salva tudo para restaurar em outro aparelho</div>
            </div>
            ${icon('download')}
          </button>
          <label class="settings-item" style="cursor:pointer;">
            <div>
              <div style="font-weight:600;">Restaurar Backup (.JSON)</div>
              <div class="text-muted" style="font-size:11.5px;">Importa dados de um arquivo salvo</div>
            </div>
            ${icon('upload')}
            <input id="st-restore-json" type="file" accept=".json,application/json" style="display:none;" />
          </label>
          ${window.CREDICONTROL_INITIAL_DATA ? `
          <button class="settings-item" id="st-restore-db">
            <div>
              <div style="font-weight:600;">Restaurar Backup SQLite (.db)</div>
              <div class="text-muted" style="font-size:11.5px;">Recarrega os registros importados localmente</div>
            </div>
            ${icon('upload')}
          </button>
          ` : ''}
          <button class="settings-item" id="st-seed">
            <div>
              <div style="font-weight:600;">Carregar Dados de Exemplo</div>
              <div class="text-muted" style="font-size:11.5px;">Útil para testar telas e gráficos</div>
            </div>
            ${icon('plus')}
          </button>
        </div>

        <!-- Zona de Perigo & Sessão -->
        <div class="card list-stack">
          <button id="st-clear" class="btn btn-danger btn-block">Limpar Todos os Dados Locais</button>
          <button id="st-logout" class="btn btn-outline btn-block">Sair da Conta</button>
          <div class="text-muted" style="text-align:center;font-size:11px;">CrediControl Web + Capacitor v1.0.0 • 100% Local</div>
        </div>
      </div>
    `;

    const syncNowBtn = root.querySelector('#st-sync-now');
    if (syncNowBtn) {
      syncNowBtn.onclick = async () => {
        const ok = await CrediCloud.pushNow();
        toast(ok ? 'Dados sincronizados na nuvem!' : 'Não foi possível sincronizar agora.');
        renderSettings(root);
      };
    }

    const disconnectBtn = root.querySelector('#st-disconnect-google');
    if (disconnectBtn) {
      disconnectBtn.onclick = async () => {
        await CrediCloud.signOut();
        toast('Conta Google desconectada. Dados continuam salvos localmente.');
        renderSettings(root);
      };
    }

    const connectBtn = root.querySelector('#st-connect-google');
    if (connectBtn) {
      connectBtn.onclick = async () => {
        try {
          const gUser = await CrediCloud.signInWithGoogle();
          if (gUser) {
            toast(`Conectado como ${gUser.email}!`);
            renderSettings(root);
          }
        } catch (err) {
          toast(err.message || 'Erro ao conectar com Google.');
        }
      };
    }

    root.querySelector('#st-save-profile').onclick = () => {
      CrediStorage.updateProfile({
        name: root.querySelector('#st-name').value.trim() || 'Usuário',
        phone: root.querySelector('#st-phone').value.trim(),
        email: root.querySelector('#st-email').value.trim()
      });
      toast('Perfil atualizado!');
    };

    root.querySelector('#st-save-fin').onclick = () => {
      CrediStorage.updateSettings({
        jurosPadrao: Number(root.querySelector('#st-juros').value) || 0,
        multaPadrao: Number(root.querySelector('#st-multa').value) || 0,
        moeda: root.querySelector('#st-moeda').value
      });
      toast('Parâmetros financeiros salvos!');
    };

    root.querySelector('#st-fluxo').onclick = () => CrediApp.navigate('fluxo_caixa');
    root.querySelector('#st-relatorios').onclick = () => CrediApp.navigate('relatorios');
    root.querySelector('#st-notifs').onclick = () => CrediApp.navigate('notificacoes');

    root.querySelector('#st-theme').onclick = () => {
      const next = settings.tema === 'light' ? 'dark' : 'light';
      CrediStorage.updateSettings({ tema: next });
      CrediApp.applyTheme();
      renderSettings(root);
    };

    root.querySelector('#st-backup-json').onclick = () => {
      CrediExport.exportarBackupJson();
      toast('Backup JSON exportado!');
    };

    root.querySelector('#st-restore-json').onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          CrediStorage.importRaw(reader.result);
          toast('Backup restaurado com sucesso!');
          CrediApp.navigate('dashboard', {}, true);
        } catch (err) {
          toast('Erro ao restaurar: ' + err.message);
        }
      };
      reader.readAsText(file);
    };

    const restoreDbBtn = root.querySelector('#st-restore-db');
    if (restoreDbBtn) {
      restoreDbBtn.onclick = () => {
        confirmModal({
          title: 'Restaurar Backup Importado',
          message: 'Isso substituirá os dados atuais pelos registros do backup SQLite importado localmente.',
          confirmLabel: 'Restaurar',
          onConfirm: () => {
            if (CrediStorage.restoreImportedBackup()) {
              toast('Backup SQLite restaurado!');
              CrediApp.navigate('dashboard', {}, true);
            }
          }
        });
      };
    }

    root.querySelector('#st-seed').onclick = () => {
      CrediStorage.seedSampleData();
      toast('Dados de exemplo adicionados!');
      CrediApp.navigate('dashboard', {}, true);
    };

    root.querySelector('#st-clear').onclick = () => {
      confirmModal({
        title: 'Limpar Todos os Dados',
        message: 'Isso apagará todos os clientes, empréstimos, pagamentos e documentos salvos neste navegador/aparelho.',
        confirmLabel: 'Limpar Tudo',
        danger: true,
        requireWord: 'LIMPAR',
        onConfirm: () => {
          CrediStorage.clearAllData();
          toast('Todos os dados foram removidos.');
          CrediApp.navigate('dashboard', {}, true);
        }
      });
    };

    root.querySelector('#st-logout').onclick = async () => {
      if (window.CrediCloud) await CrediCloud.signOut();
      CrediStorage.logout();
      CrediApp.navigate('login', {}, true);
    };
  }

  return {
    renderFluxoCaixa,
    renderRelatorios,
    renderNotificacoes,
    renderSettings
  };
})();
