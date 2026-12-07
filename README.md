# Taniguchi Games

Hub de mini-games para navegador, inspirado em portais clássicos como o Friv. O projeto usa HTML, CSS e JavaScript puro, sem frameworks ou ferramentas de build. O modo online do Would You Rather usa o SDK modular do Firebase carregado por CDN.

Repositório: [github.com/ianrtaniguchi/meu-games](https://github.com/ianrtaniguchi/meu-games)

## Jogos

### Jogáveis

- **Pong** — duas pessoas jogam no teclado ou na tela: jogador 1 usa W/S e jogador 2 usa ↑/↓; no celular, arraste em cada metade da tela. P ou Espaço pausa; Enter ou toque reinicia após o fim.
- **Snake** — setas ou WASD; no celular, deslize para mudar de direção. P ou Espaço pausa; Enter ou toque reinicia após o fim.
- **Flappy Bird** — Espaço, ↑ ou W; toque na tela para voar. P pausa; Enter ou toque reinicia após o fim.
- **Would You Rather (Você prefere?)** — clique/toque em uma opção ou use 1/A para A e 2/B para B; Enter avança para a próxima pergunta. Alterne entre português e inglês no botão PT | EN.

### Em breve

- Jogo da Memória
- 2048
- Jogo da Velha
- Pac-Man
- Cookie Clicker
- Quiz
- Evade
- Tower Defense

## Como rodar localmente

Na pasta do projeto, inicie um servidor HTTP:

```bash
python -m http.server
```

Abra [http://localhost:8000](http://localhost:8000) no navegador.

O site também está disponível em [https://games.taniguchi.dev](https://games.taniguchi.dev).

## Configuração do Firebase para salas

1. Crie um projeto Firebase, habilite Authentication com login anônimo e crie um Realtime Database.
2. Preencha os valores de `js/firebase-config.js` com a configuração web do seu projeto. O arquivo contém apenas placeholders; não coloque credenciais privadas nele.
3. Cole o conteúdo de `database.rules.json` nas regras do Realtime Database e publique-as.
4. Sirva o site por HTTP ou HTTPS. O modo solo não inicializa o Firebase; a conexão é carregada ao escolher **Jogar em sala**.

`roomDirectory` publica somente o estado, a data de criação e o limite da sala para usuários autenticados, permitindo erros de entrada precisos. A criação transaciona diretamente em `rooms/{code}` para garantir códigos únicos. As perguntas e jogadores ficam restritos aos participantes; os votos só ficam legíveis pelo grupo depois de revelados, e `private/{uid}` só pode ser lido pelo próprio usuário.

## Créditos

O Pong foi inspirado no projeto original em Pygame, desenvolvido por Ian Riki Taniguchi, João Alves Gava e João Vitor Del Pupo.
