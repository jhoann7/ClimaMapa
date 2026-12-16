import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StatusBar, StyleSheet, Text, TextInput, Vibration, View } from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

// cole aqui o endereço da porta 3000, sem barra no final
const API = 'https://bug-free-funicular-4jgqv7rwwpv42vx6-3000.app.github.dev';

async function api(caminho, opcoes) {
  let dados, r;
  try {
    r = await fetch(API + caminho, { headers: { 'Content-Type': 'application/json' }, ...opcoes });
    dados = await r.json();
  } catch {
    throw new Error('Sem conexão com a API. Confira o endereço, o servidor e a porta pública.');
  }
  if (!r.ok) throw new Error(dados.erro);
  return dados;
}

const consultar = p => api(`/temperatura?latitude=${p.latitude}&longitude=${p.longitude}`);

// mapa com Leaflet (ruas da Esri) dentro de uma WebView
const paginaMapa = p => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0}</style></head><body><div id="m"></div><script>
var mapa = L.map('m').setView([${p ? p.latitude : -1.196}, ${p ? p.longitude : -47.181}], 9), pino;
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri' }).addTo(mapa);
function marcar(lat, lng) {
  if (pino) pino.setLatLng([lat, lng]);
  else pino = L.circleMarker([lat, lng], { radius: 10, color: '#c0392b', fillOpacity: 0.8 }).addTo(mapa);
}
${p ? `marcar(${p.latitude}, ${p.longitude});` : ''}
mapa.on('click', function (e) {
  var c = e.latlng.wrap();
  marcar(c.lat, c.lng);
  window.ReactNativeWebView.postMessage(JSON.stringify({ latitude: c.lat, longitude: c.lng }));
});
</script></body></html>`;

const cor = t => t >= 30 ? '#d9480f' : t >= 22 ? '#e8890c' : '#1971c2';

const Botao = ({ title, onPress, disabled, leve }) => (
  <Pressable onPress={onPress} disabled={disabled}
    style={({ pressed }) => [s.botao, leve && s.botaoLeve, (pressed || disabled) && { opacity: 0.6 }]}>
    <Text style={[s.botaoTexto, leve && s.botaoTextoLeve]}>{title}</Text>
  </Pressable>
);

function Mapa({ ponto, setPonto, ir }) {
  const mapa = useRef(null);
  const [pagina] = useState(() => paginaMapa(ponto));
  const [temp, setTemp] = useState(null);
  const [status, setStatus] = useState('Toque no mapa para escolher um ponto.');

  useEffect(() => {
    if (!ponto) return;
    let atual = true;
    setTemp(null); setStatus('Consultando…');
    consultar(ponto)
      .then(d => { if (atual) { setTemp(d.temperatura); setStatus(''); } })
      .catch(e => atual && setStatus(e.message));
    return () => { atual = false; };
  }, [ponto]);

  async function minhaPosicao() {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return Alert.alert('Permita o acesso à localização.');
      const { coords } = await Location.getCurrentPositionAsync();
      const p = { latitude: coords.latitude, longitude: coords.longitude };
      setPonto(p);
      mapa.current?.injectJavaScript(`marcar(${p.latitude},${p.longitude});mapa.setView([${p.latitude},${p.longitude}],13);true;`);
    } catch { Alert.alert('Não foi possível obter a posição. Verifique o GPS.'); }
  }

  return (
    <View style={s.cheio}>
      <WebView
        ref={mapa}
        style={s.cheio}
        originWhitelist={['*']}
        source={{ html: pagina }}
        onMessage={e => { Vibration.vibrate(50); setPonto(JSON.parse(e.nativeEvent.data)); }}
      />
      <View style={s.painel}>
        {temp != null && <Text style={[s.temp, { color: cor(temp) }]}>{temp} °C</Text>}
        {!!status && <Text style={s.suave}>{status}</Text>}
        <Botao leve title="📍 Usar minha localização" onPress={minhaPosicao} />
        {temp != null && <Botao title="💾 Salvar local" onPress={() => ir('Formulario', { ...ponto, nome: '', temperatura: temp })} />}
        <Botao leve title="📋 Locais salvos" onPress={() => ir('Lista')} />
      </View>
    </View>
  );
}

function Formulario({ local, ir }) {
  const [nome, setNome] = useState(local.nome);
  const [temperatura, setTemperatura] = useState(local.temperatura);
  const [salvando, setSalvando] = useState(false);

  async function atualizar() {
    try { setTemperatura((await consultar(local)).temperatura); }
    catch (e) { Alert.alert('Erro', e.message); }
  }
  async function salvar() {
    if (!nome.trim()) return Alert.alert('Informe um nome.');
    setSalvando(true);
    try {
      await api(local.id ? `/locais/${local.id}` : '/locais', {
        method: local.id ? 'PUT' : 'POST',
        body: JSON.stringify({ nome, temperatura, latitude: local.latitude, longitude: local.longitude }),
      });
      Vibration.vibrate(200);
      Alert.alert('Local salvo', `${nome}: ${temperatura} °C`);
      ir('Lista');
    } catch (e) { Alert.alert('Não foi possível salvar', e.message); setSalvando(false); }
  }

  return (
    <View style={s.tela}>
      <TextInput style={s.campo} placeholder="Nome do local" value={nome} onChangeText={setNome} />
      <Text>{local.latitude.toFixed(4)}, {local.longitude.toFixed(4)}</Text>
      <Text style={[s.temp, { color: cor(temperatura) }]}>{temperatura} °C</Text>
      {local.id && <Botao title="Atualizar temperatura" onPress={atualizar} />}
      <Botao title={salvando ? 'Salvando…' : 'Salvar'} disabled={salvando} onPress={salvar} />
    </View>
  );
}

function Lista({ ir }) {
  const [locais, setLocais] = useState([]);
  const [nome, setNome] = useState('');
  const [minima, setMinima] = useState('');
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let atual = true;
    api('/locais?' + new URLSearchParams({ nome, minima }).toString())
      .then(d => {
        if (!atual) return;
        setLocais(d); setOffline(false);
        if (!nome && !minima) AsyncStorage.setItem('locais', JSON.stringify(d));
      })
      .catch(async () => {
        const salvo = await AsyncStorage.getItem('locais');
        if (atual) { setLocais(salvo ? JSON.parse(salvo) : []); setOffline(true); }
      });
    return () => { atual = false; };
  }, [nome, minima]);

  return (
    <View style={s.tela}>
      <TextInput style={s.campo} placeholder="Filtrar por nome" value={nome} onChangeText={setNome} />
      <TextInput style={s.campo} placeholder="Temperatura mínima" keyboardType="numeric" value={minima} onChangeText={setMinima} />
      {offline && <Text>Sem conexão: mostrando a última lista salva.</Text>}
      <FlatList
        data={locais}
        keyExtractor={l => String(l.id)}
        ListEmptyComponent={<Text>Nenhum local salvo.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => ir('Formulario', item)}>
            <View style={s.cheio}>
              <Text style={s.titulo}>{item.nome}</Text>
              <Text style={{ color: '#667' }}>Toque para editar</Text>
            </View>
            <Text style={[s.grau, { color: cor(item.temperatura) }]}>{item.temperatura}°</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

export default function App() {
  const [tela, setTela] = useState({ nome: 'Mapa' });
  const [ponto, setPonto] = useState(null);
  const ir = (nome, local) => setTela({ nome, local });

  return (
    <View style={s.cheio}>
      <View style={s.topo}>
        {tela.nome !== 'Mapa' && <Pressable onPress={() => ir('Mapa')}><Text style={s.topoTexto}>‹ Voltar ao mapa</Text></Pressable>}
        {tela.nome === 'Mapa' && <Text style={s.topoTexto}>🌤️ ClimaMapa</Text>}
      </View>
      {tela.nome === 'Mapa' && <Mapa ponto={ponto} setPonto={setPonto} ir={ir} />}
      {tela.nome === 'Formulario' && <Formulario local={tela.local} ir={ir} />}
      {tela.nome === 'Lista' && <Lista ir={ir} />}
    </View>
  );
}

const s = StyleSheet.create({
  cheio: { flex: 1 },
  topo: { backgroundColor: '#0b4f8a', padding: 16, paddingTop: (StatusBar.currentHeight ?? 40) + 12 },
  topoTexto: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  painel: { padding: 16, gap: 10, backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -20, elevation: 10 },
  tela: { flex: 1, padding: 16, gap: 12, backgroundColor: '#eef4fa' },
  temp: { fontSize: 48, fontWeight: 'bold', textAlign: 'center' },
  suave: { color: '#667', textAlign: 'center' },
  botao: { backgroundColor: '#0b4f8a', borderRadius: 14, padding: 14, alignItems: 'center' },
  botaoLeve: { backgroundColor: '#e3eef9' },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '600' },
  botaoTextoLeve: { color: '#0b4f8a' },
  campo: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#cfdbe8' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 10, elevation: 2 },
  titulo: { fontSize: 18, fontWeight: 'bold' },
  grau: { fontSize: 30, fontWeight: 'bold' },
});
