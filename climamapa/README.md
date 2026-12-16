# 🌤️ ClimaMapa

Aplicativo móvel em que a pessoa escolhe um ponto no mapa, vê a temperatura estimada naquele local e salva os lugares de interesse.

## Funcionalidades
- Escolher um ponto tocando no mapa ou usando a própria localização
- Consultar a temperatura estimada no ponto
- Cadastrar um local com nome e temperatura
- Editar o nome e atualizar a temperatura de um local salvo
- Listar os locais e filtrar por nome e temperatura mínima
- Consultar a última lista salva quando não houver conexão com o backend

## Telas
| Tela | O que faz |
|---|---|
| Mapa | Seleção do ponto e consulta da temperatura |
| Cadastro/Edição | Salva um novo local ou altera um existente |
| Locais salvos | Listagem com filtros |

## Arquitetura
    App (React Native)  →  API (Express)  →  Banco (SQLite)
                                 ↓
                        Open-Meteo (clima)

## Tecnologias
- **App:** React Native com Expo, react-native-webview, Leaflet e mapas da Esri
- **Backend:** Node.js e Express
- **Banco de dados:** SQLite (módulo `node:sqlite`)
- **API externa:** [Open-Meteo](https://open-meteo.com)
- **Execução:** Expo Snack e GitHub Codespaces

## Recursos do dispositivo
- **Geolocalização:** botão "Usar minha localização"
- **Vibração:** ao escolher um ponto e ao salvar
- **Armazenamento local:** guarda a lista para consulta sem conexão

## Estrutura do projeto
    climamapa/
    ├── app/
    │   ├── App.js          # telas e navegação
    │   └── package.json    # dependências usadas no Snack
    ├── backend/
    │   ├── server.js       # API e banco de dados
    │   └── package.json
    └── README.md

## Como executar

### 1. Backend (GitHub Codespaces)
Abra um Codespace no repositório. Na pasta do projeto, execute:

    cd backend
    nvm install 24
    npm install
    npm start

Na aba **Ports**, mude a porta 3000 para **Public** e copie o endereço.

### 2. App (Expo Snack)
1. Acesse [snack.expo.dev](https://snack.expo.dev) (Expo SDK 56).
2. Copie o conteúdo de `app/package.json` e `app/App.js` para o Snack.
3. Em `App.js`, ajuste a constante `API` com o endereço copiado, sem barra no final.
4. Execute no **Android** ou no celular com o Expo Go (**My Device**).

## Rotas da API
| Método | Rota | Descrição |
|---|---|---|
| GET | `/temperatura?latitude=&longitude=` | Temperatura no ponto |
| GET | `/locais?nome=&minima=` | Lista os locais, com filtros opcionais |
| POST | `/locais` | Cadastra um local |
| PUT | `/locais/:id` | Atualiza um local |

## Limitações
- A temperatura é uma estimativa de modelo meteorológico, não uma medição no local.
- Não há login: com a porta pública, qualquer pessoa com o endereço acessa a API.
- O mapa e a temperatura precisam de internet.

## Próximos passos
Versão desktop e continuidade do projeto como TCC.
