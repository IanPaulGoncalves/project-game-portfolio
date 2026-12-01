# NOX — O Labirinto das Luzes

> Este jogo agora fica em games/nox. Execute os comandos npm a partir da raiz project_game. Com npm run dev, abra http://127.0.0.1:5173/nox/. O build completo fica em dist/nox na raiz. O código, os mapas e os arquivos de progresso do jogo foram preservados.

Jogo 3D de exploração, memória e sobrevivência em primeira pessoa. Desenvolvido com React 19, Three.js, React Three Fiber 9, Vite e TypeScript.

## Executar

Requer Node.js 22 ou superior.

```powershell
npm install
npm run dev
```

Abra o endereço local informado pelo Vite.

```powershell
npm run check:levels
npm run check:survival
npm run build
npm run preview
```

O build está em `dist/`. A pasta pode ser servida em uma hospedagem estática com HTTPS.

## Jogar

- **WASD** ou setas para cima e para baixo para andar.
- **Mouse** para olhar. Clique na cena para capturar o cursor. Arrastar a cena também funciona.
- **Setas esquerda e direita** para girar a câmera.
- **E** para emitir um pulso. As marcas azuis revelam a rota até o próximo selo, o gerador ou a saída.
- **Shift** junto com uma direção para correr. O fôlego se recupera quando você para de correr.
- **F** para pegar itens, abrir gavetas, ler anotações, acionar geradores e usar esconderijos.
- **T** para ligar ou desligar a lanterna.
- **B** para trocar as pilhas.
- **Espaço** ou **clique esquerdo com o cursor capturado** para disparar a besta de luz.
- **R** para reiniciar a fase e recuperar os pulsos.
- **Esc** para liberar o cursor e pausar.
- No celular, use o direcional e segure Correr com outro dedo, arraste a cena para mirar e use os botões de interação e tiro.

Os selos dourados abrem portais nas fases avançadas. Portais vermelhos levam o jogador de volta à entrada. Quando os pulsos acabam, o jogador pode continuar explorando ou reiniciar.

## Criaturas e combate

O início de cada fase permite explorar sem criaturas visíveis. Ruídos esparsos criam tensão. O primeiro encontro ocorre após pelo menos 38 segundos e dez áreas exploradas, com variação entre capítulos. O diretor escolhe um trecho já percorrido que fique atrás da orientação atual do jogador, a uma distância segura. Se não houver um local adequado, ele aguarda.

Depois de aparecer, o rastejador ou o vigia detecta o jogador pela visão e investiga barulhos. O rastejador tem dois pontos de vida, e o vigia tem três. Eles contornam paredes e procuram o último lugar onde perceberam o jogador. Nas fases avançadas, uma segunda aparição tem um intervalo adicional.

Quebre a linha de visão e entre em um esconderijo. A busca dura cerca de sete segundos desde a última percepção. A indicação “Escondido · silêncio” sinaliza o fim da perseguição. Uma criatura a menos de cinco metros que veja sua entrada pode abrir o esconderijo e atacar.

As armas ficam nas galerias mais profundas, a pelo menos doze áreas da entrada, em posições diferentes por capítulo. As fases 3 e 7 enfatizam fuga e esconderijos. A besta vem com cinco virotes, e há munição adicional nas fases com combate. Os tiros precisam atingir a criatura e respeitam as paredes. A vida chega a zero após três ataques.

## Lanterna e salas

As fases têm entre 244 e 336 áreas transitáveis. Cada mapa contém oficina, arquivo, sala de gerador e santuário da Aurora, conectados por corredores, bifurcações e caminhos laterais. A oficina tem uma gaveta com pilhas, o arquivo guarda anotações e o gerador alimenta o portal nos capítulos que exigem energia.

A lanterna começa carregada. A carga dura cerca de 87 segundos de uso contínuo. Desligá-la conserva energia. Pilhas são encontradas pelo mapa e nas gavetas. Cada troca consome um conjunto e recupera até 85 pontos de carga, com limite de 100. Uma carga quase cheia evita a troca. A bateria e as pilhas são exibidas na interface.

O pulso orienta até selos ainda não coletados, depois até os fusíveis e o gerador quando falta energia e, por fim, até a saída.

## Som

O botão “Ouvir trilha” ativa a música do menu. O áudio também é habilitado ao interagir com o jogo, conforme a exigência de gesto do navegador. A trilha usa uma melodia ambiente em tom menor com notas sustentadas.

Durante a partida há uma trilha discreta de suspense, com notas espaçadas e sustentadas. Passos acompanham o deslocamento. Batimentos em dois tempos entram durante perseguições e buscas, aceleram na corrida e desaparecem quando a criatura perde o rastro ou é abatida. Pausar ou ocultar a aba silencia a cena.

O disparo usa uma gravação real de besta de HolgiB, da coleção [Crossbow sounds](https://opengameart.org/content/crossbow-sounds), sob [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). O arquivo está incluído no projeto e é decodificado uma única vez. Os créditos também aparecem nas configurações e em [public/audio/CREDITS.md](public/audio/CREDITS.md). A velocidade de reprodução varia ligeiramente para tornar disparos consecutivos menos repetitivos.

A música e os demais efeitos usam Web Audio. O volume das configurações controla todas as camadas.

## Desempenho

A alvenaria e os arcos usam instâncias agrupadas em regiões para descarte de trechos fora da câmera. O pulso inteiro usa uma única chamada de desenho. Há três luzes ambientais dinâmicas, com lanterna e luz de proximidade, e as peças decorativas distantes são ocultadas. A visão da IA é consultada cerca de seis vezes por segundo e a navegação é atualizada separadamente do movimento.

Os shaders são preparados antes de liberar o controle da fase. A renderização contínua é suspensa enquanto o jogo está pausado ou a aba está oculta. A qualidade automática ajusta a resolução conforme o tempo dos quadros, com recuperação gradual quando há folga. Também há modos Desempenho e Alta. As configurações mostram os FPS medidos durante a partida.

As dez fases são desbloqueadas em sequência. O progresso, os melhores tempos por fase e as preferências são salvos no LocalStorage deste navegador e endereço. O botão de progresso abre o seletor de fases. O jogo pausa ao ocultar a aba.

## Estrutura

- `src/main.tsx` controla menus, HUD, preferências e progresso.
- `src/play.tsx` integra a cena ao React Three Fiber, câmera, movimento, colisões e pulsos.
- `src/environment.tsx` constrói alvenaria instanciada, arcos, cristais, partículas, selos e portais.
- `src/levels.ts` contém os dez mapas e a busca de rotas.
- `src/survival.ts` controla detecção, navegação das criaturas, busca, esconderijos, combate, vida e fôlego.
- `src/survival-scene.tsx` modela e anima as duas criaturas, armários, baús, pedestais e a besta.
- `src/audio.ts` sintetiza a música e os efeitos com Web Audio e gerencia as transições de som.
- `scripts/check-levels.mjs` verifica que selos e saídas são acessíveis, as rotas evitam armadilhas e os portais ficam fora das paredes.
- `scripts/check-survival.mjs` verifica objetos alcançáveis, perseguição ao redor de paredes, esconderijos, dano, tiros, munição e fôlego.

A versão atual usa movimentação livre e cenários modelados proceduralmente. A arte cinematográfica de abertura foi gerada com a ferramenta integrada imagegen e está em `public/labirinto.jpg`. Texturas de pedra e brilhos da cena são criados em runtime. As fontes Cinzel e Inter são incluídas no build. A renderização usa WebGL e requer aceleração gráfica.

## Prompt da arte de abertura

Ferramenta usada — imagegen integrada.

> Generate a 16:9 cinematic environment key art for the fullscreen title menu of a first-person 3D mystery maze game, inspired by the supplied design description. No text or UI whatsoever. Atmospheric dark medieval underground labyrinth, monumental repeating pointed stone arches with layered hand-cut weathered blocks, damp stone paving with reflections, light wisps of cold blue haze, one narrow cyan luminous pointed doorway or rune at the vanishing point. Beautiful amber quartz crystal clusters in the right foreground and one small amber cluster deeper in the corridor, their warm light spills onto rough rock. The main vanishing point is at 68% of canvas width, with arch on right dominating, fine airborne specks in blue light. Leave the LEFT 40% very dark deep navy with indistinct textured foreground wall fading into black, for text overlay. Camera at human eye level, wide angle, ground visible, high-end physically based game environment render, photo-real materials, filmic dark tonal range but detailed and clearly legible architecture on right. Restrained amber and saturated cold cyan color contrast, no people or hands, no illustration brush strokes, no lettering, no frame.


## Armadilhas, investigação e refúgio

Quatro a cinco armadilhas são distribuídas novamente a cada tentativa, longe da entrada e das salas. Os fios com sinos atraem criaturas pelo som; placas fecham grades durante sete segundos; tábuas frágeis cedem quando você corre; armadilhas mecânicas prendem até você **segurar F por 1,8 segundo**. Caminhe nas tábuas e observe o chão com a lanterna. Tiros podem acionar uma armadilha à distância e atrair monstros até o ruído. Os pisos quebrados continuam causando dano ao serem atravessados.

O arquivo guarda uma anotação com uma combinação de quatro números, diferente por capítulo. Use-a no armário metálico do arquivo para conseguir pilhas e munição. Nos capítulos com portal elétrico, recolha um fusível na oficina e outro no arquivo antes de acionar o gerador. O pulso acompanha os objetivos pendentes.

**J** abre o diário, salvo neste navegador. O santuário da Aurora tem iluminação acolhedora, uma gravação em português e cura de 25 pontos uma vez por tentativa. As criaturas não entram na área protegida e a lanterna conserva carga ali.

Rastejadores escutam barulhos mais longe. Vigias detectam o feixe da lanterna à distância: desligá-la ou apontá-la para outro lado reduz a visão deles. Os passos e a respiração das criaturas usam áudio espacial HRTF, acompanhando a posição e a orientação da câmera. Durante a exploração também podem ocorrer passos que param com você, sombras passageiras e portas batendo.

A gravação `public/audio/aurora-recording.mp3` foi gerada com ElevenLabs, voz Leonardo — Deep & Resonant, modelo eleven_v4. O texto também está disponível no diário. A reprodução pausa junto com a partida e retoma do mesmo ponto.

Os módulos `src/hazards.ts` e `src/horror-scene.tsx` controlam e desenham armadilhas e eventos de suspense. `src/story.ts` contém as anotações e combinações. A verificação de sobrevivência também cobre os quatro tipos de armadilha, variação de posições, distração por tiro, fusíveis, códigos, cura única, refúgio e sentidos das criaturas.


## Correção do carregamento 3D (coleção)

Cada servidor Vite agora tem seu próprio cache de dependências. O NOX volta a pré-compilar React Three Fiber, Three.js e BufferGeometryUtils. Isso evita que os três servidores sobrescrevam o mesmo cache, invalidando os módulos da cena carregados sob demanda. A tela de falha diferencia problemas de carregamento de módulos e falhas WebGL, com um botão para recarregar o jogo sem apagar o progresso.
