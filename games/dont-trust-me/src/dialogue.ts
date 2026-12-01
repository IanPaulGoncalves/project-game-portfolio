import type { Game } from './engine';
const mistakes = [
  'Era uma hipótese. Aparentemente, uma hipótese ruim.',
  'O chão ganhou essa discussão.',
  'Mais uma tentativa. Eu finjo que não vi.',
  'Pelo lado bom: agora você sabe.',
  'Isso foi muito educativo. Para mim.',
  'Não foi uma queda. Foi pesquisa de campo.',
  'Você está se aproximando. Da solução, espero.',
  'Eu até avisaria. Mas temos uma reputação a manter.',
];
export function deathLine(game: Game, wrong=false) {
  if(wrong)return ['Eu disse segura. Não disse para quem.','Você ainda gosta de vermelho?','A porta vermelha também sentiu sua falta.'][(game.redChoices-1)%3];
  if(game.type==='button'&&game.triggered)return 'Eu avisei sobre o botão. Literalmente.';
  if(game.type==='traffic')return 'A luz estava vermelha. Minha consciência também.';
  if(game.type==='fakefloor')return 'Era um desenho de chão. Um desenho muito convincente.';
  if(game.type==='ceiling')return 'Talvez menos entusiasmo no próximo salto.';
  if(game.type==='hold')return 'Você soltou. Eu só observei.';
  return mistakes[(game.deaths+game.level*3)%mistakes.length];
}
const idle = [
  'Está pensando ou só apreciando a arquitetura?',
  'Sem pressão. Exceto a psicológica.',
  'Posso esperar. Sou praticamente feito de paciência.',
  'Tem uma pista ali embaixo. Não fui eu que escrevi.',
  'Você está desconfiando do silêncio também?',
  'As portas não vão a lugar algum. Quer dizer… quase nunca.',
];
export function idleLine(level:number,count:number){return idle[(level+count)%idle.length];}
