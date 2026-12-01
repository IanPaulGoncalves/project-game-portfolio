export type JournalEntry = { id: string; title: string; text: string };
export const lockerCode = (chapter: number) => String(1000 + (chapter * 173 + 1370) % 9000);
export const recordingText = 'Registro da equipe Aurora. O corredor reage aos nossos passos. Os rastejadores seguem o som. Os vigias procuram o feixe da lanterna. Guardamos dois fusíveis, um na oficina e outro no arquivo. Se os sinos tocarem, não siga o ruído. Volte ao santuário.';

export function chapterEntry(chapter: number): JournalEntry {
  const pages = [
    'Viemos mapear as ruínas para a equipe Aurora. Os sinos foram instalados por nós para avisar sobre movimento. Ontem tocaram quando todos dormiam.',
    'As marcas de giz mudam de lugar quando não estamos olhando. Alguns passos são ecos. Outros param exatamente quando nós paramos.',
    'Os rastejadores seguem vibrações e barulho. Os vigias se aproximam do feixe da lanterna. Apagar a luz pode ganhar tempo.',
    'O santuário continua protegido. As criaturas evitam o círculo entalhado no chão. Deixei um rádio e suprimentos perto do banco.',
    'Não confie em toda sombra. Um vulto atravessou a galeria e desapareceu na parede. O barulho da queda seguinte era real.',
    'A energia do portal foi dividida em dois fusíveis. Guardamos um na oficina e o outro junto a estas páginas.',
    'Atirar nos sinos desvia os rastejadores. Faça isso antes que vejam você. O vigia continua procurando a luz.',
    'As tábuas rachadas aguentam passos lentos. A corrida as quebra. Vi armadilhas fecharem quando acertadas por um virote.',
    'Os selos não foram feitos para abrir a passagem. Eles mantinham alguma coisa presa aqui. Agora o gerador responde a vozes.',
    'Se alguém encontrar estas páginas, procure a última saída. Eu deixei a luz do santuário acesa. Não espere que os passos alcancem você.',
  ];
  return { id: 'aurora-' + chapter, title: 'Relatório Aurora ' + String(chapter + 1).padStart(2, '0'),
    text: pages[chapter % pages.length] + ' A combinação do armário de provisões é ' + lockerCode(chapter) + '.' };
}
