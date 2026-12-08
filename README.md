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

1. Crie um projeto Firebase, habilite o provedor **E-mail/Senha** em **Authentication → Sign-in method** e crie um Realtime Database.
2. Preencha os valores de `js/firebase-config.js` com a configuração web do seu projeto. O arquivo contém apenas placeholders; não coloque credenciais privadas nele.
3. No Firebase Console, abra **Realtime Database → Regras**, substitua o conteúdo pelas regras de `database.rules.json` e clique em **Publicar**.
4. Sirva o site por HTTP ou HTTPS. O modo solo não inicializa o Firebase; a conexão é carregada ao escolher **Jogar em sala**.

O modo de salas exige uma conta Firebase autenticada: é possível criar uma conta ou entrar com e-mail e senha no próprio painel da sala, e sair dela pelo botão de conta. Se criar ou entrar em uma sala antes de autenticar, a ação fica aguardando e é retomada após o login. Sessões anônimas antigas não são aceitas como conta. O diretório autenticado reserva códigos únicos e publica apenas metadados; os jogadores ficam em `rooms/{code}/players/{uid}`. Uma nova entrada grava primeiro o próprio jogador e depois incrementa `playerCount` em transação. A regra do jogador exige que ainda haja vaga, enquanto a do contador só exige que o jogador já exista; essa ordem única elimina a dependência circular e mantém o limite de vagas. Somente o anfitrião atual pode transferir o papel de anfitrião; ao sair normalmente, ele o transfere a outro jogador online. Se a sessão do anfitrião cair sem sair da sala, outro jogador não assume o papel automaticamente. As regras reservam mudanças de estado ao anfitrião; leituras de jogadores e estado continuam restritas aos participantes, votos só ficam visíveis ao grupo depois de revelados e `private/{uid}` só pode ser lido pelo próprio usuário.

### Testar uma sala com duas sessões

1. No Firebase Console, abra **Authentication → Sign-in method** e habilite **E-mail/Senha**. Publique também as regras atualizadas do `database.rules.json` no Realtime Database.
2. Abra o jogo em um PC e em um celular (ou em dois perfis de navegador). Na primeira sessão, escolha **Jogar em sala**, crie uma conta ou entre com uma conta existente, informe um nome e crie a sala. Aguarde o código aparecer.
3. Na segunda sessão, autentique-se com uma conta diferente, abra o mesmo jogo, informe outro nome e entre com o código. Os dois nomes devem aparecer na lista de jogadores.
4. Na sessão anfitriã, inicie a partida e confirme que a segunda sessão recebe a atualização. A segunda conta não deve conseguir iniciar nem alterar o estado geral.
5. Se o Firebase mostrar `permission_denied`, verifique se as regras publicadas correspondem a `database.rules.json`, se **E-mail/Senha** está habilitado e se ambas as sessões estão conectadas ao projeto Firebase configurado. A mensagem exibida preserva o erro retornado pelo Firebase.

## Créditos

O Pong foi inspirado no projeto original em Pygame, desenvolvido por Ian Riki Taniguchi, João Alves Gava e João Vitor Del Pupo.
