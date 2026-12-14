import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  buscarSerieFluviometria,
  ESTACOES_VALE_RIO_DOCE
} from '../api_controller/hidroWebService';

const PERIODOS = [
  { valor: 'HORA_24', label: 'Últimas 24h' },
  { valor: 'DIAS_7', label: 'Últimos 7 dias' },
  { valor: 'DIAS_14', label: 'Últimos 14 dias' },
  { valor: 'DIAS_30', label: 'Últimos 30 dias (Máx)' },
];

const MODOS_METRICA = [
  { id: 'nivel', label: 'Nível / Cota do Rio (cm)' },
  { id: 'vazao', label: 'Vazão do Rio (m³/s)' },
];

// Etiqueta vermelha do marcador "Dia atual" (estilo badge idêntico ao de chuva)
const LabelDiaAtual = ({ viewBox }) => {
  if (!viewBox) return null;
  const { x, y } = viewBox;
  const largura = 70;
  const altura = 20;
  return (
    <g>
      <rect x={x - largura / 2} y={y - altura - 2} width={largura} height={altura} rx={5} fill="#ef4444" />
      <text x={x} y={y - altura / 2 - 2} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize={11} fontWeight={700}>
        Dia atual
      </text>
    </g>
  );
};

// Tooltip customizado
const CustomTooltip = ({ active, payload, label, modo }) => {
  if (active && payload && payload.length) {
    const dataItem = payload[0].payload;
    const valor = payload[0].value;

    return (
      <div style={{
        backgroundColor: '#ffffff',
        border: '1px solid #cbd5e1',
        padding: '12px 16px',
        borderRadius: '10px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
        fontSize: '13px',
        minWidth: '220px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
          <span style={{ fontWeight: '700', color: '#1e293b' }}>
            {dataItem.dataFormatada || label}
          </span>
          <span style={{
            fontSize: '11px',
            padding: '2px 8px',
            borderRadius: '9999px',
            backgroundColor: modo === 'nivel' ? '#dbeafe' : '#ccfbf1',
            color: modo === 'nivel' ? '#1d4ed8' : '#0f766e',
            fontWeight: '600'
          }}>
            {modo === 'nivel' ? 'Fluviometria (Cota)' : 'Descarga Líquida (Vazão)'}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#64748b' }}>
              {modo === 'nivel' ? 'Nível do Rio:' : 'Vazão Estimada:'}
            </span>
            <strong style={{ color: modo === 'nivel' ? '#0284c7' : '#0d9488', fontSize: '15px' }}>
              {valor !== null && valor !== undefined ? `${valor.toFixed(1)} ${modo === 'nivel' ? 'cm' : 'm³/s'}` : 'Não informado'}
            </strong>
          </div>

          {modo === 'nivel' && dataItem.vazao !== null && dataItem.vazao !== undefined && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748b' }}>
              <span>Vazão correspondente:</span>
              <span style={{ fontWeight: '600', color: '#334155' }}>
                {dataItem.vazao.toFixed(1)} m³/s
              </span>
            </div>
          )}

          {modo === 'vazao' && dataItem.nivel !== null && dataItem.nivel !== undefined && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748b' }}>
              <span>Cota / Nível:</span>
              <span style={{ fontWeight: '600', color: '#334155' }}>
                {dataItem.nivel.toFixed(1)} cm
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }
  return null;
};

export default function FluviometriaRecenteChart({ codigoEstacaoInicial = '56850000', estacaoSelecionada = null }) {
  const [codigoEstacao, setCodigoEstacao] = useState(
    estacaoSelecionada?.codigo ? String(estacaoSelecionada.codigo) : codigoEstacaoInicial
  );

  // Sincroniza com a estação clicada no mapa (sem bloquear o <select> interno)
  const [estacaoAnterior, setEstacaoAnterior] = useState(estacaoSelecionada);
  if (estacaoSelecionada !== estacaoAnterior) {
    setEstacaoAnterior(estacaoSelecionada);
    if (estacaoSelecionada?.codigo) {
      setCodigoEstacao(String(estacaoSelecionada.codigo));
    }
  }
  const [periodo, setPeriodo] = useState('DIAS_7');
  const [modoMetrica, setModoMetrica] = useState('nivel'); // 'nivel' ou 'vazao'
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [dadosFluvio, setDadosFluvio] = useState({
    medicoes: [],
    estatisticas: {
      nivelAtual: null,
      nivelMin: null,
      nivelMax: null,
      vazaoAtual: null,
      vazaoMin: null,
      vazaoMax: null,
      ultimaLeitura: null,
      totalLeituras: 0,
      temDadosNivel: false,
      temDadosVazao: false,
    }
  });

  const estacaoInfo = useMemo(() => {
    const daLista = ESTACOES_VALE_RIO_DOCE.find(e => String(e.codigo) === String(codigoEstacao));
    if (daLista) return daLista;
    if (estacaoSelecionada && String(estacaoSelecionada.codigo) === String(codigoEstacao)) return estacaoSelecionada;
    return {
      nome: `Estação Telemétrica ANA ${codigoEstacao}`,
      municipio: 'Bacia Hidrográfica',
      rio: 'Rede Hidrometeorológica Nacional',
      uf: 'MG'
    };
  }, [codigoEstacao, estacaoSelecionada]);

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const res = await buscarSerieFluviometria({
        codigoEstacao,
        range: periodo
      });

      if (res.sucesso) {
        setDadosFluvio(res);
        // Se a estação não tiver dados do modo selecionado, mas tiver do outro, ajusta automaticamente
        if (modoMetrica === 'nivel' && !res.estatisticas.temDadosNivel && res.estatisticas.temDadosVazao) {
          setModoMetrica('vazao');
        } else if (modoMetrica === 'vazao' && !res.estatisticas.temDadosVazao && res.estatisticas.temDadosNivel) {
          setModoMetrica('nivel');
        }
      } else {
        setErro(res.erro || 'Não foi possível carregar os dados fluviométricos desta estação.');
      }
    } catch (err) {
      setErro(err.message || 'Erro inesperado ao consultar o HidroWebService.');
    } finally {
      setCarregando(false);
    }
  }, [codigoEstacao, periodo, modoMetrica]);

  useEffect(() => {
    let ativo = true;

    async function executarBusca() {
      setCarregando(true);
      setErro(null);
      try {
        const res = await buscarSerieFluviometria({
          codigoEstacao,
          range: periodo
        });
        if (ativo) {
          if (res.sucesso) {
            setDadosFluvio(res);
            if (modoMetrica === 'nivel' && !res.estatisticas.temDadosNivel && res.estatisticas.temDadosVazao) {
              setModoMetrica('vazao');
            } else if (modoMetrica === 'vazao' && !res.estatisticas.temDadosVazao && res.estatisticas.temDadosNivel) {
              setModoMetrica('nivel');
            }
          } else {
            setErro(res.erro || 'Não foi possível carregar os dados fluviométricos desta estação.');
          }
        }
      } catch (err) {
        if (ativo) {
          setErro(err.message || 'Erro inesperado ao consultar o HidroWebService.');
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    executarBusca();

    return () => {
      ativo = false;
    };
  }, [codigoEstacao, periodo]);

  const { estatisticas, medicoes } = dadosFluvio;

  // Marcador "Dia atual": rótulo dd/mm de hoje e primeira leitura do dia no eixo X
  const diaAtualLabel = useMemo(() => {
    const hoje = new Date();
    return `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const xDiaAtual = useMemo(() => {
    const primeira = medicoes.find(m => m.dataFormatada?.startsWith(diaAtualLabel));
    return primeira ? primeira.dataFormatada : null;
  }, [medicoes, diaAtualLabel]);

  // Formatação da última leitura para o badge
  const ultimaLeituraTexto = useMemo(() => {
    if (!estatisticas.ultimaLeitura) return 'Aguardando sincronização';
    const ult = estatisticas.ultimaLeitura;
    if (modoMetrica === 'nivel') {
      return ult.nivel !== null ? `${ult.dataFormatada} (${ult.nivel.toFixed(1)} cm)` : `${ult.dataFormatada} (Sem dado de cota)`;
    } else {
      return ult.vazao !== null ? `${ult.dataFormatada} (${ult.vazao.toFixed(1)} m³/s)` : `${ult.dataFormatada} (Sem dado de vazão)`;
    }
  }, [estatisticas.ultimaLeitura, modoMetrica]);

  // Checagem se há dados no modo ativo
  const temDadosModoAtivo = modoMetrica === 'nivel' ? estatisticas.temDadosNivel : estatisticas.temDadosVazao;

  return (
    <div className="fluviometria-chart-card" style={{
      background: '#ffffff',
      borderRadius: '16px',
      padding: '22px 24px',
      boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05), 0 2px 6px -1px rgba(0, 0, 0, 0.03)',
      border: '1px solid #e2e8f0',
      marginTop: '20px',
      width: '100%',
      boxSizing: 'border-box',
    }}>
      {/* Cabeçalho */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: '16px',
        marginBottom: '20px',
        borderBottom: '1px solid #f1f5f9',
        paddingBottom: '16px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: '#e0f2fe',
              color: '#0284c7',
              fontSize: '18px'
            }}>
              🌊
            </span>
            <h3 style={{
              margin: 0,
              fontSize: '19px',
              fontWeight: '700',
              color: '#0f172a',
              letterSpacing: '-0.3px'
            }}>
              Monitoramento Fluviométrico (ANA) — Nível e Volume do Rio
            </h3>
            <span style={{
              backgroundColor: '#dcfce7',
              color: '#15803d',
              padding: '3px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#22c55e' }}></span>
              Telemetria Ativa
            </span>
          </div>
          <p className="chart-subtitle" style={{ margin: '4px 0 0 42px', fontSize: '13px', color: '#64748b' }}>
            Série telemétrica adotada (cota/nível e vazão em tempo real) via <code>GET /HidroinfoanaSerieTelemetricaAdotada/v1</code>
          </p>
        </div>

        {/* Controles de Estação e Período */}
        <div className="chart-controls" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div className="chart-select-wrap">
            <select
              id="select-estacao-fluviometria"
              className="chart-select"
              value={codigoEstacao}
              onChange={(e) => setCodigoEstacao(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                backgroundColor: '#ffffff',
                color: '#1e293b',
                fontWeight: '500',
                outline: 'none',
                cursor: 'pointer',
                maxWidth: '100%'
              }}
            >
              {/* Estação clicada no mapa que não está na lista fixa */}
              {!ESTACOES_VALE_RIO_DOCE.some(e => String(e.codigo) === String(codigoEstacao)) && (
                <option value={codigoEstacao}>
                  {estacaoInfo.nome} ({codigoEstacao}){estacaoInfo.municipio ? ` - ${estacaoInfo.municipio}` : ''}
                </option>
              )}
              {ESTACOES_VALE_RIO_DOCE.map((est) => (
                <option key={est.codigo} value={est.codigo}>
                  {est.nome} ({est.codigo}) - {est.municipio}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro de Range */}
          <div className="chart-period-group" style={{ display: 'flex', flexWrap: 'wrap', background: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
            {PERIODOS.map((p) => (
              <button
                key={p.valor}
                id={`btn-fluvio-periodo-${p.valor}`}
                type="button"
                onClick={() => setPeriodo(p.valor)}
                style={{
                  border: 'none',
                  background: periodo === p.valor ? '#ffffff' : 'transparent',
                  color: periodo === p.valor ? '#0284c7' : '#64748b',
                  fontWeight: periodo === p.valor ? '700' : '500',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  boxShadow: periodo === p.valor ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Botão de Atualizar */}
          <button
            type="button"
            id="btn-recarregar-fluviometria"
            className="chart-refresh-btn"
            onClick={carregarDados}
            disabled={carregando}
            title="Atualizar dados fluviométricos"
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#f8fafc',
              color: '#334155',
              fontSize: '13px',
              fontWeight: '600',
              cursor: carregando ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {carregando ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </div>

      {/* Cards de Métricas / KPIs Fluviométricos */}
      <div className="chart-kpi-grid" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
        gap: '12px',
        marginBottom: '20px'
      }}>
        {/* Card 1: Nível Atual do Rio */}
        <div style={{
          backgroundColor: '#f0f9ff',
          border: '1px solid #bae6fd',
          borderRadius: '12px',
          padding: '14px 18px',
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Nível / Cota Atual
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#0c4a6e', marginTop: '4px' }}>
            {estatisticas.nivelAtual !== null ? (
              <>
                {estatisticas.nivelAtual.toFixed(1)} <span style={{ fontSize: '15px', fontWeight: '500' }}>cm</span>
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#0284c7', marginLeft: '6px' }}>
                  ({(estatisticas.nivelAtual / 100).toFixed(2)} m)
                </span>
              </>
            ) : (
              <span style={{ fontSize: '16px', color: '#64748b' }}>Sem medição</span>
            )}
          </div>
          <div style={{ fontSize: '11px', color: '#0284c7', marginTop: '4px' }}>
            {estatisticas.nivelMin !== null && estatisticas.nivelMax !== null
              ? `Variação: ${estatisticas.nivelMin.toFixed(0)} cm a ${estatisticas.nivelMax.toFixed(0)} cm`
              : 'Faixa de cota no período'}
          </div>
        </div>

        {/* Card 2: Vazão Atual */}
        <div style={{
          backgroundColor: '#f0fdfa',
          border: '1px solid #99f6e4',
          borderRadius: '12px',
          padding: '14px 18px',
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#0f766e', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Vazão do Rio (Descarga)
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#134e4a', marginTop: '4px' }}>
            {estatisticas.vazaoAtual !== null ? (
              <>
                {estatisticas.vazaoAtual.toFixed(1)} <span style={{ fontSize: '15px', fontWeight: '500' }}>m³/s</span>
              </>
            ) : (
              <span style={{ fontSize: '16px', color: '#64748b' }}>Sem curva vazão</span>
            )}
          </div>
          <div style={{ fontSize: '11px', color: '#0d9488', marginTop: '4px' }}>
            {estatisticas.vazaoMax !== null ? `Pico: ${estatisticas.vazaoMax.toFixed(1)} m³/s` : 'Volume estimado em trânsito'}
          </div>
        </div>

        {/* Card 3: Última Medição */}
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '14px 18px',
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Última Leitura do Rio
          </div>
          <div style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', marginTop: '8px', wordBreak: 'break-word' }}>
            {ultimaLeituraTexto}
          </div>
          <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '6px', fontWeight: '600' }}>
            ● Sensor em telemetria contínua
          </div>
        </div>

        {/* Card 4: Detalhes da Estação */}
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '14px 18px',
        }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Estação e Corpo Hídrico
          </div>
          <div style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', marginTop: '6px' }}>
            {estacaoInfo.nome}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
            {estacaoInfo.rio} • {estacaoInfo.municipio} - {estacaoInfo.uf}
          </div>
        </div>
      </div>

      {/* Barra de Seleção de Modo (Cota vs Vazão) */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '16px'
      }}>
        <div className="chart-modes-group" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {MODOS_METRICA.map(m => (
            <button
              key={m.id}
              id={`modo-fluvio-${m.id}`}
              type="button"
              onClick={() => setModoMetrica(m.id)}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: modoMetrica === m.id ? (m.id === 'nivel' ? '#0284c7' : '#0d9488') : '#e2e8f0',
                backgroundColor: modoMetrica === m.id ? (m.id === 'nivel' ? '#e0f2fe' : '#ccfbf1') : '#ffffff',
                color: modoMetrica === m.id ? (m.id === 'nivel' ? '#0369a1' : '#0f766e') : '#475569',
                fontWeight: modoMetrica === m.id ? '700' : '500',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: '12px', color: '#64748b' }}>
          Total de {estatisticas.totalLeituras} medições no período
        </div>
      </div>

      {/* Alerta de erro */}
      {erro && (
        <div style={{
          padding: '12px 16px',
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          color: '#991b1b',
          fontSize: '13px',
          marginBottom: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span>⚠️ {erro}</span>
          <button
            type="button"
            onClick={carregarDados}
            style={{
              background: '#991b1b',
              color: '#ffffff',
              border: 'none',
              borderRadius: '4px',
              padding: '4px 10px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Área do Gráfico */}
      <div className="chart-area-container" style={{ width: '100%', height: 350, position: 'relative' }}>
        {carregando && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(255,255,255,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: '#0284c7'
          }}>
            Carregando série fluviométrica da ANA...
          </div>
        )}

        {!carregando && !temDadosModoAtivo && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#f8fafc',
            border: '1px dashed #cbd5e1',
            borderRadius: '8px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 5,
            padding: '20px',
            textAlign: 'center'
          }}>
            <span style={{ fontSize: '28px', marginBottom: '8px' }}>ℹ️</span>
            <strong style={{ color: '#334155', fontSize: '14px' }}>
              Esta estação não possui registros de {modoMetrica === 'nivel' ? 'Nível / Cota' : 'Vazão'} no período selecionado.
            </strong>
            <p style={{ color: '#64748b', fontSize: '12px', maxWidth: '480px', marginTop: '6px' }}>
              Nem todas as estações telemétricas possuem sensor de nível e curva-chave de descarga líquida ativos. Experimente selecionar a estação <strong>Governador Valadares (56850000)</strong> ou alternar entre Nível e Vazão acima.
            </p>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          {modoMetrica === 'nivel' ? (
            /* Gráfico de Nível / Cota (Linha / Gradiente Azul) */
            <AreaChart
              data={medicoes}
              margin={{ top: 20, right: 30, left: 10, bottom: 25 }}
            >
              <defs>
                <linearGradient id="colorNivelRio" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="dataFormatada"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                minTickGap={45}
                label={{
                  value: 'Data e Hora da Leitura (Intervalo 15 min)',
                  position: 'insideBottom',
                  offset: -15,
                  fill: '#64748b',
                  fontSize: 12,
                  fontWeight: 500
                }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
                unit=" cm"
                domain={['auto', 'auto']}
                label={{
                  value: 'Nível do Rio (cm)',
                  angle: -90,
                  position: 'insideLeft',
                  offset: -5,
                  fill: '#64748b',
                  fontSize: 12,
                  fontWeight: 500
                }}
              />
              <Tooltip content={<CustomTooltip modo="nivel" />} />
              <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '10px' }} />

              {/* Marcador Dia Atual */}
              {xDiaAtual && (
                <ReferenceLine x={xDiaAtual} stroke="#ef4444" strokeWidth={2} label={<LabelDiaAtual />} />
              )}

              <Area
                type="monotone"
                dataKey="nivel"
                name="Cota / Nível do Rio (cm)"
                stroke="#0284c7"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorNivelRio)"
                connectNulls
              />
            </AreaChart>
          ) : (
            /* Gráfico de Vazão Líquida (Linha Verde-Água / Teal) */
            <LineChart
              data={medicoes}
              margin={{ top: 20, right: 30, left: 10, bottom: 25 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="dataFormatada"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                minTickGap={45}
                label={{
                  value: 'Data e Hora da Leitura (Intervalo 15 min)',
                  position: 'insideBottom',
                  offset: -15,
                  fill: '#64748b',
                  fontSize: 12,
                  fontWeight: 500
                }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
                unit=" m³/s"
                domain={['auto', 'auto']}
                label={{
                  value: 'Vazão Líquida (m³/s)',
                  angle: -90,
                  position: 'insideLeft',
                  offset: -5,
                  fill: '#64748b',
                  fontSize: 12,
                  fontWeight: 500
                }}
              />
              <Tooltip content={<CustomTooltip modo="vazao" />} />
              <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '10px' }} />

              {/* Marcador Dia Atual */}
              {xDiaAtual && (
                <ReferenceLine x={xDiaAtual} stroke="#ef4444" strokeWidth={2} label={<LabelDiaAtual />} />
              )}

              <Line
                type="monotone"
                dataKey="vazao"
                name="Vazão do Rio (m³/s)"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 6, fill: '#0d9488', stroke: '#ffffff', strokeWidth: 2 }}
                connectNulls
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <div style={{
        marginTop: '16px',
        paddingTop: '12px',
        borderTop: '1px solid #f1f5f9',
        fontSize: '12px',
        color: '#64748b',
        display: 'flex',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px'
      }}>
        <span>
          <strong>Fonte Oficial:</strong> Rede Hidrometeorológica Nacional (RHN) / ANA - HidroWeb
        </span>
        <span>
          * Cota em relação ao zero da régua hidrométrica (sensor telemétrico)
        </span>
      </div>
    </div>
  );
}
