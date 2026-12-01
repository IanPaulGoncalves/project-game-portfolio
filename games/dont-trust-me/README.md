# DON'T TRUST ME

Um jogo de puzzles e plataforma em 24 pequenas salas em três atos, inspirado no chat “Ideia de jogo arcade” e na referência visual fornecida. Um narrador sarcástico dá instruções: algumas mentem, algumas dizem a verdade. Arte geométrica desenhada em Canvas 2D, cenário escuro, portas neon e um pequeno personagem branco.

A versão 2 amplia as sete salas originais para uma campanha de 24 salas, com começo, três atos e final. O motor é TypeScript + Canvas, sem dependência de Phaser ou WebGL. A interface usa HTML/CSS; fontes são locais, e a trilha chiptune e os efeitos são sintetizados por Web Audio. O narrador aparece em texto, sem voz gravada.

## Executar

Na raiz de `project_game`, execute `npm run dev` e abra http://127.0.0.1:5173/dont-trust-me/.

## Controles

- **A/D** ou **←/→**: mover.
- **Espaço**, **W** ou **↑**: pular. Segure para um salto mais alto.
- **E**: entrar em uma porta. Na sala com duas portas, a escolha exige E. Nas demais, caminhar até a porta também avança.
- **R**: reiniciar a sala.
- **Esc**: pausar ou continuar.
- **? Uma pista?**: mostrar ou esconder uma dica.
- No celular: direcional e botões de pulo e interação permitem toques simultâneos.

Pular inclui uma pequena tolerância nas bordas e uma janela para antecipar o comando antes de aterrissar. Uma queda reinicia a sala rapidamente. A pausa é real; ocultar a aba ou perder o foco também pausa.

## Progresso

Salas desbloqueadas, sala atual, erros, escolhas da porta vermelha, conclusão, menor número de erros e preferência de som são salvos no LocalStorage na chave `dont-trust-me-v1`. O NOX usa suas próprias chaves. O final reage às escolhas anteriores. A campanha pode ser revisitada pelo seletor; jogar novamente reinicia a contagem de erros, preservando as salas desbloqueadas.

O relógio do final mede o tempo ativo da sessão atual. O reinício manual não conta como morte. Se o navegador bloquear o armazenamento, o jogo continua funcionando, mas o progresso não persiste ao fechar.

## Arquivos

- `src/engine.ts`: física, colisões, regras das salas e eventos; independente do navegador.
- `src/render.ts`: cenário, personagem, portas, partículas e iluminação em Canvas.
- `src/main.ts`: interface, teclas e toque, persistência, transições e loop fixo de 120 Hz.
- `src/audio.ts`: efeitos de salto, erro, abertura e vitória.
- `src/style.css`: interface de desktop e celular.
- `scripts/check-game.mjs`: simula soluções reais de todas as salas e verifica armadilhas, reinício, memória e controles invertidos.

## Soluções (spoilers)

1. Ande até a porta. O narrador diz a verdade.
2. Pule o buraco, apesar da ordem.
3. Atravesse o buraco e escolha a porta azul com E. A vermelha devolve à entrada e conta um erro.
4. Pule sobre a placa vermelha. Pisá-la ativa os espinhos conectados pelo fio. É possível sobreviver à armadilha com outro salto.
5. Ande para gerar energia. A porta abre após acumular distância; ficar parado não ajuda.
6. Os controles estão espelhados, como mostram as setas no cenário. Atravesse o buraco.
7. Ignore a janela do narrador e caminhe até a saída. O botão CONTINUAR devolve ao começo da sala.

O estilo visual é produzido em código. Nenhuma imagem externa ou pacote novo é necessário para jogar.


## Versão 2: três atos, 24 salas

As salas 1–7 mantêm a campanha original. A sala 8 conclui o primeiro ato com o pulo desativado e um terminal que constrói uma ponte. O segundo ato explora regras físicas e o terceiro combina mecanismos e memória.

| Sala | Mecânica / solução (spoilers) |
|---|---|
| 08 | Pulo desativado: use E no terminal e atravesse a ponte. |
| 09 | Mola e balsa: use o impulso, pouse na plataforma móvel e espere a margem direita para saltar. |
| 10 | Espinhos no teto: ande, sem pular. |
| 11 | Ponte invisível: as partículas e pontos azuis revelam o chão. |
| 12 | Scanner de calma: fique parado na marca azul por três segundos. |
| 13 | Porta que foge: ela muda para a esquerda quando você se aproxima. |
| 14 | Gravidade lunar: segure o salto para cruzar um vão maior. |
| 15 | Pulo duplo: solte e aperte de novo no ar, já perto do fim do primeiro salto. |
| 16 | Semáforo: verde permite mover; vermelho pune movimento na zona monitorada. |
| 17 | Terminais: ative 2 → 1 → 3, com E perto de cada um. |
| 18 | Chave suspensa: salte para coletar antes de entrar na porta. |
| 19 | Retorno: alcance o marco da direita, volte à marca da esquerda e siga para a saída. |
| 20 | Teclas trocadas: E pula. |
| 21 | Balsa de contato: mantenha E pressionado ao embarcar, viajar e saltar para a margem. |
| 22 | Piso falso: pule a ponte rachada, que é apenas um desenho. |
| 23 | Porta temporizada: ative o terminal, pule os espinhos e chegue em até 5,8 segundos pelos patamares elevados. E permite rearmar o temporizador. |
| 24 | Final combinado: pegue a chave no salto, ative 2 → 1; após o 2, os controles se invertem e o pulo desliga. A saída fica à esquerda. E em qualquer terminal já ligado limpa a sequência e restaura o pulo. |

### Música e mensagens

O botão ♫ abre os controles de música e volume. O botão ♪ silencia todo o áudio. A trilha original tem 16 compassos em loop, a 116 BPM, com melodia, arpejos, baixo e percussão; o tom varia entre os três atos. As preferências persistem. A música começa após uma interação do jogador e continua no menu inicial, na pausa, no seletor, nas transições e no final. Apenas ocultar a aba ou silenciar o áudio interrompe a trilha. O botão OUVIR TRILHA no menu permite ativá-la antes de começar; a primeira interação é necessária pelas regras de áudio do navegador. O sequenciador agenda apenas uma pequena janela de áudio por vez.

O narrador tem respostas específicas para armadilhas, erros, interações, inatividade e a conclusão de cada sala. As mensagens de inatividade não aparecem durante o puzzle de ficar parado.

### Compatibilidade do progresso

A chave `dont-trust-me-v1` foi mantida. O campo `campaignVersion: 2` diferencia as campanhas. Uma campanha antiga concluída libera a sala 8 e preserva erros e escolhas. Campanhas parciais mantêm a sala atual. A conclusão e o recorde antigo são reiniciados para representar a nova campanha completa.

### Desenvolvimento e verificações

`npm run check:trust` verifica soluções físicas das 24 salas, armadilhas, migração de progresso, notas válidas nos três atos e controle do sequenciador de áudio. O tipo de sala fica em `src/engine.ts`, as reações em `src/dialogue.ts` e a migração em `src/progress.ts`.

Somente no servidor de desenvolvimento, `?room=17` abre diretamente uma sala para revisão. Esse modo não grava progresso. A compilação de produção ignora esse parâmetro.


## Imersão, mapas móveis e charadas

Nove salas receberam geometria própria: arquivo suspenso, poço dos sinos com elevador, travessia de balsa, observatório partido, escadaria de pulo duplo, corredor pendular, balsa de contato, sala de serras e galeria com patrulha. As outras têm paletas próprias. Plataformas móveis transportam o personagem; serras têm colisão circular e movimento determinístico. O cenário e a física usam a mesma posição dos objetos, e a pausa congela ambos.

As charadas em `src/riddles.ts` aparecem somente ao pedir uma pista. Os textos e o título Gravado na pedra foram retirados do cenário. O botão de dica tem três estados: pista indireta, ajuda explícita e esconder. Foram retiradas respostas escritas no cenário, como a ordem numérica dos terminais, a identificação da porta correta e comandos imperativos de solução.

As fases intermediárias avançam automaticamente após 1,1 segundo, com uma mensagem discreta na própria sala. Apenas a conclusão da campanha mantém uma tela final. A transição é controlada por tempo de jogo em `src/flow.ts`: pausar congela a contagem; reiniciar ou escolher outra sala cancela a transição. O progresso já aponta para a próxima sala ao concluir a anterior.

No final, qualquer terminal ativo pode ser desmarcado com E. Isso limpa a sequência, restaura a orientação dos controles e libera o pulo, preservando uma chave que já tenha sido coletada. Os testes cobrem a recuperação tanto após o primeiro terminal como após a sequência inteira.

As 24 salas e seus índices foram mantidos, preservando o progresso da versão anterior. Os testes simulam trajetórias sem mortes pelos mapas redesenhados, embarque e transporte em balsas, colisão com serras, transições automáticas e continuidade da música em menus.

