/* =========================================================================
 * CrediControl — Telas de Detalhe e Formulários
 * (ClienteDetail 5 abas, EditarCliente, EmprestimoDetail, NovoEmprestimo,
 *  RegistrarPagamento, RegistrarCobranca)
 * ========================================================================= */

window.CrediScreensDetail = (function () {
  const {
    icon, escapeHtml, fmtMoney, fmtDate, fmtDateInput, parseDateInput,
    initials, avatarColor, statusBadge, riskBadge, openWhatsApp, openCall,
    copyText, toast, confirmModal
  } = window.CrediUI;

  // =========================================================================
  // 1. CLIENTE DETAIL SCREEN (5 abas + Score de Risco)
  // =========================================================================
  function renderClienteDetail(root, { clienteId, tab = 'emprestimos' }) {
    const cliente = CrediStorage.getClienteById(clienteId);
    if (!cliente) {
      CrediApp.goBack();
      return;
    }

    let activeTab = tab;

    function draw() {
      const cli = CrediStorage.getClienteById(clienteId);
      if (!cli) { CrediApp.goBack(); return; }
      const emprestimos = CrediStorage.getEmprestimosByCliente(cli.id);
      const pagamentos = CrediStorage.getPagamentosByCliente(cli.id);
      const atividades = CrediStorage.getAtividadesByCliente(cli.id);
      const documentos = CrediStorage.getDocumentosByCliente(cli.id);
      const score = CrediRisk.calcular(emprestimos, pagamentos);

      const totalEmprestado = emprestimos.reduce((s, e) => s + (e.valorOriginal || 0), 0);
      const totalRecebido = pagamentos.reduce((s, p) => s + (p.valor || 0), 0);
      const saldoDevedor = emprestimos.reduce((s, e) => s + (e.valorRestante || 0), 0);

      let tabContent = '';

      if (activeTab === 'emprestimos') {
        tabContent = emprestimos.length === 0
          ? `<div class="card empty-state"><p class="empty-desc">Nenhum empréstimo registrado para este cliente.</p><button class="btn btn-primary btn-sm" id="cd-novo-emp">${icon('plus')} Novo Empréstimo</button></div>`
          : `<div class="list-stack">
              ${emprestimos.map((e) => `
                <div class="card card-clickable" data-open-emp="${e.id}">
                  <div class="flex-between">
                    <strong>${escapeHtml(e.codigo)} • ${escapeHtml(e.metodo)}</strong>
                    ${statusBadge(e.status)}
                  </div>
                  <div class="flex-between" style="margin-top:8px;">
                    <div>
                      <div class="text-muted" style="font-size:11px;">Valor original</div>
                      <div style="font-weight:700;">${fmtMoney(e.valorOriginal)}</div>
                    </div>
                    <div style="text-align:right;">
                      <div class="text-muted" style="font-size:11px;">Restante</div>
                      <div style="font-weight:700;" class="${e.valorRestante <= 0 ? 'text-green' : 'text-blue'}">${fmtMoney(e.valorRestante)}</div>
                    </div>
                  </div>
                  <div class="text-muted" style="font-size:11.5px;margin-top:6px;">
                    Vencimento: ${fmtDate(e.dataVencimento)} • ${e.parcelas}x • Juros ${e.juros}%
                  </div>
                </div>
              `).join('')}
            </div>`;
      } else if (activeTab === 'parcelas') {
        tabContent = emprestimos.length === 0
          ? `<div class="card empty-state"><p class="empty-desc">Sem parcelas/contratos ativos.</p></div>`
          : `<div class="list-stack">
              ${emprestimos.map((e) => {
                const total = e.valorOriginal * (1 + (e.juros || 0) / 100);
                const valorParcela = total / Math.max(1, e.parcelas);
                const pct = total > 0 ? Math.min(100, Math.round(((e.valorPago || 0) / total) * 100)) : 0;
                return `
                  <div class="card card-clickable" data-open-emp="${e.id}">
                    <div class="flex-between">
                      <strong>${escapeHtml(e.codigo)} (${e.parcelas}x de ${fmtMoney(valorParcela)})</strong>
                      <span style="font-size:12px;font-weight:600;">${pct}%</span>
                    </div>
                    <div class="progress-track" style="margin:8px 0;">
                      <div class="progress-fill" style="width:${pct}%;background:${pct >= 100 ? '#10B981' : '#4A90E8'};"></div>
                    </div>
                    <div class="flex-between text-muted" style="font-size:11.5px;">
                      <span>Pago: ${fmtMoney(e.valorPago)}</span>
                      <span>Restante: ${fmtMoney(e.valorRestante)}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>`;
      } else if (activeTab === 'historico') {
        tabContent = atividades.length === 0
          ? `<div class="card empty-state"><p class="empty-desc">Nenhuma atividade registrada na linha do tempo.</p></div>`
          : `<div class="card list-stack" style="gap:10px;">
              ${atividades.map((a) => `
                <div class="flex-between" style="border-bottom:1px solid rgba(30,61,95,0.4);padding-bottom:8px;">
                  <div>
                    <span class="badge ${a.tipo === 'PAGAMENTO' ? 'badge-pago' : a.tipo === 'EMPRESTIMO' ? 'badge-pendente' : 'badge-parcial'}">${escapeHtml(a.tipo)}</span>
                    <div style="font-size:12.5px;margin-top:4px;">${escapeHtml(a.descricao)}</div>
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    ${a.valor > 0 ? `<div style="font-weight:700;font-size:13px;">${fmtMoney(a.valor)}</div>` : ''}
                    <div class="text-muted" style="font-size:11px;">${fmtDate(a.data)}</div>
                  </div>
                </div>
              `).join('')}
            </div>`;
      } else if (activeTab === 'documentos') {
        tabContent = `
          <div class="card">
            <h4 style="margin:0 0 10px;font-size:14px;">Anexar Documento</h4>
            <div class="grid-2" style="margin-bottom:8px;">
              <select id="doc-tipo" class="select">
                <option value="RG">RG</option>
                <option value="CPF">CPF</option>
                <option value="Comprovante de Residência">Comprovante de Residência</option>
                <option value="Contrato">Contrato</option>
                <option value="Outro">Outro</option>
              </select>
              <input id="doc-nome" class="input" placeholder="Descrição (opcional)" />
            </div>
            <input id="doc-file" type="file" accept="image/*,.pdf" class="input" style="padding:8px;" />
            <button id="doc-save" class="btn btn-primary btn-sm btn-block" style="margin-top:8px;">Salvar Documento</button>
          </div>
          ${documentos.length === 0
            ? `<div class="card empty-state" style="padding:20px;"><p class="empty-desc">Nenhum documento anexado.</p></div>`
            : `<div class="list-stack">
                ${documentos.map((d) => `
                  <div class="card flex-between">
                    <div style="min-width:0;">
                      <div style="font-weight:600;font-size:13px;">${escapeHtml(d.nome)}</div>
                      <div class="text-muted" style="font-size:11px;">${escapeHtml(d.tipo)} • ${fmtDate(d.createdAt)}</div>
                    </div>
                    <div class="flex-row">
                      ${d.uri ? `<a href="${d.uri}" download="${escapeHtml(d.nome)}" class="icon-btn" title="Baixar">${icon('download')}</a>` : ''}
                      <button class="icon-btn" data-del-doc="${d.id}" title="Excluir">${icon('trash')}</button>
                    </div>
                  </div>
                `).join('')}
              </div>`
          }
        `;
      } else if (activeTab === 'observacoes') {
        tabContent = `
          <div class="card list-stack">
            <div class="field">
              <label>Observações sobre ${escapeHtml(cli.nome)}</label>
              <textarea id="cli-obs-text" class="textarea" placeholder="Anote informações importantes, referências, histórico...">${escapeHtml(cli.observacoes)}</textarea>
            </div>
            <button id="cli-obs-save" class="btn btn-primary btn-block">Salvar Observações</button>
          </div>
        `;
      }

      root.innerHTML = `
        <header class="topbar">
          <div class="topbar-left">
            <button class="icon-btn" id="cd-back">${icon('back')}</button>
            <div>
              <h1 class="topbar-title">${escapeHtml(cli.nome)}</h1>
              <p class="topbar-sub">${escapeHtml(cli.whatsapp || 'Sem WhatsApp')}${cli.cpf ? ` • CPF ${escapeHtml(cli.cpf)}` : ''}</p>
            </div>
          </div>
          <div class="topbar-actions">
            <button class="icon-btn" id="cd-edit" title="Editar">${icon('edit')}</button>
            <button class="icon-btn" id="cd-delete" title="Excluir">${icon('trash')}</button>
          </div>
        </header>

        <div class="page">
          <!-- Resumo financeiro + Score -->
          <div class="card card-hero">
            <div class="flex-between">
              <div>
                <div style="font-size:11.5px;opacity:0.85;">Saldo devedor</div>
                <div style="font-size:24px;font-weight:700;">${fmtMoney(saldoDevedor)}</div>
              </div>
              ${riskBadge(score)}
            </div>
            <div class="grid-3" style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.2);">
              <div>
                <div style="font-size:10.5px;opacity:0.8;">Emprestado</div>
                <div style="font-weight:600;font-size:13px;">${fmtMoney(totalEmprestado)}</div>
              </div>
              <div>
                <div style="font-size:10.5px;opacity:0.8;">Recebido</div>
                <div style="font-weight:600;font-size:13px;">${fmtMoney(totalRecebido)}</div>
              </div>
              <div>
                <div style="font-size:10.5px;opacity:0.8;">Atrasos</div>
                <div style="font-weight:600;font-size:13px;">${score.qtdAtrasos} (${score.diasAtraso}d)</div>
              </div>
            </div>
          </div>

          <!-- Ações rápidas do cliente -->
          <div class="grid-4">
            <button class="quick-action" id="cd-act-emp">
              <span class="qa-ico bg-blue-soft">${icon('plus')}</span>
              <span>Emprestar</span>
            </button>
            <button class="quick-action" id="cd-act-wpp">
              <span class="qa-ico bg-green-soft">${icon('whatsapp')}</span>
              <span>WhatsApp</span>
            </button>
            <button class="quick-action" id="cd-act-call">
              <span class="qa-ico bg-cyan-soft">${icon('phone')}</span>
              <span>Ligar</span>
            </button>
            <button class="quick-action" id="cd-act-cob">
              <span class="qa-ico bg-amber-soft">${icon('cobrancas')}</span>
              <span>Cobrar</span>
            </button>
          </div>

          <!-- 5 Abas -->
          <div class="tabs-bar">
            ${[
              ['emprestimos', `Empréstimos (${emprestimos.length})`],
              ['parcelas', 'Parcelas'],
              ['historico', 'Histórico'],
              ['documentos', `Docs (${documentos.length})`],
              ['observacoes', 'Observações']
            ].map(([k, lbl]) => `
              <button class="tab-btn ${activeTab === k ? 'active' : ''}" data-tab="${k}">${lbl}</button>
            `).join('')}
          </div>

          ${tabContent}
        </div>
      `;

      root.querySelector('#cd-back').onclick = () => CrediApp.goBack();
      root.querySelector('#cd-edit').onclick = () => CrediApp.navigate('editar_cliente', { clienteId: cli.id });
      root.querySelector('#cd-delete').onclick = () => {
        confirmModal({
          title: 'Excluir Cliente',
          message: emprestimos.length > 0
            ? `${cli.nome} possui ${emprestimos.length} empréstimo(s). Todos serão apagados permanentemente.`
            : `Deseja excluir ${cli.nome}?`,
          confirmLabel: 'Excluir',
          danger: true,
          requireWord: emprestimos.length > 0 ? 'EXCLUIR' : '',
          onConfirm: () => {
            CrediStorage.deleteCliente(cli.id);
            toast('Cliente excluído.');
            CrediApp.navigate('clients', {}, true);
          }
        });
      };

      root.querySelector('#cd-act-emp').onclick = () => CrediApp.navigate('novo_emprestimo', { clienteId: cli.id });
      root.querySelector('#cd-act-wpp').onclick = () => openWhatsApp(cli.whatsapp, `Olá ${cli.nome}, tudo bem?`);
      root.querySelector('#cd-act-call').onclick = () => openCall(cli.whatsapp);
      root.querySelector('#cd-act-cob').onclick = () => CrediApp.navigate('registrar_cobranca', { clienteId: cli.id });

      const novoEmpBtn = root.querySelector('#cd-novo-emp');
      if (novoEmpBtn) novoEmpBtn.onclick = () => CrediApp.navigate('novo_emprestimo', { clienteId: cli.id });

      root.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.onclick = () => { activeTab = btn.dataset.tab; draw(); };
      });
      root.querySelectorAll('[data-open-emp]').forEach((el) => {
        el.onclick = () => CrediApp.navigate('emprestimo_detail', { emprestimoId: Number(el.dataset.openEmp) });
      });

      const docSave = root.querySelector('#doc-save');
      if (docSave) {
        docSave.onclick = () => {
          const tipo = root.querySelector('#doc-tipo').value;
          const nomeInput = root.querySelector('#doc-nome').value.trim();
          const fileInput = root.querySelector('#doc-file');
          const file = fileInput.files && fileInput.files[0];
          if (!file && !nomeInput) {
            toast('Selecione um arquivo ou informe o nome do documento.');
            return;
          }
          if (file) {
            if (file.size > 1.5 * 1024 * 1024) {
              toast('Arquivo muito grande (máx. 1,5 MB no armazenamento local).');
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              CrediStorage.addDocumento({
                clienteId: cli.id,
                tipo,
                nome: nomeInput || file.name,
                uri: reader.result
              });
              toast('Documento anexado!');
              draw();
            };
            reader.readAsDataURL(file);
          } else {
            CrediStorage.addDocumento({ clienteId: cli.id, tipo, nome: nomeInput, uri: '' });
            toast('Documento registrado!');
            draw();
          }
        };
      }

      root.querySelectorAll('[data-del-doc]').forEach((btn) => {
        btn.onclick = () => {
          CrediStorage.deleteDocumento(Number(btn.dataset.delDoc));
          toast('Documento removido.');
          draw();
        };
      });

      const obsSave = root.querySelector('#cli-obs-save');
      if (obsSave) {
        obsSave.onclick = () => {
          const observacoes = root.querySelector('#cli-obs-text').value;
          CrediStorage.saveCliente({ ...cli, observacoes });
          toast('Observações salvas!');
        };
      }
    }

    draw();
  }

  // =========================================================================
  // 2. EDITAR / NOVO CLIENTE SCREEN
  // =========================================================================
  function renderEditarCliente(root, { clienteId = -1 }) {
    const existing = clienteId > 0 ? CrediStorage.getClienteById(clienteId) : null;

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="ec-back">${icon('back')}</button>
          <h1 class="topbar-title">${existing ? 'Editar Cliente' : 'Novo Cliente'}</h1>
        </div>
      </header>
      <div class="page">
        <form id="ec-form" class="card list-stack">
          <div class="field">
            <label>Nome completo *</label>
            <input id="ec-nome" class="input" required placeholder="Ex: João Silva" value="${escapeHtml(existing?.nome || '')}" />
          </div>
          <div class="field">
            <label>WhatsApp / Telefone</label>
            <input id="ec-wpp" class="input" type="tel" placeholder="(11) 99999-9999" value="${escapeHtml(existing?.whatsapp || '')}" />
          </div>
          <div class="field">
            <label>CPF</label>
            <input id="ec-cpf" class="input" placeholder="000.000.000-00" value="${escapeHtml(existing?.cpf || '')}" />
          </div>
          <div class="field">
            <label>Endereço</label>
            <input id="ec-end" class="input" placeholder="Rua, número, bairro, cidade" value="${escapeHtml(existing?.endereco || '')}" />
          </div>
          <div class="field">
            <label>Observações</label>
            <textarea id="ec-obs" class="textarea" placeholder="Notas sobre o cliente...">${escapeHtml(existing?.observacoes || '')}</textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-block">${existing ? 'Salvar Alterações' : 'Cadastrar Cliente'}</button>
        </form>
      </div>
    `;

    root.querySelector('#ec-back').onclick = () => CrediApp.goBack();
    root.querySelector('#ec-form').onsubmit = (e) => {
      e.preventDefault();
      const nome = root.querySelector('#ec-nome').value.trim();
      if (!nome) { toast('Informe o nome do cliente.'); return; }
      const saved = CrediStorage.saveCliente({
        id: existing?.id,
        nome,
        whatsapp: root.querySelector('#ec-wpp').value,
        cpf: root.querySelector('#ec-cpf').value,
        endereco: root.querySelector('#ec-end').value,
        observacoes: root.querySelector('#ec-obs').value
      });
      toast(existing ? 'Cliente atualizado!' : 'Cliente cadastrado!');
      CrediApp.navigate('cliente_detail', { clienteId: saved.id }, true);
    };
  }

  // =========================================================================
  // 3. EMPRÉSTIMO DETAIL SCREEN
  // =========================================================================
  function renderEmprestimoDetail(root, { emprestimoId }) {
    const emp = CrediStorage.getEmprestimoById(emprestimoId);
    if (!emp) { CrediApp.goBack(); return; }
    const cli = CrediStorage.getClienteById(emp.clienteId);
    const pagamentos = CrediStorage.getPagamentosByEmprestimo(emp.id);
    const quitado = emp.valorRestante <= 0.009;
    const totalComJuros = emp.valorOriginal * (1 + (emp.juros || 0) / 100);
    const valorParcela = totalComJuros / Math.max(1, emp.parcelas);

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="ed-back">${icon('back')}</button>
          <div>
            <h1 class="topbar-title">Empréstimo ${escapeHtml(emp.codigo)}</h1>
            <p class="topbar-sub">${escapeHtml(cli?.nome || 'Cliente')}</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="icon-btn" id="ed-delete" title="Excluir empréstimo">${icon('trash')}</button>
        </div>
      </header>

      <div class="page">
        <!-- Header Saldo Devedor (verde quando quitado) -->
        <div class="card ${quitado ? 'card-hero-success' : emp.status === 'ATRASADO' ? 'card-hero-danger' : 'card-hero'}">
          <div class="flex-between">
            <div>
              <div style="font-size:12px;opacity:0.85;">${quitado ? 'Empréstimo Quitado' : 'Saldo devedor atual'}</div>
              <div style="font-size:28px;font-weight:700;margin-top:2px;">${fmtMoney(emp.valorRestante)}</div>
            </div>
            ${statusBadge(emp.status)}
          </div>
          <div class="flex-between" style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.2);font-size:12px;">
            <span>Total c/ juros: <strong>${fmtMoney(totalComJuros)}</strong></span>
            <span>Pago: <strong>${fmtMoney(emp.valorPago)}</strong></span>
          </div>
        </div>

        ${!quitado ? `
          <button id="ed-reg-pag" class="btn btn-success btn-block">
            ${icon('money')} Registrar Pagamento
          </button>
        ` : ''}

        <!-- Card Detalhes do Empréstimo -->
        <div class="card list-stack" style="gap:8px;">
          <h3 class="section-title">Dados do Empréstimo</h3>
          <div class="flex-between"><span class="text-muted">Código</span><strong>${escapeHtml(emp.codigo)}</strong></div>
          <div class="flex-between"><span class="text-muted">Valor original</span><strong>${fmtMoney(emp.valorOriginal)}</strong></div>
          <div class="flex-between"><span class="text-muted">Juros</span><strong>${emp.juros}%</strong></div>
          <div class="flex-between"><span class="text-muted">Parcelas</span><strong>${emp.parcelas}x de ${fmtMoney(valorParcela)}</strong></div>
          <div class="flex-between"><span class="text-muted">Método / Banco</span><strong>${escapeHtml(emp.metodo)}${emp.banco ? ` • ${escapeHtml(emp.banco)}` : ''}</strong></div>
          <div class="flex-between"><span class="text-muted">Data do empréstimo</span><strong>${fmtDate(emp.dataEmprestimo)}</strong></div>
          <div class="flex-between"><span class="text-muted">Vencimento</span><strong>${fmtDate(emp.dataVencimento)}</strong></div>
          ${emp.observacao ? `<div class="divider"></div><div class="text-muted" style="font-size:12px;">Obs: ${escapeHtml(emp.observacao)}</div>` : ''}
        </div>

        <!-- Card Contato -->
        ${cli ? `
          <div class="card flex-between">
            <div style="cursor:pointer;" id="ed-open-cli">
              <div style="font-weight:600;">${escapeHtml(cli.nome)}</div>
              <div class="text-muted" style="font-size:12px;">${escapeHtml(cli.whatsapp || 'Sem WhatsApp')}</div>
            </div>
            <div class="flex-row">
              <button class="icon-btn" id="ed-copy-wpp" title="Copiar WhatsApp">${icon('copy')}</button>
              <button class="icon-btn" id="ed-wpp" title="Abrir WhatsApp">${icon('whatsapp')}</button>
            </div>
          </div>
        ` : ''}

        <!-- Card Pagamentos -->
        <div class="section-header">
          <h3 class="section-title">Pagamentos (${pagamentos.length})</h3>
        </div>
        ${pagamentos.length === 0 ? `
          <div class="card empty-state" style="padding:20px;">
            <p class="empty-desc">Nenhum pagamento registrado para este empréstimo ainda.</p>
          </div>
        ` : `
          <div class="list-stack">
            ${pagamentos.map((p) => `
              <div class="card flex-between">
                <div>
                  <div style="font-weight:600;">${escapeHtml(p.metodo)} • <span class="badge ${p.tipo === 'TOTAL' ? 'badge-pago' : 'badge-parcial'}">${p.tipo}</span></div>
                  <div class="text-muted" style="font-size:11.5px;">${fmtDate(p.data)} ${p.hora ? `às ${p.hora}` : ''}${p.observacao ? ` • ${escapeHtml(p.observacao)}` : ''}</div>
                </div>
                <div class="flex-row">
                  <strong class="text-green">${fmtMoney(p.valor)}</strong>
                  <button class="icon-btn" data-del-pag="${p.id}" title="Estornar pagamento">${icon('trash')}</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    root.querySelector('#ed-back').onclick = () => CrediApp.goBack();
    const regPagBtn = root.querySelector('#ed-reg-pag');
    if (regPagBtn) regPagBtn.onclick = () => CrediApp.navigate('registrar_pagamento', { emprestimoId: emp.id });

    root.querySelector('#ed-delete').onclick = () => {
      confirmModal({
        title: 'Excluir Empréstimo',
        message: `Deseja excluir o empréstimo ${emp.codigo} e todos os seus pagamentos?`,
        confirmLabel: 'Excluir',
        danger: true,
        onConfirm: () => {
          CrediStorage.deleteEmprestimo(emp.id);
          toast('Empréstimo excluído.');
          CrediApp.goBack();
        }
      });
    };

    if (cli) {
      root.querySelector('#ed-open-cli').onclick = () => CrediApp.navigate('cliente_detail', { clienteId: cli.id });
      root.querySelector('#ed-copy-wpp').onclick = () => copyText(cli.whatsapp, 'WhatsApp copiado!');
      root.querySelector('#ed-wpp').onclick = () => openWhatsApp(cli.whatsapp, `Olá ${cli.nome}, referente ao empréstimo ${emp.codigo} (saldo ${fmtMoney(emp.valorRestante)}).`);
    }

    root.querySelectorAll('[data-del-pag]').forEach((btn) => {
      btn.onclick = () => {
        confirmModal({
          title: 'Estornar Pagamento',
          message: 'Remover este pagamento e recalcular o saldo devedor?',
          confirmLabel: 'Estornar',
          danger: true,
          onConfirm: () => {
            CrediStorage.deletePagamento(Number(btn.dataset.delPag));
            toast('Pagamento estornado.');
            renderEmprestimoDetail(root, { emprestimoId: emp.id });
          }
        });
      };
    });
  }

  // =========================================================================
  // 4. NOVO EMPRÉSTIMO SCREEN (campo cliente livre + sugestões)
  // =========================================================================
  function renderNovoEmprestimo(root, { clienteId = null } = {}) {
    const settings = CrediStorage.getState().settings;
    const preCliente = clienteId ? CrediStorage.getClienteById(clienteId) : null;
    const clientes = CrediStorage.getClientes();
    let selectedClienteId = preCliente ? preCliente.id : 0;

    const hojeStr = fmtDateInput(Date.now());
    const vencStr = fmtDateInput(Date.now() + 30 * 86400000);

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="ne-back">${icon('back')}</button>
          <h1 class="topbar-title">Novo Empréstimo</h1>
        </div>
      </header>
      <div class="page">
        <form id="ne-form" class="card list-stack">
          <div class="field">
            <label>Cliente (digite novo ou selecione existente) *</label>
            <input id="ne-cliente" class="input" required autocomplete="off" placeholder="Nome do cliente..." value="${escapeHtml(preCliente?.nome || '')}" />
            <div id="ne-suggestions" class="suggestions-box hidden"></div>
          </div>

          <div class="field">
            <label>WhatsApp do cliente</label>
            <input id="ne-wpp" class="input" type="tel" placeholder="(11) 99999-9999" value="${escapeHtml(preCliente?.whatsapp || '')}" />
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Valor (R$) *</label>
              <input id="ne-valor" class="input" type="number" step="0.01" min="0.01" required placeholder="1000.00" />
            </div>
            <div class="field">
              <label>Juros (%)</label>
              <input id="ne-juros" class="input" type="number" step="0.1" min="0" value="${settings.jurosPadrao || 0}" />
            </div>
          </div>

          <div id="ne-preview" class="card" style="background:var(--bg-secondary);padding:10px 12px;font-size:12.5px;">
            Total a receber: <strong class="text-blue">R$ 0,00</strong>
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Método</label>
              <select id="ne-metodo" class="select">
                <option value="PIX">PIX</option>
                <option value="Espécie">Espécie</option>
                <option value="Transferência">Transferência</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
              </select>
            </div>
            <div class="field">
              <label>Parcelas</label>
              <input id="ne-parcelas" class="input" type="number" min="1" value="1" />
            </div>
          </div>

          <div class="field">
            <label>Banco (opcional)</label>
            <input id="ne-banco" class="input" placeholder="Ex: Nubank, Itaú, Inter..." />
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Data do empréstimo</label>
              <input id="ne-data" class="input" type="date" value="${hojeStr}" required />
            </div>
            <div class="field">
              <label>Vencimento</label>
              <input id="ne-venc" class="input" type="date" value="${vencStr}" required />
            </div>
          </div>

          <div class="field">
            <label>Observação</label>
            <textarea id="ne-obs" class="textarea" placeholder="Finalidade, acordo, garantias..."></textarea>
          </div>

          <button type="submit" class="btn btn-primary btn-block">Salvar Empréstimo</button>
        </form>
      </div>
    `;

    const cliInput = root.querySelector('#ne-cliente');
    const wppInput = root.querySelector('#ne-wpp');
    const sugBox = root.querySelector('#ne-suggestions');
    const valInput = root.querySelector('#ne-valor');
    const jurosInput = root.querySelector('#ne-juros');
    const parcInput = root.querySelector('#ne-parcelas');
    const preview = root.querySelector('#ne-preview');

    function updatePreview() {
      const v = Number(valInput.value) || 0;
      const j = Number(jurosInput.value) || 0;
      const p = Math.max(1, Number(parcInput.value) || 1);
      const total = v * (1 + j / 100);
      preview.innerHTML = `Total a receber: <strong class="text-blue">${fmtMoney(total)}</strong> (${p}x de ${fmtMoney(total / p)})`;
    }

    valInput.oninput = updatePreview;
    jurosInput.oninput = updatePreview;
    parcInput.oninput = updatePreview;

    cliInput.oninput = () => {
      selectedClienteId = 0;
      const q = cliInput.value.trim().toLowerCase();
      if (!q) { sugBox.classList.add('hidden'); return; }
      const matches = clientes.filter((c) => c.nome.toLowerCase().includes(q)).slice(0, 5);
      if (matches.length === 0) { sugBox.classList.add('hidden'); return; }
      sugBox.innerHTML = matches.map((c) => `
        <button type="button" class="suggestion-item" data-sid="${c.id}">
          <span>${escapeHtml(c.nome)}</span>
          <span class="text-muted">${escapeHtml(c.whatsapp || '')}</span>
        </button>
      `).join('');
      sugBox.classList.remove('hidden');
      sugBox.querySelectorAll('[data-sid]').forEach((btn) => {
        btn.onclick = () => {
          const picked = clientes.find((c) => c.id === Number(btn.dataset.sid));
          if (picked) {
            selectedClienteId = picked.id;
            cliInput.value = picked.nome;
            if (picked.whatsapp) wppInput.value = picked.whatsapp;
          }
          sugBox.classList.add('hidden');
        };
      });
    };

    root.querySelector('#ne-back').onclick = () => CrediApp.goBack();
    root.querySelector('#ne-form').onsubmit = (e) => {
      e.preventDefault();
      const nome = cliInput.value.trim();
      const valor = Number(valInput.value);
      if (!nome || !valor || valor <= 0) {
        toast('Preencha cliente e valor válido.');
        return;
      }
      const emp = CrediStorage.createEmprestimo({
        clienteId: selectedClienteId,
        clienteNome: nome,
        whatsapp: wppInput.value.trim(),
        valorOriginal: valor,
        juros: Number(jurosInput.value) || 0,
        parcelas: Number(parcInput.value) || 1,
        metodo: root.querySelector('#ne-metodo').value,
        banco: root.querySelector('#ne-banco').value,
        dataEmprestimo: parseDateInput(root.querySelector('#ne-data').value),
        dataVencimento: parseDateInput(root.querySelector('#ne-venc').value),
        observacao: root.querySelector('#ne-obs').value
      });
      toast(`Empréstimo ${emp.codigo} salvo!`);
      CrediApp.navigate('emprestimo_detail', { emprestimoId: emp.id }, true);
    };
  }

  // =========================================================================
  // 5. REGISTRAR PAGAMENTO SCREEN
  // =========================================================================
  function renderRegistrarPagamento(root, { emprestimoId }) {
    const emp = CrediStorage.getEmprestimoById(emprestimoId);
    if (!emp) { CrediApp.goBack(); return; }
    const cli = CrediStorage.getClienteById(emp.clienteId);

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="rp-back">${icon('back')}</button>
          <div>
            <h1 class="topbar-title">Registrar Pagamento</h1>
            <p class="topbar-sub">${escapeHtml(cli?.nome || '')} • ${escapeHtml(emp.codigo)}</p>
          </div>
        </div>
      </header>

      <div class="page">
        <div class="card card-hero">
          <div style="font-size:12px;opacity:0.85;">Saldo devedor atual</div>
          <div style="font-size:26px;font-weight:700;">${fmtMoney(emp.valorRestante)}</div>
        </div>

        <form id="rp-form" class="card list-stack">
          <div class="field">
            <div class="flex-between">
              <label>Valor recebido (R$) *</label>
              <button type="button" id="rp-quitar" class="section-link">Quitar tudo</button>
            </div>
            <input id="rp-valor" class="input" type="number" step="0.01" min="0.01" required placeholder="0.00" />
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Forma de pagamento</label>
              <select id="rp-metodo" class="select">
                <option value="PIX">PIX</option>
                <option value="Dinheiro">Dinheiro</option>
              </select>
            </div>
            <div class="field">
              <label>Data</label>
              <input id="rp-data" class="input" type="date" value="${fmtDateInput(Date.now())}" required />
            </div>
          </div>

          <div class="field">
            <label>Observação</label>
            <input id="rp-obs" class="input" placeholder="Ex: Pagamento parcial via PIX" />
          </div>

          <button type="submit" id="rp-submit" class="btn btn-success btn-block" disabled>SALVAR PAGAMENTO</button>
        </form>
      </div>
    `;

    const valInput = root.querySelector('#rp-valor');
    const submitBtn = root.querySelector('#rp-submit');

    function validate() {
      submitBtn.disabled = !(Number(valInput.value) > 0);
    }
    valInput.oninput = validate;

    root.querySelector('#rp-quitar').onclick = () => {
      valInput.value = emp.valorRestante.toFixed(2);
      validate();
    };
    root.querySelector('#rp-back').onclick = () => CrediApp.goBack();

    root.querySelector('#rp-form').onsubmit = (e) => {
      e.preventDefault();
      try {
        CrediStorage.registrarPagamento({
          emprestimoId: emp.id,
          valor: Number(valInput.value),
          metodo: root.querySelector('#rp-metodo').value,
          data: parseDateInput(root.querySelector('#rp-data').value),
          observacao: root.querySelector('#rp-obs').value
        });
        toast('Pagamento registrado!');
        CrediApp.goBack();
      } catch (err) {
        toast(err.message);
      }
    };
  }

  // =========================================================================
  // 6. REGISTRAR COBRANÇA SCREEN
  // =========================================================================
  function renderRegistrarCobranca(root, { clienteId = null } = {}) {
    const clientes = CrediStorage.getClientes();

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="rc-back">${icon('back')}</button>
          <h1 class="topbar-title">Registrar Cobrança</h1>
        </div>
      </header>
      <div class="page">
        <form id="rc-form" class="card list-stack">
          <div class="field">
            <label>Cliente *</label>
            <select id="rc-cliente" class="select" required>
              <option value="">Selecione um cliente...</option>
              ${clientes.map((c) => `
                <option value="${c.id}" ${Number(clienteId) === c.id ? 'selected' : ''}>${escapeHtml(c.nome)}</option>
              `).join('')}
            </select>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>Canal de contato</label>
              <select id="rc-canal" class="select">
                <option value="WhatsApp">WhatsApp</option>
                <option value="Ligação">Ligação</option>
                <option value="Presencial">Presencial</option>
                <option value="E-mail">E-mail</option>
              </select>
            </div>
            <div class="field">
              <label>Resultado</label>
              <select id="rc-resultado" class="select">
                <option value="Prometeu pagar">Prometeu pagar</option>
                <option value="Sem resposta">Sem resposta</option>
                <option value="Negociando prazo">Negociando prazo</option>
                <option value="Recusou / Dificuldade">Recusou / Dificuldade</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Observação</label>
            <textarea id="rc-obs" class="textarea" placeholder="Detalhes da conversa, nova data combinada..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-block">Registrar na Timeline</button>
        </form>
      </div>
    `;

    root.querySelector('#rc-back').onclick = () => CrediApp.goBack();
    root.querySelector('#rc-form').onsubmit = (e) => {
      e.preventDefault();
      const cid = Number(root.querySelector('#rc-cliente').value);
      if (!cid) { toast('Selecione o cliente.'); return; }
      const canal = root.querySelector('#rc-canal').value;
      const res = root.querySelector('#rc-resultado').value;
      const obs = root.querySelector('#rc-obs').value.trim();
      CrediStorage.addAtividade({
        clienteId: cid,
        tipo: 'COBRANCA',
        descricao: `${canal} • ${res}${obs ? ` — ${obs}` : ''}`,
        valor: 0,
        data: Date.now()
      });
      toast('Cobrança registrada!');
      CrediApp.goBack();
    };
  }

  return {
    renderClienteDetail,
    renderEditarCliente,
    renderEmprestimoDetail,
    renderNovoEmprestimo,
    renderRegistrarPagamento,
    renderRegistrarCobranca
  };
})();
