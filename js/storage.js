/* =========================================================================
 * CrediControl — Camada de Dados Local (localStorage)
 * Offline-first, 100% local, compatível com o modelo Room v7 do app Kotlin
 * ========================================================================= */

window.CrediStorage = (function () {
  const STORAGE_KEY = 'credicontrol_db_v1';

  const DEFAULT_SETTINGS = {
    jurosPadrao: 10,
    multaPadrao: 2,
    jurosDiario: 0.33,
    moeda: 'BRL',
    tema: 'dark',
    notificacoesAtivas: true
  };

  const DEFAULT_DB = {
    version: 1,
    session: {
      isLoggedIn: false,
      user: {
        name: 'Administrador',
        email: 'admin@credicontrol.app',
        phone: '',
        pin: ''
      }
    },
    settings: { ...DEFAULT_SETTINGS },
    nextId: {
      cliente: 1,
      emprestimo: 1,
      pagamento: 1,
      atividade: 1,
      documento: 1
    },
    clientes: [],
    emprestimos: [],
    pagamentos: [],
    atividades: [],
    documentos: [],
    notificacoesLidas: []
  };

  let db = load();
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (window.CREDICONTROL_INITIAL_DATA) {
          const initial = structuredClone(window.CREDICONTROL_INITIAL_DATA);
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initial)); } catch {}
          return initial;
        }
        return structuredClone(DEFAULT_DB);
      }
      const parsed = JSON.parse(raw);
      if (
        window.CREDICONTROL_INITIAL_DATA &&
        !parsed.importedFrom &&
        (!Array.isArray(parsed.clientes) || parsed.clientes.length === 0)
      ) {
        const initial = structuredClone(window.CREDICONTROL_INITIAL_DATA);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initial)); } catch {}
        return initial;
      }
      return {
        ...structuredClone(DEFAULT_DB),
        ...parsed,
        session: {
          ...structuredClone(DEFAULT_DB.session),
          ...(parsed.session || {}),
          user: {
            ...structuredClone(DEFAULT_DB.session.user),
            ...(parsed.session?.user || {})
          }
        },
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        nextId: { ...DEFAULT_DB.nextId, ...(parsed.nextId || {}) },
        clientes: Array.isArray(parsed.clientes) ? parsed.clientes : [],
        emprestimos: Array.isArray(parsed.emprestimos) ? parsed.emprestimos : [],
        pagamentos: Array.isArray(parsed.pagamentos) ? parsed.pagamentos : [],
        atividades: Array.isArray(parsed.atividades) ? parsed.atividades : [],
        documentos: Array.isArray(parsed.documentos) ? parsed.documentos : [],
        notificacoesLidas: Array.isArray(parsed.notificacoesLidas) ? parsed.notificacoesLidas : []
      };
    } catch (err) {
      console.error('Erro ao ler localStorage:', err);
      return structuredClone(DEFAULT_DB);
    }
  }

  function save(touchTimestamp = true) {
    if (touchTimestamp) {
      db.updatedAt = Date.now();
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.error('Erro ao salvar localStorage:', err);
    }
    listeners.forEach((fn) => {
      try { fn(db); } catch (e) { console.error(e); }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function nextIdFor(type) {
    const id = db.nextId[type] || 1;
    db.nextId[type] = id + 1;
    return id;
  }

  function startOfDay(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function computeStatus(emp) {
    if (emp.valorRestante <= 0.009) return 'PAGO';
    const hoje = startOfDay(Date.now());
    const venc = startOfDay(emp.dataVencimento);
    if (venc < hoje) return 'ATRASADO';
    if (emp.valorPago > 0) return 'PARCIAL';
    return 'PENDENTE';
  }

  function refreshStatuses() {
    let changed = false;
    for (const emp of db.emprestimos) {
      const novo = computeStatus(emp);
      if (emp.status !== novo) {
        emp.status = novo;
        changed = true;
      }
    }
    if (changed) save();
  }

  // ---------- Auth / Sessão local ----------
  function login({ email, name, phone, photoURL, provider }) {
    db.session.isLoggedIn = true;
    if (email) db.session.user.email = email.trim();
    if (name) db.session.user.name = name.trim();
    else if (!db.session.user.name || db.session.user.name === 'Administrador') {
      db.session.user.name = (email || 'Usuário').split('@')[0];
    }
    if (phone !== undefined) db.session.user.phone = phone.trim();
    if (photoURL !== undefined) db.session.user.photoURL = photoURL;
    if (provider !== undefined) db.session.user.provider = provider;
    save(false);
    return db.session.user;
  }

  function applyCloudState(remoteData, userPatch = {}) {
    db = {
      ...structuredClone(DEFAULT_DB),
      ...db,
      ...remoteData,
      updatedAt: Number(remoteData.updatedAt) || Date.now(),
      session: {
        isLoggedIn: true,
        user: {
          ...db.session.user,
          ...userPatch
        }
      },
      settings: { ...DEFAULT_SETTINGS, ...(remoteData.settings || {}) },
      nextId: { ...DEFAULT_DB.nextId, ...(remoteData.nextId || {}) },
      clientes: Array.isArray(remoteData.clientes) ? remoteData.clientes : [],
      emprestimos: Array.isArray(remoteData.emprestimos) ? remoteData.emprestimos : [],
      pagamentos: Array.isArray(remoteData.pagamentos) ? remoteData.pagamentos : [],
      atividades: Array.isArray(remoteData.atividades) ? remoteData.atividades : [],
      documentos: Array.isArray(remoteData.documentos) ? remoteData.documentos : [],
      notificacoesLidas: Array.isArray(remoteData.notificacoesLidas) ? remoteData.notificacoesLidas : []
    };
    refreshStatuses();
    save(false);
  }

  function logout() {
    db.session.isLoggedIn = false;
    save();
  }

  function updateProfile(patch) {
    db.session.user = { ...db.session.user, ...patch };
    save();
    return db.session.user;
  }

  function updateSettings(patch) {
    db.settings = { ...db.settings, ...patch };
    save();
    return db.settings;
  }

  // ---------- Clientes ----------
  function getClientes() {
    return [...db.clientes];
  }

  function getClienteById(id) {
    return db.clientes.find((c) => c.id === Number(id)) || null;
  }

  function findClienteByNome(nome) {
    const norm = (nome || '').trim().toLowerCase();
    return db.clientes.find((c) => c.nome.trim().toLowerCase() === norm) || null;
  }

  function saveCliente(data) {
    const now = Date.now();
    if (data.id) {
      const idx = db.clientes.findIndex((c) => c.id === Number(data.id));
      if (idx >= 0) {
        db.clientes[idx] = {
          ...db.clientes[idx],
          nome: (data.nome || '').trim(),
          whatsapp: (data.whatsapp || '').trim(),
          endereco: (data.endereco || '').trim(),
          cpf: (data.cpf || '').trim(),
          observacoes: (data.observacoes || '').trim(),
          lastModifiedAt: now
        };
        save();
        return db.clientes[idx];
      }
    }
    const novo = {
      id: nextIdFor('cliente'),
      nome: (data.nome || '').trim(),
      whatsapp: (data.whatsapp || '').trim(),
      endereco: (data.endereco || '').trim(),
      cpf: (data.cpf || '').trim(),
      observacoes: (data.observacoes || '').trim(),
      createdAt: now,
      lastModifiedAt: now
    };
    db.clientes.push(novo);
    save();
    return novo;
  }

  function deleteCliente(id) {
    const cid = Number(id);
    const empIds = new Set(db.emprestimos.filter((e) => e.clienteId === cid).map((e) => e.id));
    db.clientes = db.clientes.filter((c) => c.id !== cid);
    db.emprestimos = db.emprestimos.filter((e) => e.clienteId !== cid);
    db.pagamentos = db.pagamentos.filter((p) => !empIds.has(p.emprestimoId));
    db.atividades = db.atividades.filter((a) => a.clienteId !== cid);
    db.documentos = db.documentos.filter((d) => d.clienteId !== cid);
    save();
  }

  // ---------- Empréstimos ----------
  function getEmprestimos() {
    refreshStatuses();
    return [...db.emprestimos];
  }

  function getEmprestimosByCliente(clienteId) {
    refreshStatuses();
    return db.emprestimos
      .filter((e) => e.clienteId === Number(clienteId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function getEmprestimoById(id) {
    refreshStatuses();
    return db.emprestimos.find((e) => e.id === Number(id)) || null;
  }

  function generateCodigo() {
    const num = db.nextId.emprestimo;
    return `SOE-${String(num).padStart(4, '0')}`;
  }

  function createEmprestimo(data) {
    const now = Date.now();
    let clienteId = Number(data.clienteId || 0);

    if (!clienteId && data.clienteNome) {
      const existing = findClienteByNome(data.clienteNome);
      if (existing) {
        clienteId = existing.id;
        if (data.whatsapp && !existing.whatsapp) {
          saveCliente({ ...existing, whatsapp: data.whatsapp });
        }
      } else {
        const created = saveCliente({
          nome: data.clienteNome,
          whatsapp: data.whatsapp || '',
          endereco: '',
          cpf: '',
          observacoes: ''
        });
        clienteId = created.id;
      }
    }

    const valorOriginal = Number(data.valorOriginal) || 0;
    const juros = Number(data.juros) || 0;
    const totalComJuros = valorOriginal * (1 + juros / 100);
    const codigo = data.codigo || generateCodigo();
    const id = nextIdFor('emprestimo');

    const novo = {
      id,
      clienteId,
      codigo,
      valorOriginal,
      valorRestante: Number(totalComJuros.toFixed(2)),
      valorPago: 0,
      metodo: data.metodo || 'PIX',
      banco: (data.banco || '').trim(),
      dataEmprestimo: data.dataEmprestimo || now,
      dataVencimento: data.dataVencimento || (now + 30 * 86400000),
      juros,
      multa: Number(data.multa) || 0,
      parcelas: Math.max(1, Number(data.parcelas) || 1),
      observacao: (data.observacao || '').trim(),
      status: 'PENDENTE',
      createdAt: now,
      lastModifiedAt: now
    };
    novo.status = computeStatus(novo);
    db.emprestimos.push(novo);

    addAtividade({
      clienteId,
      tipo: 'EMPRESTIMO',
      descricao: `Novo empréstimo ${codigo} (${novo.metodo})`,
      valor: valorOriginal,
      data: novo.dataEmprestimo
    });

    save();
    return novo;
  }

  function updateEmprestimo(id, patch) {
    const idx = db.emprestimos.findIndex((e) => e.id === Number(id));
    if (idx < 0) return null;
    const emp = { ...db.emprestimos[idx], ...patch, lastModifiedAt: Date.now() };
    emp.status = computeStatus(emp);
    db.emprestimos[idx] = emp;
    save();
    return emp;
  }

  function deleteEmprestimo(id) {
    const eid = Number(id);
    db.emprestimos = db.emprestimos.filter((e) => e.id !== eid);
    db.pagamentos = db.pagamentos.filter((p) => p.emprestimoId !== eid);
    save();
  }

  // ---------- Pagamentos ----------
  function getPagamentos() {
    return [...db.pagamentos].sort((a, b) => b.data - a.data);
  }

  function getPagamentosByEmprestimo(emprestimoId) {
    return db.pagamentos
      .filter((p) => p.emprestimoId === Number(emprestimoId))
      .sort((a, b) => b.data - a.data);
  }

  function getPagamentosByCliente(clienteId) {
    const empIds = new Set(db.emprestimos.filter((e) => e.clienteId === Number(clienteId)).map((e) => e.id));
    return db.pagamentos.filter((p) => empIds.has(p.emprestimoId)).sort((a, b) => b.data - a.data);
  }

  function registrarPagamento({ emprestimoId, valor, metodo, data, observacao, origem = 'PAGAMENTO' }) {
    const emp = db.emprestimos.find((e) => e.id === Number(emprestimoId));
    if (!emp) throw new Error('Empréstimo não encontrado');

    const val = Math.max(0, Number(valor) || 0);
    if (val <= 0) throw new Error('Valor inválido');

    const now = Date.now();
    const dt = data || now;
    const dObj = new Date(dt);
    const hora = `${String(dObj.getHours()).padStart(2, '0')}:${String(dObj.getMinutes()).padStart(2, '0')}`;

    const novoRestante = Math.max(0, Number((emp.valorRestante - val).toFixed(2)));
    const tipo = novoRestante <= 0.009 ? 'TOTAL' : 'PARCIAL';

    const pag = {
      id: nextIdFor('pagamento'),
      emprestimoId: emp.id,
      valor: val,
      metodo: metodo || 'PIX',
      data: dt,
      hora,
      observacao: (observacao || '').trim(),
      tipo,
      origem,
      createdAt: now,
      lastModifiedAt: now
    };
    db.pagamentos.push(pag);

    emp.valorPago = Number(((emp.valorPago || 0) + val).toFixed(2));
    emp.valorRestante = novoRestante;
    emp.status = computeStatus(emp);
    emp.lastModifiedAt = now;

    addAtividade({
      clienteId: emp.clienteId,
      tipo: 'PAGAMENTO',
      descricao: `Pagamento ${tipo.toLowerCase()} (${pag.metodo}) — ${emp.codigo}`,
      valor: val,
      data: dt
    });

    save();
    return { pagamento: pag, emprestimo: emp };
  }

  function deletePagamento(pagamentoId) {
    const pid = Number(pagamentoId);
    const pag = db.pagamentos.find((p) => p.id === pid);
    if (!pag) return;
    db.pagamentos = db.pagamentos.filter((p) => p.id !== pid);
    const emp = db.emprestimos.find((e) => e.id === pag.emprestimoId);
    if (emp) {
      emp.valorPago = Math.max(0, Number(((emp.valorPago || 0) - pag.valor).toFixed(2)));
      const total = emp.valorOriginal * (1 + (emp.juros || 0) / 100);
      emp.valorRestante = Math.max(0, Number((total - emp.valorPago).toFixed(2)));
      emp.status = computeStatus(emp);
      emp.lastModifiedAt = Date.now();
    }
    save();
  }

  // ---------- Atividades / Cobranças ----------
  function getAtividades(limit = 50) {
    return [...db.atividades].sort((a, b) => b.data - a.data).slice(0, limit);
  }

  function getAtividadesByCliente(clienteId) {
    return db.atividades
      .filter((a) => a.clienteId === Number(clienteId))
      .sort((a, b) => b.data - a.data);
  }

  function addAtividade({ clienteId, tipo, descricao, valor = 0, data = Date.now() }) {
    const atv = {
      id: nextIdFor('atividade'),
      clienteId: Number(clienteId),
      tipo: tipo || 'COBRANCA',
      descricao: (descricao || '').trim(),
      valor: Number(valor) || 0,
      data
    };
    db.atividades.push(atv);
    save();
    return atv;
  }

  // ---------- Documentos ----------
  function getDocumentosByCliente(clienteId) {
    return db.documentos
      .filter((d) => d.clienteId === Number(clienteId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function addDocumento({ clienteId, tipo, nome, uri }) {
    const doc = {
      id: nextIdFor('documento'),
      clienteId: Number(clienteId),
      tipo: tipo || 'Outro',
      nome: (nome || 'Documento').trim(),
      uri: uri || '',
      createdAt: Date.now()
    };
    db.documentos.push(doc);
    save();
    return doc;
  }

  function deleteDocumento(id) {
    db.documentos = db.documentos.filter((d) => d.id !== Number(id));
    save();
  }

  // ---------- Notificações ----------
  function getNotificacoes() {
    refreshStatuses();
    const hoje = startOfDay(Date.now());
    const em2Dias = hoje + 2 * 86400000;
    const list = [];

    for (const emp of db.emprestimos) {
      if (emp.status === 'PAGO') continue;
      const cliente = getClienteById(emp.clienteId);
      const nome = cliente ? cliente.nome : `Cliente #${emp.clienteId}`;
      const venc = startOfDay(emp.dataVencimento);
      const diffDias = Math.round((venc - hoje) / 86400000);

      if (diffDias < 0) {
        const id = `atraso-${emp.id}`;
        list.push({
          id,
          tipo: 'ATRASO',
          titulo: `Empréstimo ${emp.codigo} atrasado`,
          mensagem: `${nome} está há ${Math.abs(diffDias)} dia(s) em atraso — Saldo: R$ ${emp.valorRestante.toFixed(2)}`,
          clienteId: emp.clienteId,
          emprestimoId: emp.id,
          data: emp.dataVencimento,
          lida: db.notificacoesLidas.includes(id)
        });
      } else if (venc <= em2Dias) {
        const id = `venc-${emp.id}`;
        const quando = diffDias === 0 ? 'vence HOJE' : diffDias === 1 ? 'vence AMANHÃ' : `vence em ${diffDias} dias`;
        list.push({
          id,
          tipo: 'VENCIMENTO',
          titulo: `Vencimento próximo — ${emp.codigo}`,
          mensagem: `${nome} ${quando} — Saldo: R$ ${emp.valorRestante.toFixed(2)}`,
          clienteId: emp.clienteId,
          emprestimoId: emp.id,
          data: emp.dataVencimento,
          lida: db.notificacoesLidas.includes(id)
        });
      }
    }

    return list.sort((a, b) => a.data - b.data);
  }

  function marcarNotificacaoLida(id) {
    if (!db.notificacoesLidas.includes(id)) {
      db.notificacoesLidas.push(id);
      save();
    }
  }

  function marcarTodasNotificacoesLidas() {
    const todas = getNotificacoes().map((n) => n.id);
    db.notificacoesLidas = Array.from(new Set([...db.notificacoesLidas, ...todas]));
    save();
  }

  // ---------- Backup / Reset / Dados de Exemplo ----------
  function exportRaw() {
    return JSON.stringify(db, null, 2);
  }

  function importRaw(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || !Array.isArray(parsed.clientes) || !Array.isArray(parsed.emprestimos)) {
      throw new Error('Arquivo de backup inválido.');
    }
    db = {
      ...structuredClone(DEFAULT_DB),
      ...parsed,
      session: {
        ...db.session,
        ...(parsed.session || {}),
        isLoggedIn: true
      }
    };
    refreshStatuses();
    save();
  }

  function clearAllData() {
    const keepSession = structuredClone(db.session);
    const keepSettings = structuredClone(db.settings);
    db = structuredClone(DEFAULT_DB);
    db.importedFrom = 'cleared_by_user';
    db.session = keepSession;
    db.settings = keepSettings;
    save();
  }

  function restoreImportedBackup() {
    if (!window.CREDICONTROL_INITIAL_DATA) return false;
    db = structuredClone(window.CREDICONTROL_INITIAL_DATA);
    refreshStatuses();
    save();
    return true;
  }

  function seedSampleData() {
    const hoje = startOfDay(Date.now());
    const d = (offsetDays) => hoje + offsetDays * 86400000;

    const c1 = saveCliente({
      nome: 'João Silva',
      whatsapp: '11998887766',
      endereco: 'Rua das Flores, 120 — São Paulo, SP',
      cpf: '123.456.789-00',
      observacoes: 'Cliente antigo, paga via PIX.'
    });
    const c2 = saveCliente({
      nome: 'Maria Santos',
      whatsapp: '11997776655',
      endereco: 'Av. Paulista, 900 — São Paulo, SP',
      cpf: '234.567.890-11',
      observacoes: 'Prefere contato no período da tarde.'
    });
    const c3 = saveCliente({
      nome: 'Pedro Oliveira',
      whatsapp: '11996665544',
      endereco: 'Rua Vergueiro, 450 — São Paulo, SP',
      cpf: '345.678.901-22',
      observacoes: 'Atrasou última parcela — acompanhar de perto.'
    });
    const c4 = saveCliente({
      nome: 'Ana Costa',
      whatsapp: '11995554433',
      endereco: 'Rua Augusta, 310 — São Paulo, SP',
      cpf: '456.789.012-33',
      observacoes: 'Bom histórico de pagamentos.'
    });

    const e1 = createEmprestimo({
      clienteId: c1.id,
      valorOriginal: 2500,
      juros: 10,
      parcelas: 5,
      metodo: 'PIX',
      banco: 'Nubank',
      dataEmprestimo: d(-25),
      dataVencimento: d(0),
      observacao: 'Reforma da casa'
    });
    registrarPagamento({
      emprestimoId: e1.id,
      valor: 1250,
      metodo: 'PIX',
      data: d(-10),
      observacao: 'Primeira metade'
    });

    createEmprestimo({
      clienteId: c2.id,
      valorOriginal: 1200,
      juros: 10,
      parcelas: 3,
      metodo: 'PIX',
      banco: 'Inter',
      dataEmprestimo: d(-20),
      dataVencimento: d(1),
      observacao: 'Capital de giro'
    });

    const e3 = createEmprestimo({
      clienteId: c3.id,
      valorOriginal: 3500,
      juros: 12,
      parcelas: 6,
      metodo: 'Transferência',
      banco: 'Itaú',
      dataEmprestimo: d(-45),
      dataVencimento: d(-8),
      observacao: 'Compra de equipamento'
    });
    addAtividade({
      clienteId: c3.id,
      tipo: 'COBRANCA',
      descricao: 'Contato via WhatsApp — prometeu pagar sexta-feira',
      valor: 0,
      data: d(-2)
    });

    const e4 = createEmprestimo({
      clienteId: c4.id,
      valorOriginal: 800,
      juros: 10,
      parcelas: 2,
      metodo: 'Espécie',
      banco: '',
      dataEmprestimo: d(-35),
      dataVencimento: d(-5),
      observacao: 'Quitado antecipadamente'
    });
    registrarPagamento({
      emprestimoId: e4.id,
      valor: 880,
      metodo: 'Dinheiro',
      data: d(-6),
      observacao: 'Quitação total'
    });
  }

  return {
    getState: () => db,
    subscribe,
    login,
    logout,
    applyCloudState,
    updateProfile,
    updateSettings,
    getClientes,
    getClienteById,
    findClienteByNome,
    saveCliente,
    deleteCliente,
    getEmprestimos,
    getEmprestimosByCliente,
    getEmprestimoById,
    createEmprestimo,
    updateEmprestimo,
    deleteEmprestimo,
    getPagamentos,
    getPagamentosByEmprestimo,
    getPagamentosByCliente,
    registrarPagamento,
    deletePagamento,
    getAtividades,
    getAtividadesByCliente,
    addAtividade,
    getDocumentosByCliente,
    addDocumento,
    deleteDocumento,
    getNotificacoes,
    marcarNotificacaoLida,
    marcarTodasNotificacoesLidas,
    exportRaw,
    importRaw,
    clearAllData,
    restoreImportedBackup,
    seedSampleData
  };
})();
