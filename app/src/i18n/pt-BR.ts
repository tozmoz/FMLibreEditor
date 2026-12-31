// The Brazilian Portuguese text of the UI: the same shape as `en.ts` (a missing or extra key fails the build). The
// comments in `en.ts` say what each string is for.
//
// The football words are the ones a Brazilian player says (goleiro, zagueiro, time, torcedores), chosen from the
// words of FM's Brazilian community and not yet matched against the game's own list: `languages.fmf` only holds the
// European Portuguese, so someone with the game open should check attributes, positions, jobs and squad statuses.

import type {
  CheckKey,
  Concern,
  EditEntity,
  Entity,
  ExportEntity,
  ExportFormat,
  GraphicsCounts,
  MassPreview,
  OpportunityKind,
  PlayerSort,
  SessionChoice,
  SquadSort,
  StaffSort,
  Storefront,
} from "../types";
import type { OperationKind } from "../massDraft";
import { fieldName } from "./fieldNames";
import { reasonText } from "./reasons";
import type { ErrorTexts, Strings } from "./en";
import { REASONS_PT_BR } from "./reasons/pt-BR";

const numbers = new Intl.NumberFormat("pt-BR");
const percents = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** A count or an amount with the thousands separators of the language: "12.345". */
const format = (value: number) => numbers.format(value);

/** "Nenhuma alteração", "1 alteração", "3 alterações", "12.345 alterações". */
const changeCount = (count: number) =>
  count === 0 ? "Nenhuma alteração" : count === 1 ? "1 alteração" : `${format(count)} alterações`;

/** "1 jogador", "12 jogadores". */
const playerCount = (count: number) => (count === 1 ? "1 jogador" : `${format(count)} jogadores`);

/** "1 valor mantido", "12 valores mantidos". */
const valuesLeftAlone = (count: number) =>
  count === 1 ? "1 valor mantido" : `${format(count)} valores mantidos`;

/** "237 jogadores", "1 jogador", "237 funcionários", "1 funcionário", "12 clubes", "1 clube". */
const entityCount: Record<Entity, (count: number) => string> = {
  player: (count) => (count === 1 ? "1 jogador" : `${format(count)} jogadores`),
  staff: (count) => (count === 1 ? "1 funcionário" : `${format(count)} funcionários`),
  club: (count) => (count === 1 ? "1 clube" : `${format(count)} clubes`),
};

/** What each list holds, in the plural. */
const entityNouns: Record<Entity, string> = { player: "jogadores", staff: "funcionários", club: "clubes" };

/**
 * Squad statuses, by the codes contracts hold them as; named after the game's contract screen, which has no Brazilian
 * Portuguese. 15 to 18, 20 and 21 are goalkeepers' (21 is the game's "Emergency Backup" too).
 */
const SQUAD_STATUSES: Partial<Record<number, string>> = {
  1: "Craque do time",
  2: "Jogador importante",
  3: "Titular absoluto",
  4: "Jogador do elenco",
  5: "Reserva decisivo",
  7: "Jogador de composição",
  9: "Reserva de emergência",
  10: "Promessa em ascensão",
  11: "Promessa para o futuro",
  13: "Jovem",
  14: "Titular do time B",
  15: "Goleiro titular",
  16: "Goleiro das copas",
  17: "Goleiro da copa nacional",
  18: "Goleiro da copa continental",
  20: "Reserva",
  21: "Reserva de emergência",
  22: "Fora dos planos",
};

/** The kinds of contract, by the codes contracts hold them as; 8, 10 and 11 are the MLS's, and the game
 * shows 8 and 11 under one name. */
const CONTRACT_TYPES: Partial<Record<number, string>> = {
  0: "Contrato de meio período",
  1: "Contrato de tempo integral",
  2: "Contrato de amador",
  3: "Contrato de base",
  4: "Sem contrato",
  8: "Contrato profissional",
  10: "Contrato profissional com salário mínimo",
  11: "Contrato profissional",
};

/**
 * Sentences for the failures of the Rust commands, by code (see `describeError` in format.ts). Each gets the values
 * the failure names, its amounts and dates already written out; fields come as keys, which `fieldName` names. A code
 * a dictionary leaves out shows the English message the command sent.
 */

/** The name of the field a failure names. */
/** The reasons the Rust side gives for a field that cannot be changed some way. */
const UNSUPPORTED: Partial<Record<string, string>> = {
  "the player's age is not known": "a idade do jogador não é conhecida",
  "the template has no value for his age": "o modelo não tem um valor para a idade dele",
};

const field = (key: string | undefined) => fieldName(ptBR, key ?? "");

/** A day the commands name as "20280131", written out: "31 de janeiro de 2028". */
const dayText = (value: string | undefined) => {
  const [y, m, d] = [Number(value?.slice(0, 4)), Number(value?.slice(4, 6)), Number(value?.slice(6, 8))];
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
};

/** What a check is about, from the key a failure gives, with a capital: "Contratos". */
const checkName = (key: string | undefined) => {
  const name = (ptBR.checks as Partial<Record<string, string>>)[key ?? ""] ?? key ?? "";
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/** Messages for the commands' failures, in Portuguese. */
const errors: ErrorTexts = {
  "subs.notInLayout": () => "As regras de substituição não estão disponíveis.",
  "subs.notOffered": () => "Esta regra de substituição não pode ser selecionada.",
  "subs.noSettings": () => "Nenhuma fase iniciada desta competição tem regras de substituição.",
  "team.nobodyInjured": () => "Ninguém neste time está lesionado.",
  "recurring.none": () => "O jogador não tem nenhuma lesão recorrente para remover.",
  "development.targetDate": () => "Escolha uma data depois da data do jogo.",
  "development.targetLow": (p) =>
    p.ability ? `Ele já tem ${p.ability} de habilidade atual: escolha mais.` : "Ele já tem essa habilidade atual.",
  "development.targetHigh": (p) =>
    p.potential ? `Isso passa do potencial dele, ${p.potential}.` : "Isso passa do potencial dele.",
  "development.targetFast": () => "Precisaria de mais de +20 por mês: escolha uma data mais distante ou uma meta menor.",
  "team.noCohesion": () =>
    "O editor não consegue ler o entrosamento deste time: esta versão do jogo ainda não foi verificada para isso, ou nenhum jogador tem registro no clube.",
  "boost.noDate": () =>
    "O editor não consegue ler a data do jogo, então não sabe quando o dia da partida termina.",
  "boost.noMatch": (p) =>
    p.next
      ? "Este time não joga hoje: o reforço vale só para um dia de partida. " +
        `A próxima partida dele é em ${dayText(p.next)}.`
      : "Este time não joga hoje: o reforço vale só para um dia de partida.",
  "boost.noFixtures": () =>
    "O editor não consegue ler as partidas nesta versão do jogo, então não sabe quando é dia de partida.",
  "template.name": () => "Dê um nome ao modelo.",
  "template.empty": () => "Nenhuma das alterações selecionadas é um valor que um modelo possa guardar.",
  "template.mixed": () => "Um modelo guarda valores de um só tipo. Selecione só alterações de jogadores, de funcionários ou de clubes.",
  "template.full": () => "Não há espaço para outro modelo. Exclua um antes.",
  "template.files": (p) => `Não foi possível ler ou salvar os modelos: ${p.reason}`,
  "template.taken": (p) => `Já existe um modelo chamado ${p.name}.`,
  "template.notOne": () => "Isto não é um modelo do FMLibreEditor.",
  "template.unknownPart": (p) => `Esta versão não conhece “${p.part}” no modelo. Ele pode ser de uma versão mais nova.`,
  "template.step": (p) => `Não é possível ler a alteração ${p.number} do modelo.`,
  "template.condition": (p) =>
    `A condição de ${p.field === "age" ? "Idade" : field(p.field)} precisa de um mínimo ou um máximo, o menor primeiro.`,
  "template.tooLong": (p) => `Um modelo comporta até ${p.steps} alterações e ${p.conditions} condições.`,
  "template.none": (p) => `Não há modelo chamado ${p.name}.`,
  "package.files": (p) => `Não foi possível ler ou salvar os pacotes: ${p.reason}`,
  "package.full": () => "Não há espaço para outro pacote. Exclua um antes.",
  "package.taken": (p) => `Já existe um pacote chamado ${p.name}.`,
  "package.name": () => "Dê um nome ao pacote.",
  "package.none": (p) => `Não há pacote chamado ${p.name}.`,
  "package.outOfDate": () => "Esta prévia está desatualizada. Abra o pacote de novo.",
  "package.nothing": () => "Nenhuma dessas alterações cabe em um pacote: ele guarda valores e regras de elenco.",
  "package.notOne": () => "Isto não é um pacote do FMLibreEditor.",
  "package.unknownPart": (p) => `Esta versão não conhece “${p.part}” no pacote. Ele pode ser de uma versão mais nova.`,
  "package.part": (p) => `Não é possível ler a parte ${p.number} do pacote.`,
  "package.empty": () => "O pacote está vazio.",
  "package.noPlace": () => "Escolha para quem é o cenário.",
  "package.amount": (p) => `Digite um número de ${p.min} a ${p.max}.`,
  "package.tooLong": (p) => `Um pacote comporta até ${p.parts} partes e ${p.named} pessoas e clubes pelo nome.`,
  "package.tooMany": (p) => `A parte ${p.number} do pacote vale para ${p.count} de uma vez. O máximo é ${p.limit}.`,
  "rule.unavailable": () => "O editor não pode mudar as regras de elenco nesta versão do jogo.",
  "automation.noName": () => "Dê um nome à automação.",
  "automation.noSteps": () => "Escolha o que fazer pelo time.",
  "automation.past": () => "Esse dia já passou no jogo.",
  "automation.number": (p) => `Escolha um número de ${p.min} a ${p.max}.`,
  "automation.full": (p) => `Uma carreira tem até ${p.limit} automações. Exclua uma antes.`,
  "automation.none": () => "Esta automação não existe mais.",
  "automation.noClub": () => "Nenhum dos técnicos do save comanda um clube.",
  "automation.tooMany": (p) => `Valeria para ${p.count} de uma vez. O máximo é ${p.limit}.`,
  "automation.files": (p) => `Não foi possível salvar as automações: ${p.reason}`,
  "automation.noCareer": () => "As automações são de uma carreira, e este save não tem técnico.",
  "automation.noDate": () => "O editor não consegue ler a data do jogo.",
  "guard.closed": () => "Sua carreira realista não permite este tipo de alteração.",
  "guard.hidden": () => "Sua carreira realista oculta este valor, então ele não pode ser alterado.",
  "realistic.noForecast": () => "Sua carreira realista oculta aquilo em que uma previsão se baseia.",
  "realistic.unknown": () => "Seus olheiros ainda não conhecem bem este jogador.",
  "realistic.files": (p) => `Não foi possível salvar as regras: ${p.reason}`,
  "career.none": () => "Este save não tem técnico.",
  "recipe.outOfDate": () => "Esta prévia está desatualizada. Abra-a de novo.",
  "freezer.limits": (p) =>
    `Os limites precisam estar em ordem e entre ${p.min} e ${p.max}.`,
  "freezer.until": () => `Esse dia já passou.`,
  "freezer.within": (p) => `Limites de congelamento seguram ${field(p.field)}: o valor fica como está.`,
  "freezer.held": (p) => `Limites de congelamento seguram ${field(p.field)}. Retire-os antes de desfazer isto.`,
  "team.noTactics": () =>
    "O editor não consegue ler o quanto este time conhece a tática: esta versão do jogo ainda não foi verificada para isso, ou o time não joga com uma tática que você escolhe.",
  "edit.unknownField": (p) => `Não existe um campo editável “${p.field}” aqui.`,
  "edit.outOfRange": (p) => `${p.value} não é um valor válido para ${field(p.field)}: aceita de ${p.min} a ${p.max}.`,
  "edit.notADate": (p) => `${p.value} não é uma data válida para ${field(p.field)}.`,
  "edit.notAChoice": (p) => `${p.value} não é um dos valores que ${field(p.field)} aceita.`,
  "edit.goalkeepersOnly": () => "Este status é só para goleiros.",
  "edit.outfieldOnly": () => "Este status não é para goleiros.",
  "edit.taken": (p) => `O número ${p.value} já está em uso: ${p.name ?? `o jogador com UID ${p.uid}`} usa essa camisa.`,
  "edit.unsupported": (p) => `${field(p.field)} não pode ser alterado dessa forma: ${UNSUPPORTED[p.reason] ?? p.reason}.`,
  "edit.noRecord": (p) => `${field(p.field)} não pode ser alterado aqui: o registro está ausente ou não confere.`,
  "edit.unset": (p) => `${field(p.field)} não está definido no jogo, então foi mantido como está.`,
  "edit.implausible": (p) => `${field(p.field)} mostra ${p.value}, valor que ele não pode ter; foi mantido como está por segurança.`,
  "edit.notApplied": (p) => `${field(p.field)}: foi gravado ${p.wrote}, mas a leitura devolveu ${p.read}.`,
  "edit.conflict": (p) => `${field(p.field)} agora é ${p.found}, não ${p.expected}: o jogo o alterou depois.`,
  "move.sellOn": () => "Digite um percentual de 1 a 50.",
  "move.sellOnLayout": () => "Esta versão do jogo não aceita percentual da próxima venda.",
  "move.profitShare": () => "Digite um percentual do lucro de 1 a 50.",
  "move.profitShareLayout": () => "Esta versão do jogo não aceita percentual do lucro da próxima venda.",
  "move.bothShares": () => "O jogo paga só um percentual da próxima venda: informe o da venda ou o do lucro, não os dois.",
  "move.outOfRange": (p) => `${p.value} não é um valor válido para ${field(p.field)}: aceita de ${p.min} a ${p.max}.`,
  "loan.end": (p) => `O empréstimo deve terminar depois da chegada dele e, no máximo, junto com o contrato: de ${dayText(p.earliest)} a ${dayText(p.latest)}.`,
  "arrange.day": (p) =>
    p.latest === "0"
      ? `A transferência pode ser em ${dayText(p.earliest)} ou depois.`
      : `A transferência deve ser entre ${dayText(p.earliest)} e ${dayText(p.latest)}: depois de hoje e enquanto ele tem contrato com o clube que deixa.`,
  "arrange.underWay": () => "O jogador já tem uma transferência combinada, ou uma proposta ainda sem resposta. Uma combinada pode ser cancelada em “Transferências futuras”.",
  "arrange.leftClub": () => "Ele já deixou o clube com o qual esta transferência foi acertada.",
  "arrange.dayOver": (p) => `O dia dela, ${dayText(p.day)}, já passou: combine a transferência de novo.`,
  "move.noValue": () => "O jogo não dá a ele um valor: escolha o mesmo preço para cada um.",
  "arrange.notPending": () => "Esta transferência não espera mais o dia dela: o jogo já a fez, ou ela foi cancelada.",
  "arrange.clauseLayout": () =>
    "Esta versão do jogo não aceita parcelas, bônus, preço de recompra nem contribuição para o salário.",
  "arrange.buyBackDays": (p) =>
    `O preço de recompra deve valer a partir de ${dayText(p.earliest)}, no mínimo, e até um dia posterior.`,
  "arrange.competition": (p) => `O jogo não tem competição com o UID ${p.uid}.`,
  "move.tooMany": (p) => `No máximo ${p.most} jogadores podem ser transferidos de uma vez.`,
  "registration.tooMany": (p) => `No máximo ${p.most} jogadores podem ser inscritos de uma vez.`,
  "registration.notHere": () => "Este jogador não joga mais neste clube.",
  "window.days": (p) => `A janela deve abrir e fechar entre ${dayText(p.first)} e ${dayText(p.last)}.`,
  "window.fixed": () => "O próprio jogo define esta janela, então ela não pode ser alterada.",
  "relation.bond": () => "Informe uma força de 1 a 100 e, se ele gosta, também um motivo.",
  "relation.gone": () => "Ele não tem mais essa relação; recarregue os dados e tente de novo.",
  "language.unknown": () => "O jogo não tem esse idioma.",
  "tendency.unknown": () => "O jogo não tem essa tendência, ou não com essa força.",
  "knowledge.unknown": () => "Ninguém pode conhecer esse país, ou não tão bem.",
  "language.native": () => "É o idioma nativo dele: o nível não pode ser alterado.",
  "person.layout": () => "O editor não consegue ler esta parte de uma pessoa nesta versão do jogo.",
  "promise.gone": () => "O jogo não tem mais essa promessa; recarregue os dados e tente de novo.",
  "promise.held": () =>
    "O jogo guarda essa promessa também em um lugar que o editor não conhece, então ela não foi alterada.",
  "promise.day": (p) => `A promessa pode terminar entre ${dayText(p.earliest)} e ${dayText(p.latest)}.`,
  "club.recordGone": () => "O clube não tem mais isso; recarregue os dados e tente de novo.",
  "club.recordSame": () => "O clube já tem isso.",
  "club.recordTerms": () => "Um dos valores, dias ou números não é dos que o jogo aceita aqui.",
  "loan.noModel": () =>
    "O jogo não tem nenhum empréstimo em andamento para servir de modelo a este. Tente de novo depois que um dia passar no jogo.",
  "names.unknown": () =>
    "O editor não encontra onde o jogo guarda os nomes das pessoas nesta versão, então não consegue alterá-los.",
  "names.noRoom": (p) =>
    `O jogo não tem espaço para ${({ first: "mais um nome", last: "mais um sobrenome", common: "mais um nome popular" } as Record<string, string>)[p.table] ?? "mais um nome"} novo neste momento. ` +
    "Ele abre espaço sozinho conforme novos jogadores e funcionários chegam; ou salve o jogo, carregue o save de novo e tente outra vez.",
  "names.same": () => "Esse já é o nome.",
  "names.bad": (p) =>
    `O nome ou o sobrenome não pode ficar vazio, e nenhum nome pode começar ou terminar com espaço, ter caracteres de controle ou passar de ${p.max} bytes.`,
  "export.failed": (p) => `Não foi possível gravar o arquivo: ${p.reason}`,
  "export.notAllowed": (p) =>
    `O FMLibreEditor não pode gravar em ${p.folder}. Se o macOS perguntou se ele pode usar a pasta Documentos, permita ` +
    "em Ajustes do Sistema › Privacidade e Segurança › Arquivos e Pastas e exporte de novo.",
  "export.openFailed": (p) => `Não foi possível abrir: ${p.reason}`,
  "guard.unknownBuild": () =>
    "O FMLibreEditor não foi verificado com esta versão do jogo, então não grava nela. “Editar mesmo assim”, no " +
    "aviso no topo, liga a edição.",
  "guard.failed": (p) =>
    `${checkName(p.check)} não conferiu nesta versão do jogo, então o FMLibreEditor deixa esses dados como estão.`,
  "guard.saveChanged": () =>
    "O jogo carregou um save ou voltou ao menu principal depois que o FMLibreEditor o leu, então nada é alterado " +
    "até você recarregar os dados.",
  "memory.noBridge": () =>
    "O macOS não deixa o FMLibreEditor entrar no jogo: o jogo foi iniciado sem a ponte do FMLibreEditor. Configure " +
    "a ponte e inicie o jogo de novo pela Steam.",
  "staff.directorTaken": (p) =>
    `${p.name ?? "Outra pessoa"} já é o diretor de futebol do clube. Dê a este funcionário outra função ` +
    `lá, ou mova ${p.name ?? "essa pessoa"} primeiro.`,
  "staff.team": () => "Escolha uma equipe deste clube.",
  "staff.teamJob": () => "Esta função só está disponível na equipe principal.",
  "staff.managerTaken": (p) =>
    `${p.name ?? "Outra pessoa"} já é o treinador da equipe. Dê a este funcionário outra função lá, ou ` +
    `mova ${p.name ?? "essa pessoa"} primeiro.`,
  "staff.yourClub": () =>
    "Você treina este clube. Dê a este funcionário outra função lá: o FMLibreEditor nunca toma o seu lugar.",
  "staff.noJob": () => "Escolha a função que a pessoa assume no clube.",
  "staff.noModel": (p) =>
    p.staff === "0"
      ? "Este clube não tem funcionários: o jogo não mantém nenhum em clubes de ligas que não são jogáveis neste save."
      : "Nenhum funcionário deste clube tem um contrato integral próprio para servir de modelo a um novo.",
  "scout.noClub": () => "Você não treina nenhum clube neste save, então não há para quem observar jogadores.",
  "scout.noTactic": (p) => `Não foi possível ler a tática de ${p.club} no jogo.`,
  "scout.notPlaced": () => "O jogador não está em uma posição da tática.",
  "scouting.noTactic": () => "O jogo não tem tática para este time.",
  "season.unavailable": () => "As estatísticas dos jogadores não podem ser lidas nesta versão do jogo.",
  "scout.ownPlayer": (p) => `${p.name} já está no seu clube.`,
  "watch.noList": () => "Essa lista de acompanhamento não existe mais.",
  "watch.noName": () => "Dê um nome à lista.",
  "watch.full": () => "O app não guarda mais listas, nem mais jogadores em uma lista.",
  "watch.files": (p) => `Não foi possível salvar as listas de acompanhamento: ${p.reason}`,
  "scout.unknownRole": (p) => `O editor não conhece a função ${p.role}.`,
  "setup.steamRunning": () =>
    "A Steam está aberta, então as opções de inicialização do FM27 foram mantidas; a ponte em si está instalada. Feche a Steam e " +
    "tente de novo, ou digite você mesmo a opção de inicialização na Steam.",
};

/**
 * The kinds of contract clauses and bonuses, by the codes contracts hold them as; named as the game's contract
 * screen names them (6, which only the German one was seen in, after what it does). The game shows no 54, 58 or 63.
 */
const CLAUSE_NAMES_EN: Partial<Record<number, string>> = {
  0: "Cláusula de rescisão por valor mínimo",
  1: "Cláusula de rescisão por rebaixamento",
  2: "Cláusula de rescisão por não acesso",
  3: "Aumento salarial anual",
  4: "Aumento salarial por acesso",
  5: "Redução salarial por rebaixamento",
  6: "Cláusula de rescisão para uma função na comissão",
  8: "Percentual da venda futura",
  9: "Percentual do lucro da venda futura",
  10: "Bônus por marca de gols na temporada",
  11: "Renovação de um ano após jogos no campeonato (última temporada)",
  12: "Cláusula de maior salário do elenco",
  13: "Salário após atingir jogos pelo clube no campeonato",
  14: "Aumento salarial por acesso à primeira divisão",
  15: "Redução salarial por rebaixamento da primeira divisão",
  16: "Cláusula de rescisão por valor mínimo (clubes estrangeiros)",
  17: "Cláusula de rescisão por valor mínimo (clubes nacionais de divisão superior)",
  18: "Cláusula de rescisão por valor mínimo (clubes nacionais)",
  19: "Salário após atingir jogos pela seleção",
  20: "Percentual do salário pago pelo patrocinador",
  21: "Percentual da renda dos jogos pago ao jogador",
  22: "Renovação opcional do contrato pelo clube",
  23: "Dispensa de indenização ao clube por função de treinador",
  25: "Renovação de um ano após jogos no campeonato (acesso na última temporada)",
  26: "Renovação de um ano após jogos no campeonato (permanência na última temporada)",
  27: "Cláusula de rescisão por valor mínimo (clubes na Liga dos Campeões da UEFA)",
  28: "Cláusula de contrato garantido da MLS",
  29: "Renovação do contrato após o acesso",
  30: "Cláusula de rescisão por lesão",
  31: "Cláusula de rescisão por valor mínimo (clubes em competição continental)",
  32: "Bônus por jogo disputado",
  33: "Bônus por gol",
  34: "Bônus por jogo sem sofrer gols",
  37: "Bônus por jogo pela seleção",
  38: "Valor por reserva não utilizado",
  39: "Bônus por assistência",
  40: "Bônus por marca de assistências na temporada",
  41: "Bônus por marca combinada de gols e assistências na temporada",
  54: "Não exibido no jogo (54)",
  55: "Cláusula de rescisão ativa por rebaixamento",
  56: "Cláusula de rescisão ativa por não acesso",
  58: "Não exibido no jogo (58)",
  63: "Não exibido no jogo (63)",
};

/** Players' traits (preferred moves), by their bit in the game's mask; named as FMRTE names them. */
const TRAIT_NAMES_EN: readonly (string | undefined)[] = [
  "Corre com a bola pela esquerda",
  "Corre com a bola pela direita",
  "Corre com a bola pelo meio",
  "Entra na área adversária",
  "Infiltra-se pelos corredores",
  "Avança sempre que possível",
  "Faz passes curtos e simples",
  "Tenta passes decisivos com frequência",
  "Chuta de longe",
  "Chuta com força",
  "Chuta colocado",
  "Chuta colocando efeito na bola",
  "Gosta de driblar o goleiro",
  "Gosta de tentar quebrar a linha de impedimento",
  "Usa o lado de fora do pé",
  "Marca o adversário de perto",
  "Provoca os adversários",
  "Discute com a arbitragem",
  "Joga de costas para o gol",
  "Recua para buscar a bola",
  "Joga tabelinhas",
  "Gosta de tentar encobrir o goleiro",
  "Dita o ritmo do jogo",
  "Tenta bicicletas",
  "Procura o passe em vez de tentar finalizar",
  "Não tenta passes em profundidade",
  "Quebra o ritmo do jogo",
  "Toca a bola para além do adversário",
  "Passa a bola para o pé direito antes de driblar",
  "Passa a bola para o pé esquerdo antes de driblar",
  "Segura a bola",
  "Chega atrasado à área adversária",
  "Tenta sair de situações difíceis jogando",
  "Fica sempre na defesa",
  "Evita usar o pé mais fraco",
  "Tenta firulas",
  "Tenta faltas de longa distância",
  "Entra forte nas divididas",
  "Não entra forte nas divididas",
  "Corta para dentro",
  "Fica colado à linha lateral",
  "Anima a torcida",
  "Tenta finalizações de primeira",
  "Tenta passes longos",
  "Gosta de receber a bola no pé",
  "Bate faltas com força",
  "Gosta de driblar o mesmo adversário repetidamente",
  "Gosta de inverter o jogo para o outro lado",
  "Vai se aposentar no auge",
  "Vai jogar futebol pelo maior tempo possível",
  "Tem lateral longo e rasteiro",
  "Corre com a bola com frequência",
  "Raramente corre com a bola",
  "Tenta desenvolver o pé mais fraco",
  "Pivô fixo",
  "Usa lateral longo para iniciar contra-ataques",
  "Evita chutes de longe",
  "Corta para dentro pela ponta esquerda",
  "Corta para dentro pela ponta direita",
  "Cruza cedo",
  "Sai jogando com a bola da defesa",
  // Bits 61 and 62: the game shows no trait for them.
  undefined,
  undefined,
  "Joga com os pés"
];

export const ptBR: Strings = {
  attributes: {
    // Technical
    corners: "Escanteios",
    crossing: "Cruzamentos",
    dribbling: "Drible",
    finishing: "Finalização",
    first_touch: "Domínio de Bola",
    free_kicks: "Cobrança de Falta",
    heading: "Cabeceio",
    long_shots: "Chutes de Fora da Área",
    long_throws: "Laterais Longos",
    marking: "Marcação",
    passing: "Passe",
    penalty_taking: "Cobrança de Pênalti",
    tackling: "Desarme",
    technique: "Técnica",
    // Mental
    aggression: "Agressividade",
    anticipation: "Antecipação",
    bravery: "Coragem",
    composure: "Compostura",
    concentration: "Concentração",
    decisions: "Tomada de Decisão",
    determination: "Determinação",
    flair: "Criatividade",
    leadership: "Liderança",
    off_the_ball: "Movimentação sem a Bola",
    positioning: "Posicionamento",
    teamwork: "Trabalho em Equipe",
    vision: "Visão de Jogo",
    work_rate: "Dedicação",
    // Physical
    acceleration: "Aceleração",
    agility: "Agilidade",
    balance: "Equilíbrio",
    jumping_reach: "Impulsão",
    natural_fitness: "Condição Física Natural",
    pace: "Velocidade",
    stamina: "Resistência",
    strength: "Força",
    // Goalkeeping (first touch and passing are shared with Technical)
    aerial_reach: "Alcance Aéreo",
    command_of_area: "Domínio da Área",
    communication: "Comunicação",
    eccentricity: "Excentricidade",
    handling: "Trabalho com as Mãos",
    kicking: "Chute",
    one_on_ones: "Um contra Um",
    punching: "Socos (Tendência)",
    reflexes: "Reflexos",
    rushing_out: "Saídas do Gol (Tendência)",
    throwing: "Reposição com as Mãos",
    // Hidden
    consistency: "Regularidade",
    dirtiness: "Jogo Sujo",
    important_matches: "Jogos Importantes",
    injury_proneness: "Propensão a Lesões",
    versatility: "Versatilidade",
    // Feet
    left_foot: "Pé Esquerdo",
    right_foot: "Pé Direito",
  },

  staffAttributes: {
    // Coaching
    attacking: "Ataque",
    defending: "Defesa",
    fitness: "Preparo Físico",
    goalkeeping: "Goleiros",
    possession: "Posse de Bola",
    set_pieces: "Bolas Paradas",
    tactical: "Tática",
    technical: "Técnica",
    working_with_youngsters: "Trabalho com Jovens",
    // Mental
    authority: "Autoridade",
    determination: "Determinação",
    motivating: "Motivação",
    people_management: "Gestão de Pessoas",
    // Knowledge
    data_analysis: "Análise de Dados",
    judging_ability: "Avaliação da Habilidade do Jogador",
    judging_potential: "Avaliação do Potencial do Jogador",
    judging_staff: "Avaliação da Habilidade de Funcionários",
    negotiating: "Negociação",
    tactical_knowledge: "Conhecimento Tático",
    // Medical
    physiotherapy: "Fisioterapia",
    sports_science: "Ciência do Esporte",
  },

  personality: {
    adaptability: "Adaptabilidade",
    ambition: "Ambição",
    loyalty: "Lealdade",
    pressure: "Pressão",
    professionalism: "Profissionalismo",
    sportsmanship: "Espírito Esportivo",
    temperament: "Temperamento",
    controversy: "Polêmica",
  },

  personalityTypes: {
    modelCitizen: "Cidadão-modelo",
    perfectionist: "Perfeccionista",
    temperamental: "Temperamental",
    bornLeader: "Líder natural",
    charismaticLeader: "Líder carismático",
    leader: "Líder",
    modelProfessional: "Profissional exemplar",
    professional: "Profissional",
    slack: "Preguiçoso",
    casual: "Descontraído",
    driven: "Motivado",
    mercenary: "Mercenário",
    fickle: "Inconstante",
    veryAmbitious: "Muito ambicioso",
    ambitious: "Ambicioso",
    determined: "Determinado",
    unambitious: "Acomodado",
    unsporting: "Desleal",
    realist: "Realista",
    honest: "Honesto",
    sporting: "Íntegro",
    easilyDiscouraged: "Pouco perseverante",
    lowDetermination: "Pouco determinado",
    devoted: "Dedicado",
    veryLoyal: "Muito leal",
    loyal: "Leal",
    spineless: "Influenciável",
    lowSelfBelief: "Baixa autoestima",
    ironWilled: "Muito determinado",
    resilient: "Persistente",
    lightHearted: "Bem-humorado",
    spirited: "Cheio de energia",
    resolute: "Decidido",
    jovial: "Alegre",
    fairlyDetermined: "Bastante determinado",
    fairlyProfessional: "Razoavelmente profissional",
    fairlyAmbitious: "Bastante ambicioso",
    fairlyLoyal: "Bastante leal",
    fairlySporting: "Bastante íntegro",
    balanced: "Equilibrado",
  },

  /** The abbreviations of the positions, as Brazilian players know them. */
  positions: {
    gk: "GOL",
    sw: "LIB",
    dl: "LE",
    dc: "ZC",
    dr: "LD",
    dm: "VOL",
    ml: "ME",
    mc: "MC",
    mr: "MD",
    aml: "PE",
    amc: "MEI",
    amr: "PD",
    st: "ATA",
    wbl: "ALE",
    wbr: "ALD",
  },

  clubFacilities: {
    training: "Treinamento",
    youth_facilities: "Instalações da Base",
    youth_coaching: "Treinadores da Base",
    youth_recruitment: "Captação da Base",
    /** Only a club with finances has it. */
    corporate: "Camarotes Corporativos",
  },

  supporterTraits: {
    loyalty: "Lealdade",
    passion: "Paixão",
    patience: "Paciência",
    affluence: "Poder Aquisitivo",
    temperament: "Temperamento",
    expectations: "Expectativas",
  },

  /** The kinds of supporters, in the order of the supporter-mix bar. */
  supporterMix: {
    hardcore: "Fanáticos",
    core: "Fiéis",
    family: "Família",
    fair_weather: "Modinhas",
    corporate: "Corporativos",
    casual: "Ocasionais",
  },

  /** FM's job codes as stored in contracts. */
  jobs: {
    1: "Jogador",
    2: "Preparador",
    4: "Presidente do Conselho",
    6: "Diretor",
    10: "Diretor de Futebol",
    12: "Fisioterapeuta",
    14: "Olheiro",
    16: "Treinador Principal",
    20: "Treinador Adjunto",
    22: "Treinador de Bolas Paradas",
    26: "Preparador Físico",
    34: "Preparador de Goleiros",
    38: "Médico-Chefe",
    40: "Cientista Esportivo Chefe",
    44: "Olheiro-Chefe",
    46: "Médico do Clube",
    48: "Cientista Esportivo",
    50: "Fisioterapeuta-Chefe",
    58: "Analista de Recrutamento",
    60: "Analista de Desempenho",
    62: "Chefe de Análise de Desempenho",
    64: "Diretor das Camadas Jovens",
    66: "Dono",
    70: "Presidente",
    86: "Gestor de Empréstimos",
    88: "Diretor Técnico",
  },

  /** The names of the fields that are not attributes, personality or positions, by key. */
  fields: {
    current_ability: "Habilidade atual",
    potential_ability: "Habilidade potencial",
    height: "Altura (cm)",
    date_of_birth: "Data de nascimento",
    asking_price: "Preço pedido",
    nation: "Nacionalidade",
    city_of_birth: "Cidade de nascimento",
    "reputation.home": "Reputação nacional",
    "reputation.current": "Reputação atual",
    "reputation.world": "Reputação mundial",
    "international.caps": "Jogos pela seleção",
    "international.goals": "Gols pela seleção",
    "international.u21_caps": "Jogos pela seleção sub-21",
    "international.u21_goals": "Gols pela seleção sub-21",
    // What the game changes every day.
    condition: "Energia",
    match_sharpness: "Ritmo de jogo",
    jadedness: "Cansaço acumulado",
    morale: "Moral",
    "contract.wage": "Salário por semana",
    wageShare: "parcela do salário",
    monthlyFee: "taxa mensal",
    optionFee: "opção de compra",
    instalments: "parcelas",
    instalmentMonths: "prazo das parcelas (meses)",
    bonuses: "número de bônus",
    bonus: "bônus",
    bonusCount: "quantidade para o bônus",
    buyBack: "preço de recompra",
    wageContribution: "contribuição para o salário",
    "contract.loyalty_bonus": "Bônus de lealdade por semana",
    "contract.happiness": "Felicidade",
    "contract.playing_time_happiness": "Felicidade com o tempo de jogo",
    "contract.unhappiness": "Motivos de insatisfação",
    "contract.expires": "Fim do contrato",
    "contract.squad_number": "Número da camisa",
    "contract.squad_status": "Status no elenco",
    "contract.transfer_listed": "Na lista de transferências",
    "contract.loan_listed": "Na lista de empréstimos",
    unsackable: "Indemissível",
    "loan.expires": "Fim do empréstimo",
    "loan.option_fee": "Opção de compra",
    "loan.squad_status": "Tempo de jogo combinado (empréstimo)",
    // A member of staff's job, which the change log keeps as a change of its code.
    "contract.job": "Função",
    registration: "Inscrição do elenco",
    permit: "Permissão de trabalho",
    window: "Janela de transferências",
    // A player's ties, which the change log keeps as changes of the nation or club (see `ties`).
    "tie.nationality": "Segunda nacionalidade",
    "tie.trainedInNation": "Formado no país",
    "tie.trainedAtClub": "Formado no clube",
    "tie.workPermit": "Sem necessidade de permissão de trabalho em",
    "bond.club": "Relação com um clube",
    "bond.person": "Relação com uma pessoa",
    language: "Idioma",
    "international.retired": "Aposentadoria da seleção",
    coaching_licence: "Licença de treinador",
    coaching_focus: "Foco do treinamento",
    "preferred_job.first": "Cargo preferido",
    "preferred_job.second": "Segundo cargo preferido",
    knowledge: "Conhecimento de um país",
    // A move to another club, which the change log keeps as a change of the player's club.
    club: "Clube",
    // Healing a player, which the change log keeps as a change of his injuries.
    injuries: "Lesões",
    // Removing recurring injuries, which the change log keeps as a change of them.
    recurring_injuries: "Lesões recorrentes",
    // Setting a player's cohesion with his club, which the change log keeps as a change of it.
    cohesion: "Entrosamento",
    tactics: "Familiaridade tática",
    // Lifting a player's bans, which the change log keeps as a change of his bans.
    bans: "Suspensões",
    // Keeping a player from retiring, which the change log keeps as a change of the date he was to retire on.
    retirement: "Aposentadoria",
    // A change to a player's contract clauses, which the change log keeps as a change of the clause's amount.
    clause: "Cláusula do contrato",
    "clause.amount": "Valor da cláusula",
    "clause.condition": "Condição da cláusula",
    // Making a player the captain or vice-captain of one of a club's teams, which the change log keeps as a change of
    // the club's captain or vice-captain.
    captain: "Capitão",
    vice_captain: "Vice-capitão",
    // A club's own reputation, which has no home, current or world.
    reputation: "Reputação",
    "facilities.training": "Instalações de treinamento",
    "facilities.youth_facilities": "Instalações da base",
    "facilities.youth_coaching": "Treinadores da base",
    "facilities.youth_recruitment": "Captação da base",
    "facilities.corporate": "Camarotes corporativos",
    youth_rating: "Avaliação da base",
    game_importance: "Importância do futebol",
    fa_financial_power: "Poder financeiro da federação",
    fa_patience: "Paciência da federação",
    attendance: "Público",
    min_attendance: "Público mínimo",
    max_attendance: "Público máximo",
    economic_factor: "Fator econômico",
    state_of_development: "Estado de desenvolvimento",
    "finance.balance": "Saldo",
    "finance.transfer_budget": "Orçamento de transferências",
    "finance.wage_budget": "Orçamento salarial (gasto)",
    "finance.total_wage_budget": "Orçamento salarial total",
    "finance.next_transfer_budget": "Orçamento de transferências da próxima temporada",
    "finance.next_wage_budget": "Orçamento salarial da próxima temporada",
    "finance.transfer_revenue": "Parte da receita de vendas",
    "finance.ticket_price": "Preço médio do ingresso",
    "finance.season_ticket_price": "Preço do sócio-torcedor",
    "finance.backing": "Apoio do dono",
    season_tickets: "Sócios-torcedores",
    social_media: "Seguidores nas redes sociais",
    "record.deals": "Contrato de patrocínio",
    "record.debts": "Dívida",
    "record.affiliates": "Clube parceiro",
    "record.objectives": "Visão do clube",
    "record.kits": "Cores dos uniformes",
    "stadium.capacity": "Capacidade do estádio",
    "stadium.name": "Nome do estádio",
    "name.first": "Nome",
    "name.last": "Sobrenome",
    "name.common": "Nome popular",
    "name.full": "Nome completo",
    "stadium.seating": "Capacidade sentada",
    "stadium.used": "Capacidade em uso",
    "stadium.expansion": "Capacidade de ampliação",
    // Prize money a club's league pays, which the change log keeps as a change of the club (see `leaguePrizes`).
    "prize.win": "Premiação da liga por vitória",
    "prize.draw": "Premiação da liga por empate",
    "prize.loss": "Premiação da liga por derrota",
  },

  profile: {
    close: "Fechar perfil",
    addFavourite: "Adicionar aos favoritos",
    removeFavourite: "Remover dos favoritos",
    loading: "Carregando perfil…",
    /** The handle on the left edge of the panel. */
    resize: "Redimensionar o painel do perfil",
    resizeHint: "Arraste para deixar o painel mais largo ou mais estreito; clique duas vezes para restaurar",
    /** Shown where a value is missing. */
    none: "—",

    // Header
    freeAgent: "Sem clube",
    born: "Nascimento",
    height: (cm: number) => `${cm} cm`,
    /** After the input of the height, while the player is edited. */
    heightUnit: "cm",
    uid: "UID",
    currentAbility: "Habilidade atual",
    currentAbilityShort: "HA",
    potentialAbility: "Habilidade potencial",
    potentialAbilityShort: "POT",
    /** Hover text of a potential ability that is set as a range (the game stores it as a negative number). */
    potentialRange: "Potencial definido como faixa",
    recommendedAbility: "Recomendada",
    recommendedAbilityTip: "A HA que mantém esses atributos. O jogo aproxima os atributos da HA.",
    abilityOverMost: (fitted: number) => `Atributos valem ${fitted}`,
    abilityOverMostTip: (most: number) => `A HA vai até ${most}.`,
    abilityAbovePotential: "Acima do POT",

    // Attributes
    technical: "Técnicos",
    goalkeeping: "Goleiro",
    mental: "Mentais",
    physical: "Físicos",
    hidden: "Ocultos",
    feet: "Pés",
    personality: "Personalidade",
    personalityType: "A personalidade que o jogo dá a esses valores",
    /** Hover text of an attribute: the value as stored, 0–100 unless the game stores it on another scale. */
    raw: (raw: number, scale = 100) => `bruto ${raw} / ${scale}`,
    lowerIsBetter: "quanto menor, melhor",
    age: (age: number) => `${age} anos`,

    // Positions
    positions: "Posições",
    positionsSummary: (best: string) => `Avaliação das posições: ${best}`,
    /** The group of every position's rating, under the pitch. */
    positionRatings: "Avaliação das posições",
    positionTiers: {
      natural: "Natural",
      accomplished: "Experiente",
      competent: "Competente",
      unconvincing: "Pouco convincente",
      ineffective: "Ineficaz",
    },
    positionTooltip: (position: string, rating: number, tier: string) => `${position} · ${rating} · ${tier}`,

    // Contract
    contract: "Contrato",
    wage: {
      weekly: "Salário por semana",
      monthly: "Salário por mês",
      yearly: "Salário por ano",
    },
    /** Under the wage: the game keeps money in weekly pounds; `converted` for another currency, `scaled` for monthly/yearly. */
    wageNote: (converted: boolean, scaled: boolean): string =>
      converted && scaled
        ? "o jogo guarda libras por semana; exibido pela taxa de câmbio do próprio FM e 52 semanas por ano"
        : converted
          ? "o jogo guarda libras; exibido pela taxa de câmbio do próprio FM"
          : scaled
            ? "o jogo guarda libras por semana; exibido com 52 semanas por ano"
            : "o jogo guarda libras por semana; moeda e período podem ser escolhidos nas configurações",
    signed: "Assinado em",
    expires: "Vence em",
    joined: "Chegou em",
    /** Under a contract's dates: the button that makes it run `years` longer, while it does, and its hover text. */
    extendContract: (years: number) => `Estender por ${years} anos`,
    extendingContract: "Estendendo…",
    /** `until` is the day the contract would end then. */
    extendContractTitle: (years: number, until: string) => `Faz o contrato durar ${years} anos a mais, até ${until}`,
    squadStatus: "Status no elenco",
    squadStatusName: (status: number) => SQUAD_STATUSES[status] ?? `Status ${status}`,
    contractType: "Tipo de contrato",
    contractTypeName: (code: number) => CONTRACT_TYPES[code] ?? `Tipo ${code}`,
    squadNumber: "Número da camisa",
    transferListed: "Na lista de transferências",
    loanListed: "Na lista de empréstimos",

    // Career
    career: "Carreira",
    internationalCaps: "Jogos pela seleção",
    internationalGoals: "Gols pela seleção",
    u21Caps: "Jogos pela seleção sub-21",
    u21Goals: "Gols pela seleção sub-21",
    askingPrice: "Preço pedido",
    notSet: "Não definido",
    reputation: "Reputação",
    reputationHome: "Nacional",
    reputationCurrent: "Atual",
    reputationWorld: "Mundial",
    /** The retirement the game has planned for a player, and the button that keeps him playing. */
    retirement: "Aposentadoria",
    retires: "Pretende se aposentar",
    noRetirement: "O jogo não planejou a aposentadoria dele",
    keepPlaying: "Impedir aposentadoria",
    keepingPlaying: "Impedindo…",
    keepWorkingTitle: "Cancela a aposentadoria planejada. O jogo pode planejar outra mais tarde.",
    keepPlayingTitle: "Cancela a aposentadoria planejada e dá a ele o traço “Vai jogar futebol pelo maior tempo possível”",

    // Medical (the group's heading is `medical`, below; the names of its values are in `fields`)
    /** A player's morale, 1–20. */
    morale: (value: number) => `${value} / 20`,
    /** Hover text of his morale: the game shows it as his overall happiness. */
    /** A player's traits (preferred moves): the heading, none, and each one's name by its bit. */
    traits: "Traços",
    noTraits: "Sem traços",
    traitName: (bit: number) => TRAIT_NAMES_EN[bit] ?? `Traço ${bit}`,
    /** A player's reasons to be unhappy, as FMRTE lists them, and the button that removes them all. */
    unhappiness: "Insatisfação",
    noUnhappiness: "Nada o deixa insatisfeito",
    removeUnhappiness: "Remover todos",
    removingUnhappiness: "Removendo…",
    removeUnhappinessTitle: "Tira todos os motivos de insatisfação da lista dele",
    /** The second line of Remove all's hover text: what the game then does about his teammates. */
    removeUnhappinessFollows: "Os motivos dos companheiros sobre ele terminam quando o jogo avança: clique em Continuar no jogo",
    concernSince: (date: string) => `desde ${date}`,
    /** After a reason held about a teammate whose sentence does not name him: who he is. */
    concernAbout: (name: string) => `sobre ${name}`,
    concernKind: (kind: number) => (kind === 1 ? "Preocupado" : kind === 2 ? "Interno" : `Tipo ${kind}`),
    /** A reason by the game's sentence for it (see `reasons.ts`); a motive without one by its number. */
    concernMotive: (concern: Concern) => reasonText(REASONS_PT_BR, concern) ?? `Motivo ${concern.motive}`,
    /** A contract's clauses and bonuses: the heading, and what each kind the game has is called. */
    clauses: "Bônus e cláusulas",
    noClauses: "Sem bônus ou cláusulas",
    loyaltyBonus: "Bônus de lealdade",
    happiness: "Felicidade",
    playingTimeHappiness: "Felicidade com o tempo de jogo",
    moodTitle: "Como o FMRTE mostra, de -100 a 100; o jogo mostra em palavras",
    /** The name of a clause or bonus by its kind; a kind the app does not know yet by its number. */
    clauseName: (kind: number) => CLAUSE_NAMES_EN[kind] ?? `Cláusula ${kind}`,
    /** A player's loan: where he is on loan, and the button that brings him back. */
    loan: "Empréstimo",
    loanAt: "Emprestado a",
    loanParent: "Pertence a",
    loanFrom: "De",
    loanUntil: "Até",
    loanNumber: "Número lá",
    loanPlayingTime: "Tempo de jogo combinado",
    recall: "Chamar de volta",
    recallTitle: "Traz ele de volta ao clube hoje; pede confirmação antes",
    recallAgain: "Chamar de volta de novo",
    makePermanent: "Tornar definitivo",
    makePermanentTitle: "Mantém ele no clube que o recebeu por empréstimo, com contrato; pede confirmação antes",
    /** Where the Recall button was, once the loan ends today: recalled by the editor, or ending today anyway. */
    recalledWaiting: "Chamado de volta · retorno pendente",
    endsTodayWaiting: "Termina hoje · retorno pendente",
    pendingTitle: (parent: string) => `O empréstimo termina hoje: avance um dia no jogo e ele volta para ${parent}`,
    endPassed: (date: string) =>
      `O empréstimo deveria terminar em ${date}, mas o jogo não o trouxe de volta. Chame-o de volta de novo e avance um dia.`,
    /** The loan's terms, as the game's Loan Club tab shows them. */
    loanCanRecall: "Pode ser chamado de volta",
    loanCanRecallTitle: "Se o clube dele pode chamá-lo de volta no jogo. “Chamar de volta” aqui funciona de qualquer jeito",
    loanCanTerminate: "Pode ser encerrado antes",
    loanCupMatches: "Joga em jogos de copa",
    loanAgainstClub: "Joga contra o próprio clube",
    loanOptionFee: "Opção de compra",
    loanOptionFeeTitle: "O valor pelo qual o clube que o recebeu por empréstimo pode contratá-lo em definitivo",
    loanMonthlyFee: "Taxa mensal",
    loanMonthlyFeeTitle: "O que o clube que o recebeu paga ao clube dele por cada mês em que ele joga",
    loanUnusedFee: "Taxa mensal se não utilizado",
    loanUnusedFeeTitle: "O que o clube que o recebeu paga ao clube dele por cada mês em que ele não é utilizado",
    /** What a clause depends on, by kind: goals, assists, league games, matches, years or a percentage. */
    clauseCondition: (kind: number, value: number) => {
      switch (kind) {
        case 10:
          return value === 1 ? "1 gol" : `${value} gols`;
        case 40:
          return value === 1 ? "1 assistência" : `${value} assistências`;
        case 41:
          return `${value} gols e assistências`;
        case 19:
          return value === 1 ? "1 jogo pela seleção" : `${value} jogos pela seleção`;
        case 11:
        case 13:
        case 25:
        case 26:
          return value === 1 ? "1 jogo no campeonato" : `${value} jogos no campeonato`;
        case 22:
        case 29:
          return value === 1 ? "1 ano" : `${value} anos`;
        case 3:
        case 4:
        case 5:
        case 8:
        case 9:
        case 14:
        case 15:
        case 20:
        case 21:
          return `${value}%`;
        default:
          return String(value);
      }
    },
    /** When a release clause expires: on `date`, or, with the contract's start not known, `days` after it. */
    clauseExpires: (date: string) => `vence em ${date}`,
    clauseExpiresAfter: (days: number) =>
      days === 1 ? "vence 1 dia após a assinatura" : `vence ${format(days)} dias após a assinatura`,
    /** A sell-on clause on the profit: its percentage of what the selling club makes over the amount. */
    clauseProfitShare: (percent: string, amount: string) => `${percent} do lucro acima de ${amount}`,
    /** The wage a clause gives from then on. */
    clauseWage: {
      weekly: (amount: string) => `${amount} por semana`,
      monthly: (amount: string) => `${amount} por mês`,
      yearly: (amount: string) => `${amount} por ano`,
    },
    /** Hover text of a share of his next sale that a club is owed, listed with his clauses. */
    saleShareTitle: (club: string) => `Vai para ${club} na próxima transferência dele`,
    moraleTitle: "Felicidade geral no jogo: satisfeito com 10, um pouco feliz com 11, extremamente feliz com 15 e 20",
    /** Hover text of jadedness, which the profile shows as stored. */
    jadednessTitle:
      "O quanto ele está desgastado por jogar: -500 é totalmente descansado e, quanto maior, mais ele precisa de descanso",
    noInjuries: "Sem lesões",
    /** The name of an injury the game gave none for. */
    unknownInjury: "Lesão desconhecida",
    /** Under the name of an injury: when it began, and when he is expected back (`dates`: one date, or a range). */
    injuryStarted: (date: string) => `Início em ${date}`,
    injuryBack: (dates: string) => `Volta prevista: ${dates}`,
    /** Heals every injury of the player at once. */
    heal: "Curar",
    healTitle: "Cura todas as lesões deste jogador no jogo",
    noRecurringInjuries: "Sem lesões recorrentes",
    /** Removes every recurring injury of the player at once. */
    removeRecurring: "Remover",
    removeRecurringTitle: "Remove todas as lesões recorrentes deste jogador no jogo",
    noBans: "Sem suspensões",
    /** A ban: how many matches the player still has to miss, and under it when it began. */
    banMatches: (matches: number) => (matches === 1 ? "1 jogo" : `${format(matches)} jogos`),
    banStarted: (date: string) => `A partir de ${date}`,
    /** Lifts every ban of the player at once. */
    liftBans: "Anular",
    liftBansTitle: "Cancela todas as suspensões deste jogador no jogo",

    // Above the attributes, while the profile is read
    /** Sets every attribute of the player to its best at once. */
    maxAttributes: "Maximizar atributos",
    maxAttributesTitle: "Coloca todos os atributos no máximo: 20, e 1 para propensão a lesões e jogo sujo",
    /** What Max attributes wrote, beside the button that takes it back; then what that undid. */
    maxAttributesDone: (count: number) =>
      count === 0 ? "Todos os atributos já estão no máximo" : `Gravado: ${changeCount(count)}`,
    maxAttributesUndone: (count: number) => (count === 0 ? "Nada foi desfeito" : `Desfeito: ${changeCount(count)}`),
    undoMax: "Desfazer",
    undoMaxTitle: "Grava de volta no jogo os atributos antigos dele",
    /** Freezing his attributes, while the game can be written to, and what that does. */
    freezeAttributes: "Congelar atributos",
    freezeAttributesNote:
      "Os atributos dele não pioram enquanto o app está aberto e conectado; as melhoras continuam valendo",
    /** The same for a member of staff, who has no injury proneness or dirtiness. */
    maxStaffAttributesTitle: "Coloca todos os atributos deste funcionário no máximo: 20",
    undoMaxStaffTitle: "Grava de volta no jogo os atributos antigos",
    freezeStaffAttributesNote:
      "Os atributos deles não pioram enquanto o app está aberto e conectado; as melhoras continuam valendo",
    /** Freezing his energy and match sharpness, under them in the Medical group, and what that does. */
    freezeFitness: "Congelar energia e ritmo de jogo",
    freezeFitnessNote:
      "A energia e o ritmo de jogo dele não caem enquanto o app está aberto e conectado; os ganhos continuam valendo",
    /** Freezing his position ratings: the box under the pitch, and the (i) after it, which says what that does. */
    freezePositions: "Congelar",
    freezePositionsInfo: "O que faz congelar as posições?",
    freezePositionsNote:
      "Enquanto o app está aberto e conectado, as avaliações de posição dele ficam como estão: ele não aprende uma posição nova, " +
      "e as avaliações não sobem nem caem. O app lembra disso para este save.",

    // Staff
    /** Badge on the manager the user controls. */
    you: "Você",
    youTitle: "O treinador que você controla neste save",
    unsackableTitle: "“Sem demissões” do jogo: você nunca será demitido.",
    id: "ID",
    job: "Função",
    /** Giving a member of staff another job at their club, under the job in the contract. */
    changeJob: "Mudar função",
    changeJobTitle: "Dá a este funcionário outra função no clube dele, no jogo",
    staffTeam: "Equipe",
    newJob: "Nova função",
    applyJob: "Aplicar",
    cancelJob: "Cancelar",
    unemployed: "Desempregado",
    coaching: "Treinamento",
    knowledge: "Conhecimento",
    medical: "Médico",
    /** A coaching job held by someone who still plays. */
    playerCoach: (job: string) => `${job} (jogador-treinador)`,
    unknownJob: (code: number) => `Função ${code}`,
  },

  /** The player list: search, filter bar and columns. */
  playerList: {
    /** The entry in the sidebar. */
    nav: "Jogadores",
    /** In the status line, once connected. */
    count: (total: number) => `${format(total)} jogadores`,
    search: "Buscar jogadores por nome ou UID",
    /**
     * The line beside the search box. `sorted` is the order a column header was clicked for, or null while the
     * list is in its default order (best current ability first); its `by` is a name from `sortNames`.
     */
    summary: (total: number, sorted: { by: string; ascending: boolean } | null) => {
      const count = `${format(total)} jogadores`;
      return sorted === null
        ? `${count} · ordenados por habilidade atual`
        : `${count} · ordenados por ${sorted.by}, ordem ${sorted.ascending ? "crescente" : "decrescente"}`;
    },
    /** The message under an empty table; `filtered` is whether any filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "Nenhum jogador corresponde a esses filtros." : "Nenhum jogador encontrado.";
      }
      return filtered ? `Nenhum jogador corresponde a “${query}” com esses filtros.` : `Nenhum jogador corresponde a “${query}”.`;
    },
    columns: {
      name: "Nome",
      age: "Idade",
      positions: "Posições",
      nation: "País",
      club: "Clube",
      contractExpires: "Contrato",
      born: "Nascimento",
      currentAbility: "HA",
      potentialAbility: "POT",
      value: "Valor",
      uid: "UID",
    } satisfies Record<PlayerSort | "positions" | "born" | "uid", string>,
    /** Hover text of a column header that sorts the list; `by` is a name from `sortNames`. */
    sortBy: (by: string) => `Ordenar por ${by}`,
    /** The name of each sortable column, as the summary line and the hover text of a header say it. */
    sortNames: {
      currentAbility: "habilidade atual",
      potentialAbility: "habilidade potencial",
      age: "idade",
      name: "nome",
      nation: "país",
      club: "clube",
      contractExpires: "fim do contrato",
      value: "valor",
    } satisfies Record<PlayerSort, string>,
    notForSale: "Não está à venda",
    /** The filters; the staff list has those that are not about players too (see FilterBar.tsx). */
    filters: {
      /** The button that shows or hides the filters. */
      toggle: "Filtros",
      /** Its name for assistive technology while `count` of the filters are in effect. */
      toggleActive: (count: number) => `Filtros ativos: ${count}`,
      nationSecondary: "Combinar também a nacionalidade secundária",
      nationSecondaryActive: "Nacionalidade secundária incluída",
      more: "Mais filtros",
      fewer: "Menos filtros",
      chips: "Filtros ativos",
      removeChip: (label) => `Remover o filtro: ${label}`,
      chipValue: (label, value) => `${label}: ${value}`,
      noMatch: "Nenhuma correspondência",
      clear: "Limpar",
      /** The entry of the position select that is no filter. */
      any: "Qualquer",
      position: "Posição",
      /** Whom the list shows: the select's name, and its choices after `any`. */
      show: "Mostrar",
      everyone: "Todos",
      favourites: "Favoritos",
      recent: "Abertos recentemente",
      gender: "Gênero",
      men: "Homens",
      women: "Mulheres",
      age: "Idade",
      minAge: "Idade mínima",
      maxAge: "Idade máxima",
      /** The hint in an empty age input. */
      minPlaceholder: "Mín",
      maxPlaceholder: "Máx",
      currentAbility: "HA",
      currentAbilityTitle: "Habilidade atual",
      potentialAbility: "POT",
      potentialAbilityTitle: "Habilidade potencial",
      height: "Altura",
      minHeight: "Altura mínima",
      maxHeight: "Altura máxima",
      wage: "Salário",
      homegrownNation: "Formado no país",
      homegrownClub: "Formado no clube",
      hideOwnClub: "Ocultar meu clube",
      strongFoot: "Pé preferido",
      footLeft: "Esquerdo",
      footRight: "Direito",
      injured: "Lesionado",
      injuredOnly: "Somente lesionados",
      notInjuredOnly: "Somente não lesionados",
      banned: "Suspenso",
      bannedOnly: "Somente suspensos",
      notBannedOnly: "Somente não suspensos",
      traits: "Traços",
      traitsTitle: "Movimentos preferidos: jogadores com pelo menos um dos escolhidos",
      traitsPick: "Traço",
      traitsAdd: "Adicionar traço",
      traitsRemove: (name: string) => (name ? `Remover ${name}` : "Remover esta linha"),
      /** The hint in an empty ability input: what it accepts. */
      nation: "País",
      club: "Clube",
      freeAgentsOnly: "Só sem clube",
      contractEndsBy: "Contrato termina até",
      transferListedOnly: "Só na lista de transferências",
      loanListedOnly: "Só na lista de empréstimos",
      newgens: "Jogadores gerados",
      newgensTitle: "Jogadores criados pelo próprio jogo",
      newgensOnly: "Só eles",
      newgensExcluded: "Excluídos",
      /** Bounds on attributes, a row each, under the other filters; the staff list has them too. */
      attributes: {
        heading: "Atributos",
        /** The select of a row, for assistive technology, and its entry before an attribute is picked. */
        attribute: "Atributo",
        pick: "Escolha um atributo",
        /** The two inputs of a row, for assistive technology; `name` is the attribute, "" before one is picked. */
        min: (name: string) => (name ? `Mínimo de ${name}` : "Mínimo"),
        max: (name: string) => (name ? `Máximo de ${name}` : "Máximo"),
        add: "Adicionar atributo",
        /** The button that takes a row away, for assistive technology and as its hover text. */
        remove: (name: string) => (name ? `Remover ${name}` : "Remover esta linha"),
      },
      /** Saving the filters in effect, and the sort, under a name of the user's own; the names stay as typed. */
      saved: {
        /** The button that starts saving, and its hover text. */
        save: "Salvar",
        saveTitle: "Salva os filtros e a ordenação atuais com um nome",
        /** The name input, for assistive technology, and the hint in it while it is empty. */
        name: "Nome do filtro salvo",
        namePlaceholder: "Nome do filtro",
        ok: "OK",
        cancel: "Cancelar",
        /** The select of the saved filters: its name, and what it shows while none is the one in effect. */
        select: "Filtros salvos",
        delete: "Excluir",
        /** The name and hover text of Delete; `name` is the saved filter's. */
        deleteTitle: (name: string) => `Excluir o filtro salvo: ${name}`,
        /** The question when the name is taken; `name` is the one typed. */
        replaceQuestion: (name: string) => `Já existe um filtro salvo chamado “${name}”. Substituir?`,
        replace: "Substituir",
        /** When the name is a new one and `max` filters are saved already. */
        full: (max: number) =>
          `Dá para salvar até ${max} filtros. Exclua um antes, ou use o nome de um filtro salvo para substituí-lo.`,
        readyGroup: "Predefinidos",
        savedGroup: "Salvos",
      },
      ready: {
        wonderkids: "Joias da base",
      },
    },
  },

  /** The staff list. */
  staffList: {
    /** The entry in the sidebar. */
    nav: "Funcionários",
    /** In the status line, once connected. */
    count: (total: number) => `${format(total)} funcionários`,
    search: "Buscar funcionários por nome ou ID",
    /**
     * The line beside the search box. `sorted` is the order a column header was clicked for, or null while the
     * list is in its default order (the human manager first, then the best current ability); its `by` is a name from
     * `sortNames`.
     */
    summary: (total: number, sorted: { by: string; ascending: boolean } | null) => {
      const count = `${format(total)} funcionários`;
      return sorted === null
        ? `${count} · ordenados por habilidade atual`
        : `${count} · ordenados por ${sorted.by}, ordem ${sorted.ascending ? "crescente" : "decrescente"}`;
    },
    /** The message under an empty table; `filtered` is whether any filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "Nenhum funcionário corresponde a esses filtros." : "Nenhum funcionário encontrado.";
      }
      return filtered ? `Nenhum funcionário corresponde a “${query}” com esses filtros.` : `Nenhum funcionário corresponde a “${query}”.`;
    },
    columns: {
      name: "Nome",
      age: "Idade",
      job: "Função",
      club: "Clube",
      nation: "País",
      born: "Nascimento",
      currentAbility: "HA",
      potentialAbility: "POT",
      id: "ID",
    } satisfies Record<StaffSort | "job" | "born" | "id", string>,
    /** Hover text of a column header that sorts the list; `by` is a name from `sortNames`. */
    sortBy: (by: string) => `Ordenar por ${by}`,
    /** The name of each sortable column, as the summary line and the hover text of a header say it. */
    sortNames: {
      currentAbility: "habilidade atual",
      potentialAbility: "habilidade potencial",
      age: "idade",
      name: "nome",
      nation: "país",
      club: "clube",
    } satisfies Record<StaffSort, string>,
    /** The filters only the staff list has; the others are the player list's (`playerList.filters`). */
    filters: {
      job: "Função",
      /** The entry of the job select that is no filter. */
      anyJob: "Qualquer",
      unemployedOnly: "Só desempregados",
    },
  },

  /** The club profile: what the player and staff panels do not have. */
  clubProfile: {
    // Header
    womensClub: "Clube feminino",
    /** "Founded 1882", in the line under the name. */
    founded: (year: number) => `Fundado em ${year}`,
    reputationShort: "REP",
    reputationTitle: "Reputação",

    // The tabs under the header: what the club has, and its squad (see `squad`).
    /** The name of the tabs for assistive technology. */
    tabsLabel: "Seções do clube",
    tabs: { overview: "Visão geral", squad: "Elenco", staff: "Funcionários", stadium: "Estádio" },
    /** Hover text of the Squad tab while the club is edited: its values are on the Overview. */
    squadLocked: "Termine a edição para abrir o elenco",
    /** The same for the Staff tab (see `clubStaff`). */
    staffLocked: "Termine a edição para abrir os funcionários",

    facilities: "Instalações",

    // Supporters
    supporters: "Torcedores",
    supporterMix: "Perfil da torcida",
    /** A share of the supporters; `value` is already a percentage (35 for 35%). */
    percent: (value: number) => `${percents.format(value)}%`,
    /** Hover text of a segment of the supporter-mix bar. */
    mixTooltip: (kind: string, percent: string) => `${kind} · ${percent}`,
    mixTotal: (percent: string) => `${percent} no total: as partes precisam somar 100%.`,
    supporterField: (group: string, name: string) => `${group}: ${name}`,

    // Finances
    finances: "Finanças",
    balance: "Saldo",
    transferBudget: "Orçamento de transferências",
    wageBudget: "Orçamento salarial (gasto)",
    totalWageBudget: "Orçamento salarial total",
    ticketPrice: "Preço médio do ingresso",
    invalidPrice: (from: string, to: string) => `Digite um valor de ${from} a ${to}, com no máximo duas casas decimais`,
    seasonTicketPrice: "Preço do sócio-torcedor",
    seasonTicketPriceTitle: "Quanto o clube cobra do sócio-torcedor, em porcentagem do preço calculado pelo jogo",
    transferRevenue: "Parte da receita de vendas",
    transferRevenueTitle: "Quanto do dinheiro das vendas de jogadores vai para o orçamento de transferências",
    backing: "Apoio do dono",
    backingTitle: "Como o dono coloca dinheiro no clube",
    backingNames: {
      0: "Nenhum",
      1: "Primeiro plano",
      2: "Segundo plano",
      3: "Fiador",
      4: "Fiador (espera retorno)",
    } as Readonly<Record<number, string>>,
    nextSeason: "Próxima temporada",
    nextWageBudgetTitle: "O jogo apaga esse valor no início de cada mês até o fim da temporada se aproximar",
    spentAlready: (amount: string) => `${amount} já foram gastos`,
    /** Under the labels of the two wage budgets, which are amounts per week. */
    perPeriod: {
      weekly: "por semana",
      monthly: "por mês",
      yearly: "por ano",
    },
    /** Clubs outside the leagues being played have no finance record in memory. */
    noFinances: "O FM guarda finanças apenas dos clubes das ligas que estão sendo jogadas.",
    /** Freezing the club's money, while the game can be written to, and what that does. */
    freeze: "Congelar dinheiro",
    freezeNote: "O saldo não diminui enquanto o app está aberto e conectado; as receitas continuam valendo",
    /**
     * The sell-on clauses in the club's finances, as the game's Finances > Clauses page lists them: the shares of
     * players' next sales the club is owed, and those its own players carry, owed to other clubs.
     */
    sellOnClauses: "Cláusulas de venda",
    sellOnOwed: "Para o clube",
    sellOnCarried: "Para outros clubes",

    // Stadium
    stadium: "Estádio",
    capacity: "Capacidade",
    seating: "Sentados",
    used: "Em uso",
    /** The capacity in use when the game does not limit it (stored as 0). */
    usedAll: "Toda",
    usedTitle: "A parte da capacidade que o jogo permite usar enquanto a limita; 0 significa toda",
    expansion: "Pode crescer até",
    /** When the layout of this build does not know where the stadium is, or the club's stadium did not check out. */
    noStadium: "Não foi possível ler o estádio deste clube.",
    /** Its name, which can be changed in place: in the block the game gave the old one. */
    stadiumName: "Nome",
    rename: "Renomear",
    renameTitle: "Dá outro nome ao estádio; é gravado na hora",
    /** The (i) beside the name: how a new name lasts, and that the app has to stay open for it. */
    renameInfoLabel: "Como funciona a renomeação?",
    renameInfo:
      "O jogo não guarda nomes de estádios nos saves: ele os pega do banco de dados toda vez que carrega um save. Por isso " +
      "o FMLibreEditor lembra o novo nome para este save e o devolve em poucos segundos toda vez que o jogo o carrega, " +
      "desde que o app esteja aberto e conectado. Se o jogo carregar o save com o app fechado, ele mostra o próprio " +
      "nome até o app conectar de novo. Para voltar ao nome antigo, desfaça a renomeação em Alterações ou renomeie o " +
      "estádio de volta.",
    saveName: "Salvar",
    renaming: "Salvando…",
    cancelRename: "Cancelar",
    /** How long the name being typed is, in bytes of UTF-8, and how long it may be. */
    nameLength: (bytes: number, min: number, max: number) =>
      min <= 1
        ? `${bytes} de no máximo ${max} caracteres (uma letra acentuada conta como dois)`
        : `${bytes} caracteres: de ${min} a ${max}, para caber onde o jogo guarda o nome (uma letra acentuada conta como dois)`,
    /** Instead of Rename, when other things in the game hold the same name. */
    nameShared: (holders: number) =>
      `${holders} itens no jogo têm este nome, então ele não pode ser mudado só para o estádio`,

    // Club info
    info: "Informações do clube",
    seasonTickets: "Sócios-torcedores",
    socialMedia: "Seguidores nas redes sociais",

    // Rivals, attendance, and the club's income and expenditure by period (the names are the game's own)
    /** Hover text of the attendance rows on the Stadium tab. */
    attendanceTitle: "Quantos vão aos jogos; o jogo os mantém entre o mínimo e o máximo.",
    /** The heading of the rivals, the tags of a rivalry the game calls fierce and one it does not, and the hover texts. */
    rivals: "Rivalidades",
    rivalFierce: "Acirrada",
    rivalOther: "Outra",
    rivalsTitle: "Intensidade da rivalidade, de 1 a 100; o jogo lista de 50 para cima.",
    rivalHiddenTitle: "O jogo não lista esta rivalidade.",
    /** The group of a club's income and expenditure, over the period picked. */
    incomeAndSpend: "Receitas e despesas",
    periodsLabel: "Período",
    periods: { thisMonth: "Este mês", lastMonth: "Último mês", thisSeason: "Esta temporada", lastSeason: "Temporada passada" },
    income: "Receitas",
    expenditure: "Despesas",
    total: "Total",
    /** What the editor keeps where no row of the game is known yet. */
    unnamedItems: "Outros itens",
    /** The rows of the income and expenditure, by the key of `FinanceItem`. */
    financeItems: {
      gate_receipts: "Receitas de bilheteria",
      season_tickets: "Ingressos de temporada",
      tv_revenue: "Receitas de televisão",
      merchandising: "Merchandising",
      players_sold: "Jogadores vendidos",
      prize_money: "Prêmios em dinheiro",
      interest: "Juros",
      sponsorship: "Patrocínio",
      match_day_income: "Receita de dia de jogo",
      corporate_facilities: "Infraestrutura corporativa",
      grants: "Subsídios",
      solidarity_payments: "Pagamentos solidários",
      loan_income: "Receita de empréstimos",
      other_income: "Outras",
      player_wages: "Salários de jogadores",
      staff_wages: "Salários da equipe técnica",
      bonuses: "Bônus",
      loyalty_bonuses: "Bônus de lealdade",
      transfer_expenditure: "Despesas com transferências",
      tax: "Imposto",
      ground_maintenance: "Manutenção do gramado",
      match_day_expenses: "Despesas em dia de jogo",
      director_emoluments: "Remunerações do diretor",
      non_football_costs: "Custos não relacionados ao futebol",
      agent_fees: "Honorários de agentes e intermediários",
      youth_setup: "Categorias de base",
      scouting_costs: "Custos de observação",
      travel_costs: "Custos de viagens",
      insurance: "Seguro",
      loan_fees: "Taxas de empréstimo",
      loan_repayments: "Pagamento de empréstimos e juros",
      other_expenditure: "Outras",
    },
  },

  /**
   * The Staff tab of a club's profile: the club's staff, and Release all staff, which releases every one of them the
   * editor can (not you, not the board) after a dialog that asks first.
   */
  clubStaff: {
    loading: "Lendo os funcionários…",
    /** When the game keeps no staff for the club. */
    empty: "O jogo não guarda funcionários para este clube: clubes de ligas que não são jogadas neste save não têm.",
    /**
     * Above the table: how many staff the club has, and how many of them stay when the rest are released (0 when there
     * is nobody to release).
     */
    count: (total: number, staying: number) => {
      const all = total === 1 ? "1 funcionário" : `${format(total)} funcionários`;
      return staying === 0 ? all : `${all} · ${format(staying)} permanecem se os demais forem dispensados`;
    },

    // The action on the whole staff
    /** The name of the group of buttons for assistive technology. */
    actionsLabel: "Ações sobre todos os funcionários",
    massEditTitle: "Altera valores de todos os funcionários, com uma prévia antes",
    /** `count` is how many of the club's staff it releases. */
    releaseAll: (count: number) => (count === 0 ? "Dispensar todos os funcionários" : `Dispensar todos os funcionários (${format(count)})`),
    releaseAllTitle: "Dispensa todos os funcionários do clube, menos você e a diretoria; pede confirmação antes",
    /** Hover text of Release all staff while none of the club's staff can be released. */
    releaseNone: "Nenhum funcionário deste clube pode ser dispensado",
    /** Beside the button: whom it leaves, and where undoing is. */
    hint: "Todos, menos você e a diretoria, saem do clube na hora. Também dá para desfazer na tela Alterações.",
    /** What Release all did, under the button; `count` is how many were released. */
    released: (count: number) =>
      count === 1 ? "1 funcionário dispensado" : `${format(count)} funcionários dispensados`,
    /** A release the game refused: `name` is the member of staff's, `reason` the game's answer. */
    refused: (name: string, reason: string) => `${name}: ${reason}`,
    undo: "Desfazer",
    undoTitle: "Traz de volta ao clube os funcionários dispensados, com os mesmos contratos",

    // The table
    /** The table's name for assistive technology. */
    tableLabel: "Funcionários do clube",
    openProfile: "Abrir o perfil",
    /** The last column: why a member of staff stays when the rest are released (empty for one who leaves). */
    staysColumn: "Permanece",
    /** The reasons, short; the hover text has the game's answer in full. */
    stays: {
      you: "Você",
      board: "A diretoria",
      player: "Também é jogador",
      held: "Retido pelo clube",
      other: "Não pode ser dispensado",
    },

    // The dialog that asks first
    title: "Dispensar todos os funcionários",
    /** The club the staff leave. */
    from: "Clube",
    /** The headings over those who leave and over those who stay; `count` is how many. */
    leaving: (count: number) => (count === 1 ? "1 sai do clube" : `${format(count)} saem do clube`),
    staying: (count: number) => (count === 1 ? "1 permanece" : `${format(count)} permanecem`),
    /** After the names shown: how many more there are. */
    more: (count: number) => `e mais ${format(count)}`,
    doesHeading: "O que isso faz",
    /** What the release does to each one, one line each. */
    does: [
      "Cada um sai do quadro de funcionários na hora e o contrato termina: desempregados, como os funcionários sem clube do próprio jogo",
      "Ninguém recebe nenhum pagamento",
      "A vaga de treinador ou de diretor de futebol fica vazia, para o clube preencher",
      "Você, a diretoria e quem o editor não pode dispensar permanecem",
      "Listado em Alterações, onde um único desfazer traz todos de volta com os mesmos contratos",
    ],
    /** In the dialog's foot: nothing changes in the game until Release all. */
    dialogHint: "Nada muda no jogo até você clicar em Dispensar todos.",
    release: "Dispensar todos",
    releasing: "Dispensando…",
    cancel: "Cancelar",

    // Moving the whole staff to another club: a button beside Release all staff, and a dialog that asks for the club
    moveAll: "Mover todos os funcionários",
    moveAllTitle: "Move todos os funcionários do clube, menos você e a diretoria, para outro clube; pede confirmação antes",
    /** Hover text of Move all staff while none of the club's staff can be moved. */
    moveNone: "Nenhum funcionário deste clube pode ser movido",
    /** What Move all did, under the button; `count` is how many moved, `club` the club they joined. */
    moved: (count: number, club: string) =>
      count === 1 ? `1 funcionário movido para ${club}` : `${format(count)} funcionários movidos para ${club}`,
    undoMoveTitle: "Traz de volta a este clube os funcionários movidos, com os mesmos contratos",
    moveTitle: "Mover todos os funcionários",
    /** The name of the search box for the club the staff move to, for assistive technology. */
    moveSearch: "Buscar o clube para onde os funcionários vão",
    /** The line under the club in the dialog: before a club is picked, while the move is worked out, and then. */
    movePick: "Escolha o clube para onde os funcionários vão.",
    movePlanning: "Calculando quem pode ser movido…",
    movePlan: (count: number, club: string) =>
      count === 1 ? `1 funcionário vai para ${club}` : `${format(count)} funcionários vão para ${club}`,
    moveNobody: (club: string) => `Nenhum funcionário deste clube pode ir para ${club}.`,
    /**
     * Why one stays when the rest move, short, beyond the reasons a release has (see `stays`); `club` is the club they
     * move to. The hover text has the game's answer in full.
     */
    moveStays: {
      managerTaken: (club: string) => `${club} já tem treinador`,
      directorTaken: (club: string) => `${club} já tem diretor de futebol`,
      yourClub: (club: string) => `Você treina ${club}`,
      other: "Não pode ser movido",
    },
    /** What the move does to each one, one line each. */
    moveDoes: [
      "Cada um entra no novo clube onde fica a função: no departamento médico, de treinamento ou de observação",
      "Mesma função, salário e fim de contrato; cada contrato começa na data do jogo",
      "Um treinador ou diretor de futebol só entra se a vaga no novo clube estiver livre; a vaga deixada aqui fica " +
        "vazia, para o clube preencher",
      "Você, a diretoria e quem o editor não pode mover permanecem",
      "Listado em Alterações, onde um único desfazer traz todos de volta a este clube",
    ],
    /** In the dialog's foot: nothing changes in the game until Move all. */
    moveHint: "Nada muda no jogo até você clicar em Mover todos.",
    move: "Mover todos",
    moving: "Movendo…",
  },

  /** The club list, with the sidebar entry and the status-line count that go with it. */
  clubList: {
    /** The entry in the sidebar. */
    nav: "Clubes",
    /** In the status line, once connected. */
    count: (total: number) => `${format(total)} clubes`,
    search: "Buscar clubes por nome ou UID",
    summary: (total: number) => `${format(total)} clubes · ordenados por reputação`,
    /** The message under an empty table; `filtered` is whether a filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "Nenhum clube corresponde a este filtro." : "Nenhum clube encontrado.";
      }
      return filtered ? `Nenhum clube corresponde a “${query}” com este filtro.` : `Nenhum clube corresponde a “${query}”.`;
    },
    /** The small tag on a women's club. */
    women: "Mulheres",
    columns: {
      name: "Nome",
      nation: "País",
      league: "Liga",
      reputation: "Reputação",
      founded: "Fundação",
      uid: "UID",
    },
    filters: {
      /** The label of the select of which clubs to show. */
      kind: "Clubes a mostrar",
      all: "Todos os clubes",
      men: "Clubes masculinos",
      women: "Clubes femininos",
      nation: "País",
      league: "Liga",
      /** The first entry of the league select. */
      anyLeague: "Qualquer liga",
      /** The hover text of the league select. */
      leagueTitle: "A liga em que o time principal joga nesta temporada",
      reputation: "Reputação",
      /** The hover text of the reputation range. */
      reputationTitle: "De 0 a 10.000, como o jogo guarda",
      /** The names of the two ends of the range, which have no labels of their own. */
      minReputation: "Reputação mínima",
      maxReputation: "Reputação máxima",
    },
  },
  /** The Clubs tab's national teams: each nation's men's and women's team, its senior team's squad and reputation. */
  national: {
    /** The button of the Clubs tab's switch that lists them, and the palette's command to go there. */
    nav: "Seleções",
    /** The name of the Clubs tab's switch between the clubs and the national teams, for assistive technology. */
    switchLabel: "Clubes ou seleções",
    search: "Buscar países por nome, código ou UID",
    summary: (total: number) => `${format(total)} seleções · ordenadas por reputação`,
    /** The message under an empty table; `filtered` is whether a filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "Nenhuma seleção corresponde a este filtro." : "Nenhuma seleção encontrada.";
      }
      return filtered ? `Nenhuma seleção corresponde a “${query}” com este filtro.` : `Nenhuma seleção corresponde a “${query}”.`;
    },
    /** The small tag on a women's team. */
    women: "Mulheres",
    columns: {
      name: "País",
      code: "Código",
      reputation: "Reputação",
      players: "Jogadores",
      uid: "UID",
    },
    filters: {
      /** The label of the select of which teams to show. */
      kind: "Seleções a mostrar",
      all: "Todas as seleções",
      men: "Seleções masculinas",
      women: "Seleções femininas",
    },
    /** In the header of a profile, by the name. */
    womensTeam: "Seleção feminina",
    mensTeam: "Seleção masculina",
    reputationShort: "REP",
    reputationTitle: "Reputação da seleção principal, de 0 a 10.000",
    settings: {
      heading: "País",
      note: "Lido do jogo. O fator econômico e o estado de desenvolvimento pertencem ao país, então as seleções masculina e feminina os compartilham.",
      gameImportance: {
        0: "Não definido",
        1: "Muito importante",
        2: "Importante",
        3: "Não muito importante",
        4: "Sem importância",
      } as Partial<Record<number, string>>,
      stateOfDevelopment: {
        0: "Não definido",
        1: "País desenvolvido",
        2: "País em desenvolvimento",
        3: "País menos desenvolvido",
      } as Partial<Record<number, string>>,
    },
    /**
     * The game's names of a nation's teams by the code of their kind, as its national team screens name them; a kind
     * missing here is named by `teamType`. Kind 0 is the senior team.
     */
    teamKinds: { 0: "Seleção principal", 9: "Sub-23", 10: "Sub-21", 18: "Sub-20", 11: "Sub-19", 12: "Sub-18" } as Partial<Record<number, string>>,
    /** A team of a kind the editor has no name for: the game's code for it. */
    teamType: (kind: number) => `Tipo ${kind}`,
    /** The name of the group of buttons that picks one of the nation's teams, for assistive technology. */
    teamsLabel: "Seleções deste país",
    /** The name of the reputation of a team other than the senior one, in the Changes view; `team` is its name. */
    teamReputation: (team: string) => `Reputação (${team})`,
    /** Hover text of the reputation of the team picked, other than the senior one. */
    teamReputationTitle: "Reputação desta seleção, de 0 a 10.000",
    /** Over the squad; `team` is the name of the team picked and `count` how many players it lists. */
    squadHeading: (team: string, count: number) => `${team}: ${format(count)} ${count === 1 ? "jogador" : "jogadores"}`,
    /** The name of the squad table for assistive technology; `team` is the name of the team picked. */
    squadLabel: (team: string) => `Jogadores da seleção: ${team}`,
    squadNote: "Os jogadores que o jogo lista para esta seleção, na ordem dele. Convocações, capitães e o contrato do treinador não são editados aqui.",
    /** What the profile shows of the nation and its federation, read from the game; the staff's heading has how many there are. */
    details: {
      nation: "País",
      founded: "Federação fundada em",
      continent: "Continente",
      ranking: "Ranking mundial",
      rankingValue: (rank: number, points: string) => `${rank}º · ${points} pts`,
      staff: (count: number) => `Funcionários da federação (${format(count)})`,
      noStaff: "Nenhum funcionário da federação encontrado.",
      job: "Função na seleção",
      team: "Seleção",
      staffNote: "Lido do jogo; não é editado aqui. A função é a que cada um tem na federação, não em um clube.",
    },
    /** Beside Heal all, Inspire all and Refresh all, which the senior team has: whom they cover, and where undoing is. */
    actionsHint: "As ações valem para todos os jogadores que esta seleção lista. Também dá para desfazer na tela Alterações.",
    atItsBestTitle: "Curar todos, Motivar todos e Recuperar todos com um clique; um Desfazer reverte tudo",
    /** For a nation the game keeps no team for. */
    noTeams: "O jogo não guarda seleções para este país, então não há elenco nem reputação para mostrar.",
    reading: "Lendo o elenco…",
    noPlayers: "O jogo não lista jogadores para esta seleção.",
    /** Where the tab cannot show national teams: why, for a version of the game the editor has not been checked with. */
    unavailableTitle: "As seleções não estão disponíveis nesta versão do jogo",
    unavailableBuild: "Ninguém descobriu ainda onde esta versão do jogo guarda as seleções, então o editor não mostra nenhuma para não ler a memória errada.",
    unavailableUnreadable: "O editor procurou as seleções onde espera encontrá-las nesta versão do jogo, mas o que achou não parece ser do jogo, então não mostra nenhuma.",
  },

  /**
   * The Prize money tab: the competitions whose stages pay prize money, what each pays by final position and per match.
   * It only reads; the amounts are kept in pounds and shown in the chosen currency.
   */
  leaguePrizes: {
    /** The heading of the group in a club's Finances tab. */
    title: "Premiação da liga",
    /** Under the heading: the league and its nation. */
    league: (league: string) => `O que ${league} paga nesta temporada`,
    /** While the amounts are read: the editor reads all of the game's memory once. */
    reading: "Lendo a premiação da liga no jogo… Na primeira vez isso pode levar meio minuto ou mais.",
    readAgain: "Ler de novo",
    readAgainTitle: "Lê os valores do jogo de novo: uma fase que começou depois também pode pagar",
    /** When the club's league pays nothing the editor reads. */
    paysNothing: "A liga do clube não paga premiação por posição final nem por jogo nesta temporada.",
    /** The heading of one stage of the league. */
    stageStarted: "Fase em andamento",
    stageFuture: "Fase ainda não iniciada",
    /** Under a stage's heading, when several of its groups (or stages) pay the same. */
    alike: (count: number) => `Os mesmos valores em ${format(count)} grupos ou fases`,
    byPosition: "Por posição final",
    /** A row of the list by position. */
    place: (place: number) => `${format(place)}.`,
    perMatch: "Por jogo",
    win: "Por vitória",
    draw: "Por empate",
    loss: "Por derrota",
    noList: "Nada por posição final.",
    noPerMatch: "Nada por jogo.",
    /** Under the amounts. */
    note: "O que as fases eliminatórias pagam, como o campeão e o vice de uma final, e a taxa de participação de uma competição ainda não são lidos.",
    /** Where the app cannot show prize money: why. */
    unavailableBuild: "Ninguém verificou ainda onde esta versão do jogo guarda a premiação, então o editor não mostra nenhuma para não ler a memória errada.",
    unavailableUnreadable: "O editor procurou a premiação onde espera encontrá-la nesta versão do jogo, mas o que achou não parece ser do jogo, então não mostra nenhuma.",
    /** The button that turns a stage's amounts into inputs. */
    edit: "Alterar valores",
    editTitle: "Altera o que esta fase da liga paga, para todos os clubes dela",
    save: "Salvar valores",
    saving: "Salvando…",
    cancel: "Cancelar",
    /** Under the inputs, and in the (i) beside the button. */
    everyClub: (league: string) =>
      `Isto muda o que ${league} paga a todos os clubes dela, e não só a este. O jogo guarda isso no save, mas só nesta temporada: na próxima, ele define os valores dele de novo. Desfazer em Alterações devolve os valores antigos.`,
    infoLabel: "Por quanto tempo uma mudança na premiação dura",
    /** Under an input that does not hold an amount the editor writes. */
    invalid: (most: string) => `Digite um valor inteiro de 0 a ${most}.`,
    /** Under the inputs, when every amount of the stage would be nothing. */
    allNothing: "Uma fase que não paga nada deixa de ser listada: mantenha pelo menos um valor acima de zero.",
    /** What the Changes view calls a change of the amount for a final position. */
    placeField: (place: number) => `Premiação da liga para a ${format(place)}ª posição`,
    /** In the Changes view, under a change of the prize money: the league, and how many of its groups it changed. */
    changedIn: (league: string, groups: number) =>
      groups > 1 ? `Para todos os clubes de ${league}, em ${format(groups)} grupos` : `Para todos os clubes de ${league}`,
  },

  /**
   * A club's sponsorship deals, in its finances: each deal by the name the game's Sponsorship screen gives its kind, what
   * it pays per season and in all, its term and the change a relegation (or a promotion) brings. It only reads; the
   * amounts are kept in pounds and shown in the chosen currency.
   */
  sponsorships: {
    /** The heading of the group in a club's Finances tab. */
    title: "Contratos de patrocínio",
    reading: "Lendo os contratos de patrocínio do clube…",
    /** When the club holds no deal. */
    none: "O clube não tem contratos de patrocínio.",
    perSeason: "Por temporada",
    inAll: (amount: string) => `${amount} no total`,
    /** The length of a deal, as the game's screen counts it. */
    years: (count: number) => (count === 1 ? "1 ano" : `${format(count)} anos`),
    /** The name of a kind the game's screen is not known to name here. */
    unnamed: (kind: number) => `Tipo ${format(kind)}`,
    unnamedTitle: "Este tipo de contrato ainda não foi associado a um nome na tela do jogo",
    /** A badge on a deal that ended before the game's date. */
    ended: "Encerrado",
    endedTitle: "Encerrado antes da data do jogo: a tela de Patrocínio do jogo não o lista mais",
    /** What a deal's percentage does: on relegation, and for a kit manufacturer on promotion. */
    falls: (percent: number) => `Cai ${format(percent)}% em caso de rebaixamento`,
    rises: (percent: number) => `Sobe ${format(percent)}% em caso de acesso à primeira divisão`,
    /** Behind the group's (i). */
    note:
      "Um contrato paga uma vez por temporada, no começo dela. A tela de Patrocínio do jogo não mostra os que " +
      "terminaram.",
    /** Where the app cannot show the deals: why. */
    unavailableBuild: "Ninguém verificou ainda onde esta versão do jogo guarda os contratos de patrocínio, então o editor não mostra nenhum para não ler a memória errada.",
    unavailableUnreadable: "O editor procurou os contratos de patrocínio onde espera encontrá-los nesta versão do jogo, mas o que achou não parece ser do jogo, então não mostra nenhum.",
  },

  clubRecords: {
    changeTitle: "Alterar ou remover",
    save: "Salvar",
    saving: "Salvando…",
    remove: "Remover",
    cancel: "Cancelar",
    kind: "Tipo",
    start: "Início",
    end: "Fim",
    perSeason: (amount: string) => `${amount} por temporada`,
    perYear: (amount: string) => `${amount} por ano`,
    until: (day: string) => `até ${day}`,

    deals: {
      add: "Adicionar contrato",
      addTitle: "Novo contrato de patrocínio",
      changeTitle: "Contrato de patrocínio",
      kinds: {
        1: "Uniforme principal",
        3: "Estádio",
        4: "Geral",
        5: "Contrato individual de TV",
        7: "Sócios do clube",
        8: "Uniforme reserva",
        9: "Patrocinador adicional do uniforme",
        11: "Costas da camisa",
        12: "Calção",
        13: "Uniforme de treino",
        14: "Categorias de base",
        15: "Centro de treinamento",
        16: "Competição continental",
        19: "Manga da camisa",
        22: "Fornecedora de material esportivo",
        23: "Estádio",
      } as Readonly<Record<number, string>>,
    },

    debts: {
      title: "Dívidas",
      none: "O clube não deve nada.",
      add: "Adicionar dívida",
      addTitle: "Nova dívida",
      changeTitle: "Dívida",
      left: "Falta pagar",
      interest: "Juros ao ano",
      end: "Quitada até",
      paid: "Colocar o dinheiro no saldo do clube",
      paidIn: (amount: string) => `${amount} colocados no saldo`,
      monthly: (amount: string) => `${amount} por mês`,
      about: (amount: string) => `Cerca de ${amount} por mês`,
      interestShare: (percent: string) => `${percent} de juros`,
      kinds: {
        0: "Empréstimo",
        1: "Empréstimo bancário",
        2: "Empréstimo do presidente do clube",
        3: "Acordo voluntário da empresa",
        4: "Empréstimo do sindicato dos jogadores",
        5: "Empréstimo estatal",
        6: "Empréstimo do fundo de torcedores",
        7: "Empréstimo a fundo perdido",
        8: "Empréstimo a fundo perdido (a pagar quando o presidente sair)",
        9: "Empréstimo a fundo perdido (não reembolsável)",
        10: "Empréstimo (a pagar em caso de acesso à primeira divisão)",
        11: "Empréstimo (a pagar quando estiver firmado na primeira divisão)",
        12: "Empréstimo de um diretor do clube",
        13: "Empréstimo PIK (pago por inteiro no vencimento)",
        14: "Empréstimo (em parte pago em caso de acesso à primeira divisão)",
        15: "Dívidas diversas",
        16: "Empréstimo hipotecário",
      } as Readonly<Record<number, string>>,
    },

    ties: {
      title: "Clubes parceiros",
      none: "O clube não tem clubes parceiros.",
      add: "Adicionar clube",
      addTitle: "Novo clube parceiro",
      changeTitle: "Clube parceiro",
      pick: "Buscar um clube",
      pickAnother: "Escolher outro",
      main: "Clube principal",
      affiliate: "Clube parceiro",
      purpose: "Para que serve",
      fee: "O clube principal paga por ano",
      comesWith: "Inclui",
      kinds: {
        0: "Bom para os dois clubes",
        0x10: "Parceria local: instalações de treino",
        0x20: "Parceria local: empréstimos",
        0x40: "Parceria nacional: empréstimos",
        0x80: "Para evitar regras de permissão de trabalho",
        0x200: "Benefícios financeiros para os dois clubes",
        0x400: "Parceria internacional: empréstimos",
        0x800: "Prioridade nos jogadores do parceiro",
        0x1000: "Benefícios para as duas bases",
        0x4000: "Jovens enviados para ganhar experiência",
        0x8000: "Reservas colocados na vitrine",
        0x10000: "Jogadores enviados para ajudar no acesso",
        0x20000: "Jogadores enviados para ajudar a evitar o rebaixamento",
        0x40000: "Time de base compartilhado",
      } as Readonly<Record<number, string>>,
      benefits: {
        2: "O clube principal pode emprestar jogadores",
        3: "O clube principal tem prioridade para comprar jogadores",
        4: "O parceiro pode pedir um amistoso e fica com a renda",
        5: "Os jovens do parceiro treinam no clube principal",
        13: "O clube principal vende mais produtos no país do parceiro",
        14: "Os clubes compartilham o conhecimento dos olheiros",
        16: "O parceiro pode usar as instalações de treino do clube principal",
        17: "O clube principal pode pegar jogadores do parceiro emprestados",
        19: "O clube principal pode enviar jovens para ganhar experiência",
        20: "O clube principal pode colocar na vitrine quem joga pouco",
      } as Readonly<Record<number, string>>,
    },

    vision: {
      title: "Visão do clube",
      note: "O que a diretoria e a torcida querem. A página do jogo mostra uma alteração um dia depois.",
      none: "Nada é pedido ao clube.",
      season: "Esta temporada",
      culture: "Cultura",
      later: "Próximas temporadas",
      add: "Adicionar objetivo",
      addTitle: "Novo objetivo",
      changeTitle: "Objetivo",
      askedBy: "Pedido por",
      board: "Diretoria",
      supporters: "Torcida",
      goal: "Objetivo",
      age: "Idade",
      years: "Anos",
      between: (least: number, most: number) => `Digite um número inteiro de ${least} a ${most}.`,
      importance: "Importância",
      importances: { required: "Exigido", desired: "Desejado", preferred: "Preferido", favoured: "Bem-vindo" },
      unnamed: (kind: number) => `Objetivo ${format(kind)}`,
      goals: {
        0x01: "Vencer a competição",
        0x02: "Classificar-se para a competição",
        0x03: "Conquistar o acesso",
        0x04: "Ser reconhecido como o 'melhor do resto'",
        0x05: "Brigar pelo título",
        0x06: "Chegar aos playoffs",
        0x07: "Terminar na metade de cima da tabela",
        0x08: "Firmar-se na competição",
        0x09: "Brigar pela taça",
        0x0a: "Chegar às fases finais",
        0x0b: "Chegar pelo menos ao mata-mata",
        0x0c: "Chegar à fase principal",
        0x0d: "Vencer uma copa nacional",
        0x0e: "Brigar por uma copa nacional",
        0x0f: "Permanecer na competição",
        0x10: "Conquistar o acesso direto",
        0x1b: "Brigar pelo acesso",
        0x1c: "Tentar evitar a lanterna",
        0x1d: "Tentar evitar o rebaixamento",
        0x1e: "Ser competitivo",
        0x1f: "Ser competitivo",
        0x20: "Terminar no meio da tabela",
        0x21: "Ser competitivo",
        0x22: "Passar desta fase",
        0x23: "Brigar pelo acesso",
        0x24: "Evitar o rebaixamento",
        0x25: "Evitar a lanterna",
        0x26: "Terminar nas primeiras posições",
        0x28: "Tornar-se autossustentável",
        0x29: "Recuperar as finanças do clube",
        0x2a: "Aumentar a receita comercial",
        0x2b: "Contratar jogadores jovens para desenvolver e lucrar",
        0x2c: "Trabalhar dentro do orçamento salarial",
        0x2d: "Contratar jogadores para vender com lucro",
        0x2e: "Gastar o orçamento de transferências original",
        0x2f: "Reduzir o orçamento salarial",
        0x3c: "Tornar-se o time de maior reputação do país",
        0x3d: "Tornar-se o time de maior reputação do continente",
        0x3e: "Tornar-se o time de maior reputação do mundo",
        0x3f: "Manter a reputação mundial do clube",
        0x40: "Aumentar a reputação do clube",
        0x50: "Equilibrar as contas no mercado de transferências",
        0x51: "Contratos de no máximo um ano para jogadores acima de # anos",
        0x52: "Contratos de no máximo dois anos para jogadores acima de # anos",
        0x53: "Contratos de no máximo três anos para jogadores acima de # anos",
        0x54: "Contratos de no mínimo # anos para jogadores do time principal",
        0x55: "Vender jogadores antes de comprar",
        0x56: "Não contratar jogadores de outras nacionalidades",
        0x57: "Só é permitido contratar jogadores africanos",
        0x58: "Não contratar jogadores de outras nacionalidades",
        0x59: "Não contratar goleiros de outras nacionalidades",
        0x5a: "Contratar apenas jogadores de uma nacionalidade",
        0x5b: "Não contratar jogadores que não falem o idioma",
        0x5c: "Não é permitido contratar jogadores",
        0x5d: "Só é permitido contratar jogadores formados na base",
        0x5e: "Recuperar fundos com a venda de jogadores",
        0x5f: "Modelo de negócios com orçamento de transferências negativo",
        0x60: "Continuar cumprindo o Fair Play Financeiro",
        0x63: "Cumprir todos os objetivos de transferências",
        0x64: "Contratar jogadores de uma nacionalidade",
        0x65: "Contratar jogadores que atuam no país",
        0x66: "Contratar jogadores das divisões inferiores do país",
        0x67: "Contratar jogadores de alta reputação",
        0x68: "Contratar jogadores com menos de # anos para o time principal",
        0x69: "Contratar jogadores com menos de # anos para o futuro",
        0x6a: "Contratar jogadores de rivais nacionais",
        0x6b: "Não contratar jogadores com mais de # anos",
        0x78: "Desenvolver jogadores na base do clube",
        0x79: "Desenvolver a melhor base do país",
        0x7a: "Desenvolver a melhor base da competição",
        0x7b: "Desenvolver a melhor base do mundo",
        0x7c: "Desenvolver jogadores para o clube principal",
        0x7d: "Dar tempo de jogo aos jogadores do time principal",
        0x96: "Jogar um futebol ofensivo",
        0x97: "Jogar um futebol sólido na defesa",
        0x98: "Jogar um futebol de posse de bola",
        0x99: "Jogar um futebol direto",
        0x9a: "Aproveitar ao máximo as bolas paradas",
        0x9b: "Jogar um futebol vistoso",
        0x9c: "Jogar no contra-ataque",
        0x9d: "Jogar com pressão em ritmo intenso",
        0xaa: "Construir um novo estádio",
        0xab: "Ampliar o estádio",
        0xac: "Comprar o estádio atual",
        0xb4: "Levar a melhor sobre um rival",
        0xb5: "Levar a melhor sobre um rival em caso de confronto",
        0xb6: "Ser competitivo contra um rival",
        0xb7: "Ser competitivo contra um rival em caso de confronto",
        0xb8: "Terminar acima de um rival no campeonato",
        0xb9: "Ter reputação maior que a de um rival",
      } as Readonly<Record<number, string>>,
    },

    kits: {
      title: "Uniformes",
      note: "Os clubes cujos uniformes oficiais estão no jogo continuam usando esses.",
      change: "Alterar cores",
      dialogTitle: "Cores dos uniformes",
      names: ["Casa", "Fora", "Terceiro"],
      goalkeeper: "Goleiro",
      club: "Cores do clube",
      main: "Cor principal",
      second: "Segunda cor",
      number: "Número",
      parts: { shirt: "Camisa", shorts: "Calção", socks: "Meias" },
    },
  },

  /**
   * The Competitions tab: the competitions that have squad rules, and beside the list the rules of the one picked, this
   * season's and next season's in an area each: how many players of a kind a squad may register or a team may pick.
   * While the game can be written to, the counts can be changed.
   */
  competitions: {
    substitutes: "Suplentes",
    substitutesNote: "A regra vale para as partidas da liga a partir de agora. A fase da próxima temporada usa os arquivos do jogo.",
    substitutesUnavailable: "As regras de substituição não estão disponíveis.",
    substitutesMixed: "As fases têm regras diferentes.",
    substitutesCounts: (n: string, u: string) => `${n} no banco, ${u} substituições`,
    substitutesWindows: (w: string) => `, em ${w} janelas`,
    substitutesExtraTime: (e: string) => `, mais ${e} na prorrogação`,
    /** The tab in the masthead, and the palette's command to go there. */
    nav: "Competições",
    search: "Buscar competições por nome, país ou UID",
    summary: (total: number, shown: number) =>
      total > shown ? `${format(shown)} de ${format(total)} competições` : `${format(total)} competições`,
    /** The message under an empty table; `filtered` is whether a nation is picked. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "Nenhuma competição deste país tem regras de elenco." : "Nenhuma competição com regras de elenco encontrada.";
      }
      return filtered ? `Nenhuma competição corresponde a “${query}” neste país.` : `Nenhuma competição corresponde a “${query}”.`;
    },
    /** While the rules are read: the editor reads all of the game's memory once. */
    reading: "Lendo as regras de elenco das competições no jogo… Isso leva alguns segundos.",
    readAgain: "Ler de novo",
    readAgainTitle: "Lê as regras do jogo de novo",
    /** Under the list. */
    listNote: "Só são listadas as competições disputadas neste save.",
    /** Where the app cannot show the rules: the heading, and why. */
    unavailableTitle: "Sem regras de elenco para mostrar",
    unavailableBuild: "Ninguém verificou ainda onde esta versão do jogo guarda as regras de elenco das competições, então o editor não mostra nenhuma para não ler a memória errada.",
    unavailableUnreadable: "O editor procurou as regras de elenco onde espera encontrá-las nesta versão do jogo, mas o que achou não parece ser do jogo, então não mostra nenhuma.",
    columns: {
      name: "Competição",
      nation: "País",
      level: "Nível",
      rules: "Regras",
      uid: "UID",
    },
    /** In the Level column: the top division is level 1. */
    level: (level: number) => format(level),
    /** In the Rules column: how many rules this season, and next season when its list differs in length. */
    rulesCount: (current: number, next: number | null) =>
      next === null || next === current ? format(current) : `${format(current)} · ${format(next)}`,
    rulesCountTitle: "Regras de elenco desta temporada e, onde há outra quantidade, da próxima",
    /** In the place of a nation, for a continent's competition, and in the filter. */
    international: "Internacional",
    filters: {
      nation: "País",
      allNations: "Todos os países",
    },
    /** The heading of the panel's body, and the line under it. */
    title: "Regras de elenco",
    intro: "Quantos jogadores de um tipo um elenco pode inscrever, ou um time pode escalar numa partida, nesta competição. Quem conta como estrangeiro ou formado no clube é definido pelo próprio jogo.",
    /** The headings of the two areas, and beside each the year the season begins in. */
    seasons: { current: "Esta temporada", next: "Próxima temporada" },
    began: (year: number) => `começou em ${year}`,
    begins: (year: number) => `começa em ${year}`,
    /** In an area with no rules, and in next season's when the game holds no list for it. */
    noRules: "Sem regras de elenco.",
    noNext: "O jogo não tem regras para a próxima temporada.",
    noneGiven: "O jogo não define nenhuma regra de elenco para esta competição, então não há nada para mudar aqui.",
    ruleColumns: {
      rule: "Regra",
      where: "Contado em",
      limit: "Limite",
      value: "Jogadores",
    },
    atMost: "No máximo",
    atLeast: "No mínimo",
    /** Where a rule counts players. */
    scopes: {
      squad: "Elenco",
      matchSquad: "Relacionados",
      eleven: "Onze",
      startingEleven: "Time titular",
      bench: "Banco",
    },
    /** Whom a rule counts, by the game's key for its kind; the ages a kind names are given. */
    who: {
      squadSize: "Jogadores no elenco",
      foreign: "Jogadores estrangeiros",
      foreignExceptAsian: "Jogadores estrangeiros, exceto asiáticos",
      foreignGoalkeepers: "Goleiros estrangeiros",
      nonEu: "Jogadores de fora da UE",
      domestic: "Jogadores nacionais",
      domesticGoalkeepers: "Goleiros nacionais",
      goalkeepers: "Goleiros",
      outfield: "Jogadores de linha",
      nonHomegrown: "Jogadores que não são formados no clube",
      youthContract: "Jogadores com contrato de base",
      fullTime: "Jogadores com contrato de tempo integral",
      amateur: "Jogadores amadores",
      youthOrAmateur: "Jogadores da base ou amadores",
      trialists: "Jogadores em teste",
      loans: "Jogadores emprestados",
      internationals: "Jogadores de seleção",
      otherTeam: "Jogadores inscritos em outro time",
      firstTeam: "Jogadores inscritos no time principal",
      over: (age: number) => `Jogadores com mais de ${format(age)} anos`,
      under: (age: number) => `Jogadores com menos de ${format(age)} anos`,
      domesticUnder: (age: number) => `Jogadores nacionais com menos de ${format(age)} anos`,
      foreignOver: (age: number) => `Jogadores estrangeiros com mais de ${format(age)} anos`,
      goalkeepersOver: (age: number) => `Goleiros com mais de ${format(age)} anos`,
      outfieldOver: (age: number) => `Jogadores de linha com mais de ${format(age)} anos`,
      /** Trained at the club, in the nation, or at either, between two ages. */
      homegrown: (from: "club" | "nation" | "clubOrNation", fromAge: number, toAge: number, butLoans: boolean) => {
        const ages = `formados entre ${format(fromAge)} e ${format(toAge)} anos${butLoans ? ", sem empréstimos" : ""}`;
        if (from === "club") {
          return `Formado no clube (${ages})`;
        }
        return from === "nation" ? `Formado no país (${ages})` : `Formado no clube ou no país (${ages})`;
      },
      /** The same in the nation, for players under an age. */
      homegrownUnder: (age: number, fromAge: number, toAge: number) =>
        `Sub-${format(age)} formados no país (formados entre ${format(fromAge)} e ${format(toAge)} anos)`,
    },
    ageFrom: (age: number, day: string | null) => `${format(age)} anos ou mais${day === null ? "" : ` em ${day}`}`,
    ageBelow: (age: number, day: string | null) => `Menos de ${format(age)} anos${day === null ? "" : ` em ${day}`}`,
    ageYearMore: "um ano a mais para os jogadores da temporada passada",
    /** A rule of a kind the game gives no name. */
    unnamedKind: (kind: number) => `Regra do tipo ${format(kind)}`,
    /** The hover text of a rule's name: the game's own key for the kind. */
    gameKey: (key: string) => `Nome desta regra no jogo: ${key}`,
    /** The small tag under a rule that holds for some teams, or under a condition of the game's. */
    teamsFrom: (competition: string) => `Times de ${competition}`,
    teamsFromUnknown: "Times de outra divisão",
    condition: (code: string) => `Condicional (${code})`,
    conditionTitle: "O jogo aplica esta regra sob uma condição própria, que o editor ainda não explica.",
    /** The years the nation's rules give a rule, where they give any. */
    years: (from: number | null, to: number | null) => {
      if (from !== null && to !== null) {
        return from === to ? `${from}` : `${from}–${to}`;
      }
      return from !== null ? `a partir de ${from}` : `até ${to}`;
    },
    yearsTitle: "As temporadas para as quais as regras do país dão esta regra, pelo ano em que a temporada começa",
    /** In the place of an input, for a rule the editor leaves alone, and why. */
    leftAlone: "Mantido",
    notSavedTitle:
      "O save não guarda essa regra, então uma mudança sumiria ao carregá-lo: o editor a mantém como está",
    notACountTitle: "Um valor em dinheiro, não uma contagem de jogadores: o editor o mantém como está.",
    /** Over the areas, when the editor changes none of the competition's rules: why, and that no date changes it. */
    noneChangeable: "Estas regras ainda não podem ser alteradas, em nenhuma data: o editor só muda uma regra onde a encontra nas regras que o save guarda, para que a mudança continue lá quando o save for carregado, e ele não achou as desta competição. Por enquanto isso vale para as ligas femininas, a Major League Soccer e algumas copas.",
    /**
     * In the place of `lasts`, for a competition whose rules the game keeps in no record (UEFA's Champions League): the
     * editor holds a change of them. The small tag under a rule it holds, and the tag's hover text with the game's own
     * count.
     */
    unsavedNote: "O jogo não guarda as regras desta competição em nenhum save: ele as monta sozinho a cada vez que carrega um e de novo a cada nova temporada. Por isso o editor retém a mudança aqui: grava no jogo em execução, lembra dela nesta carreira e grava de novo sempre que conecta ou lê os dados outra vez. Depois de carregar um save, conecte o editor (ou clique em Recarregar dados) uma vez para a mudança voltar. Desfazer em Alterações a solta.",
    heldTag: "Retido",
    heldTitle: (original: number) =>
      `O editor retém esta contagem e a grava de novo quando lê o jogo; a do próprio jogo é ${format(original)}`,
    /** Under a rule whose count in the save's rules is another than the list's. */
    savedDiffers: (value: number) => `As regras do save indicam ${format(value)}`,
    savedDiffersTitle:
      "O jogo joga pela lista e a monta a partir das regras do save ao carregar; uma mudança aqui altera as duas",
    /** The button that turns the counts into inputs, and the ones under them. */
    edit: "Alterar regras",
    editTitle: "Altera as contagens das regras de elenco desta competição",
    save: "Salvar regras",
    saving: "Salvando…",
    cancel: "Cancelar",
    /** Under an input that does not hold a count the editor writes. */
    invalid: (most: number) => `Digite um número inteiro de 0 a ${format(most)}.`,
    /** Over the areas, when other competitions are played under the same lists: their names. */
    shared: (names: string) => `Estas regras também são as de ${names}: uma mudança vale para elas também.`,
    /**
     * Under each area: how long a change of it holds, and when the game shows it. `turn` is the day the nation's seasons
     * turn on ("20 June") where its rules give one. Seen over a turn of the season: this season's change is gone with
     * it, next season's becomes this season's and stays, unless the nation has another rule (the Süper Lig's on
     * foreign players over 24 from 2028) or another file of rules (England's from 2028) for a later season.
     */
    currentNote: (turn: string | null) =>
      `Uma mudança aqui vale pelo resto desta temporada${turn === null ? "" : `, que vira em ${turn}`}. O jogo passa a contar os elencos por ela na hora; as telas dele a mostram depois que um dia passar.`,
    nextNote: (turn: string | null) =>
      `Uma mudança aqui vira a regra desta temporada quando a temporada vira${turn === null ? "" : ` em ${turn}`}, e vale para as seguintes, a menos que o jogo tenha regras próprias para uma posterior. A página Próxima Temporada do jogo a mostra na hora.`,
    /** Under the areas, and in the (i) beside the button. */
    lasts: "Uma mudança é gravada na lista pela qual o jogo joga e nas regras do país que o save guarda, então volta quando o save é carregado. Uma mudança na regra desta temporada termina quando a temporada vira: as regras da próxima ocupam o lugar. Desfazer em Alterações devolve a contagem antiga.",
    infoLabel: "Por quanto tempo uma mudança em uma regra de elenco dura",
    /** What the Changes view calls a change of a rule: the season, and the rule. */
    ruleField: (season: string, rule: string) => `Regra de elenco, ${season.toLowerCase()}: ${rule}`,
    /** In the Changes view, under a change of a rule: how many other competitions it is for too. */
    alsoFor: (count: number) =>
      count === 1 ? "Vale também para outra competição com as mesmas regras" : `Vale também para outras ${format(count)} competições com as mesmas regras`,
    windows: {
      title: "Janelas de transferências",
      info:
        "Os clubes negociam nos novos dias na hora. O último dia da janela e as notícias dele acompanham depois que " +
        "o save for carregado de novo. As janelas valem para todas as divisões do país nesses níveis.",
      reading: "Lendo as janelas de transferências…",
      none: "O jogo não dá janelas próprias aos clubes desta competição.",
      columns: { window: "Janela", current: "Esta temporada", next: "Próxima temporada" },
      kinds: { transfers: "Transferências", freeAgents: "Só jogadores sem clube" },
      open: "Aberta",
      unknown: "Definida pelo jogo",
      fixedTitle: "O próprio jogo define esta janela: ela não pode ser alterada",
      change: "Alterar",
      changeOf: (window: string) => `Alterar a janela ${window}`,
      opens: "Abre",
      closes: "Fecha",
      later: "As temporadas seguintes também",
      save: "Salvar",
      saving: "Salvando…",
      cancel: "Cancelar",
      invalid: (first: string, last: string) => `Dois dias entre ${first} e ${last}, o primeiro antes do segundo.`,
    },
  },

  /** The app around the lists: the sidebar, the status line and the connect panel. */
  app: {
    /** The small line under the name in the sidebar. */
    stage: "beta",
    /** The settings menu at the right of the masthead: its name, and the headings of its two lists. */
    settingsLabel: "Configurações",
    languageLabel: "Idioma",
    currencyLabel: "Moeda",
    wagesLabel: "Salários",
    wagePeriods: {
      weekly: "Semanal",
      monthly: "Mensal",
      yearly: "Anual",
    },
    themeLabel: "Tema",
    themeSystem: "Sistema",
    themeLight: "Claro",
    themeDark: "Escuro",
    themeNavy: "Azul-marinho",
    themeBlack: "Preto",
    themeContrast: "Alto contraste",
    settingsBack: "Voltar",

    // The note at the foot of the sidebar; which one shows depends on the connection (see `ConnectionInfo.editable`).
    /** Connected, and the game was opened for writing. */
    noteEditable: "As edições só chegam ao jogo quando você as aplica. Faça backup do seu save antes.",
    /** Connected, but Windows did not allow writing. */
    noteReadOnly: "Somente leitura: o Windows não permitiu que o FMLibreEditor gravasse no jogo.",
    /** Read-only because the game is a version FMLibreEditor was not checked with (see `compatibility`). */
    noteUnknownBuild: "Somente leitura: esta versão do jogo é nova para o FMLibreEditor.",
    noteNotConnected: "Nada muda no jogo até você editar e aplicar.",

    // The status line and the busy texts beside it
    notConnected: "Desconectado",
    connected: "Conectado",
    /** Beside the status line in a plain browser, where fixtures stand in for the game. */
    previewTag: "prévia no navegador · dados de exemplo",
    /** In place of the game's date when it could not be read, and the note it shows on hover. */
    noDate: "Sem data no jogo",
    noDateTitle:
      "Não foi possível ler a data do jogo: as idades não são mostradas e os filtros de idade não encontram ninguém. Verifique se há atualizações.",
    /** The button that reads the game again, once connected. */
    reload: "Recarregar dados",
    /** The button that looks for the game again, while not connected. */
    refresh: "Atualizar",
    detecting: "Procurando o Football Manager…",
    connecting: "Lendo jogadores, funcionários e clubes…",
    reloading: "Recarregando jogadores, funcionários e clubes…",

    /**
     * The notice under the masthead once the game has loaded a save, or gone back to its main menu, since the data was
     * read (`SaveChangedNotice`), beside a Reload data button.
     */
    saveChanged: {
      title: "O save do jogo mudou",
      text:
        "O jogo carregou um save, ou voltou ao menu principal, desde que o FMLibreEditor o leu. Até você recarregar os " +
        "dados, ele não altera nada no jogo e não mantém nada congelado: o que ele mostra pode ser de outro save.",
    },

    /** The notice after connecting to a save in which something was frozen before (`FrozenNotice`). */
    refrozen: {
      title: "Congelado de novo, como da última vez",
      /** When nothing could be frozen again. */
      waitingTitle: "O que estava congelado fica em espera por ora",
      /** `names` are the players' names, set apart by commas. */
      players: (names: string) => `Atributos: ${names}`,
      staff: (names: string) => `Atributos de funcionários: ${names}`,
      clubs: (names: string) => `Dinheiro: ${names}`,
      fitness: (names: string) => `Energia e ritmo de jogo: ${names}`,
      positions: (names: string) => `Posições: ${names}`,
      /** `names` are the stadiums' new names, given again. */
      stadiums: (names: string) => `Nomes de estádios: ${names}`,
      boosted: (names: string) => `Reforço para a partida: ${names}`,
      putBack: (names: string) => `Fim do reforço: ${names}`,
      development: (names: string) => `Velocidade de evolução: ${names}`,
      putBackTitle: "Atributos de volta ao que eram",
      /** After the first few names. */
      more: (count: number) => `e mais ${format(count)}`,
      /** What was left for later: an update of the game, say. */
      waiting: (count: number) =>
        `${count === 1 ? "1 item está lembrado" : `${format(count)} itens estão lembrados`}, mas não ${count === 1 ? "congelado" : "congelados"} agora: o FMLibreEditor ainda não consegue gravar ` +
        "nesta versão do jogo.",
      dismiss: "Fechar",
    },

    boostInfo: {
      label: "Como funciona o reforço para a partida?",
      note:
        "Para um dia de partida: marcado num dia em que o time joga, todo atributo fica no máximo até o dia mudar no " +
        "jogo e depois volta ao que era. Mantenha o app aberto até lá.",
    },

    /** The (i) beside every box that freezes something: how freezing works, and that the app has to stay open. */
    freezeInfo: {
      label: "Como funciona o congelamento?",
      note:
        "Congelar não muda o jogo para sempre: a cada 2 segundos, o FMLibreEditor recoloca o que o jogo tirou. Por isso " +
        "só funciona enquanto o app está aberto e conectado; feche-o e o jogo volta a alterar esses valores. O app lembra " +
        "o que está congelado neste save e congela de novo na próxima vez que se conectar a ele.",
    },
    moreInfo: "Mais informações",

    /** The panel shown while not connected. */
    connect: {
      title: "Conectar ao Football Manager 27",
      intro: "O FMLibreEditor lê a memória do jogo enquanto ele roda. Abra o jogo e carregue um save; depois conecte.",
      notRunning: "O Football Manager 27 não está em execução.",
      /** `error` is the answer of the Rust side, which stays in English. */
      openFailed: (error: string) => `Não foi possível abrir o jogo: ${error}`,
      game: "Jogo",
      gameData: "Dados do jogo",
      loaded: "Carregados",
      stillLoading: "Ainda carregando; espere o menu principal",
      process: "Processo",
      pid: (pid: number) => `pid ${pid}`,
      several: "Há várias cópias do jogo em execução; a primeira é usada.",
      button: "Conectar e ler jogadores, funcionários e clubes",

      /** macOS: the bridge FM27 has to load before the app can reach it, and setting it up. */
      bridge: {
        title: "A ponte (macOS)",
        intro:
          "O macOS não deixa nenhum app entrar na memória de outro, então o FM27 precisa entregar a própria memória. Ele faz isso quando " +
          "carrega a ponte do FMLibreEditor: uma pequena biblioteca que não intercepta nem altera nada no jogo e entrega a memória " +
          "somente a este app. Uma opção de inicialização na Steam faz o FM27 carregá-la.",
        library: "Ponte",
        installed: "Instalada",
        missing: "Não instalada",
        launchOption: "Opção de inicialização",
        set: "Definida na Steam",
        notSet: "Não definida",
        ready: "Configurada. Inicie o FM27 pela Steam (feche e abra de novo se estiver em execução), carregue um save e conecte.",
        steamRunning:
          "A Steam está aberta e mantém as opções de inicialização enquanto isso. Feche a Steam para que a opção seja definida " +
          "para você, ou digite-a você mesmo na Steam.",
        setUp: "Configurar a ponte",
        remove: "Remover a ponte",
        manual: "Ou, na Steam, clique com o botão direito em Football Manager 27 › Propriedades › Geral › Opções de Inicialização e digite:",
        copy: "Copiar",
        copied: "Copiado",
      },
    },
  },

  /** The graphics packs the pictures (club logos, faces, flags) come from: their status at the foot of the sidebar. */
  graphics: {
    /** While the app is still reading the packs, which takes a moment after it starts. */
    reading: "Lendo pacotes gráficos…",
    /** What the packs hold: "Graphics: 68,131 club logos · 250 flags · 0 faces". */
    summary: ({ clubLogos, flags, faces }: Pick<GraphicsCounts, "clubLogos" | "flags" | "faces">) =>
      `Gráficos: ${format(clubLogos)} ${clubLogos === 1 ? "escudo" : "escudos"} · ` +
      `${format(flags)} ${flags === 1 ? "bandeira" : "bandeiras"} · ${format(faces)} ${faces === 1 ? "rosto" : "rostos"}`,
    /** When the app found no pack, and under it where packs go. The folder itself is the hover text of both lines. */
    none: "Nenhum pacote gráfico encontrado",
    noneHint: "Pacotes de escudos e rostos vão na pasta de gráficos do FM27.",
    /** The game's own pictures, which are shown where the packs have none. */
    game: ({ clubLogos, flags, faces }: Pick<GraphicsCounts, "clubLogos" | "flags" | "faces">) =>
      `Do jogo: ${format(clubLogos)} ${clubLogos === 1 ? "escudo" : "escudos"} · ` +
      `${format(flags)} ${flags === 1 ? "bandeira" : "bandeiras"} · ${format(faces)} ${faces === 1 ? "rosto" : "rostos"}`,
    /** The hover text of that line. */
    gameHint: "Onde um pacote não tem a imagem, aparece a do próprio jogo. O jogo só tem imagens das ligas licenciadas.",
  },

  /**
   * The notice under the masthead when the game is a version FMLibreEditor has no profile for, or some of the checks
   * it makes before writing did not pass (`CompatibilityNotice`).
   */
  compatibility: {
    /** The headline for a version without a profile; `game` as the status line names it. */
    unknownBuild: (game: string) => `O FMLibreEditor ainda não foi verificado com ${game}`,
    unknownBuildText:
      "O jogo provavelmente foi atualizado. O FMLibreEditor encontrou os dados do jogo e os conferiu, mas não " +
      "grava em uma versão com a qual não foi testado até você permitir. Uma nova versão do FMLibreEditor costuma sair em poucos dias.",
    /** The headline when checks did not pass on a version the editor knows or may edit, and what may help. */
    failedTitle: "Alguns dados do jogo não conferiram",
    reloadHint: "Se um save ainda estava carregando, Recarregar dados confere de novo.",
    /** The in-game date did not check out: shown apart, as it leaves nothing read-only. */
    noDate: "A data do jogo não conferiu, então nenhuma idade é mostrada.",
    /** The other checks that did not pass, joined (see `join`), each as `failedCheck` words it. */
    failed: (names: string) => `Mantido somente leitura: ${names}.`,
    /** A check that did not pass: its name (see `checks`), and how many of the people or clubs it sampled fit. */
    failedCheck: (name: string, fit: number, sampled: number) => `${name} (${format(fit)} de ${format(sampled)} conferem)`,
    /** Joins the names of the checks that did not pass. */
    join: (names: string[]) =>
      names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`,
    allow: "Editar mesmo assim",
    allowTitle: "Liga a edição até o app ser fechado ou conectar de novo. Faça backup do seu save antes.",
  },

  /**
   * Copy diagnostics, at the foot of the window and in the notice under the masthead: copies a report of what the app
   * found in the game, in English whatever the language, to paste into a bug report (`CopyDiagnostics`).
   */
  diagnostics: {
    copy: "Copiar diagnóstico",
    copyTitle: "Copia o que o app encontrou no jogo, para um relato de erro; não contém nomes nem caminhos",
    /** Said by the button for a moment once the report is on the clipboard. */
    copied: "Copiado",
    failed: (reason: string) => `Não foi possível copiar o diagnóstico: ${reason}`,
  },

  /** What each check is about (`CheckKey`), as the notice lists the ones that did not pass and the errors name them. */
  checks: {
    gameDate: "a data do jogo",
    players: "dados dos jogadores",
    positions: "posições",
    attributes: "atributos",
    personality: "personalidade",
    liveValues: "energia, ritmo de jogo, cansaço acumulado e moral",
    contracts: "contratos",
    teams: "times",
    staff: "funcionários",
    clubs: "clubes",
    cohesion: "entrosamento com os clubes",
    tactics: "familiaridade tática",
  } satisfies Record<CheckKey, string>,

  /** New versions: the notice under the masthead, and the version and Check for updates at the foot of the window. */
  update: {
    /** The notice's headline, and what a check by hand found. */
    available: (version: string) => `O FMLibreEditor ${version} está disponível`,
    youHave: (version: string) => `Você está com a ${version}.`,
    /** Opens the release's page in the browser. */
    download: "Baixar",
    /** Downloads the new version's installer and runs it, where the app can update itself (see `can_self_update`). */
    install: "Atualizar",
    installTitle: "Baixa e instala a nova versão; o app fecha e abre de novo com ela",
    preparing: "Preparando…",
    /** `percent` is null while the size of the download is not known. */
    downloading: (percent: number | null) => (percent === null ? "Baixando…" : `Baixando… ${percent}%`),
    installing: "Instalando: o FMLibreEditor fecha e abre de novo com a nova versão.",
    installFailed: (reason: string) => `Não foi possível atualizar: ${reason}. Baixe-a na página dela.`,
    notInstallable: "Esta versão não pode ser instalada daqui. Baixe-a na página dela.",
    /** Hides the notice until the app starts again. */
    later: "Depois",
    check: "Verificar atualizações",
    checking: "Verificando atualizações…",
    upToDate: "Você está com a versão mais recente.",
    failed: "Não foi possível verificar atualizações.",
  },

  /** Once, after a few starts: the note in the top right corner that asks for a star on GitHub (see `StarRequest`). */
  star: {
    title: "Gostando do FMLibreEditor?",
    text: "Uma estrela no GitHub ajuda o projeto a chegar a mais jogadores e crescer mais rápido.",
    /** Opens the project's page on GitHub, where the star is; the note does not come back. */
    star: "Dar estrela no GitHub",
    /** Puts the note away for good. */
    dismiss: "Não, obrigado",
  },

  /** Editing a person or a club: the Edit button, the inputs, and the footer under the profile. */
  edit: {
    /** A nation field's value whose name the app has not read: one no one in the lists belongs to. */
    unknownNation: "País desconhecido",
    unknownCity: "Cidade desconhecida",
    /** The button in the header of a profile that can be edited. */
    edit: "Editar",
    editTitle: "Altera os valores deste perfil no jogo",
    /** Why editing did not start: the field table or the values could not be read. */
    startFailed: (reason: string) => `Não foi possível iniciar a edição: ${reason}`,
    /** The name of a position's field, e.g. "ST rating"; `position` is its entry in `positions`. */
    positionRating: (position: string) => `Avaliação de ${position}`,
    /** Hover text of a changed input: the value it started from, as shown. */
    was: (value: string) => `era ${value}`,
    /** Hover text of an input that cannot be applied; `min` and `max` are the values it takes, as shown. */
    invalid: (min: number, max: number) => `Digite um número inteiro de ${min} a ${max}`,
    /** The same for a date input; `from` and `to` are the earliest and the latest date it takes, as dates are shown. */
    invalidDate: (from: string, to: string) => `Digite uma data de ${from} a ${to}`,
    /**
     * The same for an amount of money, in whole units of the chosen currency; `from` and `to` are the least and the
     * most it takes, as amounts are shown.
     */
    invalidMoney: (from: string, to: string) => `Digite um valor inteiro de ${from} a ${to}`,
    /** The same for a percentage, in whole percent; `from` and `to` are the least and the most it takes, as shown. */
    invalidPercentage: (from: string, to: string) => `Digite uma porcentagem inteira de ${from} a ${to}`,
    /** After the input of a percentage: the game shows energy and match sharpness as 0–100%. */
    percent: "%",
    /** The two values of a yes-or-no field, as the lists of changes and the hover text of its checkbox say them. */
    yes: "Sim",
    no: "Não",
    /**
     * What an input that may be left empty reads as then, in its hint, the hover text and the lists of changes:
     * "Squad number 20 → none". The profile itself shows a dash for it (`profile.none`).
     */
    none: "nenhum",

    // The footer
    footer: "Editando",
    changes: changeCount,
    /** After the number of changes, while some inputs hold values that cannot be applied. */
    invalidCount: (count: number) => (count === 1 ? "1 inválido" : `${count} inválidos`),
    /** Opens the list of the changes Apply would write. */
    review: "Revisar",
    reviewList: "Alterações a aplicar",
    /** Puts the inputs back to the values the game has. */
    discard: "Descartar",
    apply: "Aplicar",
    applying: "Aplicando…",
    /** Hover text of Apply while an input holds a value that cannot be written. */
    applyBlocked: "Corrija antes os valores inválidos",
    /** Leaves edit mode. */
    done: "Concluir",
    /** Takes the place of the buttons when leaving (Done, close, another row) would lose `count` changes. */
    confirmDiscard: (count: number) => `Descartar ${changeCount(count)}?`,
    keepEditing: "Continuar editando",

    // After Apply
    applied: (count: number) => `Aplicado: ${changeCount(count)}`,
    /** Every value asked for was the game's already. */
    nothingToChange: "Nada a alterar: o jogo já tem esses valores.",
    /** A change the game refused; `label` is the field's name (see `fieldLabel`) and `reason` the game's answer. */
    refused: (label: string, reason: string) => `${label}: ${reason}`,
    rereadFailed: (reason: string) => `Não foi possível reler os valores: ${reason}`,
    dismiss: "Fechar",
  },

  /** The Changes view: what was written to the game this session. */
  changes: {
    /** The entry in the sidebar. */
    nav: "Alterações",
    title: "Alterações",
    hint: "Mais recentes primeiro. O app guarda as alterações de cada carreira, então elas aparecem de novo após reiniciar. Uma alteração só pode ser desfeita enquanto o jogo ainda mantém o valor que ela gravou.",
    /** Under the hint, when the list holds changes from earlier sessions: how many, and how many of them the game did not hold. */
    earlierNote: (count: number, missing: number) =>
      `${changeCount(count)} de sessões anteriores` +
      (missing > 0 ? `, ${format(missing)} delas fora do jogo quando os dados foram lidos` : "") +
      ". Transferências, curas, vínculos, cláusulas e nomes entre elas ficam como histórico, sem Desfazer.",
    /** The small tag after the name of an earlier change, and its hover text. */
    earlierTag: "Anterior",
    earlierTitle: "Gravada antes da última conexão do app e mantida no histórico desta carreira",
    /** Under the status of an earlier change: whether the game held its value when the data was last read. */
    inGame: "No jogo",
    inGameTitle: "O jogo tinha este valor quando os dados foram lidos pela última vez",
    notInGame: "Fora do jogo",
    notInGameTitle:
      "Fora do jogo na última leitura dos dados: não foi salva após a alteração ou foi mudada pelo jogo depois",
    /** In the place of Undo for an earlier change that cannot be undone from here, and its hover text. */
    historyOnly: "Histórico",
    historyOnlyTitle: "Feita antes da última conexão do app: desfazê-la exigiria a memória do jogo como estava naquele momento",
    /** Under a mass edit: how many of its earlier changes the game did not hold. */
    batchNotInGame: (count: number) => `${format(count)} fora do jogo`,
    /** Empties the list and the history of the career; the question that asks first, and its two answers. */
    clearHistory: "Limpar histórico",
    clearHistoryTitle: "Esvazia esta lista e esquece o histórico desta carreira; as alterações continuam no jogo",
    confirmClear: "Limpar o histórico desta carreira? As alterações continuam no jogo, mas não poderão mais ser desfeitas por aqui.",
    keepHistory: "Manter",
    clearConfirm: "Limpar",
    /** Under the hint: a change shows in the game only after it has moved on once. */
    continueHint: "O jogo mostra uma alteração depois que avança: clique em Continuar no jogo.",
    /** Under a move to another club that was a swap: the player who went the other way. */
    swappedWith: (name: string) => `Trocado com ${name}`,
    /** Under a move that released a player of the new club to make room: that player. */
    released: (name: string) => `${name} dispensado`,
    workPermit: (name: string) => `Permissão de trabalho dada a ${name}`,
    noWorkPermit: (name: string) => `${name} precisa de uma permissão de trabalho, que não pôde ser dada`,
    /** Under a transfer that had a fee: the amount, written out. */
    fee: (amount: string) => `Valor: ${amount}`,
    /** Under a transfer arranged for the game to make: the day it moves him (and pays the fee). */
    arranged: (date: string) => `O jogo faz a transferência em ${date}`,
    /** Under a loan arranged for the game to make: the day it sends him there, and the loan's last day. */
    arrangedLoan: (day: string, until: string) => `O jogo faz o empréstimo em ${day}, até ${until}`,
    calledOff: (date: string) => `Transferência combinada para ${date} cancelada`,
    changedMove: (date: string) => `Transferência combinada para ${date} alterada`,
    revised: (term: string, from: string, to: string) => `${term}: ${from} → ${to}`,
    revisedTerms: { day: "Data", fee: "Valor", wage: "Salário", expires: "Até", clauses: "Cláusulas alteradas" },
    registered: "Inscrito",
    notRegistered: "Não inscrito",
    /** Under a recall from loan that took the loan's option to buy away, which its undo writes back. */
    optionRemoved: (amount: string) => `Opção de compra (${amount}) removida`,
    /** What a heal changed, in the place of its values: `count` is how many injuries the player had. */
    healed: (count: number) => (count === 1 ? "1 lesão curada" : `${format(count)} lesões curadas`),
    /** The same for lifting bans: `count` is how many bans the player had. */
    lifted: (count: number) => (count === 1 ? "1 suspensão cancelada" : `${format(count)} suspensões canceladas`),
    /** The same for removing recurring injuries. */
    recurringRemoved: (count: number) =>
      count === 1 ? "1 lesão recorrente removida" : `${format(count)} lesões recorrentes removidas`,
    /** What keeping a player from retiring changed: the date he was to retire on, or none when only his traits changed. */
    keptPlaying: (date: string | null) => (date === null ? "Continuará jogando" : `Aposentadoria em ${date} impedida`),
    /** The line beside the title; `undone` of the `total` changes were undone. */
    count: (total: number, undone: number) => {
      const count = changeCount(total);
      return undone === 0 ? count : `${count} · ${undone === 1 ? "1 desfeita" : `${undone} desfeitas`}`;
    },
    empty: "Nenhuma alteração ainda. Abra um jogador, um funcionário ou um clube e escolha Editar, ou use Edição em massa em uma lista.",
    columns: {
      time: "Hora",
      /** The player, member of staff or club the change was made to. */
      name: "Nome",
      field: "Campo",
      before: "Antes",
      after: "Depois",
      lasts: "Duração",
      status: "Status",
    },
    /** The small tag after a name. */
    kinds: {
      player: "Jogador",
      staff: "Funcionário",
      club: "Clube",
      nationalTeam: "Seleção",
      competition: "Competição",
    } satisfies Record<EditEntity, string>,
    /** Hover text of a change of an attribute: the values as stored; `change` is from `valueChange`. */
    stored: (change: string) => `armazenado ${change}`,
    undone: (time: string) => `Desfeita às ${time}`,
    undo: "Desfazer",
    /** Hover text of Undo; `label` is the field's name. */
    undoTitle: (label: string) => `Grava de volta no jogo o valor antigo de ${label}`,
    /** The small tag after the fields a mass edit changed: a mass edit is one row of the list. */
    batch: "Edição em massa",
    /** Under those fields: how many changes the mass edit made, and how many of them are not undone. */
    batchCount: (total: number, remaining: number) =>
      remaining === 0
        ? `${changeCount(total)} · todas desfeitas`
        : `${changeCount(total)} · ${format(remaining)} não desfeitas`,
    /** Opens the list of the changes of a mass edit under its row, and closes it again. */
    showChanges: "Mostrar alterações",
    hideChanges: "Ocultar alterações",
    /** Undoes the whole mass edit. */
    undoBatch: "Desfazer edição em massa",
    /** Hover text of Undo mass edit; `remaining` is how many of its changes are not undone yet. */
    undoBatchTitle: (remaining: number) =>
      `Grava de volta no jogo os valores antigos desta edição em massa (${format(remaining)} ainda em vigor)`,

    // Pages: the list, and the changes of a mass edit that is open, are shown a page at a time.
    /** The names of the two groups of buttons for assistive technology. */
    pages: "Páginas da lista",
    batchPages: "Páginas das alterações desta edição em massa",
    previous: "Anterior",
    next: "Próxima",
    /** Between the buttons: the rows on show and how many there are, e.g. "101–200 of 450". */
    range: (first: number, last: number, total: number) => `${format(first)}–${format(last)} de ${format(total)}`,

    // Search and filters
    /** The search box: what it looks through. Its name for assistive technology is the same. */
    searchPlaceholder: "Buscar alterações por nome, UID, campo, clube ou nota",
    /** The name of the three buttons that choose which sessions' changes are listed, for assistive technology. */
    sessionGroup: "Sessão",
    sessions: { all: "Todas", this: "Esta sessão", earlier: "Sessões anteriores" } satisfies Record<SessionChoice, string>,
    /** The check boxes: only changes still in place, and only earlier ones the game did not hold; their hover text. */
    notUndone: "Não desfeitas",
    notUndoneTitle: "Só as alterações que ainda estão em vigor",
    notInGameFilterTitle: "Só as alterações anteriores que o jogo não tinha na última leitura dos dados",
    /** Takes the search text and every choice away. */
    clearFilter: "Limpar filtro",
    /** The line beside the title while a search or a filter is on: `matching` of the `total` changes, `undone` of those undone. */
    filteredCount: (matching: number, total: number, undone: number) => {
      const count = `${format(matching)} de ${changeCount(total)}`;
      return undone === 0 ? count : `${count} · ${undone === 1 ? "1 desfeita" : `${format(undone)} desfeitas`}`;
    },
    /** Under a mass edit while a search or a filter is on: how many of its changes they leave. */
    batchMatching: (matching: number, total: number) => `${format(matching)} de ${format(total)} correspondem`,
    /** In the place of the list when the search and the filters leave no change. */
    noMatches: "Nenhuma alteração corresponde à busca e aos filtros.",

    lasting: { save: "No save", season: "Nesta temporada", open: "Com o app aberto" },
    lastingTitle: {
      save: "Fica depois que o jogo salva.",
      season: "Até o jogo preparar a próxima temporada.",
      open: "O jogo põe o próprio valor de volta ao carregar o save; o app escreve este de novo enquanto está conectado.",
    },
    addNote: "Adicionar nota",
    editNote: "Editar a nota",
    pickAll: "Selecionar todas as alterações mostradas",
    pickChange: "Selecionar esta alteração",
    picked: (count: number) => (count === 1 ? "1 selecionada" : `${format(count)} selecionadas`),
    undoPicked: "Desfazer selecionadas",
    clearPicked: "Limpar",
    redo: "Refazer",
    redoTitle: "Escreve o valor de novo, como uma nova alteração.",
    mark: "Marca",
    markPlaceholder: "Nome da marca",
    addMark: "Adicionar",
    saveAs: "Salvar como…",
    saveName: "Nome",
    asTemplate: "Modelo",
    asTemplateTitle: "Esses valores, para dar a qualquer um",
    asPackage: "Pacote",
    asPackageTitle: "Essas alterações, para as mesmas pessoas e clubes em qualquer carreira",
    packageTag: "Pacote",
    templatePlaceholder: "Nome do modelo",
    saveTemplateButton: "Salvar",
    templateSaved: (name: string) => `Salvo como "${name}"`,
    markSince: (count: number) => `${changeCount(count)} desde então`,
    undoSince: "Desfazer desde aqui",
    undoSinceTitle: "Desfaz o que o editor escreveu desde esta marca. O que o jogo fez desde então fica.",
    removeMark: "Remover a marca",
    undoUntilLoad: "Dá para desfazer até o jogo carregar um save ou o app fechar.",
    undoUntilMove: "Dá para desfazer até o jogo fazer a operação.",
  },

  /** Exporting players or clubs to a file: the button in the toolbar of the player and club lists and its dialog. */
  export: {
    button: "Exportar",
    buttonTitle: {
      player: "Grava os jogadores exibidos na lista em um arquivo CSV ou JSON",
      staff: "Grava os funcionários exibidos na lista em um arquivo CSV ou JSON",
      club: "Grava os clubes exibidos na lista em um arquivo CSV ou JSON",
    } satisfies Record<ExportEntity, string>,
    title: { player: "Exportar jogadores", staff: "Exportar funcionários", club: "Exportar clubes" } satisfies Record<
      ExportEntity,
      string
    >,
    /** What the export covers: everything the list's search and filters select, in its order. */
    scope: (entity: ExportEntity, count: number) =>
      count === 0
        ? `Nenhum ${({ player: "jogador", staff: "funcionário", club: "clube" } as const)[entity]} corresponde à busca e aos filtros.`
        : `${entityCount[entity](count)}: o que a busca e os filtros da lista selecionam, na ordem dela.`,
    formatLabel: "Formato",
    formats: {
      csv: "CSV, separado por vírgulas",
      csvSemicolon: "CSV, separado por ponto e vírgula",
      json: "JSON",
    } satisfies Record<ExportFormat, string>,
    formatHints: {
      csv: "Para a maioria das planilhas e scripts",
      csvSemicolon: "Para o Excel em que os decimais são escritos com vírgula, como em português, espanhol ou alemão",
      json: {
        player: "Para scripts: posições, atributos e personalidade como objetos próprios",
        staff: "Para scripts: atributos, personalidade e contrato como objetos próprios",
        club: "Para scripts: torcida, instalações, estádio e finanças como objetos próprios",
      } satisfies Record<ExportEntity, string>,
    },
    contents: {
      player:
        "Habilidades, posições e avaliações de posição de cada jogador, atributos na escala de 1 a 20 (inclusive os ocultos), " +
        "personalidade, reputação, jogos pela seleção e contrato com as cláusulas, com a data do jogo. O dinheiro está em " +
        "libras, como o jogo guarda. Também o clube e seu UID, se é uma jogadora ou um jogador gerado e, para quem " +
        "está emprestado, o clube ao qual pertence e o último dia do empréstimo. Nada muda no jogo.",
      staff:
        "Função e empregador de cada funcionário, habilidades, atributos na escala de 1 a 20, personalidade, reputação " +
        "e contrato (salário e datas), com a data do jogo. O dinheiro está em libras, como o jogo guarda. Nada " +
        "muda no jogo.",
      club:
        "País, liga, reputação, ano de fundação, sócios-torcedores, seguidores nas redes sociais, perfil e traços da " +
        "torcida, " +
        "instalações, estádio e finanças de cada clube: saldo, orçamento de transferências, gasto semanal com salários e orçamento salarial, e preço " +
        "do ingresso, com a data do jogo. O FM guarda finanças apenas dos clubes das ligas que estão sendo jogadas. O dinheiro está em " +
        "libras, como o jogo guarda. Nada muda no jogo.",
    } satisfies Record<ExportEntity, string>,
    export: "Exportar",
    exporting: "Exportando…",
    /** After the export: what was written, and where. */
    done: (entity: ExportEntity, count: number, file: string) => `Exportado: ${entityCount[entity](count)} em ${file}`,
    folder: (folder: string) => `em ${folder}`,
    skipped: (entity: ExportEntity, count: number) => {
      const changedWord = count === 1 ? "mudou" : "mudaram";
      return (
        `${entityCount[entity](count)} ${changedWord} no jogo durante a leitura e ` +
        `${count === 1 ? "ficou" : "ficaram"} de fora.`
      );
    },
    open: "Abrir",
    openTitle: "Abre o arquivo no app com que o sistema o abre",
    show: "Mostrar na pasta",
    showTitle: "Mostra o arquivo na pasta dele",
    close: "Fechar",

    /** The export of "My club": the players of the shown team, or of all of the club's teams. */
    squad: {
      buttonTitle: "Grava os jogadores do clube em um arquivo CSV ou JSON",
      choiceLabel: "Times",
      allTeams: "Todos os times do clube",
      teamScope: (count: number) =>
        count === 0
          ? "Este time não tem jogadores."
          : `${entityCount.player(count)}: todos os do time exibido, os melhores primeiro.`,
      allScope: (count: number) =>
        count === 0
          ? "Os times do clube não têm jogadores."
          : `${entityCount.player(count)}: todos os dos times do clube, cada um uma vez, os melhores primeiro.`,
    },

    /** The export of the Changes view: a CSV file of the changes its search and filters show. */
    changes: {
      buttonTitle: "Grava as alterações exibidas na lista em um arquivo CSV",
      title: "Exportar alterações",
      /** What the export covers: everything the list's search and filters select, or, with none on, the whole history. */
      scope: (count: number, filtering: boolean) =>
        count === 0
          ? "Nenhuma alteração corresponde à busca e aos filtros."
          : filtering
            ? `${changeCount(count)}: o que a busca e os filtros selecionam, mais recentes primeiro.`
            : `${changeCount(count)}: todo o histórico desta carreira, mais recentes primeiro.`,
      contents:
        "Hora de cada alteração (local, com o desvio em relação ao UTC), nome e UID, o campo, os valores antigo e novo como " +
        "o jogo os guarda e como aparecem aqui, o que a lista diz sob eles, a edição em massa de que fez parte, quando " +
        "foi desfeita e se é de uma sessão anterior e está no jogo. Nada muda no jogo.",
      done: (count: number, file: string) => `Exportado: ${changeCount(count)} em ${file}`,
    },
  },

  /** Mass editing: the button in the toolbar of a list and the dialog it opens. */
  massEdit: {
    /** The button in the toolbar of the player, staff and club lists. */
    button: "Edição em massa",
    buttonTitle: "Altera valores de tudo o que a lista mostra, com uma prévia antes",
    title: {
      player: "Edição em massa de jogadores",
      staff: "Edição em massa de funcionários",
      club: "Edição em massa de clubes",
    } satisfies Record<Entity, string>,

    // What it applies to
    /** `total` is the list's: the search and the filters of the list select them. */
    scope: (entity: Entity, total: number) =>
      `${entityCount[entity](total)} exibidos agora na lista (busca e filtros)`,
    /** After the scope, when the list shows only the first `shown` rows of its `total`. */
    scopeAll: (shown: number) => `São todas as correspondências, não só as ${format(shown)} primeiras linhas na tela.`,
    scopeClub: (entity, total, club) => `${entityCount[entity](total)} do clube ${club}`,
    scopeNone: (entity: Entity) =>
      `Não há ${entityNouns[entity]} que correspondam à busca e aos filtros, então não há nada a alterar.`,
    /** `limit` is the most one mass edit takes. */
    scopeTooMany: (entity: Entity, total: number, limit: number) =>
      `${entityCount[entity](total)} exibidos na lista são mais do que uma edição em massa aceita (${format(limit)}). ` +
      "Restrinja antes a busca ou os filtros.",
    loadingFields: "Lendo os campos…",
    fieldsFailed: (reason: string) => `Não foi possível ler os campos: ${reason}`,
    applyTo: "Aplicar a",
    targetPicked: (count) => `As linhas selecionadas (${format(count)})`,
    targetView: (count) => `As linhas visíveis (${format(count)})`,
    targetAll: (count) => `Todas as correspondências (${format(count)})`,
    scopePicked: (entity, total) => `Selecionados na lista: ${entityCount[entity](total)}`,
    scopeView: (entity, total) => `Visíveis na lista: ${entityCount[entity](total)}`,

    // The fields to change
    /** The groups of the field select, in the order the dialog lists them. */
    groups: {
      ability: "Habilidade",
      technical: "Atributos técnicos",
      mental: "Atributos mentais",
      physical: "Atributos físicos",
      goalkeeping: "Atributos de goleiro",
      hidden: "Atributos ocultos",
      feet: "Pés",
      coaching: "Atributos de treinamento",
      knowledge: "Atributos de conhecimento",
      medical: "Atributos médicos",
      positions: "Posições",
      personality: "Personalidade",
      reputation: "Reputação",
      international: "Seleção",
      contract: "Contrato",
      facilities: "Instalações",
      finances: "Finanças",
      supporters: "Torcedores",
      stadium: "Estádio",
      traits: "Traços",
      /** A player's energy, match sharpness and morale: the Medical group of his profile. */
      health: "Médico",
      /** Whatever the other groups do not have, e.g. a player's height. */
      other: "Outros",
    },
    fieldsLabel: "Campos a alterar",
    /** The name of a row of the dialog for assistive technology; `position` counts from 1. */
    row: (position: number) => `Alteração ${position}`,
    field: "Campo",
    operation: "Operação",
    operations: {
      set: "Definir como",
      add: "Somar",
      percent: "Escalar para %",
      atLeast: "No mínimo",
      atMost: "No máximo",
      addYears: "Somar anos",
    } satisfies Record<OperationKind, string>,
    values: {
      set: "Valor",
      add: "Quantia",
      percent: "Porcentagem",
      atLeast: "Valor",
      atMost: "Valor",
      addYears: "Anos",
    } satisfies Record<OperationKind, string>,
    addTitle: "Somada a cada valor como mostrado; um número negativo subtrai",
    /** The same for a percentage: the amount is in percentage points, not a percent of the value (that is Scale). */
    addPointsTitle: "Pontos percentuais somados a cada valor (70% mais 10 dá 80%); um número negativo subtrai",
    /** The hint in an empty value input: what it takes. */
    rangeHint: (min: number, max: number) => `${format(min)}–${format(max)}`,
    /** The same for an amount, which may be negative: up to `max` either way. */
    amountHint: (max: number) => `±${format(max)}`,
    /** After the input of a Scale: the number is a percent of the value the game has now. */
    ofCurrent: "% do atual",
    percentTitle: "Uma porcentagem do valor atual: 100 mantém, 110 aumenta em um décimo, 50 reduz pela metade",
    /** Hover text of the years of an Add years, and the word after its input. */
    addYearsTitle: "Anos somados a cada data; um número negativo volta a data, e 29 de fevereiro pode virar 28",
    years: "anos",
    /** Hover text of an amount that cannot be applied; `min` and `max` are what it takes. */
    invalidAdd: (min: number, max: number) => `Digite um número inteiro de ${format(min)} a ${format(max)}`,
    invalidPercent: (min: number, max: number) => `Digite uma porcentagem inteira de ${min} a ${max}`,
    invalidYears: (min: number, max: number) => `Digite um número inteiro de anos de ${format(min)} a ${format(max)}`,
    /** A date cannot be added to or scaled, only set or moved by years; and nothing else is moved by years. */
    dateSetOnly: "Uma data só pode ser definida ou movida em anos",
    yearsDateOnly: "Só uma data pode ser movida em anos",
    addField: "Adicionar um campo",
    /** Hover text of Add a field when the rows are full; `max` is how many fields one mass edit changes. */
    addFieldFull: (max) => `Até ${max} campos de uma vez`,
    remove: "Remover este campo",
    /** Hover text of Remove on the only row. */
    removeLast: "É preciso ao menos um campo",

    // The preview
    preview: "Prévia",
    previewing: "Gerando prévia…",
    /** Beside Preview while it cannot be pressed. */
    previewBlocked: "Preencha todos os campos com um valor válido para ver a prévia",
    /** "312 changes for 140 of 237 players · 97 already have these values · 12 values left alone". */
    summary: (entity: Entity, preview: MassPreview) =>
      [
        preview.changes === 0
          ? "Nenhuma alteração"
          : `${changeCount(preview.changes)} para ${format(preview.targets - preview.unchanged)} de ` +
            entityCount[entity](preview.targets),
        preview.unchanged > 0 &&
          (preview.unchanged === 1
            ? "1 já tem estes valores"
            : `${format(preview.unchanged)} já têm estes valores`),
        preview.skippedCount > 0 && valuesLeftAlone(preview.skippedCount),
      ]
        .filter(Boolean)
        .join(" · "),
    tableLabel: "Alterações que a edição em massa faria",
    columns: { name: "Nome", field: "Campo", change: "Alteração", reason: "Motivo" },
    /** Under a table or a list that shows only the first rows; `count` is how many more there are. */
    more: (count: number) => `e mais ${format(count)}`,
    /** The line that opens the list of the values left alone. */
    skippedHeading: valuesLeftAlone,
    skippedLabel: "Valores que a edição em massa mantém",

    // Apply and undo
    apply: "Aplicar",
    applying: "Aplicando…",
    /** Hover text of Apply; `changes` is how many values it writes. */
    applyTitle: (changes: number) => `Grava no jogo: ${changeCount(changes)}`,
    applyFirst: "Veja antes a prévia da edição em massa",
    applyNothing: "A prévia não tem alterações para gravar",
    /** Nothing changes in the game until Apply. */
    hint: "Nada muda no jogo até você aplicar.",
    applied: (count: number) => (count === 0 ? "Nenhuma alteração foi gravada" : `Aplicado: ${changeCount(count)}`),
    /** A change the game refused: who, which field (see `fieldLabel`) and the game's answer. */
    failure: (name: string, label: string, reason: string) => `${name} · ${label}: ${reason}`,
    undo: "Desfazer esta edição em massa",
    undoing: "Desfazendo…",
    undoTitle: "Grava de volta no jogo os valores antigos desta edição em massa",
    undone: (count: number) => (count === 0 ? "Nada foi desfeito" : `Desfeito: ${changeCount(count)}`),
    /** A change an undo could not take back: `who` names the person and the field, or the change by its number. */
    undoFailure: (who: string, reason: string) => `${who}: ${reason}`,
    changeNumber: (id: number) => `Alteração ${id}`,
    close: "Fechar",
  },

  /** Comparing players: the button in a player's profile, the tray under the player list and the dialog. */
  comparison: {
    /** The button in the header of a player's profile. */
    compare: "Comparar",
    /** Hover text of that button while the player is not in the comparison, and while they are. */
    add: "Adicionar à comparação",
    remove: "Remover da comparação",
    /** Hover text of the button while the comparison is full and cannot take this player; `max` is its size. */
    full: (max: number) => `Uma comparação aceita até ${max} jogadores. Remova um para adicionar este jogador.`,

    // The tray under the player list
    trayLabel: "Jogadores para comparar",
    /** The name and hover text of the × on a player's chip. */
    removePlayer: (name: string) => `Remover da comparação: ${name}`,
    clear: "Limpar",
    /** The button that opens the dialog; `count` is how many players are picked. */
    open: (count: number) => `Comparar (${count})`,

    // The dialog
    title: "Comparação",
    /** Under the title: what the highlight in the table means. */
    hint: "O melhor valor de cada linha fica destacado: o mais alto, ou o mais baixo onde menor é melhor.",
    /** What the dialog says when fewer than two players are picked. */
    tooFew: "Adicione pelo menos dois jogadores para compará-los.",
    pick: "Escolha com quem comparar",
    pickHint: (max) => `Procure um jogador e escolha. Até ${max} jogadores são comparados lado a lado.`,
    loading: "Carregando os jogadores…",
    tableLabel: "Valores dos jogadores comparados",
    /** Said after the highlighted value of a row, for assistive technology. */
    highest: "mais alto",
    lowest: "mais baixo",
    /** The heading of the rows with the positions, height, reputation and contract. */
    profile: "Perfil",
    close: "Fechar",
  },

  /**
   * Moving a player to another club, or swapping him with a player of another club: the button in his profile and the
   * dialog it opens.
   */
  move: {
    button: "Transferir",
    buttonTitle: "Transfere este jogador para outro clube no jogo, com valor se você quiser",

    several: {
      title: (count: number) => `Transferir ${format(count)} jogadores`,
      note: "Cada um mantém o salário e o fim do contrato.",
      when: "Quando",
      whens: { next: "Dia seguinte", day: "Em uma data", now: "Agora, pelo editor" },
      fee: "Valor por jogador",
      fees: { none: "Nenhum", same: "O mesmo", value: "Percentual do valor dele" },
      summary: (able: number, total: number, money: string | null, date: string | null) =>
        [
          able === total ? `Todos os ${format(total)} podem ir` : `${format(able)} de ${format(total)} podem ir`,
          money !== null && `${money} no total`,
          date !== null && `o jogo faz em ${date}`,
        ]
          .filter(Boolean)
          .join(" · "),
      table: "Os jogadores, quanto custa cada um ou por que não pode ir",
      undoNote: "Dá para desfazer até o jogo fazer as transferências.",
      move: (count: number) => `Transferir ${playerCount(count)}`,
      moveNone: "Transferir",
      working: "Transferindo…",
      moved: (count: number) =>
        count === 0
          ? "Nenhum jogador transferido"
          : count === 1
            ? "1 jogador transferido"
            : `${format(count)} jogadores transferidos`,
      arranged: (count: number) =>
        count === 0
          ? "Nenhuma transferência combinada"
          : count === 1
            ? "1 transferência combinada"
            : `${format(count)} transferências combinadas`,
    },
    // The dialog
    title: "Transferir",
    from: "De",
    to: "Para",

    modeLabel: "Transferir, emprestar, mover agora ou trocar",
    modeArrange: "Transferir",
    modeMove: "Mover agora",
    modeSwap: "Trocar com um jogador",
    arrangeNote:
      "O jogo faz a transferência no dia dela, como faz as dele: o histórico do jogador mantém as partidas desta " +
      "temporada pelo clube antigo, lista o novo clube com o valor, e o jogo paga o valor.",
    moveNote:
      "O editor o move na hora. O histórico do jogo não registra isso: esta temporada aparece no novo clube, " +
      "sem valor.",
    arrangeUnavailable:
      "Esta versão do jogo, ou este sistema, não deixa o editor agendar uma transferência para o jogo fazer: " +
      "“Mover agora” o move na hora.",

    // A transfer the game makes the next day
    arrangeChecking: "Verificando a transferência… na primeira vez, achar as transferências do jogo leva alguns segundos.",
    moveDay: "Data da transferência",
    moveDayNext: "O dia seguinte do jogo; escolha um mais adiante se quiser",
    moveDayLater: "Até lá, ele joga pelo clube antigo",
    moreTerms: "Cláusulas adicionais",
    instalments: "Parcelas",
    instalmentsNote: "Além do valor, em partes iguais",
    instalmentsOver: "Pagas em",
    months: (count: number) => `${count} meses`,
    instalmentsLine: (amount: string, months: number) => `${amount} em parcelas por ${months} meses`,
    wageContribution: "Contribuição para o salário",
    wageContributionNote: "Quanto do salário o clube que ele deixa continua pagando",
    wageContributionLine: (amount: string) => `O clube que ele deixa continua pagando ${amount}`,
    buyBack: "Preço de recompra",
    buyBackNote: "O clube que ele deixa pode contratá-lo de volta por esse valor: em qualquer dia, ou entre dois",
    buyBackFrom: "De",
    buyBackUntil: "Até",
    buyBackDays: "Informe as duas datas, a primeira antes, ou nenhuma",
    buyBackLine: (amount: string, from: string | null, until: string | null) =>
      from !== null && until !== null
        ? `Preço de recompra ${amount}, de ${from} a ${until}`
        : `Preço de recompra ${amount}`,
    bonusAdd: "Adicionar bônus",
    bonusRemove: "Remover este bônus",
    bonusAmount: "Valor",
    bonusFor: "Pago",
    bonusCount: "Quantos",
    bonusCompetition: "Competição",
    bonusKind: {
      leagueAppearances: "Após partidas na liga",
      eachAppearance: "Por partida na liga",
      leagueGoals: "Após gols na liga",
      caps: "Após partidas pela seleção",
      winning: "Título da competição",
      promotion: "Acesso",
      survival: "Evitar o rebaixamento",
    },
    bonusLine: {
      leagueAppearances: (amount: string, count: number) => `${amount} após ${count} partidas na liga`,
      eachAppearance: (amount: string, count: number) => `${amount} por partida na liga, no máximo ${count}`,
      leagueGoals: (amount: string, count: number) => `${amount} após ${count} gols na liga`,
      caps: (amount: string, count: number) => `${amount} após ${count} partidas pela seleção`,
      winning: (amount: string, competition: string) => `${amount} pelo título: ${competition}`,
      promotion: (amount: string, competition: string) => `${amount} pelo acesso: ${competition}`,
      survival: (amount: string, competition: string) => `${amount} por evitar o rebaixamento: ${competition}`,
    },
    bonusUnknown: "competição",
    movesOn: (date: string) => `O jogo faz a transferência em ${date}`,
    sellOn: "Percentual da próxima venda",
    sellOnTip: "O clube vendedor recebe essa parte do valor quando o jogador for vendido novamente.",
    sellOnSummary: (percent: number) => `${percent}% da próxima venda`,
    sellOnInvalid: "Digite um percentual de 1 a 50.",
    profitShare: "Percentual do lucro da próxima venda",
    profitShareTip: "Se a próxima venda superar o preço pago agora, o clube vendedor recebe essa parte da diferença.",
    profitShareSummary: (percent: number) => `${percent}% do lucro da próxima venda`,
    profitShareInvalid: "Digite um percentual do lucro de 1 a 50.",
    oneShare: "O jogo paga só um dos dois percentuais: esvazie o outro para usar este.",
    arrangeFee: (amount: string) => `Valor ${amount}, pago pelo jogo no dia`,
    arrangeContract: (wage: string, expires: string) => `Contrato: ${wage}, até ${expires}`,
    arrangeDoes: [
      "Combinado agora: o jogo faz a transferência quando chegar ao dia",
      "O histórico dele mantém as partidas desta temporada pelo clube antigo e lista o novo clube com o valor",
      "O jogo paga o valor no dia, como paga as próprias transferências",
      "Contrato com o novo clube a partir desse dia; salário e fim do contrato só mudam se você definir novos",
      "Listado em Alterações, onde um desfazer cancela a transferência até o dia",
    ],
    arrangeButton: "Agendar transferência",

    // A loan the game makes the next day
    modeLoan: "Empréstimo",
    loanNote: "O jogo faz o empréstimo no dia dele, como faz os próprios; depois, o jogador volta ao seu clube.",
    loanChecking: "Verificando o empréstimo…",
    loanOn: (date: string) => `O jogo faz o empréstimo em ${date}`,
    loanUntil: (date: string) => `O empréstimo dura até ${date}`,
    loanWage: (money: string, share: number) => `O clube paga ${money} (${format(share)}% do salário dele)`,
    loanMonthlyFee: (money: string) => `Taxa mensal ${money}`,
    loanOption: (money: string) => `Opção de compra por ${money}`,
    loanMandatory: (money: string) =>
      `Compra obrigatória por ${money}: ele fica em definitivo quando o empréstimo terminar`,
    loanPlayingTimeLine: (status: string) => `Tempo de jogo combinado: ${status}`,
    loanThirdClub: (club: string, date: string) =>
      `Ele saiu do ${club} em ${date}. Se jogou por eles nesta temporada, o jogo pode cancelar na janela um empréstimo para um terceiro clube; a volta ao ${club} dá certo.`,
    loanDoes: [
      "Combinado agora: o jogo faz o empréstimo quando chegar ao dia",
      "O histórico dele lista o empréstimo, e ele volta ao próprio clube no dia depois do último dia",
      "O clube paga a parte dele no salário e a taxa mensal, se você definir uma",
      "Com opção, o clube que o recebe pode contratá-lo pelo valor dela quando o empréstimo terminar; se for obrigatória, contrata nessa hora",
    ],
    loanDoesHeading: "O que o empréstimo faz",
    loanHint: "Nada muda no jogo até você clicar em Agendar empréstimo.",
    loanButton: "Agendar empréstimo",
    loanLastDay: "Último dia do empréstimo",
    loanLastDayHint: "No dia seguinte ele volta ao próprio clube",
    loanLastDayMust: "O jogo encerra com a temporada um empréstimo com compra obrigatória",
    loanShare: "Parte do salário paga",
    loanShareHint: "O que o clube que o recebe paga; o clube dele paga o resto",
    loanShareInvalid: "Digite um número inteiro de 0 a 100",
    loanMonthly: "Taxa mensal",
    loanOptionFee: "Opção de compra",
    loanOptionFeeHint: "O clube que o recebe pode contratá-lo por este valor quando o empréstimo terminar; vazio para nenhuma",
    loanMust: "Obrigatória",
    loanMustTip: "O clube que o recebe precisa pagar o valor: ele fica em definitivo quando o empréstimo terminar.",
    loanDay: "Primeiro dia do empréstimo",
    loanPlayingTime: "Tempo de jogo combinado",
    loanPlayingTimeKept: (status: string) => `${status} (como agora)`,

    // Choosing the club
    searchLabel: "Buscar o clube para onde transferir",
    resultsLabel: "Clubes encontrados",
    searching: "Buscando clubes…",
    searchFailed: (reason: string) => `Não foi possível buscar os clubes: ${reason}`,
    more: (count: number) => `e mais ${format(count)}; digite para refinar a busca`,
    change: "Escolher outro clube",

    // The fee
    feeHeading: "Valor",
    fee: "Valor da transferência",
    feeHint: "Deixe vazio para uma transferência gratuita",
    feeInvalid: (max: string) => `Digite um valor inteiro, de 0 a ${max}`,
    pays: (club: string, fee: string, balance: string, budget: string | null) =>
      `${club} paga ${fee}: saldo ${balance}${budget === null ? "" : `, orçamento de transferências ${budget}`}`,
    receives: (club: string, fee: string, balance: string) => `${club} recebe ${fee}: saldo ${balance}`,
    noFinances: (club: string) => `${club} não tem finanças no jogo: o dinheiro dele continua como está`,

    // The contract
    wageInvalid: "Digite um valor inteiro, 0 ou mais",
    expiresInvalid: "Digite uma data",

    // What the dialog says about the move itself
    chooseClub: "Escolha o clube para onde transferir o jogador.",
    fixTerms: "Corrija antes o valor ou os dados do contrato.",
    checking: "Verificando a transferência…",
    route: (from: string, to: string) => `${from} → ${to}`,
    doesHeading: "O que a transferência faz",
    does: [
      "Entra no time principal do novo clube",
      "Contrato a partir da data do jogo; número da camisa removido",
      "Sai das listas de transferências e de empréstimos",
      "Salário e fim do contrato só mudam se você definir novos",
      "O valor sai do saldo e do orçamento de transferências do clube comprador e entra no saldo do clube vendedor",
      "Qualquer braçadeira de capitão no clube antigo fica vaga",
      "O histórico de transferências do jogo ainda não a registra",
      "Listado em Alterações, onde um desfazer cancela a transferência e o valor",
    ],

    // A club whose squad list is full
    noRoom: (club: string) => `${club} não tem vaga no elenco.`,
    noRoomInfoLabel: "Por quê?",
    noRoomInfo:
      "O editor aumenta uma lista de elenco cheia quando consegue, mas não consegue aumentar esta: um jogador precisa " +
      "sair para abrir vaga.",
    noRoomNeed: (player: string, club: string) => `Para ${player} entrar, um jogador precisa sair de ${club}.`,
    releaseChoice: "Dispensar:",
    releasePickLabel: "Jogador a dispensar",
    releaseOutcome: "→ fica sem clube",
    injuredTag: "lesionado",
    captainTag: "capitão",
    swapChoice: "Fazer uma troca:",
    swapChoiceOutcome: (club: string) => `este jogador vai para ${club}`,
    moveAndRelease: (name: string) => `Transferir e dispensar ${name}`,
    makeRoomDoes: [
      "Entra no time principal do novo clube, no lugar do jogador dispensado",
      "O jogador dispensado sai de todos os times desse clube e o contrato dele termina: fica sem clube",
      "Contrato a partir da data do jogo; número da camisa removido",
      "Sai das listas de transferências e de empréstimos",
      "Salário e fim do contrato só mudam se você definir novos",
      "O valor sai do saldo e do orçamento de transferências do clube comprador e entra no saldo do clube vendedor",
      "Qualquer braçadeira de capitão que um deles tinha no clube que deixa fica vaga",
      "O histórico de transferências do jogo ainda não a registra",
      "Listado em Alterações como uma única alteração, onde um desfazer cancela a transferência, a dispensa e o valor",
    ],

    // Swapping with a player of the club instead
    swapTitle: "Trocar com um jogador",
    swapWith: "Trocar com",
    playerSearchLabel: "Buscar o jogador para trocar",
    playerSearch: "Buscar jogadores deste clube pelo nome",
    playersLabel: "Jogadores encontrados",
    playersSearching: "Buscando jogadores…",
    playersSearchFailed: (reason: string) => `Não foi possível buscar os jogadores: ${reason}`,
    playersEmpty: (query: string) =>
      query === "" ? "Este clube não tem jogadores." : `Nenhum jogador deste clube corresponde a “${query}”.`,
    changePlayer: "Escolher outro jogador",

    // What the dialog says about the swap
    swapContract: "Cada jogador mantém o próprio contrato; salários e fins de contrato não mudam.",
    // Moving a member of staff
    staffButtonTitle: "Move este funcionário para outro clube no jogo",
    staffChooseClub: "Escolha o clube para onde mover este funcionário.",
    staffContract: "Mantém a função, o salário e o fim do contrato; o contrato começa na data do jogo.",
    staffJob: "Função",
    staffJobChoose: "Escolha uma função…",
    staffJobKept: (job: string) => `${job} (mantém)`,
    staffNewJob: "Assume a nova função e mantém o salário e o fim do contrato; o contrato começa na data do jogo.",
    staffDoes: [
      "Entra no novo clube onde fica a função: no departamento médico, de treinamento ou de observação, ou como diretor de " +
        "futebol ou treinador, o que um clube que já tem um não aceita",
      "Mesmo salário e fim de contrato; o contrato começa na data do jogo",
      "Um treinador que deixa um time deixa a vaga aberta, para o clube preencher; a diretoria fica a cargo do jogo",
      "Listado em Alterações, onde pode ser desfeito",
    ],
    // Signing a member of staff who has no club
    staffSignButtonTitle: "Contrata este funcionário, que está sem clube, para um clube no jogo",
    staffSignTitle: "Contratar um funcionário",
    staffSignChooseClub: "Escolha o clube para o qual contratá-lo.",
    staffSignChooseJob: "Escolha a função que a pessoa assume no clube.",
    staffSignTerms:
      "Deixe vazio para usar o salário do funcionário do clube cuja função é mais parecida com a dela e um contrato até " +
      "o fim da próxima temporada.",
    staffSignRoute: (to: string) => `Sem clube → ${to}`,
    staffSignContract: (wage: string, expires: string) => `Novo contrato: ${wage} até ${expires}`,
    staffSignDoes: [
      "Entra no clube onde fica a função: no departamento, que é ampliado se estiver cheio, ou como diretor de futebol ou " +
        "treinador, quando não há um",
      "Um novo contrato a partir da data do jogo, em um dos espaços livres de contrato do próprio jogo, como o jogo faz",
      "Modelado no contrato do funcionário do clube com a mesma função (senão do mesmo departamento, senão qualquer um) " +
        "mais próximo da habilidade dela",
      "O salário e o fim de contrato que você definir, ou o salário daquele contrato e o fim da próxima temporada; sem cláusulas nem bônus",
      "Listado em Alterações, onde um desfazer cancela tudo",
    ],
    swapChooseClub: "Escolha o clube do jogador para trocar.",
    swapChoosePlayer: "Escolha o jogador para trocar.",
    swapChecking: "Verificando a troca…",
    swapRoute: (player: string, from: string, to: string, other: string) =>
      `${player}: ${from} → ${to}\n${other}: ${to} → ${from}`,
    swapDoesHeading: "O que a troca faz",
    swapDoes: [
      "Cada um entra no time principal do clube do outro",
      "Contratos a partir da data do jogo; números de camisa removidos",
      "Ambos saem das listas de transferências e de empréstimos",
      "Qualquer braçadeira de capitão nos clubes antigos fica vaga",
      "Nenhum valor é pago; o histórico de carreira não é atualizado",
      "Listado em Alterações como uma única alteração, que desfaz as duas transferências",
    ],

    // Signing a free agent
    signButtonTitle: "Contrata este jogador, que está sem clube, para um clube no jogo",
    signTitle: "Contratar um jogador sem clube",
    signChooseClub: "Escolha o clube para o qual contratar o jogador.",
    signChecking: "Verificando a contratação…",
    signTerms:
      "Deixe vazio para usar o salário do jogador do clube mais próximo da habilidade dele e um contrato até o fim da " +
      "próxima temporada.",
    signRoute: (to: string) => `Sem clube → ${to}`,
    signContract: (wage: string, expires: string, status: string) =>
      `Novo contrato: ${wage} até ${expires}, ${status}`,
    signDoesHeading: "O que a contratação faz",
    signDoes: [
      "Entra no time principal do clube; uma lista de elenco cheia é ampliada",
      "Um novo contrato a partir da data do jogo, em um dos espaços livres de contrato do próprio jogo, como o jogo faz",
      "Modelado no contrato do jogador do clube mais próximo da habilidade dele: o mesmo tipo de contrato e status no elenco",
      "O salário e o fim de contrato que você definir, ou o salário daquele jogador e o fim da próxima temporada",
      "Sem número de camisa, bônus de lealdade, cláusulas ou bônus",
      "O histórico de transferências do jogo ainda não a registra",
      "Listado em Alterações, onde um desfazer cancela tudo",
    ],
    signHint: "Nada muda no jogo até você clicar em Contratar.",
    sign: "Contratar",
    signing: "Contratando…",

    // The foot
    hint: "Nada muda no jogo até você clicar em Transferir.",
    arrangeHint: "Nada muda no jogo até você clicar em Agendar transferência.",
    moveNowHint: "Nada muda no jogo até você clicar em Mover agora.",
    move: "Transferir",
    moving: "Transferindo…",
    cancel: "Cancelar",
    swapHint: "Nada muda no jogo até você clicar em Trocar.",
    swap: "Trocar",
    swapping: "Trocando…",
  },

  /**
   * A player's ties to nations and clubs: their secondary nationalities, and the nations and clubs they were trained
   * in, which decide whether they count as homegrown under a competition's rules. The group in the profile and its
   * dialog.
   */
  ties: {
    heading: "Nacionalidade e formação no país",
    nationalities: "Nacionalidades secundárias",
    trainedInNation: "Formado no país",
    trainedAtClub: "Formado no clube",
    workPermit: "Sem necessidade de permissão de trabalho em",
    permit: "Permissão de trabalho",
    permitHas: "Sim",
    permitLacks: "Não: ele não pode jogar",
    givePermit: "Dar permissão de trabalho",
    givePermitTitle: "Como a que o jogo dá com uma transferência. O jogo mostra um dia depois.",
    none: "Nenhuma",
    rules: {
      1: "Formado no país 15-21",
      2: "Formado no país 0-21",
      5: "Formado no país 15-21 (exceto empréstimos)",
      10: "Formado no país 0-19 (1 ano)",
    } as Readonly<Record<number, string>>,
    rule: (code: number) => `Regra de formação ${format(code)}`,

    change: "Alterar",
    changeTitle: "Altera as nacionalidades secundárias e a condição de formado no país deste jogador, no jogo",
    title: "Nacionalidade e formação no país",
    hint: "Cada alteração é gravada no jogo na hora e listada em Alterações, onde pode ser desfeita.",
    full:
      "O jogo deixou a lista deste jogador do tamanho exato do que ela guarda: uma nacionalidade ou uma formação pode ser " +
      "alterada ou removida, mas não adicionada.",
    nationOf: (name: string) => `País no lugar de ${name}`,
    ruleOf: (name: string) => `Regra de formação para ${name}`,
    remove: "Remover",
    removeTitle: (name: string) => `Remover ${name}`,
    addNationality: "Adicionar uma nacionalidade…",
    addNation: "Adicionar um país…",
    addPermit: "Adicionar um país sem necessidade de permissão…",
    daysLeft: (days: number) => `${format(days)} dias restantes`,
    permitInfoLabel: "O que isso faz?",
    permitInfo:
      "O jogo deixa jogadores da União Europeia que estavam na Inglaterra ou na Escócia antes do Brexit jogarem lá sem " +
      "permissão de trabalho, por um número de dias. Um jogador com isso também não precisa de permissão para jogar nesse país, " +
      "pelo número de dias que os dados dele ainda têm (dez anos onde ninguém no save tem).",
    newRule: "Regra de formação do novo país",
    add: "Adicionar",
    changeClub: "Trocar clube",
    changeClubTitle: (name: string) => `Faz ele ser formado em outro clube em vez de ${name}`,
    clubInsteadOf: (name: string) => `Clube no lugar de ${name}`,
    addClub: "Adicionar um clube…",
    addClubTitle: "Faz ele ser formado em mais um clube",
    newClub: "Novo clube",
    pickAnother: "Escolher outro",
    newClubRule: "Regra de formação do novo clube",
    cancel: "Cancelar",
    working: "Gravando no jogo…",
    close: "Fechar",
  },

  registration: {
    title: "Inscrição do elenco",
    openTitle: "Inscreve jogadores na liga e nas copas europeias, em qualquer dia",
    reading: "Lendo as regras das competições e o calendário… Leva alguns segundos.",
    none: "Nenhuma competição deste clube pede um elenco inscrito.",
    infoLabel: "Como funciona a inscrição?",
    info:
      "Funciona também depois do prazo do jogo. A página do próprio jogo mostra a mudança um dia depois. Jogadores " +
      "jovens o bastante para não precisar de inscrição podem jogar sem ela.",
    lists: "Listas",
    registered: "Inscritos",
    columns: {
      registered: "Na lista",
      player: "Jogador",
      position: "Pos",
      age: "Idade",
      ability: "HA",
      counts: "Conta como",
    },
    pick: (name: string) => `Inscrever ${name}`,
    onLoan: "Por empréstimo",
    noPermit: "Falta a permissão de trabalho",
    full: "A lista está cheia",
    limitFull: (who: string) => `${who}: sem vaga`,
    placesFor: (who: string) => `As vagas que restam são para: ${who}`,
    broken: "Acima dos limites da competição; dá para inscrever mesmo assim.",
    save: "Inscrever",
    saveCount: (count: number) => (count === 1 ? "Salvar 1 alteração" : `Salvar ${format(count)} alterações`),
    saving: "Gravando no jogo…",
    undo: "Desfazer",
    saved: (added: number, removed: number) =>
      [added > 0 && `${format(added)} ${added === 1 ? "inscrito" : "inscritos"}`, removed > 0 && `${format(removed)} fora da lista`]
        .filter(Boolean)
        .join(" · "),
    check: "Verificar uma competição…",
    checkTitle: "Como ele conta em uma competição: estrangeiro ou não, e em quais limites",
    eligibility: "Elegibilidade",
    competition: "Competição",
    pickCompetition: "Escolha uma competição",
    foreign: (nation: string) => `${nation}: estrangeiro`,
    notForeign: (nation: string) => `${nation}: não é estrangeiro`,
    european: "Conta como jogador da UE",
    notEuropean: "Conta como jogador de fora da UE",
    needsPermit: (nation: string) => `${nation}: precisa de permissão de trabalho`,
    hasPermit: (nation: string) => `${nation}: tem permissão de trabalho`,
    noLimits: "Esta competição não tem limites assim.",
    counts: "Conta",
    doesNotCount: "Não conta",
  },

  people: {
    heading: "Relações e idiomas",
    withYou: "Relação com você",
    withManager: (name: string) => `Relação com ${name}`,
    feelings: {
      veryClose: "Muito próximo",
      close: "Próximo",
      acquaintance: "Conhecido",
      distant: "Distante",
      adversary: "Adversário",
      rival: "Rival",
    },
    favouriteClubs: "Clubes favoritos",
    dislikedClubs: "Clubes de que não gosta",
    favouritePeople: "Pessoas favoritas",
    dislikedPeople: "Pessoas de que não gosta",
    clubReasons: {
      1: "Como torcedor",
      2: "Como jogador",
      3: "Como treinador",
      4: "Como membro da equipe técnica",
    } as Readonly<Record<number, string>>,
    personReasons: {
      1: "Pai ou mãe",
      2: "Irmão",
      3: "Filho",
      4: "Parente",
      5: "Colega de time",
      6: "Treinador",
      7: "Jogador",
      8: "Equipe técnica",
      9: "Ídolo",
      10: "Amigo",
      11: "Equipe técnica da base",
    } as Readonly<Record<number, string>>,
    languages: "Idiomas",
    levels: { native: "Nativo", fluent: "Fluente", good: "Bom", basic: "Básico" },
    more: (count: number) => `e mais ${format(count)}`,
    changeTitle: "Mude de quem ele gosta ou não e os idiomas que fala",
    changeStaffTitle: "Mude de quem ele gosta ou não, os idiomas que fala e os países que conhece",
    clubs: "Clubes",
    people: "Pessoas",
    likes: "Gosta",
    dislikes: "Não gosta",
    feelingOf: (name: string) => `O que ele sente por ${name}`,
    strengthOf: (name: string) => `A força do que ele sente por ${name}`,
    strengthTip: (least: number, most: number) => `De ${format(least)} a ${format(most)}`,
    levelOf: (name: string) => `Nível do idioma: ${name}`,
    addPerson: "Adicionar uma pessoa…",
    newFeeling: "O que ele sente pelo novo nome",
    newStrength: "A força do que ele sente pelo novo nome",
    addLanguage: "Adicionar um idioma…",
    newLevel: "Nível do novo idioma",
    international: "Seleção nacional",
    available: "Joga pelo seu país quando é convocado",
    retired: "Aposentado da seleção",
    retire: "Aposentar",
    retireTitle: "O país dele não o convoca mais",
    comeBack: "Trazer de volta",
    comeBackTitle: "O país dele pode convocá-lo de novo",
    jobs: "Interesse em cargos",
    noJobs: "O jogo define os planos de um jogador por volta dos 29 anos",
    prepare: "Preparar para ser treinador",
    prepareTitle: "O maior interesse em comandar e treinar, e a melhor licença de treinador",
    prepared: "Pronto para a carreira de treinador",
    jobField: (job: string) => `Interesse em cargos: ${job}`,
    licences: {
      1: "Licença Continental Pro",
      2: "Licença Continental A",
      3: "Licença Continental B",
      4: "Licença Continental C",
      5: "Licença Nacional A",
      6: "Licença Nacional B",
      7: "Licença Nacional C",
      0: "Nenhuma",
    } as Readonly<Record<number, string>>,
    studying: (licence: string) => `Estudando: ${licence}`,
    promises: {
      heading: "Promessas",
      none: "Nenhuma promessa no momento",
      field: "Promessa",
      to: (name: string) => `a ${name}`,
      from: (name: string) => `de ${name}`,
      until: (date: string) => `até ${date}`,
      open: "Em aberto",
      kept: "Cumprida",
      broken: "Não cumprida",
      extend: "+1 ano",
      extendTitle: (date: string) => `Até ${date}`,
      keep: "Dar por cumprida",
      keepTitle: "A promessa conta como cumprida",
      remove: "Remover",
      removeTitle: "Tira a promessa, como se nunca tivesse sido feita",
      about: {
        playing_time: "Tempo de jogo",
        first_team: "Um lugar no time principal",
        position: "A melhor posição dele",
        contract: "Um novo contrato",
        sale: "Uma transferência",
        loan: "Um empréstimo",
        stay: "Não vendê-lo",
        signings: "Novas contratações",
        youth: "Escalar os jovens",
        rivals: "Nenhum rival para a vaga dele",
        captain: "A braçadeira de capitão",
        vice_captain: "O posto de vice-capitão",
        squad_number: "Um número de camisa",
        free_kicks: "Cobrar as faltas",
        penalties: "Cobrar os pênaltis",
        registration: "Um lugar no elenco inscrito",
        rest: "Descanso entre as partidas",
        league_position: "Uma posição melhor na liga",
        cup: "Uma copa nacional",
        continental: "A classificação para competições continentais",
        training_facilities: "Instalações de treino melhores",
        coaching_staff: "Uma equipe técnica melhor",
        coaching_course: "Um curso de treinador",
        job: "Um cargo na equipe técnica",
        mood: "O clima no elenco",
        formation: "Outra formação",
        lower_wage: "Pedir um salário menor",
        accept: "Aceitar uma decisão",
        play_on: "Adiar a aposentadoria",
        board: "O que a diretoria quer",
      } as Readonly<Record<string, string>>,
      win: (competition: string) => `Vencer: ${competition}`,
      challenge: (competition: string) => `Brigar pelo título: ${competition}`,
      reach: (competition: string) => `Chegar a: ${competition}`,
      finish: (competition: string) => `Uma boa colocação: ${competition}`,
      competition: "competição",
    },
  },

  /** Changing a contract's bonuses and clauses: the button under them in the profile, and the dialog it opens. */
  clauses: {
    change: "Alterar",
    changeTitle: "Altera os bônus e as cláusulas deste jogador, no jogo",
    title: "Bônus e cláusulas",
    hint: "Cada alteração é gravada no jogo na hora e listada em Alterações, onde pode ser desfeita.",
    full:
      "O jogo deixou a lista deste contrato do tamanho exato do que ela guarda: um bônus ou uma cláusula pode ser alterado ou " +
      "removido, mas uma cláusula de rescisão não pode ser adicionada.",
    amountOf: (name: string) => `Valor de ${name}`,
    conditionOf: (name: string) => `Condição de ${name}`,
    save: "Salvar",
    remove: "Remover",
    removeTitle: (name: string) => `Remover ${name}`,
    addRelease: "Adicionar uma cláusula de rescisão",
    releaseAmount: "Valor da nova cláusula de rescisão",
    add: "Adicionar",
    outOfRange: (max: string) => `Digite um número inteiro de 0 a ${max}.`,
    working: "Gravando no jogo…",
    close: "Fechar",
  },

  /** Releasing a player from their club, which leaves them a free agent: the button beside Transfer and its dialog. */
  release: {
    button: "Dispensar",
    buttonTitle: "Dispensa este jogador do clube no jogo: ele fica sem clube",
    staffButtonTitle: "Dispensa este funcionário do clube no jogo: ele fica sem clube",

    title: "Dispensar",
    from: "Sai de",
    checking: "Verificando a dispensa…",
    ready: (club: string) => `${club} → sem clube`,
    staffReady: (club: string) => `${club} → desempregado`,
    doesHeading: "O que a dispensa faz",
    does: [
      "Sai de todos os times do clube e o contrato termina: um jogador sem clube que qualquer clube pode contratar",
      "Ninguém recebe nenhum pagamento",
      "Qualquer braçadeira de capitão no clube fica vaga",
      "O histórico de transferências do jogo não a registra",
      "Listado em Alterações, onde um desfazer traz o jogador de volta com o mesmo contrato",
    ],
    staffDoes: [
      "Sai do quadro de funcionários do clube na hora e o contrato termina: desempregado, como os funcionários sem clube do próprio jogo",
      "Ninguém recebe nenhum pagamento",
      "A vaga de treinador ou de diretor de futebol fica vazia, para o clube preencher",
      "Listado em Alterações, onde um desfazer traz a pessoa de volta com o mesmo contrato",
    ],

    hint: "Nada muda no jogo até você clicar em Dispensar.",
    release: "Dispensar",
    releasing: "Dispensando…",
    cancel: "Cancelar",
  },

  /** Changing a player's or a member of staff's names: the button beside Release and its dialog. */
  rename: {
    button: "Renomear",
    buttonTitle: "Altera os nomes desta pessoa no jogo",

    title: "Renomear",
    loading: "Lendo os nomes…",
    first: "Nome",
    last: "Sobrenome",
    common: "Nome popular",
    commonHint:
      "O nome que o jogo mostra no lugar do nome e do sobrenome, como em Pedri ou Vinícius Júnior. Deixe vazio para nenhum",
    full: "Nome completo",
    fullHint: "O nome por extenso, como o perfil o mostra. Deixe vazio para nenhum",
    none: "Nenhum",
    required: "Não pode ficar vazio",
    tooLong: (max: number) => `Longo demais: no máximo ${max} bytes`,
    noRoom:
      "O jogo não tem espaço para mais um nome novo deste tipo agora: salve o jogo, carregue o save de novo e tente outra vez",
    unavailable: "O editor não consegue alterar nomes nesta versão do jogo",
    doesHeading: "O que isso faz",
    does: [
      "O jogo mostra o novo nome depois que você clica em Continuar nele",
      "O nome permanece quando você salva o jogo",
      "Um novo nome, sobrenome ou nome popular entra nas tabelas de nomes do jogo, onde o jogo o usa só para esta pessoa",
      "Listado em Alterações, uma linha por nome, onde Desfazer recoloca o nome antigo",
    ],

    hint: "Nada muda no jogo até você clicar em Renomear.",
    rename: "Renomear",
    renaming: "Renomeando…",
    cancel: "Cancelar",
  },

  /** Making a player's loan permanent: the dialog the Make permanent button of the Loan part of his profile opens. */
  permanent: {
    title: "Tornar o empréstimo definitivo",
    stays: "Fica em",
    leaves: "Sai de",
    checking: "Verificando…",
    doesHeading: "O que isso faz",
    does: [
      "Ele fica onde joga, agora com contrato com esse clube a partir de hoje, nas condições acima",
      "Ele mantém o número da camisa e o status no elenco que tem lá",
      "Ele sai de todos os times do próprio clube, e o empréstimo termina",
      "O histórico de transferências do jogo não a registra",
      "Listado em Alterações como uma transferência, onde um desfazer recoloca o empréstimo",
    ],
    optionFee: (money: string) => `Preenchido a partir da opção de compra do empréstimo: ${money}`,
    hint: "Nada muda no jogo até você clicar em Tornar definitivo.",
    confirm: "Tornar definitivo",
    confirming: "Tornando definitivo…",
    cancel: "Cancelar",
  },

  /** Recalling a player from his loan: the dialog the Recall button of the Loan part of his profile opens. */
  recall: {
    title: "Chamar de volta do empréstimo",
    from: "Emprestado a",
    to: "Volta para",
    doesHeading: "O que o retorno faz",
    does: (parent: string) => [
      "Hoje passa a ser o último dia do empréstimo: quando o dia acabar, o próprio jogo encerra o empréstimo",
      `Avance um dia no jogo e ele volta para ${parent}`,
      "Até lá fica listado em Alterações, onde um desfazer recoloca o fim antigo do empréstimo",
    ],
    termsHeading: "No jogo",
    notRecallable: (parent: string) => `O empréstimo não deixa ${parent} chamá-lo de volta`,
    notTerminable: "O empréstimo não pode ser encerrado antes",
    worksAnyway: "O retorno aqui funciona do mesmo jeito: ele não passa pelo retorno do jogo, apenas move o último dia do empréstimo",
    dropsOption: (club: string, amount: string) =>
      `A opção de compra de ${club} por ${amount} é removida: senão, quando o empréstimo terminar, o jogo pode vendê-lo a ${club}`,
    hint: "Nada muda no jogo até você clicar em Chamar de volta.",
    confirm: "Chamar de volta",
    confirming: "Chamando de volta…",
    cancel: "Cancelar",
  },

  /** Batch traits: the dialog of a club's Squad tab that adds or removes traits for every player of a team. */
  batchTraits: {
    title: "Traços em lote do time",
    addMode: "+ Adicionar ao elenco",
    removeMode: "- Remover do elenco",
    addHint: "Aplica os traços selecionados aos jogadores deste time que não os têm. Os traços existentes são mantidos.",
    removeHint: "Remove os traços selecionados dos jogadores deste time que os têm. Os outros traços não são tocados.",
    noneSelected: "Nenhum traço selecionado neste modo",
    selectedCount: (count: number) => (count === 1 ? "1 traço selecionado" : `${format(count)} traços selecionados`),
    deselectAll: "Desmarcar todos",
    oppositeModeNote: "Selecionado no modo oposto",
    applyNote: (players: number) => `Vale para ${format(players)} jogadores · Pode ser desfeito com 1 clique`,
    emptySquad: (players: number) => `Elenco de ${format(players)} jogadores`,
    cancel: "Cancelar",
    apply: "Aplicar",
    applying: "Aplicando…",
  },

  /**
   * A club's squad: the tab of the club profile that lists the players of each of its teams, with the actions on a
   * whole team and the captains.
   */
  squad: {
    // The switch between the club's teams
    teamsLabel: "Time",
    teams: {
      first: "Time principal",
      b: "Time B",
      age: (limit: number) => `Sub-${limit}`,
      other: (place: number) => `Time ${place}`,
    },
    noTeams: "Este clube não tem times.",
    loading: "Lendo o elenco…",
    empty: "Nenhum jogador neste time.",

    // Above the table
    players: (count: number) => (count === 1 ? "1 jogador" : `${format(count)} jogadores`),
    averageAge: (age: string) => `idade média ${age}`,
    averageEnergy: (value: string) => `energia média ${value}`,
    averageMorale: (value: string) => `moral média ${value}`,
    captains: (captain: string, viceCaptain: string) => `Capitão: ${captain} · Vice-capitão: ${viceCaptain}`,

    // The actions on the whole team
    actionsLabel: "Ações sobre o time todo",
    healAll: (injured: number) => (injured === 0 ? "Curar todos" : `Curar todos (${format(injured)} lesionados)`),
    healAllTitle: "Cura todas as lesões de todos os jogadores deste time",
    healNone: "Ninguém neste time está lesionado",
    liftAll: (banned: number) => (banned === 0 ? "Cancelar suspensões" : `Cancelar suspensões (${format(banned)} suspensos)`),
    liftAllTitle: "Cancela todas as suspensões de todos os jogadores deste time",
    liftNone: "Ninguém neste time está suspenso",
    inspireAll: "Motivar todos",
    inspireAllTitle: "Coloca a moral de todos os jogadores em 20, o máximo, e remove os motivos de insatisfação deles",
    maxCohesion: "Entrosamento máximo",
    maxCohesionTitle:
      "Coloca o entrosamento de todos os jogadores com o clube em 100, o máximo; o jogo o mostra depois que avançar",
    cohesionNone: "Não dá para ler: esta versão do jogo não foi verificada para isso, ou nenhum jogador tem registro no clube",
    cohesionWithout: (count: number) =>
      count === 1
        ? "1 jogador ainda não tem entrosamento com o clube"
        : `${format(count)} jogadores ainda não têm entrosamento com o clube`,
    maxTactics: "Táticas no máximo",
    maxTacticsTitle:
      "Faz todos os jogadores conhecerem a tática do time no nível máximo; isso diminui em cerca de seis semanas, como o treino",
    customTactics: "Definir táticas",
    customTacticsTitle:
      "Define em que porcentagem do máximo cada jogador deste time conhece a tática que ele joga, nas oito áreas da tela de Eficácia Tática",
    tacticsDialog: {
      title: "Definir familiaridade tática",
      description: "Define em que medida cada jogador deste time conhece a tática que ele joga, nas oito áreas táticas.",
      percentage: "Familiaridade",
      range: "Um número inteiro de 10 a 100",
      presets: "Valores comuns",
      hint:
        "De 10%, o mínimo que a tela mostra para uma opção, a 100%. Os atributos não mudam. As áreas voltam a cair à medida que o treino envelhece, após umas seis semanas, e outra tática exige outro clique. O jogo as mostra quando avança: pressione Continuar no jogo",
      apply: "Definir",
      applying: "Definindo…",
      cancel: "Cancelar",
    },
    tacticsNone: "Não dá para ler: esta versão do jogo não foi verificada para isso, ou o time não joga com uma tática que você escolhe",
    tacticsUntrained: (count: number) =>
      count === 1
        ? "1 jogador não treina (como quando lesionado): o histórico de treino dele fica como está"
        : `${format(count)} jogadores não treinam (como quando lesionados): o histórico de treino deles fica como está`,
    refreshAll: "Recuperar todos",
    refreshAllTitle: "Coloca a energia e o ritmo de jogo de todos os jogadores em 100% e os descansa totalmente (cansaço acumulado -500)",
    batchTraits: "Traços em lote",
    batchTraitsTitle: "Adiciona ou remove movimentos preferidos dos jogadores deste time",
    maxAll: "Maximizar atributos",
    maxAllTitle: "Coloca todos os atributos de todos os jogadores no máximo: 20, e 1 para propensão a lesões e jogo sujo",
    atItsBest: "Time no auge",
    atItsBestTitle:
      "Curar todos, Motivar todos, Recuperar todos, Entrosamento máximo e Táticas no máximo com um clique; um Desfazer reverte tudo",
    atItsBestSkipped: (step: string, reason: string) => `${step} ignorado: ${reason}`,
    destroy: "Destruir",
    destroyTitle: "Leva a moral, a forma física, o entrosamento e o conhecimento tático de todos os jogadores ao pior nível; pede confirmação antes",
    destroySteps: {
      demoralize: "Moral e felicidade",
      exhaust: "Energia e ritmo de jogo",
      minCohesion: "Entrosamento",
      minTactics: "Táticas",
    },
    moreActions: "Mais ações",
    moreActionsTitle: "As ações sobre o time todo, uma de cada vez",
    chooseButtons: "Escolher botões…",
    chooseButtonsTitle: "Quais ações ficam como botões na linha",
    buttonsDialog: {
      title: "Botões da linha",
      note: "Uma ação marcada é um botão; as outras ficam em Mais ações.",
      reset: "Redefinir",
      close: "Fechar",
    },
    destroyDialog: {
      title: "Destruir este time?",
      doesHeading: "Para todos os jogadores da lista, inclusive os emprestados",
      does: [
        "Moral em 1, o mínimo; felicidade e felicidade com o tempo de jogo em -100",
        "Energia em 0%, ritmo de jogo em 35% e cansaço acumulado em 1000",
        "Entrosamento com o clube em 1, para quem o tem",
        "O quanto ele conhece a tática no mínimo, onde você escolhe a tática do time",
      ],
      keeps: "Nenhum valor é melhorado. Atributos, lesões e suspensões ficam como estão.",
      ownClub: "Este é um time do seu próprio clube.",
      hint: "Um Desfazer reverte tudo, antes de o jogo avançar.",
      cancel: "Cancelar",
    },
    hint: "As ações valem para todos os jogadores da lista, inclusive os emprestados. Também dá para desfazer na tela Alterações.",

    // Freezing the whole team, under the actions
    freezeLabel: "Congelar o time todo",
    freezeAttributes: "Congelar atributos",
    freezeAttributesTitle:
      "Os atributos de todos os jogadores deste time não pioram enquanto o app está aberto e conectado",
    freezeFitness: "Congelar energia e ritmo de jogo",
    freezeFitnessTitle:
      "A energia e o ritmo de jogo de todos os jogadores continuam altos enquanto o app está conectado; use Recuperar todos antes para 100%",
    freezePositions: "Congelar posições",
    freezePositionsTitle:
      "As avaliações de posição de todos os jogadores deste time ficam como estão enquanto o app está aberto e conectado",
    frozenCount: (frozen: number, total: number) => `${format(frozen)} de ${format(total)}`,
    freezeHint:
      "Congelar vale para todos os jogadores da lista e acompanha cada um para onde ele for. O app lembra disso para " +
      "este save.",
    frozeAttributes: (count: number) =>
      count === 0 ? "Os atributos deles já estavam congelados" : `Atributos congelados: ${playerCount(count)}`,
    unfrozeAttributes: (count: number) => `Atributos descongelados: ${playerCount(count)}`,
    frozeFitness: (count: number) =>
      count === 0
        ? "A energia e o ritmo de jogo deles já estavam congelados"
        : `Energia e ritmo de jogo congelados: ${playerCount(count)}`,
    unfrozeFitness: (count: number) => `Energia e ritmo de jogo descongelados: ${playerCount(count)}`,
    frozePositions: (count: number) =>
      count === 0 ? "As posições deles já estavam congeladas" : `Posições congeladas: ${playerCount(count)}`,
    unfrozePositions: (count: number) => `Posições descongeladas: ${playerCount(count)}`,
    boost: "Reforçar para a partida",
    boostTitle: "Todo atributo no máximo até o dia mudar no jogo, depois volta ao que era; mantenha o app aberto",
    boostLooking: "Procurando a partida de hoje do time…",
    boostNoMatch: (next: string | null) =>
      next === null
        ? "Só em dia de partida, e o jogo não marcou nenhuma partida para este time"
        : `Só em dia de partida: a próxima partida deste time é em ${next}`,
    boostDone: (count: number) =>
      count === 0 ? "Eles já estavam reforçados" : `Atributos reforçados até o dia mudar: ${playerCount(count)}`,
    boostPutBack: (count: number) => `Atributos de volta ao que eram: ${playerCount(count)}`,

    // What an action did, under the buttons
    written: (count: number) => `Gravado: ${changeCount(count)}`,
    refused: (name: string, reason: string) => `${name}: ${reason}`,
    undo: "Desfazer",
    undoTitle: "Grava de volta no jogo os valores antigos destas alterações",

    // Captains
    captainShort: "C",
    viceCaptainShort: "VC",
    menuLabel: (name: string) => `Ações para ${name}`,
    menuTitle: "Ações",
    makeCaptain: "Tornar capitão",
    makeViceCaptain: "Tornar vice-capitão",
    removeUnhappiness: "Remover insatisfação",
    unhappinessRemoved: (name: string) => `${name}: insatisfação removida`,
    nowCaptain: (name: string) => `${name} agora é o capitão`,
    nowViceCaptain: (name: string) => `${name} agora é o vice-capitão`,
    noCaptain: "Ninguém é capitão agora",
    noViceCaptain: "Ninguém é vice-capitão agora",

    // The table
    tableLabel: (team: string) => `Jogadores de ${team}`,
    openProfile: "Abrir o perfil do jogador",
    columns: {
      name: "Nome",
      position: "Pos",
      age: "Idade",
      currentAbility: "HA",
      potentialAbility: "POT",
      condition: "Energia",
      matchSharpness: "Ritmo",
      jadedness: "Cansaço",
      morale: "Moral",
      cohesion: "Entrosamento",
      tactics: "Táticas",
      actions: "Ações",
    } satisfies Record<SquadSort | "actions", string>,
    sortBy: (by: string) => `Ordenar por ${by}`,
    sortNames: {
      name: "nome",
      position: "posição",
      age: "idade",
      currentAbility: "habilidade atual",
      potentialAbility: "habilidade potencial",
      condition: "energia",
      matchSharpness: "ritmo de jogo",
      jadedness: "cansaço acumulado",
      morale: "moral",
      cohesion: "entrosamento",
      tactics: "familiaridade tática",
    } satisfies Record<SquadSort, string>,

    // The tags after a name, with what each means as hover text
    injured: "Lesionado",
    injuredTitle: (count: number) => (count === 1 ? "1 lesão" : `${format(count)} lesões`),
    banned: "Suspenso",
    bannedTitle: (count: number) => (count === 1 ? "1 suspensão" : `${format(count)} suspensões`),
    unrest: "Insatisfação",
    unrestTitle: (count: number) =>
      count === 1
        ? "1 companheiro está insatisfeito com ele; “Remover todos”, no perfil dele, resolve depois que o jogo avançar"
        : `${format(count)} companheiros estão insatisfeitos com ele; “Remover todos”, no perfil dele, resolve depois que o jogo avançar`,
    onLoan: "Emprestado",
    onLoanTitle: "Emprestado a outro clube",
    loanee: "Por empréstimo",
    loaneeTitle: "Está aqui por empréstimo de outro clube",
    elsewhere: "Em outro time",
    elsewhereTitle: "Joga em outro time do clube",
    boostedTag: "Reforçado",
    boostedTagTitle: "Os atributos dele estão no máximo até o dia mudar no jogo",
    frozen: "Congelado",
    frozenTitle: (attributes: boolean, fitness: boolean, positions: boolean, rules: boolean): string => {
      if (rules && !attributes && !fitness && !positions) {
        return "Alguns valores dele estão congelados separadamente";
      }
      const frozen = [
        ...(attributes ? ["atributos"] : []),
        ...(fitness ? ["energia", "ritmo de jogo"] : []),
        ...(positions ? ["posições"] : []),
      ];
      const last = frozen.pop() ?? "";
      const listed = frozen.length > 0 ? `${frozen.join(", ")} e ${last}` : last;
      return `Congelados: ${listed}${rules ? ", e alguns valores separadamente" : ""}`;
    },
  },

  /** The game, as `describeGame` in `format.ts` names it. */
  game: {
    name: "Football Manager",
    storefronts: {
      gamePass: "Game Pass",
      steam: "Steam",
      epic: "Epic Games",
      unknown: "Loja desconhecida",
    } satisfies Record<Storefront, string>,
    steamBuild: (id: string) => `build ${id}`,
  },

  /** The Scouting tab: an assistant scout who advises on signings, the squad's depth and who could go. */
  scouting: {
    nav: "Observação",
    reading: "Lendo o seu clube…",
    refresh: "Atualizar",
    refreshTitle: "Lê o clube do jogo de novo",
    searching: "Buscando…",
    none: "—",
    perPeriod: {
      weekly: "/sem",
      monthly: "/mês",
      yearly: "/ano",
    },
    openProfile: "Abrir o perfil",
    freeAgent: "Sem clube",
    loan: "Empréstimo",
    header: {
      transferBudget: "Orçamento de transferências",
      wageRoom: "Margem salarial",
      wageBudget: "Orçamento salarial",
      squad: "Elenco",
      averageAge: "Idade média",
      players: (count: number) => (count === 1 ? "1 jogador" : `${format(count)} jogadores`),
      formation: (formation) => `Time principal · ${formation}`,
    },
    tabs: {
      label: "Seções da observação",
      groups: { transfers: "Contratações", squad: "Elenco", youth: "Jovens", watch: "Acompanhados" },
      planner: "Plano de contratação",
      recommend: "Conselho de contratação",
      opportunities: "Oportunidades",
      performers: "Custo-benefício",
      similar: "Jogadores parecidos",
      agreed: "Transferências futuras",
      tactic: "Melhor XI",
      depth: "Profundidade do elenco",
      departures: "Jogadores para liberar",
      wonderkids: "Joias da base",
      youth: "Revelações da base",
      quality: "Qualidade da base",
      watch: "Listas de acompanhamento",
    },
    status: {
      missing: "Faltando",
      thin: "Curto",
      fine: "Bom",
      crowded: "Cheio",
    },
    lines: {
      goalkeeper: "Goleiro",
      centreBack: "Zagueiro",
      fullBack: "Lateral",
      wingBack: "Ala",
      defensiveMidfield: "Volante",
      centralMidfield: "Meio-campista central",
      attackingMidfield: "Meia atacante",
      wide: "Ponta",
      striker: "Atacante",
    },
    depthLines: {
      gk: "Goleiros",
      dc: "Zagueiros",
      rightBack: "Laterais direitos",
      leftBack: "Laterais esquerdos",
      dm: "Volantes",
      mc: "Meio-campistas centrais",
      rightWing: "Pontas direitas",
      leftWing: "Pontas esquerdas",
      amc: "Meias atacantes",
      st: "Atacantes",
    } as Record<string, string>,
    positionTip: (line: string, count: number, target: number, status: string) =>
      `${line}: ${format(count)} no elenco (normalmente ${format(target)}) — ${status}`,
    brief: {
      heading: "O que você procura?",
      pitch: "Posição",
      legend: "Os pontos mostram como o elenco está em cada linha.",
      inPossession: "Com a bola",
      outOfPossession: "Sem a bola",
      anyRole: "Qualquer — melhor função para cada jogador",
      purpose: "Para",
      filters: "Filtros",
      minAge: "Idade mín.",
      maxAge: "Idade máx.",
      maxFee: "Valor máx.",
      minProbability: "Probabilidade",
      anyProbability: "Qualquer",
      noFreeAgents: "Sem jogadores sem clube",
    },
    purposes: {
      firstTeam: "Time principal",
      rotation: "Rodízio",
      future: "Futuro",
      any: "Todos",
    },
    purposeTips: {
      firstTeam: "Melhor que o seu melhor jogador nesta posição",
      rotation: "Tão bom quanto a sua segunda opção, por um preço razoável",
      future: "21 anos ou menos, com espaço para crescer",
      any: "Todos que se encaixam",
    },
    ask: {
      before: "Conselho para ",
      after: "",
      anyRole: "melhor função por jogador",
    },
    own: {
      heading: "No seu elenco",
      empty: "Ninguém do seu elenco joga aqui.",
      position: "Posição",
    },
    summary: (candidates: number, eligible: number, shown: number, purpose: string) =>
      `${format(candidates)} jogadores podem jogar aqui · ${format(eligible)} atendem a “${purpose}” · ${format(shown)} recomendados`,
    how: {
      label: "Como esta lista é feita?",
      note: (rule: string, count: string) =>
        `Jogadores avaliados com 10 ou mais nesta posição (que não sejam seus nem de outros treinadores humanos) que ${rule}. Os ${count} melhores aparecem por encaixe (70%) e probabilidade (30%); “Rodízio” pesa os dois igualmente e “Futuro” conta também o potencial. Clique no título de uma coluna para ordenar.`,
    },
    purposeRules: {
      firstTeam: "se encaixam na posição melhor que o seu melhor jogador ali",
      rotation: "se encaixam pelo menos tão bem quanto a sua segunda opção",
      future: "têm 21 anos ou menos e espaço para crescer (potencial pelo menos 15 acima da habilidade)",
      any: "se encaixam de algum jeito",
    },
    sortBy: (by: string) => `Ordenar por ${by}`,
    sortNames: {
      rank: "a ordem do olheiro",
      name: "nome",
      age: "idade",
      ca: "habilidade atual",
      pa: "habilidade potencial",
      fit: "encaixe",
      probability: "probabilidade",
      fee: "valor",
      similarity: "semelhança",
      gain: "ganho",
    },
    backToScoutOrder: "Voltar à ordem do olheiro",
    showMore: (count: number) => `Mostrar mais ${format(count)}`,
    moreRows: (count) => `Mostrar mais ${format(count)}`,
    playsFor: (club: string) => `joga em ${club}`,
    empty: "Nenhum conselho para esta posição com estas configurações. Tente o objetivo “Todos” ou filtros mais soltos.",
    columns: {
      rank: "#",
      ca: "HA",
      pa: "POT",
      player: "Jogador",
      age: "Idade",
      fit: "Encaixe",
      role: "Função",
      probability: "Probabilidade",
      fee: "Valor est.",
      wage: "Salário",
      note: "Nota do olheiro",
      money: "Valor",
      gain: "Ganho",
      value: "Valor de mercado",
    },
    probabilityInfo:
      "Qual a chance de o jogador entrar no seu clube — uma estimativa a partir do valor, do contrato, do clube e da reputação dele.",
    probabilityInfoLabel: "O que é a probabilidade?",
    /** The hover of the Gain column. */
    gainTitle: "Quantos pontos o encaixe total do melhor XI subiria com ele",
    fitTitle: (inPossession: string | null, outOfPossession: string | null, position: string) =>
      [
        inPossession !== null && `Com a bola: ${inPossession}`,
        outOfPossession !== null && `Sem a bola: ${outOfPossession}`,
        `Posição: ${position}`,
      ]
        .filter(Boolean)
        .join("\n"),
    note: "O encaixe usa os pesos de atributos do próprio editor para cada função; valores, salários e probabilidades são estimativas.",
    depth: {
      summary: (size: number, age: string | null, level: string) =>
        `${format(size)} jogadores${age === null ? "" : ` · idade média ${age}`} · habilidade média dos onze melhores ${level}`,
      weak: "Abaixo do nível do elenco",
      ageing: "Envelhecendo",
      cover: (names: string) => `Também podem jogar aqui: ${names}`,
      advice: "Pedir conselho",
      adviceTitle: "Conselho de contratação para esta linha",
      empty: "Ninguém",
      ability: "Habilidade atual",
      more: (count: number) => `+${format(count)}`,
      columns: {
        line: "Linha",
        status: "Status",
        count: "Jogadores",
        players: "Melhores primeiro (habilidade)",
        cover: "Também podem jogar aqui",
        age: "Idade média",
      },
      countTitle: (count: number, target: number) =>
        `${format(count)} jogadores cuja melhor posição é nesta linha; um elenco costuma ter ${format(target)}`,
      statusHelp: {
        missing: "Ninguém joga aqui.",
        thin: "Menos do que um elenco costuma ter; jogadores que podem cobrir contam como meio.",
        fine: "Mais ou menos o que um elenco costuma ter.",
        crowded: "Dois ou mais jogadores além do que um elenco costuma ter.",
      },
      attention: "Merece atenção:",
      allFine: "Todas as linhas parecem equilibradas.",
      views: { label: "Mostrar o elenco como", pitch: "Campo", table: "Tabela" },
      pitchLabel: "O elenco no campo, linha por linha",
      coverCount: (count: number) => `${format(count)} podem cobrir`,
      adviceFor: (position: string) => `Conselho de contratação para ${position}`,
    },
    departures: {
      intro: "Jogadores que o seu olheiro liberaria, os mais urgentes primeiro.",
      filter: "Conselho",
      all: "Todos",
      empty: "O seu olheiro não liberaria ninguém agora.",
      sortNames: {
        rank: "a ordem do olheiro",
        name: "nome",
        age: "idade",
        ca: "habilidade atual",
        pa: "habilidade potencial",
        value: "valor",
        wage: "salário",
        contract: "fim do contrato",
      },
      columns: {
        player: "Jogador",
        age: "Idade",
        ability: "Habilidade",
        value: "Valor",
        wage: "Salário",
        contract: "Contrato até",
        advice: "Conselho",
        reasons: "Motivos",
      },
      actions: { sell: "Vender", loan: "Emprestar", release: "Dispensar" },
      rank: (line: string, rank: number) => `${line} · ${rank}º`,
    },
    agreed: {
      intro: "O jogo faz estas transferências no dia delas. Até lá, você pode alterá-las ou cancelá-las.",
      empty: "Nenhuma transferência está combinada para mais adiante.",
      emptyHere: "Nenhuma das transferências combinadas é uma destas.",
      filter: "Quais transferências",
      filters: { all: "Todas", mine: "Meu clube", editor: "Combinadas aqui" },
      view: "Mostrar como",
      views: { list: "Lista", calendar: "Calendário" },
      columns: {
        day: "Data",
        player: "Jogador",
        from: "De",
        to: "Para",
        fee: "Valor",
        wage: "Salário",
        until: "Até",
      },
      kinds: { transfer: "Transferência", endOfContract: "Fim de contrato", loan: "Empréstimo" },
      free: "Grátis",
      monthly: (money: string) => `${money} por mês`,
      option: (money: string) => `opção ${money}`,
      mandatory: (money: string) => `obrigatória ${money}`,
      clauses: (count: number) => (count === 1 ? "+ 1 cláusula" : `+ ${format(count)} cláusulas`),
      byEditor: "Combinada com o editor",
      change: "Alterar",
      monthBefore: "Mês anterior",
      monthAfter: "Próximo mês",
      count: (count: number) => (count === 1 ? "1 transferência" : `${format(count)} transferências`),
      more: (count: number) => `+${format(count)}`,
      dialog: {
        title: "Alterar a transferência combinada",
        noClub: "Sem clube",
        save: "Salvar alterações",
        working: "Salvando…",
        callOff: "Cancelar o acordo",
        callOffAsk: (name: string) => `${name} fica onde está, e o acordo some.`,
        keep: "Manter",
      },
    },
    actions: {
      column: "Ações",
      compare: "Comparar com o seu elenco",
      compareLabel: (name: string) => `Comparar ${name} com o seu elenco`,
      similar: "Achar jogadores parecidos",
      similarLabel: (name: string) => `Achar jogadores parecidos com ${name}`,
      report: "Relatório do olheiro",
      reportLabel: (name: string) => `Relatório do olheiro sobre ${name}`,
      plan: "Planejar a contratação",
      future: "O que ele pode virar",
      replacement: "Achar um substituto",
      replacementLabel: (name: string) => `Achar um substituto para ${name}`,
      replacementTitle: "Jogadores parecidos com ele, que poderiam ocupar o lugar dele",
    },
    why: {
      freeAgent: () => "Sem clube",
      expiring: (value: string) => `Contrato termina em ${value} dias`,
      releaseClause: (value: string, against: string | null) =>
        against === null ? `Cláusula de rescisão ${value}` : `Cláusula de rescisão ${value} (valor ${against})`,
      unhappy: (value: string) => (value === "1" ? "Insatisfeito no clube" : `Insatisfeito no clube (${value} motivos)`),
      inTheRed: (value: string) => `O clube dele está no vermelho (${value})`,
      listed: () => "Na lista de transferências",
      loanListed: () => "Disponível para empréstimo",
      wonderkid: (value: string) => `Potencial ${value}`,
    } as Record<string, (value: string, against: string | null) => string>,
    verdicts: {
      better: "Melhor que o seu nº 1",
      close: "Perto do seu nº 1",
      below: "Abaixo do seu nº 1",
      none: "Ninguém do seu elenco joga aqui",
    },
    chances: { likely: "Provável de chegar", possible: "Poderia chegar", hard: "Difícil de contratar" },
    opportunities: {
      kindsLabel: "Listas de oportunidades",
      kinds: {
        bosman: "Bosman",
        releaseClause: "Cláusulas de rescisão",
        unhappy: "Insatisfeitos",
        inTheRed: "Clubes no vermelho",
        listed: "Lista de transferências",
        loanListed: "Lista de empréstimos",
        wonderkid: "Joias da base",
      } satisfies Record<OpportunityKind, string>,
      hints: {
        bosman: "Jogadores sem clube e contratos que terminam em até seis meses",
        releaseClause: "Uma cláusula de rescisão abaixo do valor dele",
        unhappy: "Insatisfeito no clube",
        inTheRed: "O clube dele precisa do dinheiro",
        listed: "O clube dele o venderia",
        loanListed: "O clube dele o emprestaria",
        wonderkid: "19 anos ou menos, com um grande futuro",
      } satisfies Record<OpportunityKind, string>,
      countLabel: "Jogadores nesta lista",
      count: (count: number, more: boolean) => (more ? `${format(count)}+` : format(count)),
      position: "Posição",
      anyPosition: "Qualquer posição",
      maxAge: "Idade máx.",
      maxFee: "Valor máx.",
      betterOnly: "Melhor que o meu nº 1",
      betterOnlyTitle: "Só jogadores que se encaixam na posição melhor que o seu melhor jogador ali",
      summary: (kind: string, lowest: string, highest: string, pool: string) =>
        `${kind} · jogadores de habilidade ${lowest}–${highest}, perto do nível do seu elenco · ${pool} analisados`,
      how: {
        label: "Como estas listas são feitas?",
        note: "Jogadores perto do nível dos seus onze melhores (de 30 abaixo a 45 acima), que não sejam seus nem de outros treinadores humanos, cada um medido na melhor posição dele ou na que você escolher. Cada lista é ordenada por encaixe e probabilidade juntos.",
      },
      empty: "Ninguém nesta lista com estes filtros.",
      emptyWonderkids: "Nenhuma joia da base com estes filtros.",
      better: "Melhor que o seu nº 1 aqui",
      columns: { position: "Pos", why: "Por quê" },
    },
    performers: {
      league: "Liga",
      leagues: {
        level: "Do nível da minha liga para cima",
        own: "Minha liga",
        all: "Todas as ligas",
      },
      maxValue: "Valor máx.",
      orders: {
        price: "Os melhores pelo valor",
        wage: "Os melhores pelo salário",
        performance: "Melhor desempenho",
      },
      how: {
        label: "Como isso é calculado?",
        note:
          "Cada jogador ganha um lugar de 0 a 100 entre os da posição e da liga dele que jogaram o bastante: pelo futebol (nota e estatísticas-chave), pelo valor e pelo salário. A diferença decide.",
      },
      columns: {
        strengths: "Pontos fortes",
        againstValue: "Futebol / valor",
        againstWage: "Futebol / salário",
      },
      gap: {
        label: "O que é isto?",
        value: "Ponto: como ele joga. Anel: quanto vale. De 100, entre os da posição e da liga dele.",
        wage: "Ponto: como ele joga. Anel: quanto ganha. De 100, entre os da posição e da liga dele.",
      },
      gapIs: (performance, cost, byWage) =>
        cost === null
          ? `Joga melhor que ${format(performance)} de 100`
          : byWage
            ? `Joga melhor que ${format(performance)} de 100, ganha mais que ${format(cost)}`
            : `Joga melhor que ${format(performance)} de 100, vale mais que ${format(cost)}`,
      matches: (count) => (count === 1 ? "1 partida" : `${format(count)} partidas`),
      empty: "Ninguém com esses filtros.",
      note: "As estatísticas são do jogo; o quanto cada um joga bem é uma estimativa do editor.",
    },
    similar: {
      intro: "Escolha um jogador para achar outros parecidos: os atributos são comparados onde a posição dele os exige.",
      search: "Jogador para comparar",
      searchPlaceholder: "Buscar um jogador pelo nome…",
      noMatch: "Nenhum jogador com esse nome.",
      quickPicks: "Ou comece por um dos seus jogadores:",
      change: "Escolher outro jogador",
      reference: "Jogadores parecidos com",
      position: "Comparar como",
      cheaper: "Mais baratos",
      cheaperTitle: "Só jogadores que valem menos que ele",
      younger: "Mais jovens",
      youngerTitle: "Só jogadores mais jovens que ele",
      maxFee: "Valor máx.",
      value: "Valor",
      notForSale: "Não está à venda",
      doesNotPlay: (position: string) => `Ele não joga como ${position}: só os atributos são comparados.`,
      summary: (candidates: string, shown: string, position: string) =>
        `${candidates} jogadores atuam como ${position} · os ${shown} mais parecidos`,
      how: {
        label: "Como a semelhança é medida?",
        note: "O olheiro compara os atributos de que as funções da posição dependem, principalmente os principais. Onde o jogador é forte e onde é fraco pesa mais do que o nível dele, então um jogador mais barato ou mais jovem ainda pode ser muito parecido.",
      },
      empty: "Ninguém parecido com estas configurações.",
      columns: { similarity: "Semelhança", value: "Valor" },
      similarityTitle: (value: number) => `${format(value)}% parecido`,
    },
    compare: {
      title: "Comparar com o seu elenco",
      hint: (position: string, name: string) =>
        `Em relação a ${name}, o seu melhor jogador como ${position}. Os atributos principais da função vêm primeiro.`,
      noStarter: "Ninguém do seu elenco joga nesta posição.",
      starter: "Seu nº 1",
      candidate: "Candidato",
      inPossession: "Com a bola",
      outOfPossession: "Sem a bola",
      add: "Adicionar um jogador",
      addNone: "Escolha na lista…",
      remove: (name: string) => `Tirar ${name} da comparação`,
      removeShort: "Remover",
      scoutView: "Visão do olheiro",
      rows: {
        fit: "Encaixe",
        position: (position: string) => `Como ${position}`,
        roleRating: (role: string) => `Como ${role}`,
        probability: "Probabilidade",
        fee: "Valor est.",
        wage: "Salário",
        contract: "Contrato até",
        verdict: "Veredito",
      },
      ownPlayer: "Seu jogador",
      roleAttributes: (roles: string) => `Atributos da função: ${roles}`,
      keyAttribute: "Um atributo principal da função",
      versus: (difference: string) => `${difference} em relação ao seu nº 1`,
      best: "o melhor",
      age: (age: number) => `${format(age)} anos`,
      allAttributes: "Todos os atributos",
      loading: "Lendo os jogadores…",
      close: "Fechar",
    },
    report: {
      title: (name: string) => `Relatório do olheiro: ${name}`,
      hint: "Salve como imagem ou copie para compartilhar.",
      making: "Escrevendo o relatório…",
      failed: (reason: string) => `Não foi possível fazer o relatório: ${reason}`,
      alt: (name: string) => `O relatório do olheiro sobre ${name}`,
      save: "Salvar como imagem",
      savePdf: "Salvar como PDF",
      saving: "Salvando…",
      copy: "Copiar imagem",
      copied: "Copiado para a área de transferência.",
      copyFailed: (reason: string) => `Não foi possível copiar a imagem: ${reason}`,
      similar: "Achar jogadores parecidos",
      saved: (file: string) => `Salvo como ${file}.`,
      open: "Abrir",
      show: "Mostrar na pasta",
      close: "Fechar",
      heading: "Relatório do olheiro",
      age: (age: number) => `${format(age)} anos`,
      freeAgent: "Sem clube",
      contract: "contrato até",
      fit: "Encaixe",
      probability: "Probabilidade",
      fee: "Valor est.",
      abilities: "HA / POT",
      value: "Valor",
      role: "Função",
      strengths: "Pontos fortes",
      weaknesses: "Pontos fracos",
      profile: "Perfil",
      note: "Nota do olheiro",
      similarity: (value: number) => `${format(value)}% parecido`,
      footer: "Relatório do olheiro do FMLibreEditor · valores, salários e probabilidades são estimativas",
      traits: {
        consistent: "Regular",
        inconsistent: "Irregular",
        bigGames: "Decide em jogos grandes",
        nervous: "Nervoso em jogos grandes",
        injuryProne: "Propenso a lesões",
        robust: "Raramente se lesiona",
        versatile: "Versátil",
        professional: "Profissional exemplar",
        ambitious: "Ambicioso",
        loyal: "Leal",
        hotHeaded: "Esquentado",
      },
    },
    youth: {
      intro: "Os jogadores que o jogo criou nas revelações da base do clube e que ainda estão lá, pelo dia em que entraram.",
      otherClub: "Ver outro clube",
      searchLabel: "Clube a ver",
      mine: "Voltar ao meu clube",
      intakesLabel: "Revelações da base",
      noDay: "Dia desconhecido",
      summary: (count: number, average: string, best: string) =>
        `${count === 1 ? "1 jogador" : `${format(count)} jogadores`} · potencial médio ${average} · melhor: ${best}`,
      lent: (count: number) => (count === 1 ? "1 emprestado" : `${format(count)} emprestados`),
      how: {
        label: "Como esta lista é feita?",
        note: "Jogadores criados pelo jogo que entraram neste clube com 17 anos ou menos e não se formaram em nenhum outro clube, pelo dia em que entraram. Os emprestados aparecem; os vendidos ou liberados, não.",
      },
      unmarked:
        "O editor não sabe como esta versão do jogo marca os jogadores que cria: os jovens do próprio clube vindos do banco de dados do jogo também aparecem na lista.",
      empty: (club: string) => `${club} não tem jogadores de revelação da base no momento.`,
      emptyHint: "Os jogadores de uma revelação aparecem aqui enquanto estão no clube. Veja outro clube para conhecer a base dele.",
      columns: {
        player: "Jogador",
        position: "Pos",
        born: "Nascimento",
        nation: "Nacionalidade",
        city: "Cidade de nascimento",
        ca: "HA",
        pa: "POT",
        actions: "Editar",
      },
      age: (age: number) => `${format(age)} anos`,
      joinedAt: (age: number) => `entrou com ${format(age)}`,
      onLoan: (club: string) => `Emprestado a ${club}`,
      youthContract: "Contrato de base",
      edit: (name: string) => `Editar ${name}`,
      editor: {
        label: (name: string) => `Editando ${name}`,
        reading: "Lendo os valores dele…",
        dateOfBirth: "Data de nascimento",
        nation: "Nacionalidade",
        city: "Cidade de nascimento",
        noCity: "Nenhuma no jogo",
        cityHint: "Cidades em que nasceram pessoas deste save",
        ca: "Habilidade atual",
        pa: "Habilidade potencial",
        save: "Salvar",
        saving: "Salvando…",
        cancel: "Cancelar",
        profile: "Perfil completo",
        profileTitle: "Posições, atributos e o resto, no perfil do jogador",
        nothing: "Nada a salvar: nenhum valor foi alterado.",
        saved: (count: number) => (count === 1 ? "1 alteração salva." : `${format(count)} alterações salvas.`),
        failed: (field: string, reason: string) => `${field}: ${reason}`,
        invalid: (field: string) => `${field}: não é um valor que ele aceita.`,
      },
      loading: "Lendo as revelações da base…",
      failed: (reason: string) => `Não foi possível ler as revelações da base: ${reason}`,
    },
    planner: {
      eleven: "XI titular · encaixe na função",
      sides: { label: "XI mostrado", now: "Atual", after: "Com ele" },
      hint: "Escolha uma posição no campo para ver quem poderia ser contratado.",
      candidates: (count) => (count === 1 ? "1 candidato" : `${format(count)} candidatos`),
      withinBudget: "Dentro do orçamento",
      better: "Só reforços",
      weigh: "Testar um jogador…",
      empty: "Com estas configurações não há quem contratar para esta posição.",
      choose: "Testar",
      threeYears: "3 anos",
      foreign: "Estrangeiro",
      nonEu: "Fora da UE",
      after: "Depois da contratação",
      instead: (name, replaced) => (replaced === null ? `${name} entra no XI` : `${name} no lugar de ${replaced}`),
      rows: {
        place: (place) => `Encaixe em ${place}`,
        phases: "Com a bola / sem a bola",
        eleven: "Encaixe médio do XI",
        budget: "Orçamento de transferências restante",
        wages: "Margem salarial restante",
        cost: "Custo em 3 anos (valor + salário)",
      },
      offer: "Digite seu próprio valor e salário para ver o que muda.",
      limits: {
        reading: "Lendo as regras de elenco da sua liga…",
        unknown: "Não foi possível ler as regras de elenco da sua liga.",
        none: "Sua liga não limita o elenco.",
      },
      overLimit: "É preciso abrir uma vaga no elenco para inscrevê-lo.",
      leaveOut: (name) => `Não inscrever ${name}`,
      moves: (name, from, to) => `${name} passa de ${from} para ${to}.`,
      betterAt: (place) => `Ele acrescentaria mais em ${place}.`,
      planThere: "Testar lá",
      cheaper: "Quase tão bons por menos",
      cheaperBy: (fit, less) => `encaixe ${fit} · ${less} a menos`,
      note: "Encaixes, valores e salários são estimativas do editor. Nada aqui é gravado no jogo.",
    },
    tactic: {
      pitch: "A tática em uso",
      nobody: "ninguém",
      back: "Voltar à sua tática",
      elevens: { label: "Mostrar", first: "Melhor XI", second: "Segundo XI" },
      phases: {
        label: "Encaixe mostrado no campo",
        fit: "Encaixe geral",
        fitIn: "Com a bola",
        fitOut: "Sem a bola",
      },
      ownRoles: "Cada jogador nas funções que mais combinam com ele.",
      withUnavailable: "Contar também lesionados e suspensos",
      leftOut: (names) => `De fora: ${names}`,
      sign: "Contratar para esta posição",
      nobodyFits: "Ninguém do seu elenco pode jogar aqui.",
      columns: { fitIn: "Com", fitOut: "Sem", plays: "Joga em", raises: "O que aumentaria", roles: "Funções" },
      raisesTitle: "Os atributos que mais aumentariam o encaixe dele aqui, e quanto valem agora",
      raise: (attribute, value, gain) => `${attribute} ${format(value)}: um ponto a mais vale ${gain} de encaixe`,
      elevenOf: (formation) => `Melhor XI no ${formation}`,
      formations: "Formações para este elenco",
      formationBest: (formation) => `O ${formation} é o que mais combina com o seu elenco.`,
      formationKept: (formation) => `O que você usa, ${formation}, é o que mais combina com o seu elenco.`,
      current: "Em uso",
      secondAverage: (fit) => `segundo XI ${fit}`,
      rotation: "Rodízio",
      noPlace: "sem lugar nesta tática",
      note: "O encaixe (0–100) é uma estimativa do próprio editor, não um número do jogo.",
    },
    wonderkids: {
      minPotential: "POT mín.",
      nation: "Nacionalidade",
      anyNation: "Qualquer",
      club: "Clube",
      anyClub: "Qualquer clube",
      order: "Ordenar por",
      orders: {
        expected: "HA em 5 anos",
        chance: "Chance de atingir o potencial",
        potential: "Potencial",
        ability: "HA atual",
        gained: "Evolução em 12 meses",
        profit: "Lucro na venda",
        price: "Mais barato no seu nível",
      },
      onlyNew: "Novos no save",
      onlyNewTitle: "Só jogadores que entraram no save nos últimos seis meses",
      summary: (found, shown) => `${format(found)} encontrados · ${format(shown)} na tela`,
      how: {
        label: "Como isso é calculado?",
        note: "A partir da evolução dos jogadores deste jogo em seis temporadas: por idade, habilidade, espaço para crescer, personalidade, instalações de treino (as do seu clube) e, quando registrada, a evolução dele no último ano. Minutos em campo não contam.",
      },
      weigh: (count) => (count < 2 ? "Comparar" : `Comparar ${format(count)}`),
      tick: "Comparar",
      tickLabel: (name) => `Comparar ${name} com outros`,
      columns: {
        ability: "HA / POT",
        chance: "Atinge o POT",
        pace: "Ritmo",
        gained: "3 / 6 / 12 meses",
        character: "Personalidade",
        injury: "Risco de lesão",
        profit: "Lucro",
      },
      peersTitle: "Embaixo, onde a HA o coloca entre os jogadores da idade dele",
      chanceTitle: "A chance de ele chegar a 10 pontos ou menos do potencial",
      paceTitle: "O ritmo de evolução comparado ao de uma promessa típica",
      gainedTitle: "HA ganha nos últimos 3, 6 e 12 meses",
      priceTitle: "Embaixo, o valor comparado ao de jogadores de mesma idade, habilidade e potencial",
      profitTitle: "O que uma venda em 3 anos pode render acima do valor pago",
      arrived: (date) => `Entrou no save em ${date}`,
      newcomer: "Novo",
      forAge: (top) => `top ${top} da idade`,
      forAgeShort: (top) => `top ${top}`,
      inYears: (years, ability) => `${format(ability)} em ${format(years)} anos`,
      injury: { low: "Baixo", normal: "Normal", high: "Alto" },
      own: "Seu",
      usualPrice: "preço normal",
      priceAgainst: (percent, cheaper) => `${percent} ${cheaper ? "abaixo do normal" : "acima do normal"}`,
      worth: (value) => `valeria ${value}`,
      notRecorded: "A evolução aparece depois que o app acompanha esta carreira por um tempo.",
      note: "Chances, evolução, valores e lucros são estimativas do editor.",
    },
    prospects: {
      title: "Promessas lado a lado",
      ahead: "Os próximos 5 anos",
      inFive: "HA em 5 anos",
      between: (low, high) => `provável: ${format(low)}–${format(high)}`,
      chance: "Atinge o potencial",
      pace: "Evolução comparada à de uma promessa típica",
      decides: "O que decide, em pontos de HA em 5 anos",
      pointsTitle: "Comparado a uma promessa típica, em 5 anos",
      money: "Dinheiro",
      worthThen: "Valor em 3 anos",
      alone: (years, expected, low, high) =>
        `HA esperada em ${format(years)} anos: ${format(expected)}, provavelmente entre ${format(low)} e ${format(high)}.`,
      reaches: (chance, potential) =>
        `Chance de chegar a 10 pontos ou menos do potencial de ${format(potential)}: ${chance}.`,
      versus: (years, one, other) => `HA esperada em ${format(years)} anos: ${one}, ${other}.`,
      odds: (name, other, share) => `${name} termina melhor do que ${other} em ${share} dos casos.`,
      even: "Os dois têm a mesma chance de terminar como o melhor jogador.",
      risk: (name, more, chance, other, otherChance) =>
        `${name} tem ${format(more)} a mais de potencial, mas ${chance} de chance de atingi-lo, contra ${otherChance} de ${other}.`,
      costs: (name, trait, value, points) => `${trait} ${format(value)} custa a ${name} cerca de ${points} pontos.`,
      adds: (name, trait, value, points) => `${trait} ${format(value)} dá a ${name} cerca de ${points} pontos.`,
    },
    quality: {
      views: { label: "Mostrar", nations: "Países", clubs: "Clubes" },
      how: {
        label: "Como é a classificação?",
        note: "Países pela avaliação de jovens do próprio jogo (0–200); clubes pelas instalações, pelos treinadores e pela captação da base (1–20 cada).",
      },
      columns: { nation: "País", club: "Clube", talents: "Talentos", best: "Os melhores" },
      talentsTitle: "Jogadores de até 19 anos com potencial de 140 ou mais",
      find: (name) => `Mostrar os talentos: ${name}`,
    },
    future: {
      parts: { label: "Mostrar", past: "Até agora", future: "Futuro" },
      warning: "É uma estimativa do editor. No jogo pode ser diferente.",
      yearsLabel: "Anos à frente",
      years: (years) => (years === 1 ? "1 ano" : `${format(years)} anos`),
      now: "Agora",
      nowIs: (ability) => `Agora: HA ${format(ability)}`,
      yearIs: (years, expected, low, high) =>
        `Em ${years === 1 ? "1 ano" : `${format(years)} anos`}: HA ${format(expected)} (provável: ${format(low)}–${format(high)})`,
      expected: "Esperado",
      range: "Faixa provável",
      rangeTitle: "Três em cada cinco casos ficam dentro dela",
      reach: (chance) => `Chance de chegar a 10 pontos ou menos do potencial: ${chance}.`,
      near: "Ele já está a 10 pontos ou menos do potencial.",
      effects: "O que a personalidade dele soma ou tira em 5 anos:",
      recent: "A evolução recente dele",
      recentTitle: "Comparada com o que se esperava de um jogador como ele",
      gainedIn: (gained, months) => `${gained} em ${format(months)} meses`,
      recentIs: (gained, months) => `A evolução recente dele (${gained} em ${format(months)} meses):`,
      columns: { now: "Agora", low: "Lento", expected: "Esperado", potential: "No potencial" },
      columnTitles: {
        now: "Como ele é",
        low: "Um em cada cinco casos é pior que este",
        expected: "O caminho mais provável",
        potential: "Com todo o potencial atingido",
      },
      noChanges: "Nenhum dos atributos dele deve mudar.",
      allAttributes: "Mostrar também os atributos que não mudam",
    },
    watch: {
      menu: "Listas de acompanhamento",
      more: "Mais",
      moreLabel: (name) => `Mais sobre ${name}`,
      addToNew: "Nova lista de acompanhamento…",
      newList: "Nova lista",
      noCareer: "As listas de acompanhamento precisam de um save com um treinador seu.",
      putIn: (list) => `Adicionado a ${list}`,
      takenOut: (list) => `Removido de ${list}`,
      nav: "Avisos e listas",
      notices: "Avisos",
      lists: "Listas",
      fills: "Quem está nela",
      filledBy: {
        hand: "Os jogadores que eu escolher",
        contracts: "Meus jogadores com contrato acabando em até um ano",
        loans: "Meus jogadores emprestados",
        youth: "Os jovens de um clube (até 19 anos)",
      },
      names: { contracts: "Contratos acabando", loans: "Meus emprestados", youth: (club) => `${club}: jovens` },
      ideas: ["Estrelas do futuro", "Alvos de janeiro"],
      youthClub: "Clube",
      otherClub: "Trocar",
      name: "Nome",
      make: "Criar",
      startsWith: (name, count) =>
        count === 1 ? `${name} será adicionado.` : `${format(count)} jogadores serão adicionados.`,
      save: "Salvar",
      rename: "Renomear",
      delete: "Excluir",
      deleteSure: "Excluir a lista?",
      markRead: "Marcar tudo como lido",
      clear: "Limpar",
      read: "Marcar como lido",
      noNotices: "Nenhum aviso ainda.",
      noNoticesHint:
        "Continue jogando com o app aberto: contratos, valores, evolução e novos jogadores vão aparecer aqui.",
      note: "Contratos e transferências são avisados na hora; valores, a partir de 25%; evolução, a partir de 5 pontos em 3 meses.",
      andMore: (count) => `e mais ${format(count)}`,
      kinds: {
        contracts: {
          one: (days) => `O contrato acaba em ${days} dias`,
          many: (count) => `Faltam menos de 6 meses de contrato para ${count} jogadores`,
          amount: (days) => `${days} dias`,
        },
        valueUp: {
          one: (percent) => `Valor de mercado subiu ${percent}`,
          many: (count) => `Valor de mercado de ${count} jogadores subiu`,
          amount: (percent) => `+${percent}`,
        },
        valueDown: {
          one: (percent) => `Valor de mercado caiu ${percent}`,
          many: (count) => `Valor de mercado de ${count} jogadores caiu`,
          amount: (percent) => `−${percent}`,
        },
        grew: {
          one: (points) => `Ganhou ${points} de HA nos últimos 3 meses`,
          many: (count) => `${count} jogadores evoluíram nos últimos 3 meses`,
          amount: (points) => `+${points} HA`,
        },
        moved: {
          one: (_, club) => (club === "" ? "Deixou o clube" : `Foi para ${club}`),
          many: (count) => `${count} jogadores mudaram de clube`,
          amount: () => "sem clube",
        },
        youth: {
          one: (potential) =>
            potential === "" ? "Um novo jogador da sua base" : `Um novo jogador da sua base com ${potential} de POT`,
          many: (count, best) =>
            best === ""
              ? `${count} novos jogadores da sua base`
              : `${count} novos jogadores da sua base, o melhor com ${best} de POT`,
          amount: (potential) => `${potential} POT`,
        },
        newgens: {
          one: (potential) => `Um novo jogador gerado com ${potential} de POT`,
          many: (count, best) => `${count} novos jogadores gerados, o melhor com ${best} de POT`,
          amount: (potential) => `${potential} POT`,
        },
      },
      keeps: {
        contracts: () => "Atualiza sozinha: seus jogadores com contrato acabando em até um ano.",
        loans: () => "Atualiza sozinha: seus jogadores emprestados.",
        youth: (club) => `Atualiza sozinha: os jogadores de até 19 anos de ${club}.`,
      },
      add: "Adicionar um jogador…",
      empty: "Ninguém ainda. Adicione jogadores aqui ou pelo menu ⋯ da linha de um jogador.",
      emptyKept: "Ninguém no momento.",
      columns: { lately: "3 meses" },
      latelyTitle: "HA ganha nos últimos 3 meses",
      sinceTitle: "O número colorido: a mudança desde que foi adicionado",
      remove: "Tirar da lista",
      removeLabel: (name) => `Tirar ${name} da lista`,
      goneFromSave: "Não está mais neste save",
      notRead: (reload) => `O jogador é novo desde a leitura dos dados. Clique em "${reload}" para abri-lo.`,
      fresh: (count) => (count === 1 ? "1 novo aviso" : `${format(count)} novos avisos`),
      show: "Ver",
    },
    roles: {
      bgk: "Goleiro Construtor",
      ngk: "Goleiro Direto",
      sk: "Goleiro Líbero",
      lhk: "Goleiro de Linha",
      cb: "Zagueiro",
      bcb: "Zagueiro Construtor",
      ncb: "Zagueiro Direto",
      acb: "Zagueiro Avançado",
      ocb: "Zagueiro com Apoio",
      scb: "Zagueiro de Contenção",
      ccb: "Zagueiro de Cobertura",
      wcb: "Zagueiro Aberto",
      fb: "Lateral",
      ifb: "Lateral Invertido",
      pfb: "Lateral de Pressão",
      hfb: "Lateral de Contenção",
      wb: "Ala",
      iwb: "Ala Invertido",
      pwb: "Ala Armador",
      awb: "Ala Avançado",
      hwb: "Ala de Contenção",
      dm: "Volante",
      hb: "Volante de Contenção",
      ddm: "Volante Recuado",
      pdm: "Volante de Pressão",
      wdm: "Volante de Cobertura Aberto",
      bbm: "Meio-campista de Área a Área",
      bbp: "Armador de Área a Área",
      dlp: "Armador Recuado",
      cm: "Meio-campista Central",
      pcm: "Meio-campista de Pressão",
      scm: "Meio-campista de Proteção",
      chm: "Meio-campista de Corredor",
      wcm: "Meio-campista Aberto",
      ap: "Armador Ofensivo",
      am: "Meia Atacante",
      oam: "Meia Atacante de Referência",
      w: "Ponta",
      if: "Ponta Invertido",
      iw: "Ponta por Dentro",
      pw: "Ponta Armador",
      wfd: "Atacante Aberto",
      tw: "Ponta de Acompanhamento",
      iow: "Ponta Invertido de Referência",
      wow: "Ponta Aberto de Referência",
      cfd: "Centroavante",
      dlf: "Atacante Recuado",
      chf: "Atacante de Corredor",
      p: "Oportunista",
      tcf: "Centroavante de Acompanhamento",
      ocf: "Centroavante de Referência",
      gk: "Goleiro",
      wm: "Meio-campista de Lado",
      tf: "Centroavante Pivô",
      fn: "Falso Nove",
      ss: "Segundo Atacante",
      fr: "Função Livre",
      mp: "Armador de Meio-campo",
      twm: "Meio-campista de Lado de Acompanhamento",
      wowm: "Meio-campista de Lado de Referência",
      wccm: "Meio-campista de Cobertura Aberto",
      sdm: "Volante de Proteção",
      socf: "Centroavante de Referência Infiltrado",
      soam: "Meia Atacante de Referência Infiltrado",
      tam: "Meia Atacante de Acompanhamento",
      prwb: "Ala de Pressão",
      swcb: "Zagueiro Aberto de Contenção",
      cwcb: "Zagueiro Aberto de Cobertura",
    } as Record<string, string>,
    reasons: {
      listed: () => "Na lista de transferências",
      freeAgent: () => "Sem clube",
      expiring: (value: string) => `Contrato termina em ${value} dias`,
      releaseClause: (value: string) => `Cláusula de rescisão ${value}`,
      fringe: () => "Não é titular no clube dele",
      keyPlayer: () => "Jogador-chave no clube dele",
      unwanted: () => "Fora dos planos no clube dele",
      overBudget: (value: string) => `${value} acima do seu orçamento`,
      stretch: (value: string) => `Um pouco acima do orçamento (+${value})`,
      wageHigh: (value: string) => `Salário ${value} acima da sua margem`,
      biggerClub: () => "Joga em um clube maior",
      smallerClub: () => "Joga em um clube menor",
      reputationGap: () => "Nome grande demais para o seu clube",
      ambitious: () => "Ambicioso: aceitaria bem o passo adiante",
      notForSale: () => "Não está à venda",
    } as Record<string, (value: string) => string>,
    departureReasons: {
      surplus: (value: string) => `Linha cheia (${value} jogadores)`,
      belowLevel: () => "Abaixo do nível do elenco",
      ageing: (value: string) => `Envelhecendo (${value})`,
      expiring: (value: string) => `Contrato termina em ${value} dias`,
      highWage: (value: string) => `Salário alto para a função (${value})`,
      unhappy: () => "Insatisfeito",
      lowMorale: () => "Moral baixa",
      blocked: () => "Precisa de jogos para crescer",
      unwanted: () => "Status no elenco: fora dos planos",
      listed: () => "Já está na lista de transferências",
    } as Record<string, (value: string) => string>,
  },

  /** "My club" (`MyClub`): the page the app opens on, about the club the user manages in the save. */
  home: {
    nav: "Meu clube",
    loading: "Procurando o seu clube…",
    failed: (reason: string) => `Não foi possível procurar o seu clube: ${reason}`,
    manager: (name: string) => `Treinador: ${name}`,
    following: "Um clube que você acompanha",
    nextMatch: (date: string) => `Próximo jogo: ${date}`,
    atHome: "C",
    away: "F",
    atHomeTitle: "Em casa",
    awayTitle: "Fora",
    opponentTitle: "Abrir o perfil deste clube",
    clubsLabel: "Seus clubes",
    openProfile: "Perfil do clube",
    openProfileTitle: "Abre este clube na aba Clubes: instalações, finanças, estádio e mais",
    noClubTitle: "Você não treina nenhum clube neste save",
    noClubText: "Escolha aqui um clube para acompanhar: o elenco, quem merece atenção e as ações sobre o time todo.",
    chooseAnother: "Escolher outro clube",
    searchLabel: "Clube a acompanhar",
    squad: "Elenco",
    cards: {
      label: "Quem merece atenção",
      lowMorale: "Moral baixa",
      tired: "Cansados",
      contracts: "Contratos acabando",
      injuredHint: "Jogadores com uma lesão",
      bannedHint: "Jogadores com uma suspensão",
      lowMoraleHint: (below: string) => `Jogadores com moral abaixo de ${below}`,
      tiredHint: (below: string) => `Jogadores com energia abaixo de ${below}`,
      contractsHint: (months: number) => `Jogadores cujos contratos terminam em até ${months} meses`,
      development: "Evolução",
      developmentHint: "Habilidade atual comparada à de um mês atrás, pelos registros semanais do app",
      more: (count: number) => `e mais ${format(count)}`,
      listed: (title: string, count: number) => `${title}: ${count === 1 ? "1 jogador" : `${format(count)} jogadores`}`,
      showAll: "Mostrar todos",
      lowSharpness: "Ritmo baixo",
      lowCohesion: "Entrosamento baixo",
      lowTactics: "Familiaridade baixa",
      growth: "Margem de evolução",
      lowSharpnessHint: (below: string) => `Jogadores com ritmo de jogo abaixo de ${below}`,
      lowCohesionHint: (below: string) => `Jogadores com entrosamento com o clube abaixo de ${below}`,
      lowTacticsHint: (below: string) => `Jogadores com familiaridade tática abaixo de ${below}`,
      unrestHint: "Jogadores com quem alguns companheiros estão insatisfeitos",
      growthHint: (points: number) => `Jogadores cuja habilidade potencial supera a atual em pelo menos ${points}`,
      none: "Ninguém",
      choose: "Escolher painéis",
      chooseNote: "Um painel marcado é mostrado; as setas mudam a ordem.",
      moveUp: (card: string) => `Mover ${card} para cima`,
      moveDown: (card: string) => `Mover ${card} para baixo`,
    },
  },

  /**
   * Recipes (`RecipeMenu`): ready-made sets of changes to one player or one club. The Recipes button opens a menu of
   * them; the dialog of the one picked lists what it would write, like the preview of a mass edit, whose words for
   * Apply, the columns and the outcome it shares.
   */
  recipes: {
    button: "Receitas",
    buttonTitle: "Conjuntos prontos de alterações, com prévia antes",
    names: {
      wonderkid: "Criar uma joia",
      injuryProof: "À prova de lesões",
      longCareer: "Estender a carreira",
      richClub: "Deixar o clube rico",
      topFacilities: "Instalações de ponta",
    },
    notes: {
      wonderkid:
        "21 anos ou menos: habilidade potencial de pelo menos 180, habilidade e atributos de acordo com a idade. Valores " +
        "mais altos permanecem.",
      injuryProof: "Propensão a lesões 1, condição física natural 20, resistência de pelo menos 15, lesões curadas.",
      longCareer:
        "Sem aposentadoria planejada, mais três anos de contrato, condição física natural 20, profissionalismo de pelo menos 18.",
      richClub: "Saldo, orçamento de transferências e orçamento salarial até o nível dos clubes mais ricos.",
      topFacilities: "As cinco instalações em 20.",
    },
    command: (recipe: string) => `Receita: ${recipe}`,
    working: "Calculando as alterações…",
    summary: (changes: number, kept: number, left: number) =>
      [
        changeCount(changes),
        kept > 0 && (kept === 1 ? "1 valor já é igual ou melhor" : `${format(kept)} valores já são iguais ou melhores`),
        left > 0 && valuesLeftAlone(left),
      ]
        .filter(Boolean)
        .join(" · "),
    tableLabel: "Alterações que a receita faria",
    keptHeading: (count: number) =>
      count === 1 ? "1 valor permanece como está: já é igual ou melhor" : `${format(count)} valores permanecem como estão: já são iguais ou melhores`,
    keptLabel: "Valores que já são iguais ou melhores",
    valueColumn: "Valor",
    leftLabel: "O que a receita mantém",
    undo: "Desfazer esta receita",
    undoTitle: "Grava de volta no jogo tudo o que esta receita alterou",
    templates: "Modelos",
    templateNow: "Agora",
    templateAfter: "Depois",
    cancel: "Cancelar",
  },

  templates: {
    title: "Modelos",
    note: "Seus próprios conjuntos de alterações, para um ou para muitos.",
    command: "Modelos…",
    edit: "Editar modelos…",
    name: "Nome",
    for: "Para",
    kinds: { player: "Jogadores", staff: "Funcionários", club: "Clubes" },
    actionsColumn: "Ações",
    copy: "Copiar",
    copied: "Copiado",
    exported: (file: string) => `Salvo em ${file}`,
    delete: (name: string) => `Excluir ${name}`,
    confirmDelete: (name: string) => `Excluir ${name}?`,
    deleteConfirm: "Excluir",
    empty: "Ainda não há modelos.",
    create: "Novo modelo",
    import: "Importar…",
    newTitle: "Novo modelo",
    saveBlocked: "Preencha o nome e todos os valores para salvar",
    back: "Voltar",
    discard: "Descartar as alterações?",
    discardConfirm: "Descartar",
    importTitle: "Importar um modelo",
    paste: "Cole um modelo aqui",
    chooseFile: "Escolher arquivo…",
    read: "Ler",
    startFrom: "Partir de",
    nothing: "Nada",
    mine: "Meus modelos",
    recipes: "Receitas",
    saveAs: "Salvar como modelo…",
    teamMassTitle: "Altera valores dos jogadores do time, com prévia antes",
    wholeGroups: "Grupos inteiros",
    actions: "Ações",
    groups: {
      technical: "Todos os atributos técnicos",
      goalkeeping: "Todos os atributos de goleiro",
      mental: "Todos os atributos mentais",
      physical: "Todos os atributos físicos",
      coaching: "Todos os atributos de treinamento",
      knowledge: "Todos os atributos de conhecimento",
      medical: "Todos os atributos médicos",
    },
    actionNames: { heal: "Curar lesões", keepPlaying: "Impedir a aposentadoria" },
    onlyThose: "Somente quem tiver",
    addCondition: "Adicionar condição",
    age: "Idade",
    conditionRow: (position: number) => `Condição ${position}`,
    howLabel: "Comparação",
    how: { atLeast: "No mínimo", atMost: "No máximo", between: "Entre" },
    least: "Valor mínimo",
    most: "Valor máximo",
    removeCondition: "Remover esta condição",
    betweenOrder: "O primeiro valor não pode passar do segundo",
    keepBetter: "Não mexer em valores melhores",
    keepBetterTip: "Uma alteração que pioraria um valor não é feita.",
    words: {
      set: (what: string, value: string) => `${what} ${value}`,
      add: (what: string, amount: string) => `${what} ${amount}`,
      percent: (what: string, percent: string) => `${what}: ${percent}% do atual`,
      atLeast: (what: string, value: string) => `${what} no mínimo ${value}`,
      atMost: (what: string, value: string) => `${what} no máximo ${value}`,
      between: (what: string, least: string, most: string) => `${what} de ${least} a ${most}`,
      byAge: (what: string, least: string, most: string) => `${what} no mínimo de ${least} a ${most}, pela idade`,
      addYears: (what: string, years: number) =>
        `${what} ${years < 0 ? "−" : "+"}${format(Math.abs(years))} ${Math.abs(years) === 1 ? "ano" : "anos"}`,
      yearsAhead: (what: string, years: number) =>
        `${what} no mínimo ${format(years)} ${years === 1 ? "ano" : "anos"} à frente`,
      yearsOld: (what, years) => `${what}: ${format(years)} anos`,
      forWho: {
        goalkeepers: (what: string) => `${what}, goleiros:`,
        outfield: (what: string) => `${what}, jogadores de linha:`,
      },
    },
    notFor: (name: string) => `Não é para ${name}.`,
    unmet: (condition: string, value: string) => `${condition} (${value})`,
    meet: (entity: Entity, matching: number, total: number) =>
      `${format(matching)} de ${format(total)} ${{ player: "jogadores", staff: "funcionários", club: "clubes" }[entity]} ${matching === 1 ? "atende" : "atendem"} às condições.`,
    tableLabel: "Alterações que o modelo faria",
    leftLabel: "O que o modelo não altera",
    undo: "Desfazer este modelo",
    undoTitle: "Grava de volta no jogo tudo o que este modelo alterou",
  },

  packages: {
    title: "Cenários e pacotes",
    button: "Pacotes…",
    command: "Cenários e pacotes…",
    scenarios: "Cenários",
    mine: "Meus pacotes",
    empty: "Salve aqui um cenário ou suas alterações, para usar em outra carreira ou compartilhar.",
    names: {
      openLeague: "Liga aberta",
      healthyClubs: "Clubes mais saudáveis",
      equalBudgets: "Orçamentos iguais",
      youngStars: "Craques com 18 anos",
      lowerLeagueYouth: "Base das divisões menores",
      goldenGeneration: "Geração de ouro",
    },
    notes: {
      openLeague: "Sem limite de jogadores estrangeiros em uma competição",
      healthyClubs: "Dinheiro em caixa, para transferências e para salários",
      equalBudgets: "Todos os clubes com o mesmo dinheiro",
      youngStars: "Os melhores jogadores do mundo voltam a ter 18 anos",
      lowerLeagueYouth: "Base melhor abaixo da primeira divisão de um país",
      goldenGeneration: "Mais potencial para os jovens de um país",
    },
    fromTemplate: "Modelo para muitos",
    fromTemplateNote: "Um dos seus modelos ou uma receita para um clube, uma liga ou um país",
    template: "Modelo",
    competition: "Competição",
    for: "Para",
    places: {
      everyone: "Todos",
      myClubs: "Meu clube",
      clubs: "Clubes escolhidos",
      nation: "Um país",
      league: "Uma liga",
      topDivisions: "Todas as primeiras divisões",
    },
    nation: "País",
    league: "Liga",
    pick: "Escolha",
    addClub: "Adicionar um clube",
    amounts: {
      healthyClubs: "Saldo de pelo menos",
      equalBudgets: "Dinheiro por clube",
      youngStars: "Habilidade atual a partir de",
      lowerLeagueYouth: "Base de pelo menos",
      goldenGeneration: "Potencial extra",
    },
    noCompetitions: "Nenhuma competição aqui tem um limite de estrangeiros que o editor possa mudar.",
    kinds: {
      player: "Jogadores",
      staff: "Funcionários",
      club: "Clubes",
      nationalTeam: "Seleções",
      competition: "Competições",
    },
    myClubs: "meu clube",
    divisions: {
      top: "primeira divisão",
      lower: "divisões inferiores",
    },
    women: "futebol feminino",
    men: "futebol masculino",
    foreigners: "Jogadores estrangeiros",
    noLimit: "Sem limite de jogadores estrangeiros",
    more: (names, count) => `${names} e mais ${format(count)}`,
    include: (part) => `Incluir ${part}`,
    working: "Calculando as alterações…",
    summary: (changes, affected) => `${changeCount(changes)}: ${affected}`,
    affected: {
      player: entityCount.player,
      staff: entityCount.staff,
      club: entityCount.club,
      nationalTeam: (count) => (count === 1 ? `1 seleção` : `${format(count)} seleções`),
      competition: (count) => (count === 1 ? `1 competição` : `${format(count)} competições`),
    },
    nothing: "Nada a alterar: este save já tem tudo.",
    changes: (count) => changeCount(count),
    without: (count) => `O jogo não guarda esses valores para mais ${format(count)}.`,
    missing: (names) => `Não estão neste save: ${names}`,
    tableLabel: "Alterações que o pacote faria",
    rule: "Regra",
    season: "Temporada",
    undo: "Desfazer este pacote",
    undoTitle: "Grava de volta no jogo tudo o que este pacote alterou",
    save: "Salvar nos meus pacotes",
    namePlaceholder: "Nome do pacote",
    aboutPlaceholder: "Do que se trata (opcional)",
    newOne: "Novo pacote",
    addTo: "Adicionar a",
    importTitle: "Importar um pacote",
    paste: "Cole um pacote aqui",
    fromChanges: "Das minhas alterações",
    fromChangesTitle: "Um pacote do que você alterou nesta carreira e não desfez",
    myChanges: "Minhas alterações",
    left: (count) =>
      count === 1 ? "1 alteração fica de fora: um pacote guarda valores e regras de elenco." : `${format(count)} alterações ficam de fora: um pacote guarda valores e regras de elenco.`,
    newgens: (count) =>
      count === 1 ? "1 dos jogadores foi criado pelo jogo: só existe nesta carreira." : `${format(count)} dos jogadores foram criados pelo jogo: só existem nesta carreira.`,
  },

  automations: {
    title: "Automações",
    button: "Automações…",
    about: "Elas rodam sozinhas enquanto o editor está aberto e o jogo está parado.",
    mine: "Nesta carreira",
    empty: "Nenhuma ainda. Comece por uma das de baixo ou crie a sua.",
    starters: "Prontas para usar",
    starterNames: {
      mondays: "Descansados toda segunda",
      season: "Orçamento da temporada",
      professional: "Jovens profissionais",
      match: "Prontos para a partida",
      contracts: "Contratos acabando",
      unfreeze: "Descongelar em um dia",
    },
    on: "Ativa",
    off: "Parada",
    next: (date) => `Próxima: ${date}`,
    unknown: "Nenhuma partida marcada ainda",
    nextRun: "Próxima",
    ifNow: "Agora",
    over: "Feita",
    when: "Quando",
    do: "O quê",
    whens: {
      day: "Todo dia",
      season: "No início de cada temporada",
      match: "Em todo dia de jogo",
      date: "Em um só dia",
    },
    weekdays: [
      "Toda segunda",
      "Toda terça",
      "Toda quarta",
      "Toda quinta",
      "Toda sexta",
      "Todo sábado",
      "Todo domingo",
    ],
    onDate: (date) => `Em ${date}`,
    day: "Dia",
    jobs: {
      team: "Cuidar do time principal",
      keep: "Manter um valor dos jogadores",
      money: "Dar dinheiro a clubes",
      template: "Aplicar um modelo ou receita",
      contracts: "Avisar de contratos acabando",
      unfreeze: "Descongelar tudo",
    },
    toAge: "Até a idade de",
    anyAge: "todas",
    before: "Em até",
    after: "meses",
    endingWithin: (count) =>
      count === 1 ? "Contratos que acabam em até 1 mês" : `Contratos que acabam em até ${format(count)} meses`,
    moreThanNothing: "Digite um valor acima de 0.",
    history: "Histórico",
    neverRan: "Ainda não rodou.",
    told: (count) => count === 1 ? "1 contrato acabando" : `${format(count)} contratos acabando`,
    failed: (count) => count === 1 ? "1 não pôde ser alterado" : `${format(count)} não puderam ser alterados`,
    nothingToDo: "Nada a fazer",
    gone: "Não está neste save",
    goneTitle: "O jogo voltou a um dia anterior.",
    runNow: "Rodar agora",
    stopAll: "Parar todas",
    create: "Nova automação",
    fileUnknown: "O app não reconhece este save, então elas começam paradas.",
    ran: (count) => `${format(count)} automações rodaram`,
    tag: "Automação",
    undo: "Desfazer esta execução",
  },

  realistic: {
    title: "Carreira realista",
    about: "O jogo mantém suas surpresas. As regras são só desta carreira.",
    faces: {
      rules: "Regras",
      report: "Relatório",
    },
    on: "Jogar esta carreira com estas regras",
    state: {
      on: "Ativada",
      off: "Desativada",
    },
    see: "O que você vê",
    rules: {
      hidePotential: "Ocultar a habilidade potencial",
      hideHidden: "Não mostrar os atributos ocultos nem a personalidade",
      ranges: "Mostrar as habilidades em faixas, como 140–159",
      scoutedOnly: "Mostrar só o que meus olheiros sabem",
    },
    scouted: (count) => `Habilidades e atributos: seus jogadores e os ${format(count)} que eles conhecem bem.`,
    change: "O que você pode alterar",
    groups: {
      abilities: "Habilidades e atributos",
      fitness: "Condição física, moral e lesões",
      contracts: "Contratos e transferências",
      clubs: "Clubes e finanças",
      competitions: "Competições",
      personal: "Dados pessoais",
    },
    forced: "Fechado enquanto você vê só o que seus olheiros sabem.",
    note: "Desmarcado, o que está congelado fica em pausa. Desfazer sempre funciona.",
    closed: "Fechado na sua carreira realista",
    hidden: "Oculto na sua carreira realista",
    unscouted: "Seus olheiros ainda não conhecem bem este jogador.",
    exported: "O que sua carreira realista oculta fica de fora.",
    tag: "Realista",
    report: {
      since: (date) => `Desde ${date}`,
      loosened: "Regras afrouxadas",
      runs: "Execuções de automações",
      held: "Congelado ou acelerado agora",
      columns: {
        group: "O quê",
        changes: "Alterações",
        undone: "Desfeitas",
        subjects: "Jogadores, clubes",
      },
      cleared: (count) =>
        count === 1 ? "1 delas foi apagada do histórico." : `${format(count)} delas foram apagadas do histórico.`,
      closed: "Fechado",
      copy: "Copiar relatório",
      open: "Mostrar as alterações",
    },
  },

  scouts: {
    heading: "Olheiros",
    names: {
      ability: "Habilidade (olheiros)",
      potential: "Potencial (olheiros)",
      recommendation: "Recomendação do olheiro",
      knowledge: "Conhecimento",
    },
    heads: {
      ability: "Habilidade",
      potential: "Potencial",
      recommendation: "Rec.",
      knowledge: "Conh.",
    },
    stars: (range) => `Estrelas: ${range}`,
    silver: (range) => `Estrelas de prata: ${range}`,
    overall: "A recomendação geral do jogo também conta a do analista",
    only: "Apenas jogadores observados",
  },

  shaping: {
    copyMenu: "Copiar de jogadores…",
    copyTitle: "Copiar de jogadores",
    copyNote: "Pegue atributos, personalidade, posições e mais de outros jogadores",
    buildMenu: "Montar um jogador…",
    buildTitle: "Montar um jogador",
    buildNote: "Novos atributos para posição, função, habilidade e tipo de jogador",
    others: (count: number) => `Outros valores que mudam (${format(count)})`,
    buildIntro: "Distribui novos atributos como os têm os jogadores do jogo nessa posição.",
    written: (count: number) => (count === 1 ? "1 valor gravado" : `${format(count)} valores gravados`),
    search: "Jogador a copiar",
    sources: "Jogadores a copiar",
    remove: (name: string) => `Remover ${name}`,
    group: "Grupo",
    from: "De",
    share: "Proporção",
    changes: "Alterações",
    sourceFor: (group: string) => `Jogador para ${group}`,
    shareOf: (group: string) => `Proporção de ${group}`,
    shareNote: "100% usa o valor dele; 40% mantém 60% do próprio jogador.",
    fit: (ability: number) => `Definir a habilidade atual compatível: ${ability}`,
    fitNote: "Senão o jogo volta a baixar os atributos aumentados.",
    over: "Estes atributos valem mais de 200.",
    preview: "Valores que a cópia gravaria",
    nothing: "Nada mudaria.",
    copy: "Copiar",
    copying: "Copiando…",
    anyRole: "Qualquer função",
    kind: "Tipo de jogador",
    types: {
      balanced: "Equilibrado",
      technical: "Técnico",
      physical: "Físico",
      intelligent: "Inteligente",
      quick: "Veloz",
      tireless: "Incansável",
    },
    weakFoot: "Pé mais fraco",
    both: "Ambos",
    keep: "Deixar como está",
    strengths: "Pontos fortes",
    weaknesses: "Pontos fracos",
    add: "Adicionar…",
    fits: (ability: number, short: string, players: string) => `Compatível com ${ability} ${short} · de ${players} jogadores como ele`,
    another: "Outra distribuição",
    none: "O save não tem jogadores de referência para isso.",
    was: (value: number) => `antes ${value}`,
  },

  /**
   * A player's development, from the records the app keeps of a career (`PlayerProgress`): the Development tab of his
   * profile, the note under his abilities in its header, and the change beside an ability in a squad's table.
   */
  progress: {
    tabsLabel: "Seções do perfil do jogador",
    openTab: "Abrir a aba Evolução",
    loading: "Lendo os registros…",
    failed: (reason: string) => `Não foi possível ler os registros: ${reason}`,
    since: (date: string) => `desde ${date}`,
    change: (from: string, to: string, date: string) => `${from} → ${to} desde ${date}`,
    rangeLabel: "Período",
    ranges: { quarter: "3 meses", year: "1 ano", all: "Tudo" },
    recorded: (count: number, first: string) => `Registros: ${count} · o primeiro em ${first}`,
    abilityTitle: "Habilidade",
    valueTitle: "Valor",
    attributesTitle: "Atributos que mudaram",
    noAttributeChanges: (date: string) => `Nenhum atributo mudou desde ${date}.`,
    gameGave: "Jogo",
    editorGave: "Editor",
    shares: (game: string, editor: string) => `Jogo ${game} · editor ${editor}`,
    emptyTitle: "Nada para comparar ainda",
    emptyText:
      "Enquanto o app está aberto, ele anota as habilidades, o valor e os atributos de cada jogador uma vez por semana do tempo do jogo. Continue jogando com o app aberto e a evolução deste jogador aparece aqui.",
    offTitle: "Sem registros para este save",
    offText:
      "O app guarda registros de um save com um treinador seu, em uma versão do jogo cujos dados passam nas verificações dele.",
  },

  /**
   * The command palette (`CommandPalette`): one box that finds players, staff, clubs and the app's commands. The
   * keyboard shortcuts (`shortcuts.ts`) take their key names from here.
   */
  /** Development speed (see en.ts). */
  development: {
    label: "Velocidade de evolução",
    normal: "Normal",
    perMonth: (amount: string) => `+${amount} por mês`,
    mixed: "Misto",
    title: "A HA que ele ganha no mínimo a cada mês, até a POT, com o app aberto",
    info: {
      label: "Como funciona a velocidade de evolução?",
      note: "Ele ganha pelo menos essa habilidade atual por mês; o que o jogo dá conta para isso. Para no potencial dele.",
    },
    set: (count: number, amount: string) => `Evolução +${amount} por mês para ${playerCount(count)}`,
    normalAgain: (count: number) => `Evolução normal para ${playerCount(count)}`,
    tagTitle: (amount: string) => `Ganha pelo menos ${amount} de habilidade atual por mês com o app aberto`,
    nationLabel: "Velocidade de evolução dos jogadores",
    nationTitle: (count: number) => `Vale para ${playerCount(count)} da nação no jogo, onde quer que joguem`,
    target: {
      label: "Meta",
      ability: "Habilidade atual a alcançar",
      date: "Data para alcançá-la",
      set: "Definir",
      title: "Define a velocidade que o leva a essa habilidade atual nessa data",
    },
  },

  palette: {
    button: "Buscar",
    title: "Buscar ou executar um comando",
    placeholder: "Buscar jogadores, funcionários, clubes e comandos",
    placeholderCommands: "Buscar comandos",
    commands: "Comandos",
    recent: "Abertos recentemente",
    favourites: "Favoritos",
    goTo: (list: string) => `Ir para ${list}`,
    searchList: "Buscar nesta lista",
    editProfile: "Editar este perfil",
    doneEditing: "Concluir a edição deste perfil",
    applyChanges: "Aplicar as alterações a este perfil",
    showAll: (count: number, list: string) => `Mostrar todos os ${format(count)} em ${list}`,
    searching: "Buscando…",
    empty: (query: string) => `Nada corresponde a “${query}”.`,
    notConnected: "Conecte-se ao jogo para buscar jogadores, funcionários e clubes dele.",
    failed: (reason: string) => `A busca falhou: ${reason}`,
    hintMove: "Mover",
    hintOpen: "Abrir",
    hintClose: "Fechar",
    undoLast: "Desfazer a última alteração",
    redo: "Refazer",
    keys: { ctrl: "Ctrl", shift: "Shift", enter: "Enter", escape: "Esc" },
    shortcuts: {
      menu: "Atalhos de teclado…",
      title: "Atalhos de teclado",
      action: "Ação",
      keys: "Teclas",
      press: "Pressione as novas teclas",
      reset: "Redefinir",
      resetAll: "Redefinir tudo",
      taken: (keys, action) => `${keys} já é usado por ${action}`,
      reserved: (keys) => `${keys} é um atalho do sistema`,
    },
  },

  /**
   * What's new (`WhatsNewDialog`): what a version brings. It opens by itself the first time the app starts after an
   * update, and from the foot of the window or the palette when asked.
   */
  whatsNew: {
    title: (version: string) => `Novidades da ${version}`,
    updated: "O FMLibreEditor foi atualizado.",
    version: (version: string) => `Versão ${version}`,
    thanks: (names: string) => `Obrigado a ${names}.`,
    allChanges: "Todas as alterações",
    allChangesTitle: "Abre as notas completas desta versão no GitHub",
    close: "Entendi",
    link: "Novidades",
    command: "Novidades desta versão",
    versions: {
      "0.6.3": [
        {
          title: "Automações.",
          text: "O editor faz coisas sozinho na sua carreira, às segundas, em dias de jogo ou no começo da temporada: recupera o time, aumenta um orçamento, mantém um valor ou avisa dos contratos que estão acabando. Elas ficam na tela Alterações.",
        },
        {
          title: "Cenários e pacotes.",
          text: "Abra uma liga aos jogadores estrangeiros, dê o mesmo dinheiro a todos os clubes ou faça os craques voltarem aos 18 anos, e veja antes o que vai mudar. Guarde suas próprias alterações como um pacote e compartilhe-o com outras carreiras.",
        },
        {
          title: "Carreira realista.",
          text: "Esconda os potenciais e os atributos ocultos, veja só o que seus olheiros sabem e feche o que você não quer mudar. Ela é ativada nas configurações, para cada carreira em separado.",
        },
        {
          title: "Estatísticas.",
          text: "O que os jogadores fizeram nesta temporada: colunas na lista, uma aba Estatísticas no perfil com as médias da liga e Custo-benefício em Observação. O que seus olheiros dizem de um jogador também está na lista e no perfil dele.",
        },
        {
          title: "Transferências.",
          text: "Escolha o dia de uma transferência, adicione parcelas, bônus e um preço de recompra, transfira vários jogadores de uma vez e mude as transferências já acertadas. A inscrição do elenco, as permissões de trabalho e as janelas de transferências também podem ser mudadas.",
        },
        {
          title: "Jogadores.",
          text: "Copiar de jogadores e Montar um jogador, modelos seus no menu Receitas e o congelamento de valores um a um. O perfil marca os atributos que uma função pede. Relações, idiomas e promessas podem ser editados, e lesões recorrentes, removidas.",
        },
        {
          title: "Funcionários e clubes.",
          text: "As estrelas, a tática e as tendências de um treinador, e a melhor equipe técnica que os salários de um clube permitem. De um clube, dá para editar os contratos de patrocínio, as dívidas, a visão, os clubes parceiros, a torcida e as cores dos uniformes.",
        },
        {
          title: "Mais novidades.",
          text: "O editor em chinês tradicional, e menos memória usada ao conectar e ao recarregar os dados.",
        },
        {
          title: "Correções.",
          text: "Uma transferência ou um empréstimo agendado não faz mais o jogo fechar sozinho dias depois. O jogador de um time B pode ser transferido na hora, um jogador sem clube pode ser contratado logo depois de carregar um save, e as transferências não são mais recusadas em uma nova carreira de ligas pequenas.",
        },
      ],
      "0.6.2": [
        {
          title: "Observação.",
          text: "Um plano de contratação mostra o que um reforço muda no seu melhor XI, nos seus orçamentos e nos limites do elenco antes de você fechá-lo. Há também um segundo XI, joias da base com a chance de atingirem o potencial, o que um jogador pode se tornar nos próximos anos e listas de acompanhamento que dizem o que mudou.",
        },
        {
          title: "Edição mais rápida.",
          text: "Clique em um valor de um perfil para mudá-lo; um clique seleciona o número inteiro. Em um elenco, habilidade, energia, ritmo de jogo, cansaço acumulado e moral são editados na própria célula. O nome de um clube em um perfil abre o clube.",
        },
        {
          title: "Status no elenco.",
          text: "O menu tem todos os que o jogo dá, com uma lista própria para os goleiros.",
        },
        {
          title: "Meu clube.",
          text: "Funcionários lista todos os que trabalham no seu clube, Exportar grava os jogadores dele em um arquivo, e o menu da linha de um jogador remove a insatisfação dele.",
        },
        {
          title: "Mais novidades.",
          text: "Salários por semana, mês ou ano, à escolha nas configurações, e um visual mais calmo: menos botões à vista e os clubes com as próprias cores.",
        },
        {
          title: "Correções.",
          text: "Uma transferência agendada nos primeiros dias de uma nova carreira agora acontece, e o jogador que precisa de permissão de trabalho a recebe com a transferência. As verificações do entrosamento em uma nova carreira, das táticas em uma longa e dos funcionários nos anos 2040 não falham mais.",
        },
      ],
      "0.6.1": [
        {
          title: "FM 27.2.1.",
          text: "A atualização de 15 de dezembro é reconhecida no Game Pass, na Steam e no Mac, e tudo funciona nela como antes.",
        },
      ],
      "0.6.0": [
        {
          title: "Mais rápido e sem travamentos.",
          text: "A janela não para mais enquanto o editor lê o jogo: a espera mais longa caiu de 3,5 segundos para um quinquagésimo de segundo. Uma busca responde em cerca de 60 ms, onde levava 220, um perfil abre em 60, onde levava 170, e o app carrega cerca de um sétimo do que carregava ao iniciar.",
        },
        {
          title: "Tabelas.",
          text: "As listas mostram todas as linhas, não só as primeiras centenas. Mova, redimensione, oculte e adicione colunas, ordene por várias e salve layouts com um nome. Selecione várias linhas, clique com o botão direito em uma linha para abrir o menu dela e dê um clique duplo em uma célula para editar o valor ali mesmo.",
        },
        {
          title: "Perfis.",
          text: "Um perfil aparece em abas sob um cabeçalho que não sai do lugar e pode ocupar a janela inteira. Mantenha vários abertos como abas, fixe-os, volte e avance ou coloque dois lado a lado. Pare o ponteiro sobre um nome para ver um perfil pequeno e marque seus favoritos com uma estrela.",
        },
        {
          title: "Carreiras separadas.",
          text: "O que você congela, as velocidades de evolução, o histórico de alterações e os registros semanais agora seguem o arquivo de save, então a cópia de uma carreira salva com outro nome começa com os seus próprios.",
        },
        {
          title: "Velocidade de evolução.",
          text: "+1, +2, +3 ou +5 de habilidade atual por mês, ou uma meta de habilidade até uma data, no lugar de ×2 a ×10: o que o jogo dá conta para isso, então um mês traz o que a velocidade diz.",
        },
        {
          title: "Alterações.",
          text: "Um aviso oferece Desfazer logo depois de uma gravação. Na tela Alterações, dê uma nota a uma alteração, desfaça várias de uma vez, grave de novo uma desfeita, coloque marcas no histórico e salve valores como modelo para gravar em outro.",
        },
        {
          title: "Meu clube e Observação.",
          text: "Meu clube mostra o próximo jogo, as médias do time e quem evoluiu recentemente, e você escolhe quais ações de time viram botões. A Observação tem o Melhor XI para a tática que você usa e o que uma contratação acrescentaria a ele; a aba Tática de um jogador lista o encaixe dele em cada função.",
        },
        {
          title: "Mais novidades.",
          text: "Configurações de Aparência (escala, altura das linhas, cores dos atributos, um destaque do seu clube, mais três temas), atalhos de teclado que você pode mudar, mais filtros de jogadores e as ações de time e os congelamentos para uma seleção.",
        },
        {
          title: "Correções.",
          text: "O jogador de um time B não é mais tomado por um jogador emprestado: a transferência dele pode ser agendada para o dia seguinte.",
        },
      ],
      "0.5.7": [
        {
          title: "FM 27.2.0.",
          text: "A atualização de 9 de dezembro é reconhecida no Game Pass, na Steam e no Mac, e tudo funciona nela como antes.",
        },
        {
          title: "Velocidade de evolução.",
          text: "Escolha ×2, ×3, ×5 ou ×10 para um jogador na aba Evolução, para um time na aba Elenco ou para os jogadores de um país no perfil da seleção: enquanto o app estiver aberto, cada aumento da habilidade deles conta essa quantidade de vezes.",
        },
        {
          title: "Cláusulas de venda.",
          text: "O contrato de um jogador mostra os percentuais da próxima venda devidos a outros clubes, e as finanças de um clube, os que ele tem a receber e os que seus jogadores carregam. Ao agendar uma transferência, você pode dar ao clube vendedor um percentual da próxima venda ou do lucro.",
        },
        {
          title: "Detalhes do clube.",
          text: "O perfil de um clube mostra o público, que você pode mudar, as rivalidades e as receitas e despesas item por item.",
        },
        {
          title: "Funcionários.",
          text: "Impeça a aposentadoria que o jogo planeja para um funcionário, dê a ele um cargo em um dos times de base do clube ou mude a data de nascimento. Os nomes na aba Funcionários de um clube abrem o perfil, e a Edição em massa ali abrange todos os funcionários.",
        },
        {
          title: "Lista de jogadores.",
          text: "Um filtro pronto de Joias da base, um filtro de jogadores gerados, o valor como coluna para ordenar e filtrar e um filtro de país que também pode buscar a segunda nacionalidade. O perfil do jogador mostra a personalidade que o jogo dá a ele.",
        },
        {
          title: "Mais novidades.",
          text: "Mude a regra de substituições de uma liga na aba Competições, veja o ranking mundial e os capitães das seleções e use o app em português europeu. A Observação conhece todas as funções da tela de táticas.",
        },
        {
          title: "Correções.",
          text: "A margem salarial da Observação é o orçamento salarial que resta ao clube no jogo, as notas usam o separador decimal do seu idioma e a janela de transferência avisa quando um empréstimo levaria um jogador ao terceiro clube na temporada, o que o jogo cancela.",
        },
      ],
      "0.5.6": [
        {
          title: "Indemissível.",
          text: "Torne seu próprio treinador indemissível: marque Indemissível no perfil dele enquanto o edita.",
        },
        {
          title: "As imagens do próprio jogo.",
          text: "Escudos dos clubes, rostos, bandeiras e logos das competições vêm do próprio jogo quando seus pacotes gráficos não os têm.",
        },
        {
          title: "Reforçar para a partida.",
          text: "No dia em que um time joga, Reforçar para a partida na aba Elenco leva os atributos de todos os jogadores ao máximo, e o app os devolve no dia seguinte.",
        },
        {
          title: "HA recomendada.",
          text: "Enquanto você edita um jogador, a HA que combina com os atributos e as posições dele aparece ao lado da HA dele, e um clique a coloca.",
        },
        {
          title: "Seleções.",
          text: "O perfil de uma seleção mostra os dados do país, e a avaliação da base e as configurações do país podem ser alteradas.",
        },
        {
          title: "Mais novidades.",
          text: "Renomeie funcionários, defina a familiaridade tática de um time em qualquer porcentagem, escolha um tema claro ou escuro e use o app em português do Brasil. A Observação conhece mais cinco funções, e a aba Evolução registra cada semana de jogo enquanto o app está aberto.",
        },
        {
          title: "Correções.",
          text: "O dinheiro de um clube volta a poder ser alterado nos saves em que toda alteração era recusada, os erros dizem o que deu errado e as competições sem regras de elenco aparecem na aba Competições. Depois que o jogo carrega um save, Recarregar dados lista as alterações anteriores como as de sessões passadas.",
        },
      ],
      "0.5.5": [
        {
          title: "FM 27.1.1.",
          text: "A atualização de 24 de novembro é reconhecida no Game Pass, na Steam e no Mac, e tudo funciona nela como antes. Quando sair uma atualização futura, o app continua lendo as finanças dos clubes e a tática em uso até que uma versão que a reconheça chegue.",
        },
        {
          title: "Aba Competições.",
          text: "Veja e altere as regras de elenco de cada competição, como quantos jogadores estrangeiros um elenco pode inscrever, para esta temporada e a próxima separadamente.",
        },
        {
          title: "Empréstimos.",
          text: "O novo Empréstimo do diálogo Transferir agenda um empréstimo para o dia seguinte do jogo, dentro ou fora de uma janela de transferências. Você define o último dia, a parte do salário que o outro clube paga, uma taxa mensal e, se quiser, uma opção de compra.",
        },
        {
          title: "Receitas.",
          text: "Conjuntos prontos de alterações para um jogador ou um clube: Criar uma joia, À prova de lesões, Estender a carreira, Deixar o clube rico e Instalações de ponta. Cada uma mostra o que vai mudar antes de gravar qualquer coisa, e um Desfazer reverte tudo.",
        },
        {
          title: "Evolução.",
          text: "O app guarda um registro semanal de cada jogador conforme lê o jogo, e o perfil do jogador o mostra em uma nova aba Evolução: habilidade, potencial, valor e atributos ao longo da sua carreira.",
        },
        {
          title: "Times B.",
          text: "A aba Elenco de um clube mostra os times B depois dos times principais, como o Castilla do Real Madrid, e as ações de time funcionam neles também.",
        },
        {
          title: "Avisos mais curtos.",
          text: "As notas dos botões têm uma linha cada, em uma caixa pequena em vez de uma faixa longa na janela.",
        },
      ],
      "0.5.4": [
        {
          title: "Transferências no histórico do jogador.",
          text: "Transferir, agora a primeira opção ao mover um jogador, agenda a transferência para o dia seguinte do jogo. O jogo a faz como uma das dele: paga o valor e guarda a transferência no histórico de carreira, com as partidas desta temporada no clube antigo em uma linha própria. “Mover agora” ainda move o jogador na hora.",
        },
        {
          title: "Time no auge e Destruir.",
          text: "Na aba Elenco de um clube, um clique cura, motiva e recupera o time todo e leva o entrosamento e a tática ao máximo; Destruir, depois de uma pergunta, faz o oposto. Um Desfazer reverte qualquer um dos dois, e as ações individuais estão em Mais ações.",
        },
        {
          title: "Traços em lote.",
          text: "Em Mais ações, na aba Elenco de um clube, Traços em lote dá a todos os jogadores do time os traços que você escolher, ou os remove, e deixa os outros traços como estão. Um Desfazer reverte tudo.",
        },
        {
          title: "Mover todos os funcionários.",
          text: "A aba Funcionários de um clube move todos os funcionários para outro clube de uma vez, cada um na mesma função, e um Desfazer traz todos de volta.",
        },
        {
          title: "Seleções.",
          text: "O elenco principal de uma seleção ganha Curar todos, Motivar todos e Recuperar todos, e a tabela mostra energia, ritmo de jogo e moral.",
        },
        {
          title: "Contratos de patrocínio.",
          text: "As finanças de um clube listam os contratos de patrocínio, somente leitura: quanto cada um paga por temporada e no total, a duração e o que um rebaixamento muda.",
        },
        {
          title: "Correção.",
          text: "Em algumas carreiras a verificação dos funcionários falhava mesmo com a leitura certa, o que deixava os funcionários somente leitura e recusava Curar, Entrosamento máximo e Táticas no máximo. Agora ela passa.",
        },
      ],
      "0.5.3": [
        {
          title: "A atualização do FM27 de 17 de novembro.",
          text: "No Windows e no macOS, o Game Pass 0.9.2524.0 e a build 26620374 da Steam são versões reconhecidas, e as finanças dos clubes e a tática que o seu time joga voltam a ser lidas onde a atualização as moveu.",
        },
        {
          title: "Seleções.",
          text: "O seletor acima da lista de clubes mostra as seleções masculina e feminina de cada país: o elenco de uma seleção, as categorias de base (Sub-21, Sub-20 e outras) com os respectivos elencos, e a reputação de cada uma, que você pode editar.",
        },
        {
          title: "Premiação das ligas.",
          text: "A visão geral de um clube mostra o que a liga dele paga nesta temporada, por posição final e por jogo, e os valores podem ser alterados para todos os clubes da liga até o fim da temporada.",
        },
        {
          title: "Correção.",
          text: "Um save cujos jogadores da base nasceram depois de 2020 não falha mais na verificação que o editor faz antes de gravar.",
        },
      ],
      "0.5.2": [
        {
          title: "Meu clube.",
          text: "O app abre no clube que você treina: quem merece atenção, o dinheiro e as ações do elenco, em um só lugar. Sem um clube seu, você pode acompanhar um.",
        },
        {
          title: "Paleta de comandos.",
          text: "Ctrl+K (⌘K no Mac) encontra um jogador, um funcionário, um clube ou um comando, e atalhos movem entre as abas.",
        },
        {
          title: "Observação.",
          text: "Oportunidades no mercado, jogadores parecidos com um que você liberaria, uma comparação com o seu nº 1 na posição dele, relatórios do olheiro para salvar como imagem ou PDF, o elenco em um campo e as revelações da base.",
        },
        {
          title: "Renomear um jogador.",
          text: "Nome, sobrenome, nome popular e nome completo. O jogo guarda o novo nome nos saves.",
        },
        {
          title: "Contratos e funcionários.",
          text: "Estenda um contrato por cinco anos com um clique, ou some anos a vários em uma edição em massa. Dispense um funcionário, ou todos os de um clube, e traga-os de volta com um Desfazer.",
        },
        {
          title: "Táticas no máximo.",
          text: "Na aba Elenco de um clube, leva a familiaridade tática do time ao máximo. Os motivos de insatisfação agora usam as palavras do próprio jogo.",
        },
        {
          title: "Suas alterações, guardadas.",
          text: "As alterações de cada carreira ficam na aba Alterações depois de reiniciar, e você pode buscá-las, filtrá-las e exportá-las.",
        },
        {
          title: "Filtros de clubes.",
          text: "País, liga e reputação; Edição em massa e Exportar usam os clubes que a lista mostra.",
        },
        {
          title: "Russo e japonês.",
          text: "Mais dois idiomas. A atualização da Steam de 12 de novembro também é uma versão reconhecida.",
        },
      ],
    } as Record<string, { title: string; text: string }[]>,
  },

  freezer: {
    menu: "Congelamentos…",
    byAttribute: "Por atributo…",
    title: "Congelar por atributo",
    values: "Valores",
    add: "Adicionar…",
    wholeGroups: "Grupos inteiros",
    abilities: "Habilidade",
    remove: (name: string) => `Remover ${name}`,
    rule: "Regra",
    rules: {
      keep: "Não piora",
      exact: "Fica igual",
      least: "No mínimo",
      most: "No máximo",
      between: "Entre",
    },
    notes: {
      keep: "O que ele ganhar passa a ser mantido.",
      exact: "Toda mudança é desfeita, para melhor ou pior.",
      limits: "Um valor fora deles vai para o mais próximo.",
    },
    leastInput: "Mínimo",
    mostInput: "Máximo",
    until: "Até",
    noEnd: "Sem fim",
    aDay: "Um dia",
    lastDay: "Último dia",
    ruleKeep: "não piora",
    ruleExact: (value: number) => `fica em ${value}`,
    ruleLeast: (value: number) => `no mínimo ${value}`,
    ruleMost: (value: number) => `no máximo ${value}`,
    ruleBoth: (least: number, most: number) => `de ${least} a ${most}`,
    untilDay: (day: string) => `até ${day}`,
    ended: (day: string) => `terminou em ${day}`,
    table: "Regras dele",
    value: "Valor",
    removeRule: (name: string) => `Remover a regra de ${name}`,
    none: "Nenhum valor é mantido separadamente ainda.",
    hint: "Mantido enquanto o aplicativo estiver aberto e conectado.",
    freeze: "Congelar",
    takeOff: "Tirar regra",
    all: "Todos os congelamentos…",
    close: "Fechar",
    frozenValues: (count: number) => (count === 1 ? "1 valor congelado" : `${format(count)} valores congelados`),
    frozenFor: (count: number) => `Congelado para ${playerCount(count)}`,
    takenOff: (count: number) => `Regra tirada de ${playerCount(count)}`,
    removed: (name: string) => `Regra de ${name} removida`,
    listTitle: "Congelamentos",
    listNote: "O que o FMLibreEditor mantém neste save enquanto está aberto.",
    filter: "Filtrar por nome ou clube",
    kindLabel: "Tipo",
    allKinds: "Todos",
    byAttributeKind: "Por atributo",
    kinds: {
      attributes: "Atributos",
      fitness: "Energia e ritmo de jogo",
      positions: "Posições",
      money: "Dinheiro",
      development: "Ritmo de desenvolvimento",
    },
    name: "Nome",
    held: "Mantido",
    heldValues: (names: string, rule: string) => `${names}: ${rule}`,
    balance: (amount: string) => `Saldo: no mínimo ${amount}`,
    paced: (pace: string) => `Desenvolvimento: ${pace}`,
    unfreezeColumn: "Descongelar",
    unfreeze: (name: string) => `Descongelar ${name}`,
    edit: "Editar",
    editName: (name: string) => `Editar as regras de ${name}`,
    empty: "Nada está congelado neste save.",
    noMatch: "Nenhum congelamento corresponde.",
    count: (count: number) => (count === 1 ? "1 congelamento" : `${format(count)} congelamentos`),
    shownOf: (shown: number, total: number) => `${format(shown)} de ${format(total)}`,
    unfreezeAll: "Descongelar tudo",
    unfreezeShown: (count: number) => `Descongelar os ${format(count)} mostrados`,
    confirm: (count: number) => (count === 1 ? "Descongelar este?" : `Descongelar estes ${format(count)}?`),
    unfroze: (count: number) => `Descongelados: ${format(count)}`,
  },

  career: {
    heldBack: "O app não sabe qual é este arquivo de save, então nada está congelado ou acelerado ainda.",
    heldLast: (frozen, development) => {
      const parts = [
        frozen > 0 && (frozen === 1 ? "1 congelamento" : `${format(frozen)} congelamentos`),
        development > 0 &&
          (development === 1 ? "1 velocidade de evolução" : `${format(development)} velocidades de evolução`),
      ].filter(Boolean);
      if (parts.length === 0) {
        return "Da última vez, algo ficou em espera.";
      }
      const one = parts.length === 1 && frozen + development === 1;
      return `Da última vez, ${parts.join(" e ")} ${one ? (frozen === 1 ? "estava ativo" : "estava ativa") : "estavam ativos"}.`;
    },
    turnOn: "Ativar",
    notNow: "Agora não",
    unseen: "O app nunca viu este arquivo de save, então nada está congelado ou acelerado nele.",
    continueHint: "Se for uma carreira que o app conhece, continue-a aqui.",
    continueNamed: (name) => `Continuar “${name}”`,
    continueEarlier: "Continuar os saves anteriores",
    brings: (frozen, development, count, automations) =>
      [
        frozen > 0 && (frozen === 1 ? "1 congelamento" : `${format(frozen)} congelamentos`),
        development > 0 &&
          (development === 1 ? "1 velocidade de evolução" : `${format(development)} velocidades de evolução`),
        count > 0 && changeCount(count),
        automations > 0 && (automations === 1 ? "1 automação" : `${format(automations)} automações`),
      ]
        .filter(Boolean)
        .join(", "),
    newSave: "É um save novo",
    test: "Teste",
    menu: "Carreira…",
    title: "Carreira",
    name: "Nome",
    save: "Salvar",
    noFile: "O app não sabe o arquivo deste save, então não distingue a carreira de uma cópia dela.",
    testSave: "Save de teste",
    testNote: "Um save para testar coisas. Marcado na linha de status.",
    frozen: (count) => `Congelados: ${format(count)}`,
    development: (count) => `Velocidades de evolução: ${format(count)}`,
    unfreezeAll: "Descongelar tudo",
    allToNormal: "Tudo no normal",
    unfrozen: (count) => `${format(count)} descongelados`,
    normalAgain: (count) => `${format(count)} de volta à velocidade do jogo`,
    close: "Fechar",
    allSpeedsNormal: "Todas as velocidades no normal",
  },

  tableColumns: {
    menu: "Colunas",
    general: "Geral",
    reset: "Redefinir colunas",
    resize: (name: string) => `Redimensionar ${name}`,
    sortKey: (place: number) => `Chave de ordenação ${place}`,
    layout: "Layout",
    layoutDefault: "Padrão",
    layoutCustom: "Personalizado",
    saveLayout: "Salvar layout como…",
    layoutName: "Nome do layout",
    layoutPlaceholder: "Nome do layout",
    deleteLayout: "Excluir layout",
    replaceLayout: (name: string) => `Já existe um layout chamado “${name}”. Substituir?`,
    layoutsFull: (max: number) => `Dá para salvar até ${max} layouts. Exclua um antes, ou substitua um pelo nome.`,
    ready: {
      wonderkids: "Busca de joias",
      contracts: "Controle de contratos",
      hidden: "Atributos ocultos",
      transfers: "Lista de transferências",
      goalkeepers: "Análise de goleiros",
      physical: "Desempenho físico",
    },
  },

  listRows: {
    picked: (count) => count === 1 ? "1 selecionada" : `${format(count)} selecionadas`,
    cut: (max) => `Shift+clique seleciona até ${format(max)} linhas`,
    clear: "Limpar",
    menu: "Ações da linha",
    open: "Abrir perfil",
    favourite: "Adicionar aos favoritos",
    unfavourite: "Remover dos favoritos",
    copyUid: "Copiar UID",
    copyName: "Copiar nome",
    massEdit: "Edição em massa…",
    transfer: "Transferir…",
    transferMost: (most: number) => `Até ${format(most)} jogadores de uma vez`,
    cellChanges: "Alterações na lista",
    cellProblem: (name: string, problem: string) => `${name}: ${problem}`,
  },

  appearance: {
    menu: "Aparência…",
    title: "Aparência",
    scale: "Escala da interface",
    density: "Densidade das tabelas",
    compact: "Compacta",
    normal: "Normal",
    comfortable: "Confortável",
    bands: "Cores dos atributos",
    bandColour: (from: number, to: number) => `Cor de ${from}–${to}`,
    limit: (band: number) => `Valor mais alto da faixa ${band}`,
    reset: "Redefinir",
    clubAccent: "Destaque do meu clube",
    clubAccentNote: "Usa a cor do escudo do seu clube.",
    clubTheme: "Tema dinâmico do clube",
    clubThemeNote: "Mostra as cores do clube no perfil dele e no de seus jogadores.",
    close: "Fechar",
  },

  staffStyle: {
    playing: "Estilo de jogo",
    running: "Gestão do time",
    board: "Gestão do clube",
    ratingField: (name: string) => `Estilo: ${name}`,
    ratings: {
      attacking: "Ataque",
      directness: "Jogo Direto",
      tempo: "Ritmo",
      width: "Largura",
      pressing: "Pressão",
      depth: "Profundidade",
      offside: "Linha de Impedimento",
      marking: "Marcação",
      sitting_back: "Jogar Recuado",
      free_roles: "Funções Livres",
      fluidity: "Fluidez",
      flexibility: "Flexibilidade",
      playmaker: "Uso de Armador",
      squad_rotation: "Rodízio do Elenco",
      substitutions: "Substituições",
      buying_players: "Comprar Jogadores",
      hard_training: "Intensidade do Treino",
      mind_games: "Jogos Psicológicos",
      coaching_technique: "Técnica de Treinamento",
      business: "Negócios",
      resources: "Recursos",
      patience: "Paciência",
      interference: "Interferência",
    },
    depthNote: "Quanto menor o valor, mais alta a linha defensiva",
    markingNote: "Um valor baixo é marcação por zona; um alto, individual",

    inPossession: "Formações com a bola",
    outOfPossession: "Sem a bola",
    formationPlaces: {
      first: "Primeira opção",
      second: "Segunda opção",
      defensive: "Defensiva",
      attacking: "Ofensiva",
    },
    formationField: (place: string, out: boolean) =>
      `Formação preferida: ${place}, ${out ? "sem a bola" : "com a bola"}`,

    setPieces: "Bolas paradas",
    setPieceNames: {
      delivery: "Tipo de cobrança",
      posts: "Defesa das traves",
      target: "Alvo",
      marking: "Marcação defensiva",
      attackers: "Jogadores no ataque",
      defenders: "Jogadores na defesa",
      line: "Linha defensiva",
    },
    setPieceChoices: {
      delivery: ["Fechado", "Aberto"],
      posts: ["Nenhuma trave", "Primeira trave", "As duas traves"],
      target: ["Primeira trave", "Centro", "Segunda trave"],
      marking: ["Por zona", "Equilibrada", "Apertada"],
      attackers: ["Defender a transição", "Equilibrado", "Atacar a área"],
      defenders: ["Defender a área", "Equilibrado", "Contra-ataque"],
      line: ["Linha alta", "Equilibrada", "Defender a área"],
    },
    setPieceField: (name: string) => `Bolas paradas: ${name}`,

    focus: "Foco",
    focusNames: [
      "Nenhum", "Geral", "Goleiros", "Preparo físico", "Ofensivo", "Defensivo", "Tático", "Técnico", "Posse",
      "Bolas paradas",
    ],

    traits: "Estilo de gestão",
    traitField: (name: string) => `Estilo de gestão: ${name}`,
    traitNames: {
      finances: "Gestão das finanças",
      discipline: "Controle da disciplina do time",
      loyalty: "Lealdade aos jogadores",
      consistency: "Consistência tática",
      domestic_players: "Preferência por jogadores nacionais",
      hands_on: "Envolvimento direto",
      media: "Relação com a imprensa",
    },
    traitNotes: {
      finances: "Manter salários e transferências dentro dos orçamentos",
      discipline: "Com que rigor a indisciplina é tratada",
      loyalty: "Manter os mesmos jogadores ao longo dos anos",
      consistency: "Manter uma tática em vez de trocá-la",
      domestic_players: "Preferência por jogadores do país do clube",
      hands_on: "Fazer as coisas você mesmo em vez de delegar",
      media: "A habilidade no trato com a imprensa",
    },

    tendencies: "Tendências",
    tendsTo: "Tende a",
    tendsNotTo: "Tende a não",
    between: (count: number) => `Mais ${format(count)} no meio-termo`,
    tendenciesTitle: "Mude o que ele tende a fazer e a não fazer",
    tendenciesHint: "No jogo, 15 ou mais é uma tendência; abaixo de 6, algo que ele tende a não fazer.",
    addTendency: "Adicionar uma tendência…",
    tendencyField: (name: string) => `Tendência: ${name}`,
    tendencyLevel: (name: string) => `Quanto: ${name}`,
    newTendencyLevel: "A força da nova tendência",
    tendencyGroups: {
      transfers: "Transferências e contratos",
      matches: "Tática e partidas",
      club: "Clube e equipe técnica",
      board: "O treinador que a diretoria contrata",
      touchline: "À beira do campo",
    },
    tendencyNames: {
      1: "Contratar jogadores que atuam no país",
      2: "Gastar na contratação de jovens",
      3: "Contratar muitos jogadores jovens",
      4: "Contratar jogadores sub-24 para o time principal",
      5: "Usar o orçamento em um único jogador",
      6: "Ter um elenco principal grande",
      15: "Usar jovens em copas menos importantes",
      16: "Escolher um goleiro reserva",
      17: "Fazer mudanças táticas cedo",
      19: "Encaixar os jogadores na tática preferida",
      20: "Usar um pivô",
      21: "Usar contra-ataques",
      22: "Convocar jogadores que atuam no país para a seleção",
      24: "Contratar jogadores de divisões inferiores",
      25: "Usar o mercado de empréstimos",
      27: "Contratar um treinador experiente",
      31: "Contratar um treinador estrangeiro",
      33: "Contratar um treinador de dentro do clube",
      34: "Contratar um treinador jovem",
      35: "Contratar um ex-jogador como treinador",
      36: "Contratar um treinador do país",
      37: "Contratar um compatriota como treinador",
      38: "Apostar nas bolas paradas",
      39: "Contratar um diretor de futebol para as transferências e os contratos do time principal",
      40: "Contratar um diretor de futebol para as transferências e os contratos da base",
      48: "Gesto: agita a torcida",
      49: "Gesto: discute com a arbitragem",
      50: "Gesto: fica sentado em silêncio",
      51: "Gesto: circula pela área técnica",
      52: "Gesto: senta na arquibancada",
      53: "Traje: terno",
      54: "Traje: agasalho",
      55: "Traje: casual",
      57: "Trabalhar sem auxiliar técnico",
      58: "Pagar os valores à vista",
      59: "Buscar contratações de peso",
      60: "Oferecer grande aumento salarial em caso de acesso",
      61: "Oferecer grande redução salarial em caso de rebaixamento",
      62: "Aceitar trabalhar em divisões inferiores",
      63: "Usar o goleiro reserva nas copas nacionais",
      64: "Ser econômico com o orçamento de transferências",
      65: "Usar o goleiro reserva nas copas continentais",
      66: "Contratar jogadores para o segundo time",
      67: "Emprestar jovens promessas",
      69: "Não usa analistas",
      72: "Priorizar as copas nacionais em vez da liga",
      73: "Priorizar as copas continentais em vez da liga",
      75: "Permitir liberdade criativa",
      76: "Usar marcação individual",
      77: "Mantém a linha defensiva alta",
      78: "Recuar para proteger a vantagem",
      79: "Usar as substituições",
      80: "Usa cruzamentos",
      81: "Busca a ultrapassagem por dentro",
      82: "Busca a ultrapassagem por fora",
      84: "Trabalha a bola até a área",
      85: "Sai jogando da defesa",
      87: "Forçar o adversário a jogar por dentro",
      89: "Concentra o jogo pelas pontas",
      90: "Usa pressão intensa",
      91: "Usa contrapressão",
      92: "Contratar muitos jovens para lucrar com eles",
      93: "Contratar jogadores sub-22 para o time principal",
      94: "Influenciado pela torcida",
      95: "Tenta impedir cruzamentos",
      96: "Delega a um treinador de bolas paradas",
      97: "Usar pontas de pé invertido",
      98: "Usar cláusulas de recompra",
      99: "Contratar jogadores versáteis",
      100: "Ter líderes experientes no elenco",
    } as Readonly<Record<number, string>>,

    stars: "Estrelas de treinador",
    starsNote:
      "Como na página de tarefas dos treinadores no jogo, para um só tipo. Vários ao mesmo tempo custam estrelas.",
    starsOf: (stars: string) => `${stars} de 5 estrelas`,
    training: {
      attacking_tactical: "Ataque - Tática",
      attacking_technical: "Ataque - Técnica",
      defending_tactical: "Defesa - Tática",
      defending_technical: "Defesa - Técnica",
      possession_tactical: "Posse de Bola - Tática",
      possession_technical: "Posse de Bola - Técnica",
      goalkeeping: "Goleiros",
      fitness: "Preparo Físico",
      set_pieces: "Bolas Paradas",
    },
    suits: "Melhores cargos",
    suitsNote: "Quanto os atributos dele combinam com cada cargo, de 0 a 100, com os pesos do jogo.",

    nations: "Países que conhece",
    womenOf: (nation: string) => `${nation} (feminino)`,
    knowledgeOf: (nation: string) => `Conhecimento: ${nation}`,
    addNation: "Adicionar um país…",
    newKnowledge: "O conhecimento do novo país",
  },

  backroom: {
    button: "Melhor equipe",
    buttonTitle: "Encontre os melhores treinadores, fisioterapeutas, olheiros e outros para um limite salarial",
    title: "Melhor equipe técnica",
    wages: "Limite salarial",
    now: (wages: string, room: string | null) =>
      room === null ? `${wages} agora` : `${wages} agora, ${room} livres no orçamento salarial`,
    invalid: "Digite um valor inteiro.",
    employed: "Também de outros clubes",
    employedTitle: "Eles vêm com os contratos que têm, e os clubes deles não recebem nada",
    places: (count: number) => `Vagas (${format(count)})`,
    placesOf: (job: string) => `Quantos: ${job}`,
    finding: "Procurando a melhor equipe técnica…",
    columns: { place: "Vaga", now: "Agora", suggested: "Sugestão" },
    ratingNote: "Os treinadores pelas estrelas; os outros pelos pesos do jogo para o cargo, de 0 a 100.",
    nobody: "Ninguém",
    leaves: "Sai",
    change: (name: string) => `Fazer a mudança: ${name}`,
    release: (name: string) => `Dispensar: ${name}`,
    another: "Outro",
    anotherTitle: (name: string) => `Sugerir alguém que não seja ${name}`,
    staying: (count: number) => (count === 1 ? "1 fica" : `${format(count)} ficam`),
    noClub: "Sem clube",
    summary: (joins: number, leaves: number, wages: string) =>
      `Chegadas: ${format(joins)}, saídas: ${format(leaves)} · ${wages}`,
    noChanges: "Esta é a melhor equipe técnica que os salários permitem.",
    hint: "Quem é substituído é dispensado na hora. Quem está sem clube assina até o fim da próxima temporada.",
    apply: "Fazer as mudanças",
    applying: "Fazendo as mudanças…",
    done: (count: number) =>
      count === 1 ? "1 mudança na equipe técnica" : `${format(count)} mudanças na equipe técnica`,
    undoTitle: "Desfazer estas mudanças na equipe técnica",
  },

  season: {
    title: "Esta temporada",
    loading: "Lendo a temporada…",
    noMatches: "Nenhuma partida ainda.",
    none: "–",
    competition: "Competição",
    kinds: {
      league: "Liga",
      cup: "Copas nacionais",
      continental: "Continental",
      club: "Todas as competições",
      friendly: "Amistosos",
    },
    stats: {
      rating: "Nota média",
      appearances: "Partidas",
      minutes: "Minutos",
      goals: "Gols",
      assists: "Assistências",
      xg: "Gols esperados",
      xa: "Assistências esperadas",
      playerOfTheMatch: "Melhor em campo",
      yellowCards: "Cartões amarelos",
      redCards: "Cartões vermelhos",
      finishing: "Gols acima do esperado",
      shots: "Finalizações",
      shotAccuracy: "Finalizações no alvo",
      keyPasses: "Passes decisivos",
      chances: "Chances criadas",
      dribbles: "Dribles",
      crosses: "Cruzamentos certos",
      crossSuccess: "Acerto nos cruzamentos",
      passSuccess: "Acerto no passe",
      passes: "Passes certos",
      progressivePasses: "Passes progressivos",
      possessionLost: "Posses perdidas",
      tacklesWon: "Desarmes certos",
      tackleSuccess: "Acerto nos desarmes",
      interceptions: "Interceptações",
      possessionWon: "Posses recuperadas",
      headersWon: "Cabeceios ganhos",
      headerSuccess: "Acerto nos cabeceios",
      clearances: "Cortes",
      blocks: "Finalizações bloqueadas",
      fouls: "Faltas",
      cleanSheets: "Jogos sem sofrer gols",
      conceded: "Gols sofridos",
      saveSuccess: "Percentual de defesas",
      saves: "Defesas",
      goalsPrevented: "Gols evitados",
    },
    short: {
      appearances: "Jogos",
      minutes: "Min.",
      goals: "Gols",
      assists: "Assist.",
      conceded: "Sofridos",
      cleanSheets: "Sem sofrer",
      xg: "xG",
      xa: "xA",
      playerOfTheMatch: "MeC",
      cards: "Cart.",
      rating: "Nota",
    },
    appearancesTitle: "Partidas, saindo do banco entre parênteses",
    cardsTitle: "Cartões amarelos / vermelhos",
    cards: (yellow, red) => `${format(yellow)} amarelos, ${format(red)} vermelhos`,
    penalties: (scored, taken) => `${format(scored)} de ${format(taken)} pênaltis convertidos`,
    groups: {
      goalkeeper: "Goleiros",
      centreBack: "Zagueiros",
      fullBack: "Laterais",
      midfielder: "Meio-campistas",
      attackingMidfielder: "Meias ofensivos",
      striker: "Atacantes",
    },
    peers: (group, minutes, count) => `${group}, ${minutes}+ minutos: ${format(count)}`,
    tooLittle: (minutes) => `Ele é comparado depois de jogar ${minutes} minutos.`,
    tooFew: "Há poucos outros na posição dele para comparar.",
    partly: "Nesta liga o jogo só registra as estatísticas principais.",
    statistic: "Estatística",
    his: "Jogador",
    average: "Liga",
    averageIs: (value) => `média da liga ${value}`,
    place: "Melhor que",
    placeTitle: "Quantos em cada cem dos outros ele supera",
    betterThan: (share) => `melhor que ${share}`,
    radarMiddle: "O meio da liga",
    places: {
      performance: "Desempenho",
      price: "Valor",
      wage: "Salário",
    },
    placesTitle: {
      performance: (share) => `Joga melhor que ${share} deles`,
      price: (share) => `Vale mais que ${share} deles`,
      wage: (share) => `Ganha mais que ${share} deles`,
    },
    how: {
      label: "Como isso é calculado?",
      note: "Uma estimativa: 40% a nota, 60% as estatísticas-chave da posição, diante dos mesmos jogadores.",
    },
    lists: {
      totals: "Esta temporada",
      attack: "Esta temporada: ataque",
      passing: "Esta temporada: passe",
      defence: "Esta temporada: defesa",
      goalkeeping: "Esta temporada: goleiro",
    },
    filter: {
      heading: "Esta temporada",
      attribute: "Estatística",
      pick: "Escolha uma estatística",
      add: "Adicionar estatística",
    },
  },

  profileTabs: {
    tabs: {
      overview: "Visão geral",
      attributes: "Atributos",
      tactics: "Tática",
      season: "Estatísticas",
      contract: "Contrato",
      health: "Saúde",
      personal: "Pessoal",
      progress: "Evolução",
      history: "Histórico",
    },
    staffTabsLabel: "Seções do perfil do funcionário",
    hasChanges: "tem alterações",
    fullWindow: "Janela inteira",
    besideList: "Ao lado da lista",
    none: "Nenhuma",
    frozen: "Congelado",
    frozenParts: { attributes: "Atributos", fitness: "Energia e ritmo de jogo", positions: "Posições" },
    noHistory: "Nada foi alterado aqui com o editor ainda",
    roleMarks: {
      roleIn: (phase: string) => `Função · ${phase}`,
      none: "Nenhuma função",
      others: (phase: string) => `Outras funções · ${phase}`,
      key: "Chave",
      preferable: "Preferível",
    },
    roleFit: {
      title: "Encaixe na função",
      showAll: (n: number) => `Mostrar tudo (${format(n)})`,
      showFewer: "Mostrar menos",
      lowestNote: "Subir os atributos principais mais baixos é o que mais sobe o encaixe.",
    },
  },

  openProfiles: {
    label: "Perfis abertos",
    notApplied: "alterações não aplicadas",
    close: "Fechar aba",
    pin: "Fixar aba",
    unpin: "Desafixar aba",
    menu: "Ações da aba",
    closeOne: "Fechar",
    closeOthers: "Fechar as outras",
    back: "Voltar",
    forward: "Avançar",
    noBack: "Nenhum perfil anterior",
    noForward: "Nenhum perfil seguinte",
    pair: "Dois perfis lado a lado",
    single: "Um perfil",
    openInTab: "Abrir em nova aba",
    reopen: "Reabrir o perfil fechado",
  },

  errors,
};

