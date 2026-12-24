import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(process.cwd(), '..', 'backup_emprestimos_20261224_125710.db');

if (!fs.existsSync(dbPath)) {
  console.error('Arquivo .db não encontrado:', dbPath);
  process.exit(1);
}

const sqlite = new DatabaseSync(dbPath, { readOnly: true });
const users = sqlite.prepare('SELECT * FROM users ORDER BY id').all();
const loans = sqlite.prepare('SELECT * FROM loans ORDER BY id').all();
const payments = sqlite.prepare('SELECT * FROM payments ORDER BY id').all();

function parseTs(str, fallback = Date.now()) {
  if (!str) return fallback;
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0).getTime();
  }
  const t = Date.parse(str);
  return Number.isFinite(t) ? t : fallback;
}

function mapMetodoEmprestimo(tipo) {
  const map = {
    PIX: 'PIX',
    CARTAO_CREDITO: 'Cartão de Crédito',
    CARTAO_DEBITO: 'Cartão de Débito',
    DINHEIRO: 'Espécie',
    ESPECIE: 'Espécie',
    TRANSFERENCIA: 'Transferência'
  };
  return map[tipo] || tipo || 'PIX';
}

function mapMetodoPagamento(m) {
  if (!m) return 'PIX';
  const up = m.toUpperCase();
  if (up === 'DINHEIRO' || up === 'ESPECIE') return 'Dinheiro';
  if (up === 'PIX') return 'PIX';
  return m;
}

function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// 1. Deduplicar clientes por nomeCompleto
const clienteMap = new Map();
const clientes = [];
let nextClienteId = 1;

for (const loan of loans) {
  const key = (loan.nomeCompleto || 'Sem Nome').trim().toLowerCase();
  if (!clienteMap.has(key)) {
    const createdAt = parseTs(loan.createdAt);
    const cli = {
      id: nextClienteId++,
      nome: (loan.nomeCompleto || 'Sem Nome').trim(),
      whatsapp: (loan.whatsapp || '').trim(),
      endereco: '',
      cpf: '',
      observacoes: '',
      createdAt,
      lastModifiedAt: parseTs(loan.updatedAt, createdAt)
    };
    clienteMap.set(key, cli);
    clientes.push(cli);
  } else {
    const existing = clienteMap.get(key);
    if (!existing.whatsapp && loan.whatsapp) {
      existing.whatsapp = loan.whatsapp.trim();
    }
  }
}

// 2. Mapear pagamentos por loanId
const paymentsByLoan = new Map();
for (const p of payments) {
  if (!paymentsByLoan.has(p.loanId)) paymentsByLoan.set(p.loanId, []);
  paymentsByLoan.get(p.loanId).push(p);
}

// 3. Converter empréstimos, pagamentos e atividades
const emprestimos = [];
const pagamentosOut = [];
const atividades = [];
let nextEmpId = 1;
let nextPagId = 1;
let nextAtvId = 1;
const hoje = startOfDay(Date.now());

for (const loan of loans) {
  const cli = clienteMap.get((loan.nomeCompleto || 'Sem Nome').trim().toLowerCase());
  const loanPayments = paymentsByLoan.get(loan.id) || [];
  const totalPago = Number(loanPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2));
  const saldoDevedor = Number((loan.saldoDevedor ?? 0).toFixed(2));
  const dataEmp = parseTs(loan.dataEmprestimo, parseTs(loan.createdAt));
  const dataVenc = parseTs(loan.dataParaReceber, dataEmp + 30 * 86400000);
  const createdAt = parseTs(loan.createdAt, dataEmp);
  const updatedAt = parseTs(loan.updatedAt, createdAt);

  let status = 'PENDENTE';
  if (loan.recebido === 1 || loan.status === 'RECEBIDO' || saldoDevedor <= 0.009) {
    status = 'PAGO';
  } else if (startOfDay(dataVenc) < hoje) {
    status = 'ATRASADO';
  } else if (totalPago > 0) {
    status = 'PARCIAL';
  }

  const bancoParts = [loan.bancoTransacao, loan.bancoRecebedor].filter(Boolean);
  const banco = bancoParts.length === 2
    ? `${bancoParts[0]} → ${bancoParts[1]}`
    : (bancoParts[0] || '');

  const empId = nextEmpId++;
  const codigo = loan.hashId || `SOE-${String(empId).padStart(4, '0')}`;

  emprestimos.push({
    id: empId,
    clienteId: cli.id,
    codigo,
    valorOriginal: Number(loan.valor) || 0,
    valorRestante: status === 'PAGO' ? 0 : saldoDevedor,
    valorPago: totalPago,
    metodo: mapMetodoEmprestimo(loan.tipoEmprestimo),
    banco,
    dataEmprestimo: dataEmp,
    dataVencimento: dataVenc,
    juros: 0,
    multa: 0,
    parcelas: Math.max(1, Number(loan.numeroParcelas) || 1),
    observacao: (loan.observacoes || '').trim(),
    status,
    createdAt,
    lastModifiedAt: updatedAt
  });

  atividades.push({
    id: nextAtvId++,
    clienteId: cli.id,
    tipo: 'EMPRESTIMO',
    descricao: `Empréstimo ${codigo} (${mapMetodoEmprestimo(loan.tipoEmprestimo)})`,
    valor: Number(loan.valor) || 0,
    data: dataEmp
  });

  let acumulado = 0;
  for (const p of loanPayments) {
    const pTs = parseTs(p.paidAt, updatedAt);
    const dObj = new Date(pTs);
    const hora = `${String(dObj.getHours()).padStart(2, '0')}:${String(dObj.getMinutes()).padStart(2, '0')}`;
    const amt = Number(p.amount) || 0;
    acumulado += amt;
    const isTotal = status === 'PAGO' && acumulado >= totalPago - 0.01 && p === loanPayments[loanPayments.length - 1];
    const metodoPag = mapMetodoPagamento(p.method);

    pagamentosOut.push({
      id: nextPagId++,
      emprestimoId: empId,
      valor: amt,
      metodo: metodoPag,
      data: pTs,
      hora,
      observacao: '',
      tipo: isTotal ? 'TOTAL' : 'PARCIAL',
      origem: 'PAGAMENTO',
      createdAt: pTs,
      lastModifiedAt: pTs
    });

    atividades.push({
      id: nextAtvId++,
      clienteId: cli.id,
      tipo: 'PAGAMENTO',
      descricao: `Pagamento ${isTotal ? 'total' : 'parcial'} (${metodoPag}) — ${codigo}`,
      valor: amt,
      data: pTs
    });
  }
}

const mainUser = users[0];
const payload = {
  version: 1,
  importedFrom: path.basename(dbPath),
  importedAt: new Date().toISOString(),
  session: {
    isLoggedIn: true,
    user: {
      name: mainUser?.username ? mainUser.username.charAt(0).toUpperCase() + mainUser.username.slice(1) : 'Felipy',
      email: 'felipy@credicontrol.app',
      phone: '',
      pin: ''
    }
  },
  settings: {
    jurosPadrao: 0,
    multaPadrao: 2,
    jurosDiario: 0.33,
    moeda: 'BRL',
    tema: 'dark',
    notificacoesAtivas: true
  },
  nextId: {
    cliente: nextClienteId,
    emprestimo: nextEmpId,
    pagamento: nextPagId,
    atividade: nextAtvId,
    documento: 1
  },
  clientes,
  emprestimos,
  pagamentos: pagamentosOut,
  atividades,
  documentos: [],
  notificacoesLidas: []
};

const outJsPath = path.resolve(process.cwd(), 'js', 'initial-data.js');
const outJsonPath = path.resolve(process.cwd(), 'backup-importado.json');

fs.writeFileSync(
  outJsPath,
  `/* Gerado automaticamente a partir de ${path.basename(dbPath)} */\nwindow.CREDICONTROL_INITIAL_DATA = ${JSON.stringify(payload, null, 2)};\n`,
  'utf8'
);
fs.writeFileSync(outJsonPath, JSON.stringify(payload, null, 2), 'utf8');

console.log(`Importação concluída!`);
console.log(`- Clientes: ${clientes.length}`);
console.log(`- Empréstimos: ${emprestimos.length}`);
console.log(`- Pagamentos: ${pagamentosOut.length}`);
console.log(`- Atividades: ${atividades.length}`);
console.log(`- Gerados: js/initial-data.js e backup-importado.json`);
