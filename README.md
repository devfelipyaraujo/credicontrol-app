# CrediControl — Controle Financeiro e Empréstimos

Aplicativo **Web + PWA + Capacitor (Android)** para gestão de clientes, empréstimos, pagamentos, cobranças, fluxo de caixa, relatórios CSV e análise de risco.

## Funcionalidades
- **Dashboard:** saldo em aberto, total emprestado, recebido, lucro previsto, gráfico de recebimentos (7/30/90 dias), distribuição por status, risco agregado e Top 5 maiores devedores.
- **Centro Operacional (Início):** recebe hoje, semana, atrasadas, total em aberto, próximos vencimentos e linha do tempo de atividades.
- **Clientes:** busca, filtros (Todos, Devedores, Atrasados, Em dia), 5 critérios de ordenação, ficha completa com **5 abas** (Empréstimos, Parcelas, Histórico, Documentos, Observações) e **Score de Risco (0–100)**.
- **Empréstimos & Pagamentos:** criação rápida com autocomplete de cliente, cálculo de juros/parcelas, registro de pagamentos parciais/totais (PIX/Dinheiro), estorno e saldo devedor atualizado.
- **Cobranças:** agrupamento por atrasados, vencem hoje, amanhã e alto risco, com atalhos diretos para WhatsApp, ligação e registro de contato.
- **Fluxo de Caixa, Relatórios CSV e Notificações:** entradas/saídas por período, exportação CSV, backup/restauração JSON e central de alertas.
- **Offline-first:** 100% local via `localStorage` + Service Worker PWA.

## Como executar localmente
```bash
npm run dev
```
Acesse `http://localhost:4173`.

## Como gerar o APK Android (Capacitor)
```bash
npm install
npm run cap:add
npm run cap:sync
npm run cap:open
```

## Importar backup SQLite local (opcional)
Dados pessoais e backups locais ficam no `.gitignore` para não expor informações sensíveis no repositório. Para importar um `.db` localmente:
```bash
node scripts/import-sqlite-backup.mjs ../seu_backup.db
```
