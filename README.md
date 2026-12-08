<div align="center">

# 🌧️🌊 Dashboard para Monitoramento Hidroclimático
### Visualização Georreferenciada de Séries Temporais e Predições

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Leaflet](https://img.shields.io/badge/React--Leaflet-5-199900?style=for-the-badge&logo=leaflet&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-3-0284c7?style=for-the-badge)
![Status](https://img.shields.io/badge/Monografia%20I-Conclu%C3%ADda-22c55e?style=for-the-badge)
![Status M2](https://img.shields.io/badge/Monografia%20II-Em%20Andamento-f59e0b?style=for-the-badge)

*Trabalho de Conclusão de Curso (TCC) — Bacharelado em Ciência da Computação*  
**Universidade Federal de Ouro Preto (UFOP) • ICEB • DECOM**

</div>

---

## 📌 Sobre o Tema

O monitoramento contínuo de variáveis hidroclimáticas — como precipitação acumulada, nível e vazão de rios — é essencial para apoiar a prevenção e a resposta rápida a eventos extremos, como enchentes, enxurradas e secas severas. Apesar de existirem redes públicas de telemetria, a interpretação desses dados no dia a dia ainda esbarra em bases complexas, ausência de ferramentas web abertas integradas e dificuldade de correlacionar a localização das estações com a evolução temporal dos eventos.

Este projeto propõe um **painel web interativo (*dashboard*)** que combina **Web-GIS** (mapa interativo) e **visualização de séries temporais de alta frequência** (leituras a cada 15 minutos) consumidas diretamente da **API HidroWebService** da Agência Nacional de Águas e Saneamento Básico (**ANA**), utilizando a **Bacia Hidrográfica do Rio Doce (MG)** como estudo de caso.

---

## 🎓 Sobre o Projeto da Monografia

O trabalho é dividido em duas etapas principais:

| Etapa | Escopo | Status |
|---|---|---|
| **Monografia I** | Arquitetura modular, ingestão e tratamento de dados telemétricos da ANA, mapa Web-GIS interativo com filtros, painéis de precipitação e fluviometria com interatividade cruzada e validação por testes funcionais | ✅ Concluída |
| **Monografia II** | Backend/pipeline histórico, implementação e treinamento do **Módulo Preditivo** (modelos de séries temporais com intervalos de confiança), integração das projeções aos gráficos e avaliação formal (MAPE, RMSE e desempenho) | 🚧 Em andamento |

---

## 🏗️ Arquitetura do Sistema

A aplicação segue uma arquitetura modular orientada ao fluxo de dados:

```text
API ANA (HidroWebService) + OpenStreetMap
                   │
                   ▼
 ┌───────────────────────────────────────────┐
 │  Módulo de Ingestão e Processamento       │
 │  • Autenticação Bearer Token + Proxy Vite │
 │  • Normalização de estações e fallback    │
 │  • Ordenação temporal e agregações        │
 └─────────────────────┬─────────────────────┘
                       │
          ┌────────────┴────────────┐
          ▼                         ▼ (Monografia II)
 ┌─────────────────────┐   ┌─────────────────────────┐
 │ Visualização (React)│◄──┤ Módulo Preditivo        │
 │ • Mapa (Leaflet)    │   │ • Séries Temporais      │
 │ • Painel Pluvio     │   │ • Intervalo de Confiança│
 │ • Painel Fluvio     │   └─────────────────────────┘
 └─────────────────────┘
```

---

## ✨ Funcionalidades Implementadas

### 🗺️ Mapa Interativo (Web-GIS)
- Carregamento dinâmico de estações telemétricas da ANA (`/EstacoesTelemetricas/HidroInventarioEstacoes/v1`) com enquadramento automático (*bounding box*).
- Filtro por categoria de sensor: **Todos os Sensores**, **Pluviométrica (chuva)** e **Fluviométrica (rio)**.
- *Popup* informativo com nome da estação, código ANA, tipo de monitoramento, corpo hídrico e município.
- **Interatividade cruzada (*cross-filtering*):** clicar em uma estação no mapa atualiza automaticamente os gráficos de precipitação e fluviometria.
- **Contingência (*fallback*):** lista local com estações reais do Vale do Rio Doce caso o serviço externo da ANA apresente instabilidade.

### 🌧️ Painel de Monitoramento de Precipitação
- Consumo em tempo real da rota `/EstacoesTelemetricas/HidroinfoanaSerieTelemetricaAdotada/v1` (janelas de **24h**, **7**, **14** e **30 dias**).
- Cartões **KPI** com total acumulado, pico máximo em leitura, última medição recebida e dados da estação.
- **3 modos de visualização:**
  1. *Leituras em Tempo Real (15 min)* — gráfico de linhas com pontos destacados apenas onde houve chuva e linha de referência de **Alerta de Chuva Moderada (5 mm)**.
  2. *Acumulado por Dia (mm/dia)* — gráfico de barras com a totalização diária.
  3. *Curva Acumulada (mm total)* — gráfico de área progressivo.
- Marcador vertical **"Dia atual"** para referência temporal imediata.

### 🌊 Painel de Monitoramento Fluviométrico
- Acompanhamento da resposta hidrológica do rio em duas métricas:
  - **Nível / Cota do Rio (cm e m)** em gráfico de área.
  - **Vazão Líquida (m³/s)** em gráfico de linhas.
- Cartões KPI com nível atual, faixa de variação no período, vazão e pico máximo, além de aviso amigável quando a estação não possui curva-chave ativa.

---

## 🛠️ Tecnologias Utilizadas

- **Front-end:** React 19, Vite 8, JavaScript (ES Modules)
- **Mapas (Web-GIS):** Leaflet, React-Leaflet e OpenStreetMap
- **Gráficos:** Recharts
- **Dados Oficiais:** API REST HidroWebService — ANA (Rede Hidrometeorológica Nacional)
- **Engenharia de Software:** Git, GitHub Issues, quadro Kanban e Conventional Commits

---

## 📂 Estrutura do Repositório

```text
dashboard-temporal/
├── README.md
└── dashboard-react/
    ├── vite.config.js                      # Proxy /api-ana para a API da ANA (CORS)
    ├── package.json
    └── src/
        ├── App.jsx                         # Mapa interativo e coordenação entre painéis
        ├── App.css
        ├── api_controller/
        │   ├── hidroWebService.js          # Autenticação, ingestão, tratamento e fallback
        │   └── getHidroWebToken.jsx
        └── components/
            ├── PrecipitacaoRecenteChart.jsx # Painel de precipitação (3 modos + KPIs)
            └── FluviometriaRecenteChart.jsx # Painel fluviométrico (cota e vazão)
```

---

## 🚀 Como Executar Localmente

### Pré-requisitos
- **Node.js** (versão 18 ou superior) e **npm**
- Credenciais de acesso à API **HidroWebService (ANA)**

### Passo a passo

```bash
# 1. Clone o repositório
git clone https://github.com/octaviareika/dashboard-temporal.git
cd dashboard-temporal/dashboard-react

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
# Crie um arquivo .env dentro de dashboard-react/ com:
# VITE_ANA_IDENTIFICADOR=seu_identificador_ana
# VITE_ANA_SENHA=sua_senha_ana

# 4. Inicie o servidor de desenvolvimento
npm run dev
```

A aplicação ficará disponível em `http://127.0.0.1:5173`.

> **Nota:** o projeto utiliza o proxy configurado em `vite.config.js` (`/api-ana`) para encaminhar as requisições à API da ANA sem bloqueio de CORS durante o desenvolvimento.

---

## 👩‍🎓 Autoria e Orientação

- **Autora:** Cecília Peret Paulino Ataíde
- **Orientadora:** Prof. Dra. Aline Norberta de Brito (UFOP)
- **Coorientador:** Prof. Dr. Vander Luis de Souza Freitas (UFOP)
- **Instituição:** Universidade Federal de Ouro Preto (UFOP) — Ciência da Computação
