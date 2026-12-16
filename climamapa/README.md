# ClimaMapa
Escolha um ponto no mapa, veja a temperatura estimada e salve o local.

## Tecnologias
React Native (Expo), react-native-maps, Node.js, Express, SQLite e API Open-Meteo.

Recursos do aparelho: GPS, notificação local, vibração e armazenamento local.

## Como executar
1. Backend (GitHub Codespaces): `cd backend`, `nvm install 24`, `npm install`, `npm start`. Deixe a porta 3000 como Public.
2. App (snack.expo.dev): cole `app/App.js`, use o conteúdo de `app/package.snack.json` no `package.json`, informe o endereço da API e execute no Android ou no Expo Go.

## Limitações
A temperatura é uma estimativa de modelo meteorológico. Não há login.
