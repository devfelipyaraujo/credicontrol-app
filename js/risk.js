/* =========================================================================
 * CrediControl — Algoritmo de Score de Risco (porta do RiskScorer.kt)
 * Faixas: 0-19 BAIXO | 20-49 MEDIO | 50+ ALTO
 * ========================================================================= */

window.CrediRisk = (function () {
  const MILIS_DIA = 86400000;

  function calcular(emprestimos, pagamentos, agora = Date.now()) {
    let score = 0;
    let qtdAtrasos = 0;
    let maxDiasAtraso = 0;
    let totalParcelas = 0;
    let parcelasPagas = 0;

    for (const emp of emprestimos || []) {
      const parcelas = Math.max(1, Number(emp.parcelas) || 1);
      totalParcelas += parcelas;

      if (emp.status === 'PAGO') {
        parcelasPagas += parcelas;
        continue;
      }

      const totalComJuros = (emp.valorOriginal || 0) * (1 + (emp.juros || 0) / 100);
      if (totalComJuros > 0 && emp.valorPago > 0) {
        parcelasPagas += Math.min(parcelas, Math.floor((emp.valorPago / totalComJuros) * parcelas));
      }

      if (emp.dataVencimento < agora) {
        qtdAtrasos++;
        const dias = Math.max(1, Math.floor((agora - emp.dataVencimento) / MILIS_DIA));
        maxDiasAtraso = Math.max(maxDiasAtraso, dias);
        score += 15 + 2 * Math.min(dias, 30);
      } else if (emp.status === 'PARCIAL') {
        score += 5;
      }
    }

    if (qtdAtrasos === 0 && totalParcelas > 0) {
      score = Math.max(0, score - 10);
    }

    const pagosEmDia = (pagamentos || []).filter((p) => p.tipo === 'TOTAL').length;
    if (pagosEmDia >= 3) {
      score = Math.max(0, score - 5);
    }

    score = Math.min(100, Math.max(0, score));
    const risco = score < 20 ? 'BAIXO' : score < 50 ? 'MEDIO' : 'ALTO';
    const label = risco === 'BAIXO' ? 'Baixo Risco' : risco === 'MEDIO' ? 'Médio Risco' : 'Alto Risco';

    return {
      risco,
      label,
      score,
      qtdAtrasos,
      diasAtraso: maxDiasAtraso,
      totalParcelas,
      parcelasPagas
    };
  }

  return { calcular };
})();
