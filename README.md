# Calendário

Aplicação web minimalista em português (PT-PT) para organizar eventos anuais — **Jogos**, **Reuniões** e **Torneios** — e acompanhar rendimentos, despesas e pagamentos em euros (€), com integração opcional no **Google Calendar**.

---

## Funcionalidades Principais

- **Calendário Anual e Vista Mensal**:
  - No computador, permite alternar entre a **Vista Anual (12 meses)** e a **Vista Mensal** detalhada, com *tooltips* informativos por dia e painel lateral de detalhe (`DayDetailDrawer`).
  - No telemóvel, apresenta diretamente a **vista mensal do mês atual** em primeiro plano para consulta rápida.
- **Eventos de Um ou Vários Dias**:
  - Registo no formato **`dd/mm/aaaa`** com **Data de início** e **Data de fim (opcional)** para torneios ou eventos que decorram durante vários dias, destacando todo o intervalo no calendário sem duplicar os totais financeiros.
- **Distinção por Tipologia e Cores**:
  - **Jogo**: `#960905`
  - **Reunião**: `#C026D3` *(sem valor monetário nem estado de pagamento associado)*
  - **Torneio**: `#0284C7`
- **Controlo Financeiro em Euros (€)**:
  - Campo **Valor (€)** opcional no registo (suporta receitas e despesas com valor negativo).
  - Indicadores anuais (*Total Anual*, *Total Recebido*, *Valor Pendente*, *Atividade no Ano*).
  - Lista de eventos filtrável por pesquisa, mês, tipo e estado, com alternância rápida entre **Pago** e **Pendente**.
  - Vista de **Resumo Financeiro** com evolução mensal, repartição por tipologia e mapa mensal de faturação.
- **Integração com Google Calendar**:
  - Autenticação OAuth com escopo `https://www.googleapis.com/auth/calendar.events`.
  - Atualização automática em segundo plano a partir do Google Calendar ao ligar a conta, ao mudar de ano, ao focar a janela e a cada 60 segundos.
  - Confirmação explícita em modal antes de criar, atualizar ou apagar eventos no Google Calendar.
- **Exportação e Cópia de Segurança**:
  - Exportação para **CSV** (compatível com Excel, separador `;`, datas em `dd/mm/aaaa`) e **JSON** completo.
  - Importação de cópias de segurança **JSON** com opção de **Combinar** ou **Substituir**.

---

## Tecnologias Utilizadas

- **React 19** + **TypeScript**
- **Vite**
- **Tailwind CSS v4**
- **Lucide React** (ícones)
- **Firebase Auth** (OAuth Google para acesso à Google Calendar API)

---

## Estrutura do Projeto

```text
├── index.html
├── metadata.json
├── package.json
├── firebase-applet-config.json
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── data/
    │   └── seedEvents.ts          # Eventos iniciais de exemplo
    ├── types/
    │   └── calendar.ts            # Tipos TypeScript (CalendarEvent, EventType, etc.)
    ├── utils/
    │   ├── eventTypeTheme.ts      # Cores e estilos por tipo de evento
    │   ├── formatters.ts          # Formatação PT-PT (€ e dd/mm/aaaa), intervalos e CSV/JSON
    │   ├── googleAuth.ts          # Autenticação Google OAuth e token em memória
    │   └── googleCalendarApi.ts   # Comunicação REST com a Google Calendar API v3
    └── components/
        ├── AnnualCalendar.tsx     # Vista anual (12 meses) e vista mensal responsiva
        ├── DayDetailDrawer.tsx    # Painel lateral com os eventos de um dia
        ├── EventFormModal.tsx     # Formulário de criação/edição de eventos
        ├── EventsTable.tsx        # Histórico filtrável e ações rápidas
        ├── FinancialSummary.tsx   # Gráficos e mapa mensal de faturação
        ├── GoogleCalendarModal.tsx# Gestão da conta e sincronização Google Calendar
        ├── GoogleConfirmModal.tsx # Confirmação explícita de alterações no Google Calendar
        ├── ImportModal.tsx        # Confirmação de importação JSON
        └── KpiSummary.tsx         # Cartões de resumo anual
```

---

## Como Executar Localmente

### Pré-requisitos

- **Node.js** (v20 ou superior)
- **npm**

### Instalação e Execução

1. Instalar dependências:
   ```bash
   npm install
   ```

2. Iniciar o servidor de desenvolvimento (porta `3000`):
   ```bash
   npm run dev
   ```

3. Verificar tipos TypeScript:
   ```bash
   npm run lint
   ```

4. Gerar *build* de produção:
   ```bash
   npm run build
   ```

---

## Armazenamento e Privacidade

- **Dados locais**: Os eventos e os identificadores de eventos removidos do Google são guardados no `localStorage` do navegador (`calendario_eventos_v1` e `calendario_dismissed_google_v1`).
- **Sessão Google**: O token de acesso OAuth do Google Calendar é mantido **exclusivamente em memória** durante a sessão ativa e nunca é gravado em `localStorage` ou `sessionStorage`.
