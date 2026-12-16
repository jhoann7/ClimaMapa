import { useEffect, useRef, useState } from 'react';
import { Alert, Button, FlatList, Pressable, StatusBar, StyleSheet, Text, TextInput, Vibration, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

// cole aqui o endereço da porta 3000, sem barra no final
const API = 'https://SEU-ENDERECO-3000.app.github.dev';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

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

async function avisar(body) {
  await Notifications.setNotificationChannelAsync('default', { name: 'Avisos', importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) await Notifications.scheduleNotificationAsync({ content: { title: 'Local salvo', body }, trigger: null });
}

const consultar = p => api(`/temperatura?latitude=${p.latitude}&longitude=${p.longitude}`);

function Mapa({ ponto, setPonto, ir }) {
  const mapa = useRef(null);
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
      mapa.current?.animateToRegion({ ...p, latitudeDelta: 0.1, longitudeDelta: 0.1 });
    } catch { Alert.alert('Não foi possível obter a posição. Verifique o GPS.'); }
  }

  return (
    <View style={s.cheio}>
      <MapView
        ref={mapa}
        style={s.cheio}
        initialRegion={{ ...(ponto ?? { latitude: -1.196, longitude: -47.181 }), latitudeDelta: 3, longitudeDelta: 3 }}
        onPress={e => { Vibration.vibrate(50); setPonto(e.nativeEvent.coordinate); }}
      >
        {ponto && <Marker coordinate={ponto} />}
      </MapView>
      <View style={s.painel}>
        {temp != null && <Text style={s.temp}>{temp} °C</Text>}
        {!!status && <Text>{status}</Text>}
        <Button title="Usar minha localização" onPress={minhaPosicao} color="#14548c" />
        {temp != null && <Button title="Salvar local" onPress={() => ir('Formulario', { ...ponto, nome: '', temperatura: temp })} color="#14548c" />}
        <Button title="Locais salvos" onPress={() => ir('Lista')} color="#14548c" />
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
      avisar(`${nome}: ${temperatura} °C`).catch(() => {});
      ir('Lista');
    } catch (e) { Alert.alert('Não foi possível salvar', e.message); setSalvando(false); }
  }

  return (
    <View style={s.tela}>
      <TextInput style={s.campo} placeholder="Nome do local" value={nome} onChangeText={setNome} />
      <Text>{local.latitude.toFixed(4)}, {local.longitude.toFixed(4)}</Text>
      <Text style={s.temp}>{temperatura} °C</Text>
      {local.id && <Button title="Atualizar temperatura" onPress={atualizar} color="#14548c" />}
      <Button title={salvando ? 'Salvando…' : 'Salvar'} disabled={salvando} onPress={salvar} color="#14548c" />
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
            <Text style={s.titulo}>{item.nome}</Text>
            <Text>{item.temperatura} °C. Toque para editar.</Text>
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
        {tela.nome !== 'Mapa' && <Pressable onPress={() => ir('Mapa')}><Text style={s.topoTexto}>Voltar ao mapa</Text></Pressable>}
        {tela.nome === 'Mapa' && <Text style={s.topoTexto}>ClimaMapa</Text>}
      </View>
      {tela.nome === 'Mapa' && <Mapa ponto={ponto} setPonto={setPonto} ir={ir} />}
      {tela.nome === 'Formulario' && <Formulario local={tela.local} ir={ir} />}
      {tela.nome === 'Lista' && <Lista ir={ir} />}
    </View>
  );
}

const s = StyleSheet.create({
  cheio: { flex: 1 },
  topo: { backgroundColor: '#14548c', padding: 16, paddingTop: (StatusBar.currentHeight ?? 40) + 12 },
  topoTexto: { color: '#fff', fontSize: 18 },
  painel: { padding: 12, gap: 8 },
  tela: { flex: 1, padding: 16, gap: 10 },
  temp: { fontSize: 36, fontWeight: 'bold', textAlign: 'center' },
  campo: { borderWidth: 1, borderColor: '#aab', borderRadius: 6, padding: 10 },
  card: { borderWidth: 1, borderColor: '#ccd', borderRadius: 8, padding: 12, marginBottom: 8 },
  titulo: { fontSize: 18, fontWeight: 'bold' },
});
