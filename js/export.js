/* =========================================================================
 * CrediControl — Exportação CSV e Backup JSON (porta do CsvExporter.kt)
 * ========================================================================= */

window.CrediExport = (function () {
  function csvEscape(s) {
    const str = String(s ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function formatDate(ts) {
    if (!ts || ts <= 0) return '';
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  function timestampName(prefix, ext) {
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    return `${prefix}_${stamp}.${ext}`;
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportarClientes() {
    const clientes = CrediStorage.getClientes();
    const lines = ['ID,Nome,WhatsApp,CPF,Endereco,Observacoes,Data Cadastro'];
    for (const c of clientes) {
      lines.push([
        c.id,
        csvEscape(c.nome),
        csvEscape(c.whatsapp),
        csvEscape(c.cpf),
        csvEscape(c.endereco),
        csvEscape(c.observacoes),
        formatDate(c.createdAt)
      ].join(','));
    }
    downloadBlob('\uFEFF' + lines.join('\n'), timestampName('credicontrol_clientes', 'csv'), 'text/csv;charset=utf-8');
  }

  function exportarEmprestimos() {
    const emprestimos = CrediStorage.getEmprestimos();
    const lines = ['ID,Codigo,ClienteId,Valor Original,Valor Restante,Valor Pago,Status,Metodo,Banco,Data Emprestimo,Data Vencimento,Juros,Parcelas,Observacao'];
    for (const e of emprestimos) {
      lines.push([
        e.id,
        csvEscape(e.codigo),
        e.clienteId,
        e.valorOriginal,
        e.valorRestante,
        e.valorPago,
        e.status,
        csvEscape(e.metodo),
        csvEscape(e.banco),
        formatDate(e.dataEmprestimo),
        formatDate(e.dataVencimento),
        e.juros,
        e.parcelas,
        csvEscape(e.observacao)
      ].join(','));
    }
    downloadBlob('\uFEFF' + lines.join('\n'), timestampName('credicontrol_emprestimos', 'csv'), 'text/csv;charset=utf-8');
  }

  function exportarPagamentos() {
    const pagamentos = CrediStorage.getPagamentos();
    const lines = ['ID,EmprestimoId,Valor,Metodo,Data,Hora,Tipo,Origem,Observacao'];
    for (const p of pagamentos) {
      lines.push([
        p.id,
        p.emprestimoId,
        p.valor,
        csvEscape(p.metodo),
        formatDate(p.data),
        p.hora,
        p.tipo,
        p.origem,
        csvEscape(p.observacao)
      ].join(','));
    }
    downloadBlob('\uFEFF' + lines.join('\n'), timestampName('credicontrol_pagamentos', 'csv'), 'text/csv;charset=utf-8');
  }

  function exportarRelatorioCompleto() {
    const clientes = CrediStorage.getClientes();
    const emprestimos = CrediStorage.getEmprestimos();
    const pagamentos = CrediStorage.getPagamentos();
    const lines = [];

    lines.push('=== CLIENTES ===');
    lines.push('ID,Nome,WhatsApp,CPF,Endereco');
    for (const c of clientes) {
      lines.push(`${c.id},${csvEscape(c.nome)},${csvEscape(c.whatsapp)},${csvEscape(c.cpf)},${csvEscape(c.endereco)}`);
    }
    lines.push('');
    lines.push('=== EMPRESTIMOS ===');
    lines.push('ID,Codigo,ClienteId,Valor Original,Valor Restante,Status,Metodo,Data Vencimento');
    for (const e of emprestimos) {
      lines.push(`${e.id},${csvEscape(e.codigo)},${e.clienteId},${e.valorOriginal},${e.valorRestante},${e.status},${csvEscape(e.metodo)},${formatDate(e.dataVencimento)}`);
    }
    lines.push('');
    lines.push('=== PAGAMENTOS ===');
    lines.push('ID,EmprestimoId,Valor,Metodo,Data,Tipo');
    for (const p of pagamentos) {
      lines.push(`${p.id},${p.emprestimoId},${p.valor},${csvEscape(p.metodo)},${formatDate(p.data)},${p.tipo}`);
    }

    downloadBlob('\uFEFF' + lines.join('\n'), timestampName('credicontrol_relatorio_completo', 'csv'), 'text/csv;charset=utf-8');
  }

  function exportarBackupJson() {
    downloadBlob(CrediStorage.exportRaw(), timestampName('credicontrol_backup', 'json'), 'application/json;charset=utf-8');
  }

  return {
    exportarClientes,
    exportarEmprestimos,
    exportarPagamentos,
    exportarRelatorioCompleto,
    exportarBackupJson
  };
})();
