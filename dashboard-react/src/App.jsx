import { useEffect, useState, useCallback } from 'react';
import './App.css';
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import PrecipitacaoRecenteChart from './components/PrecipitacaoRecenteChart';
import FluviometriaRecenteChart from './components/FluviometriaRecenteChart';
import {
  carregarEstacoesHidroweb,
  obterTokenPadrao,
  ESTACOES_VALE_RIO_DOCE,
} from './api_controller/hidroWebService';

import L from 'leaflet';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const TIPOS_SENSOR = [
  { valor: 'todos', label: 'Todos os Sensores' },
  { valor: 'pluviometrica', label: 'Pluviométrica (chuva)' },
  { valor: 'fluviometrica', label: 'Fluviométrica (rio)' },
];

const LABEL_TIPO = {
  pluviometrica: 'Pluviométrica',
  fluviometrica: 'Fluviométrica',
};

// A lista fixa usa 'pluviosidade'; a API usa 'pluviometrica' / 'fluviometrica'
function normalizarEstacoes(lista) {
  return lista.map(e => ({
    ...e,
    tipo: e.tipo === 'fluviometrica' ? 'fluviometrica' : 'pluviometrica',
  }));
}

// Enquadra o mapa nas estações quando elas são carregadas
function AjustarMapaEstacoes({ estacoes }) {
  const map = useMap();
  useEffect(() => {
    if (estacoes.length > 0) {
      map.fitBounds(estacoes.map(e => [e.lat, e.lng]), { padding: [30, 30] });
    }
  }, [estacoes, map]);
  return null;
}

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34]
});
L.Marker.prototype.options.icon = DefaultIcon;

function MapClickHandler({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapViewController({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 12);
    }
  }, [center, map]);
  return null;
}

function App() { 
  const [posicao, setPosicao] = useState([-19.9167, -43.9345]); // Centro em Belo Horizonte, MG por padrão
  const [sensor, setSensor] = useState('todos');
  const [sensorSelecionado, setSensorSelecionado] = useState(null);

  const [estacoes, setEstacoes] = useState([]);

  // Carrega as estações reais da ANA (HidroInventarioEstacoes); se falhar, usa a lista fixa
  useEffect(() => {
    let ativo = true;
    async function carregar() {
      let lista = ESTACOES_VALE_RIO_DOCE;
      try {
        const token = await obterTokenPadrao();
        const daApi = await carregarEstacoesHidroweb(token, 'MG');
        // Só estações telemétricas têm dados recentes para os gráficos
        const telemetricas = daApi.filter(e => e.isTelemetrica !== false);
        if (telemetricas.length > 0) lista = telemetricas;
      } catch (err) {
        console.warn('Usando estações fixas do Vale do Rio Doce:', err.message);
      }
      if (ativo) setEstacoes(normalizarEstacoes(lista));
    }
    carregar();
    return () => { ativo = false; };
  }, []);

  const sensoresFiltrados = estacoes.filter(
    s => sensor === 'todos' || s.tipo === sensor
  );

  const atualizarPosicao = useCallback((lat, long) => {
    setPosicao([lat, long]);
  }, []);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          atualizarPosicao(latitude, longitude);
        },
        (error) => {
          console.warn('Geolocalização não permitida/disponível:', error);
        }
      );
    }
  }, [atualizarPosicao]);

  const handleMapClick = (lat, long) => {
    atualizarPosicao(lat, long);
  };

  return (
    <div className="dashboard-container">
      
      {/* Conteúdo Principal do Painel */}
      <main className="dashboard-main">
        {/* Seção Principal (Mapa + Gráfico) */}
        <section className="map-and-chart-section">
          {/* Card do Mapa */}
          <div className="map-card">
            <div className="card-header">
              <h2>Mapa de Monitoramento Hidroclimático</h2>
              <div className="city-badge">
                {sensorSelecionado && <span> • {sensorSelecionado.nome}</span>}
              </div>
            </div> 
 

            <div>
              <label htmlFor="tipo-sensor-select" className="filter-label">
                Tipo de Sensor: 
              </label>
              <select
                id="tipo-sensor-select"
                className="filter-select"
                value={sensor}
                onChange={(e) => setSensor(e.target.value)}>
                {TIPOS_SENSOR.map(tipo => (
                  <option key={tipo.valor} value={tipo.valor}>
                    {tipo.label}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="map-wrapper">
              <MapContainer center={posicao} zoom={12} style={{ width: '100%', height: '100%' }}>
                <MapViewController center={posicao} />
                <MapClickHandler onLocationSelect={handleMapClick} />
                <AjustarMapaEstacoes estacoes={estacoes} />
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                />
                {sensoresFiltrados.map((sensor) => (
                  <Marker
                    key={sensor.id}
                    position={[sensor.lat, sensor.lng]}
                    eventHandlers={{
                      click: () => {
                        // Novo objeto a cada clique: os gráficos recarregam mesmo
                        // se a mesma estação for clicada de novo após usar o <select>
                        setSensorSelecionado({ ...sensor });
                        atualizarPosicao(sensor.lat, sensor.lng);
                      },
                    }}
                  >
                    <Popup>
                      <div>
                        <strong>{sensor.nome}</strong><br />
                        Código: {sensor.codigo}<br />
                        Tipo: {LABEL_TIPO[sensor.tipo] || sensor.tipo}<br />
                        {sensor.rio} • {sensor.municipio}
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>

          {/* Gráfico de Linha de Precipitação (Dados Recentes ANA - Opção A) */}
          <PrecipitacaoRecenteChart estacaoSelecionada={sensorSelecionado} />

          {/* Gráfico Fluviométrico (Nível do Rio e Vazão ANA) */}
          <FluviometriaRecenteChart estacaoSelecionada={sensorSelecionado} />

        </section>
      </main>
    </div>
  );
}


export default App;

