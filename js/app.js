/* =========================================================================
 * CrediControl — Router SPA, BottomNav, Global FAB & Bootstrap
 * ========================================================================= */

window.CrediApp = (function () {
  const { icon, fmtMoney, escapeHtml, showModal, closeModal, toast } = window.CrediUI;

  const MAIN_TABS = new Set(['dashboard', 'home', 'clients', 'cobrancas', 'settings']);
  const FAB_TABS = new Set(['dashboard', 'home', 'clients']);

  let historyStack = [];
  let current = { route: 'login', params: {} };

  function applyTheme() {
    const tema = CrediStorage.getState().settings?.tema || 'dark';
    document.body.classList.toggle('theme-light', tema === 'light');
  }

  function updateNavBadges() {
    const badge = document.getElementById('nav-badge-cob');
    if (!badge) return;
    const atrasados = CrediStorage.getEmprestimos().filter((e) => e.status === 'ATRASADO').length;
    if (atrasados > 0) {
      badge.textContent = atrasados > 99 ? '99+' : String(atrasados);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function closeFab() {
    const wrap = document.getElementById('global-fab-wrap');
    if (wrap) wrap.classList.remove('open');
  }

  function openPagamentoSelector() {
    const ativos = CrediStorage.getEmprestimos().filter((e) => e.status !== 'PAGO');
    if (ativos.length === 0) {
      toast('Não há empréstimos em aberto para registrar pagamento.');
      return;
    }
    showModal({
      title: 'Selecionar Empréstimo',
      bodyHtml: `
        <div class="list-stack" style="gap:8px;">
          ${ativos.map((e) => {
            const cli = CrediStorage.getClienteById(e.clienteId);
            return `
              <button class="card card-clickable flex-between" data-pick-emp="${e.id}" style="width:100%;text-align:left;color:var(--text-primary);font-family:inherit;">
                <div>
                  <div style="font-weight:600;">${escapeHtml(cli?.nome || 'Cliente')}</div>
                  <div class="text-muted" style="font-size:11.5px;">${escapeHtml(e.codigo)}</div>
                </div>
                <strong class="text-blue">${fmtMoney(e.valorRestante)}</strong>
              </button>
            `;
          }).join('')}
        </div>
      `,
      actionsHtml: `<button class="btn btn-outline btn-sm" id="modal-close-pick">Fechar</button>`,
      onMount: (sheet) => {
        sheet.querySelector('#modal-close-pick').onclick = closeModal;
        sheet.querySelectorAll('[data-pick-emp]').forEach((btn) => {
          btn.onclick = () => {
            closeModal();
            navigate('registrar_pagamento', { emprestimoId: Number(btn.dataset.pickEmp) });
          };
        });
      }
    });
  }

  function render() {
    closeFab();
    applyTheme();
    updateNavBadges();

    const root = document.getElementById('screen-root');
    const bottomNav = document.getElementById('bottom-nav');
    const fabWrap = document.getElementById('global-fab-wrap');

    const isMain = MAIN_TABS.has(current.route);
    bottomNav.classList.toggle('hidden', !isMain);
    root.classList.toggle('no-nav', !isMain);
    fabWrap.classList.toggle('hidden', !FAB_TABS.has(current.route));

    bottomNav.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.route === current.route);
    });

    root.scrollTop = 0;

    switch (current.route) {
      case 'login':
        CrediScreensMain.renderLogin(root);
        break;
      case 'dashboard':
        CrediScreensMain.renderDashboard(root);
        break;
      case 'home':
        CrediScreensMain.renderHome(root);
        break;
      case 'clients':
        CrediScreensMain.renderClients(root);
        break;
      case 'cobrancas':
        CrediScreensMain.renderCobrancas(root);
        break;
      case 'cliente_detail':
        CrediScreensDetail.renderClienteDetail(root, current.params);
        break;
      case 'editar_cliente':
        CrediScreensDetail.renderEditarCliente(root, current.params);
        break;
      case 'emprestimo_detail':
        CrediScreensDetail.renderEmprestimoDetail(root, current.params);
        break;
      case 'novo_emprestimo':
        CrediScreensDetail.renderNovoEmprestimo(root, current.params);
        break;
      case 'registrar_pagamento':
        CrediScreensDetail.renderRegistrarPagamento(root, current.params);
        break;
      case 'registrar_cobranca':
        CrediScreensDetail.renderRegistrarCobranca(root, current.params);
        break;
      case 'fluxo_caixa':
        CrediScreensExtra.renderFluxoCaixa(root);
        break;
      case 'relatorios':
        CrediScreensExtra.renderRelatorios(root);
        break;
      case 'notificacoes':
        CrediScreensExtra.renderNotificacoes(root);
        break;
      case 'settings':
        CrediScreensExtra.renderSettings(root);
        break;
      default:
        CrediScreensMain.renderDashboard(root);
    }
  }

  function navigate(route, params = {}, replace = false) {
    if (!replace && current.route !== route) {
      historyStack.push(current);
      if (historyStack.length > 30) historyStack.shift();
    } else if (replace) {
      historyStack = [];
    }
    current = { route, params };
    render();
  }

  function goBack() {
    if (historyStack.length > 0) {
      current = historyStack.pop();
      render();
    } else {
      navigate('dashboard', {}, true);
    }
  }

  function initStaticIcons() {
    document.querySelectorAll('.nav-ico').forEach((el) => {
      el.innerHTML = icon(el.dataset.icon);
    });
    const setIco = (id, name) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = icon(name);
    };
    setIco('fab-ico-emp', 'plus');
    setIco('fab-ico-cli', 'userPlus');
    setIco('fab-ico-pag', 'money');
    setIco('fab-ico-cob', 'cobrancas');
  }

  function bindChrome() {
    document.querySelectorAll('#bottom-nav .nav-item').forEach((btn) => {
      btn.onclick = () => navigate(btn.dataset.route, {}, true);
    });

    const fabWrap = document.getElementById('global-fab-wrap');
    document.getElementById('fab-toggle').onclick = () => fabWrap.classList.toggle('open');
    document.getElementById('fab-backdrop').onclick = closeFab;

    document.querySelectorAll('.fab-item').forEach((btn) => {
      btn.onclick = () => {
        const action = btn.dataset.fab;
        closeFab();
        if (action === 'novo_emprestimo') navigate('novo_emprestimo');
        else if (action === 'novo_cliente') navigate('editar_cliente', { clienteId: -1 });
        else if (action === 'registrar_pagamento') openPagamentoSelector();
        else if (action === 'registrar_cobranca') navigate('registrar_cobranca');
      };
    });
  }

  function init() {
    initStaticIcons();
    bindChrome();
    applyTheme();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    if (window.CrediCloud) {
      CrediCloud.init();
      CrediCloud.subscribe(() => {
        if (current.route === 'dashboard' || current.route === 'settings') {
          render();
        }
      });
    }

    const isLoggedIn = CrediStorage.getState().session.isLoggedIn;
    current = { route: isLoggedIn ? 'dashboard' : 'login', params: {} };
    render();
  }

  function onAuthLoggedIn() {
    if (current.route === 'login') {
      navigate('dashboard', {}, true);
    } else {
      render();
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    navigate,
    goBack,
    applyTheme,
    openPagamentoSelector,
    rerender: render,
    onAuthLoggedIn
  };
})();
