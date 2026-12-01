# Jogos independentes para navegador

Uma coleção com dois jogos autorais, feitos com TypeScript e tecnologias web. O seletor inicial reúne os dois projetos em uma experiência única.

| Jogo | Gênero | Destaques |
| --- | --- | --- |
| **NOX — O Labirinto das Luzes** | Exploração 3D, suspense e sobrevivência | Labirintos, criaturas, combate e exploração em primeira pessoa. |
| **DON'T TRUST ME** | Plataforma 2D e puzzles | Campanha de 24 salas, charadas, armadilhas e um narrador que pode mentir. |

## NOX

![Captura de NOX, jogo de exploração 3D](docs/nox-fixed.jpg)

## DON'T TRUST ME

Jogo de plataforma e enigmas em Canvas 2D, com 24 salas em três atos. As regras mudam de sala para sala: comandos podem falhar ou inverter, plataformas se movem e as instruções do narrador nem sempre são confiáveis. A música arcade é sintetizada no próprio jogo.

O projeto inclui campanha persistente, controles para teclado e celular, dicas graduais e mapas com obstáculos móveis.

## Abrir os jogos

Requer Node.js 22 ou superior.

```powershell
npm install
npm run dev
```

Abra **http://127.0.0.1:5173** e escolha um jogo. NOX fica em `/nox/` e DON'T TRUST ME em `/dont-trust-me/`. A página inicial encaminha os dois jogos pelo mesmo endereço, preservando o acesso ao progresso anterior do NOX quando usado no mesmo navegador e host. `localhost` e `127.0.0.1` possuem armazenamentos diferentes: use o host que você usava antes.

O comando inicia três processos locais (portas 5173, 5174 e 5175). `Ctrl+C` encerra os três. Para iniciar apenas um jogo:

```powershell
npm run dev:nox
npm run dev:trust
```

Nesse caso, abra o endereço completo informado pelo Vite, incluindo `/nox/` ou `/dont-trust-me/`.

## Estrutura

```text
project_game/
  games/
    nox/                 # Jogo 3D existente: código, mapas, áudio, arte e documentação
    dont-trust-me/       # Novo puzzle/plataforma 2D: 24 salas
  src/                   # Página de escolha dos jogos
  scripts/dev.mjs        # Inicialização dos três servidores
  package.json           # Dependências e comandos compartilhados
  dist/                  # Coleção compilada, gerada por npm run build
```

Cada jogo também possui um README próprio com seus controles, mecânicas e detalhes técnicos.

As dependências são compartilhadas na raiz. Os jogos têm entradas, código, testes, configuração e documentação próprios. Não é necessário instalar pacotes dentro de cada pasta.

## Verificações e build

```powershell
npm run check:trust
npm run check:levels
npm run check:survival
npm run build
npm run preview
```

O build gera `dist/index.html`, `dist/nox/` e `dist/dont-trust-me/`. Publique **todo o conteúdo de `dist` na raiz do domínio** em uma hospedagem estática. O preview abre a coleção compilada em http://127.0.0.1:4173.

Leia [a documentação do NOX](games/nox/README.md) ou [a documentação de DON'T TRUST ME](games/dont-trust-me/README.md) para detalhes dos jogos.

