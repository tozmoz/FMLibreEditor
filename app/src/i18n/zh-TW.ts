// The Traditional Chinese text of the UI, for readers in Taiwan and Hong Kong. The shape, and what each string is
// for, are those of `en.ts`.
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
  SquadSort,
  StaffSort,
  Storefront,
} from "../types";
import type { OperationKind } from "../massDraft";
import type { Strings } from "./en";
import { fieldName } from "./fieldNames";
import { reasonText } from "./reasons";
import { REASONS_ZH_TW } from "./reasons/zh-TW";

const numbers = new Intl.NumberFormat("zh-TW");
const percents = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 1 });

/** A count or an amount with the thousands separators of the language: "12,345". */
const format = (value: number) => numbers.format(value);

/** "No changes", "1 change", "3 changes", "12,345 changes". */
const changeCount = (count: number) =>
  count === 0 ? "沒有變更" : `${format(count)} 項變更`;

/** "1 player", "12 players". */
const playerCount = (count: number) => `${format(count)} 名球員`;

/** "1 value left alone", "12 values left alone". */
const valuesLeftAlone = (count: number) =>
  `${format(count)} 個值保持不變`;

/** "237 players", "1 player", "237 staff", "1 member of staff", "12 clubs", "1 club". */
const entityCount: Record<Entity, (count: number) => string> = {
  player: (count) => `${format(count)} 名球員`,
  staff: (count) => `${format(count)} 名職員`,
  club: (count) => `${format(count)} 家球會`,
};

/** What each list holds, in the plural. */
const entityNouns: Record<Entity, string> = { player: "球員", staff: "職員", club: "球會" };

/**
 * Squad statuses, by the codes contracts hold them as; named as the English names them, in the words of this file. 15 to 18,
 * 20 and 21 are goalkeepers' (21 is the game's "Emergency Backup" too).
 */
const SQUAD_STATUSES: Partial<Record<number, string>> = {
  1: "明星球員",
  2: "重要球員",
  3: "固定正選",
  4: "陣中球員",
  5: "奇兵替補",
  7: "邊緣球員",
  9: "緊急後備",
  10: "突破新秀",
  11: "未來之星",
  13: "年輕球員",
  14: "B 隊固定球員",
  15: "首選門將",
  16: "盃賽門將",
  17: "國內盃賽門將",
  18: "洲際盃賽門將",
  20: "後備",
  21: "緊急後備",
  22: "戰力外",
};

/** The kinds of contract, by the codes contracts hold them as; 8, 10 and 11 are the MLS's, and the game
 * shows 8 and 11 under one name. */
const CONTRACT_TYPES: Partial<Record<number, string>> = {
  0: "兼職合約",
  1: "全職合約",
  2: "業餘合約",
  3: "青年合約",
  4: "無合約（按場計酬）",
  8: "資深球員合約",
  10: "資深球員最低薪資合約",
  11: "資深球員合約",
};

/**
 * Sentences for the failures of the Rust commands, by code (see `describeError` in format.ts). Each gets the values
 * the failure names, its amounts and dates already written out; fields come as keys, which `fieldName` names. A code
 * a dictionary leaves out shows the English message the command sent.
 */
export type ErrorTexts = Partial<Record<string, (params: Readonly<Record<string, string>>) => string>>;

/** The name of the field a failure names. */
const field = (key: string | undefined) => fieldName(zhTW, key ?? "");

/** A day the commands name as "20280131", written out in the language's own way. */
const dayText = (value: string | undefined) => {
  const [y, m, d] = [Number(value?.slice(0, 4)), Number(value?.slice(4, 6)), Number(value?.slice(6, 8))];
  return new Date(y, m - 1, d).toLocaleDateString("zh-TW", { day: "numeric", month: "long", year: "numeric" });
};

/** What a check is about, from the key a failure gives, with a capital: "Contracts". */
const checkName = (key: string | undefined) => {
  const name = (zhTW.checks as Partial<Record<string, string>>)[key ?? ""] ?? key ?? "";
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/** The name of a job code a failure gives, as `jobs` below has it. */
const jobName = (code: string | undefined) =>
  (zhTW.jobs as Partial<Record<number, string>>)[Number(code)] ?? code ?? "";

/** The noun of the kind of record a failure names, or "記錄" when it names none. */
const recordNoun = (entity: string | undefined) =>
  entity === "player" || entity === "staff" || entity === "club" ? entityNouns[entity] : "記錄";

/** The reasons the Rust side gives for a field that cannot be changed some way. */
const UNSUPPORTED: Partial<Record<string, string>> = {
  "a date can only be set or moved by years": "日期只能直接設定或按年數調整",
  "only a date can be moved by years": "只有日期可以按年數調整",
  "it is changed one person at a time": "只能逐個人修改",
  "the new value is not one of the game's own records of that kind": "新值不是遊戲中該類型的現有記錄",
  "the in-game date is not known": "無法得知遊戲內日期",
  "the player's age is not known": "無法得知球員的年齡",
  "the template has no value for his age": "範本沒有適用於他這個年齡的值",
};

/** What to do once the game's data moved under the editor. */
const reload = "請按下「重新讀取資料」後重試";

/** The lists of a club's staff, as `staff.noRoom` names them. */
const STAFF_DEPARTMENTS: Partial<Record<string, string>> = {
  medical: "醫療組",
  coaching: "教練組",
  scouting: "球探組",
};

/** The sentence for each failure, by its code. */
const errors: ErrorTexts = {
  "subs.notInLayout": () => "無法讀取換人規則。",
  "subs.notOffered": () => "無法選擇此換人規則。",
  "subs.noSettings": () => "該賽事沒有已開始且設有換人規則的階段。",
  "team.nobodyInjured": () => "這支球隊沒有受傷球員。",
  "development.targetDate": () => "請選擇遊戲日期之後的日期。",
  "development.targetLow": (p) =>
    p.ability ? `他目前的能力已有 ${p.ability}：請選更高的值。` : "他目前的能力已經達到這個值。",
  "development.targetHigh": (p) =>
    p.potential ? `超過了他的潛力（${p.potential}）。` : "超過了他的潛力。",
  "development.targetFast": () => "這需要每月成長超過 +20：請選更晚的日期或更低的目標。",
  "team.noCohesion": () => "編輯器無法讀取這支球隊的凝聚力：尚未在此遊戲版本上驗證過，或隊中沒有球員有這家球會的凝聚力記錄。",
  "boost.noDate": () =>
    "編輯器無法讀取遊戲日期，因此無法判斷比賽日何時結束。",
  "boost.noMatch": (p) =>
    p.next
      ? `該球隊今天沒有比賽：強化只能用於比賽日。下一場比賽在 ${dayText(p.next)}。`
      : "該球隊今天沒有比賽：強化只能用於比賽日。",
  "boost.noFixtures": () =>
    "編輯器無法讀取此遊戲版本的比賽，因此無法判斷比賽日。",
  "template.name": () => "請為範本命名。",
  "template.empty": () => "所選變更中沒有可存入範本的值。",
  "template.mixed": () => "一個範本只能存放同一類項目的值。請只選球員、只選職員或只選球會的變更。",
  "template.full": () => "沒有空間存放更多範本。請先刪除一個。",
  "template.files": (p) => `無法讀取或儲存範本：${p.reason}`,
  "template.taken": (p) => `已有名為「${p.name}」的範本。`,
  "template.notOne": () => "這不是 FMLibreEditor 的範本。",
  "template.unknownPart": (p) => `此版本不認識範本中的「${p.part}」。它可能來自更新的版本。`,
  "template.step": (p) => `無法讀取範本的第 ${p.number} 項變更。`,
  "template.condition": (p) =>
    `${p.field === "age" ? "年齡" : field(p.field)}的條件需要最小值或最大值，且最小值在前。`,
  "template.tooLong": (p) => `一個範本最多包含 ${p.steps} 項變更和 ${p.conditions} 個條件。`,
  "template.none": (p) => `沒有名為「${p.name}」的範本。`,
  "package.files": (p) => `無法讀取或儲存變更包：${p.reason}`,
  "package.full": () => "沒有空間存放更多變更包。請先刪除一個。",
  "package.taken": (p) => `已有名為「${p.name}」的變更包。`,
  "package.name": () => "請為變更包命名。",
  "package.none": (p) => `沒有名為「${p.name}」的變更包。`,
  "package.outOfDate": () => "此預覽已過期。請重新開啟變更包。",
  "package.nothing": () => "這些變更都無法放入變更包：變更包只存放數值和陣容規則。",
  "package.notOne": () => "這不是 FMLibreEditor 的變更包。",
  "package.unknownPart": (p) => `此版本不認識變更包中的「${p.part}」。它可能來自更新的版本。`,
  "package.part": (p) => `無法讀取變更包的第 ${p.number} 部分。`,
  "package.empty": () => "變更包是空的。",
  "package.noPlace": () => "請選擇情境的適用對象。",
  "package.amount": (p) => `請輸入 ${p.min} 到 ${p.max} 之間的數字。`,
  "package.tooLong": (p) => `一個變更包最多包含 ${p.parts} 個部分，以及 ${p.named} 個指名的人員和球會。`,
  "package.tooMany": (p) => `變更包的第 ${p.number} 部分一次涉及 ${p.count} 個對象，最多為 ${p.limit} 個。`,
  "rule.unavailable": () => "編輯器無法在此版本的遊戲中更改陣容規則。",
  "automation.noName": () => "請為自動化命名。",
  "automation.noSteps": () => "請選擇要為球隊做什麼。",
  "automation.past": () => "那一天在遊戲中已經過去了。",
  "automation.number": (p) => `請選擇 ${p.min} 到 ${p.max} 之間的數字。`,
  "automation.full": (p) => `一個生涯最多有 ${p.limit} 個自動化。請先刪除一個。`,
  "automation.none": () => "此自動化已不存在。",
  "automation.noClub": () => "此存檔中由你操控的領隊都沒有執教球會。",
  "automation.tooMany": (p) => `一次會涉及 ${p.count} 個對象，最多為 ${p.limit} 個。`,
  "automation.files": (p) => `無法儲存自動化：${p.reason}`,
  "automation.noCareer": () => "自動化按生涯保存，而此存檔中沒有由你操控的領隊。",
  "automation.noDate": () => "編輯器無法讀取遊戲日期。",
  "guard.closed": () => "你的擬真生涯不允許這類變更。",
  "guard.hidden": () => "你的擬真生涯隱藏了這個數值，因此無法更改。",
  "realistic.noForecast": () => "你的擬真生涯隱藏了預測所依據的內容。",
  "realistic.unknown": () => "你的球探對這名球員還不夠了解。",
  "realistic.files": (p) => `無法儲存規則：${p.reason}`,
  "career.none": () => "此存檔中沒有由你操控的領隊。",
  "recipe.outOfDate": () => "此預覽已過期。請重新開啟。",
  "freezer.limits": (p) =>
    `上下限須由小到大，且在 ${p.min} 到 ${p.max} 之間。`,
  "freezer.until": () => `那一天已經過去了。`,
  "freezer.within": (p) => `${field(p.field)}受凍結範圍限制，保持不變。`,
  "freezer.held": (p) => `${field(p.field)}受凍結範圍限制。請先取消限制，再復原此變更。`,
  "team.noTactics": () => "編輯器無法讀取這支球隊對戰術的熟悉程度：尚未在此遊戲版本上驗證過，或這支球隊用的不是你能選擇的戰術。",
  "edit.unknownField": (p) => `此處沒有可編輯的欄位「${p.field}」。`,
  "edit.outOfRange": (p) => `${p.value} 不是有效的${field(p.field)}；可用範圍為 ${p.min}–${p.max}。`,
  "edit.notADate": (p) => `${p.value} 不是有效的${field(p.field)}日期。`,
  "edit.notAChoice": (p) => `${p.value} 不是${field(p.field)}可用的選項。`,
  "edit.goalkeepersOnly": () => "該陣中地位僅適用於門將。",
  "edit.outfieldOnly": () => "該陣中地位不適用於門將。",
  "edit.taken": (p) => `球衣號碼 ${p.value} 已被佔用：${p.name ?? `UID 為 ${p.uid} 的球員`} 正在使用。`,
  "edit.unsupported": (p) => `無法以這種方式修改${field(p.field)}：${UNSUPPORTED[p.reason ?? ""] ?? p.reason}。`,
  "edit.moved": (p) => `該${recordNoun(p.entity)}在遊戲記憶體中的位置已改變；${reload}。`,
  "edit.noRecord": (p) => `無法在此修改${field(p.field)}：記錄缺失或未通過檢查。`,
  "edit.unset": (p) => `遊戲中尚未設定${field(p.field)}，因此未作變更。`,
  "edit.implausible": (p) => `${field(p.field)}讀到的值是 ${p.value}，超出它可能的範圍；為安全起見，未作變更。`,
  "edit.notApplied": (p) => `${field(p.field)}：寫入值為 ${p.wrote}，但讀回值為 ${p.read}。`,
  "edit.conflict": (p) => `${field(p.field)}目前為 ${p.found}，預期為 ${p.expected}；遊戲已在此期間修改了它。`,
  "loan.end": (p) => `租借必須在球員加入之後結束，且不晚於其合約到期日：${dayText(p.earliest)} 至 ${dayText(p.latest)}。`,
  "arrange.day": (p) =>
    p.latest === "0"
      ? `轉會日期最早為 ${dayText(p.earliest)}。`
      : `轉會日期必須在 ${dayText(p.earliest)} 至 ${dayText(p.latest)} 之間：今天之後，且他與原球會的合約仍有效。`,
  "arrange.leftClub": () => "他已經離開談妥這筆轉會的球會。",
  "arrange.dayOver": (p) => `原定日期 ${dayText(p.day)}已過：請重新安排這筆轉會。`,
  "move.noValue": () => "遊戲沒有給出他的身價，無法按比例計算：請改為每人相同的轉會費。",
  "arrange.notPending": () => "這筆轉會已不在等待：遊戲已經辦理，或已被取消。",
  "arrange.clauseLayout": () => "此遊戲版本不支援分期付款、獎金、回購價格和薪資分攤。",
  "arrange.buyBackDays": (p) => `回購價格最早從 ${dayText(p.earliest)} 開始生效，並在之後的某一天結束。`,
  "arrange.competition": (p) => `遊戲中沒有 UID 為 ${p.uid} 的賽事。`,
  "move.tooMany": (p) => `一次最多可轉會 ${p.most} 名球員。`,
  "registration.tooMany": (p) => `一次最多可註冊 ${p.most} 名球員。`,
  "registration.notHere": () => "該球員已不在這家球會效力。",
  "window.days": (p) => `轉會窗必須在 ${dayText(p.first)} 至 ${dayText(p.last)} 之間開啟和關閉。`,
  "window.fixed": () => "這個轉會窗由遊戲自行決定，無法更改。",
  "relation.bond": () => "強度請填 1 到 100；若是他喜歡的對象，還要選一個原因。",
  "relation.gone": () => `他已不再有這段關係；${reload}。`,
  "language.unknown": () => "遊戲中沒有這種語言。",
  "tendency.unknown": () => "遊戲中沒有這種傾向，或不能達到這個強度。",
  "knowledge.unknown": () => "沒有人能了解這個國家/地區，或不能了解到這種程度。",
  "language.native": () => "這是他的母語，流利程度無法更改。",
  "person.layout": () => "編輯器無法在此版本的遊戲中讀取該人物的這部分資料。",
  "promise.gone": () => `遊戲中已沒有這項承諾；${reload}。`,
  "promise.held": () => "遊戲還在編輯器不知道的地方保存著這項承諾，因此未作變更。",
  "promise.day": (p) => `承諾的截止日須在 ${dayText(p.earliest)} 至 ${dayText(p.latest)} 之間。`,
  "club.recordGone": () => `球會已沒有這一項；${reload}。`,
  "club.recordSame": () => "球會已經有這一項。",
  "club.recordTerms": () => "其中有金額、日期或數字是遊戲在此處不接受的。",
  "loan.noModel": () => "遊戲目前沒有它自己辦理且仍在進行中的租借可供參照。請在遊戲中過一天後再試。",
  "move.sellOn": () => "請輸入 1 到 50 之間的百分比。",
  "move.sellOnLayout": () => "此遊戲版本不支援轉售分成。",
  "move.profitShare": () => "請輸入 1% 到 50% 之間的利潤分成。",
  "move.profitShareLayout": () => "此遊戲版本不支援轉售利潤分成。",
  "move.bothShares": () => "遊戲只會支付一種轉售分成：請填寫轉會費分成或利潤分成，不要兩者都填。",
  "move.outOfRange": (p) => `${p.value} 不是有效的${field(p.field)}；可用範圍為 ${p.min}–${p.max}。`,
  "export.failed": (p) => `無法寫入檔案：${p.reason}`,
  "export.notAllowed": (p) =>
    `FMLibreEditor 無法寫入 ${p.folder}。如果 macOS 曾詢問是否允許使用「文件」資料夾，請在「系統設定 › 隱私權與安全性 › 檔案與資料夾」中允許，然後重新匯出。`,
  "export.openFailed": (p) => `無法開啟檔案：${p.reason}`,
  "guard.unknownBuild": () =>
    "FMLibreEditor 尚未針對此遊戲版本驗證過，因此不會寫入遊戲。點擊頂部提示中的「仍要編輯」即可開啟編輯。",
  "guard.failed": (p) =>
    `此遊戲版本的${checkName(p.check)}檢查未通過，因此 FMLibreEditor 不會變更這些資料。`,
  "guard.saveChanged": () =>
    "自 FMLibreEditor 讀取遊戲以來，遊戲已載入存檔或返回了主選單，因此在你按下「重新讀取資料」之前不會進行任何修改。",
  "memory.noBridge": () =>
    "macOS 不允許 FMLibreEditor 存取遊戲：遊戲啟動時未載入 FMLibreEditor bridge。請先設定 bridge，然後從 Steam 重新啟動遊戲。",
  "staff.directorTaken": (p) =>
    `${p.name ?? "其他職員"}已擔任該球會的足球總監。請為這名職員安排其他職位，或先把${p.name ?? "該職員"}調走。`,
  "staff.team": () => "請選擇該球會旗下的球隊。",
  "staff.teamJob": () => "此職位僅限一線隊。",
  "staff.managerTaken": (p) =>
    `${p.name ?? "其他職員"}已擔任該球隊的領隊。請為這名職員安排其他職位，或先把${p.name ?? "該職員"}調走。`,
  "staff.yourClub": () =>
    "你正在執教這家球會。請為這名職員安排那裡的其他職位：FMLibreEditor 絕不會取代你。",
  "staff.noJob": () => "請選擇該職員在球會擔任的職位。",
  "staff.noModel": (p) =>
    p.staff === "0"
      ? "該球會沒有職員：對於此存檔中未開放的聯賽，遊戲不會保存其球會的職員。"
      : "該球會沒有職員持有自己的全職合約，無法據此擬定新合約。",
  "scout.noClub": () => "你在此存檔中沒有執教球會，因此沒有可以為其物色球員的球會。",
  "scout.noTactic": (p) => `無法從遊戲中讀取 ${p.club} 的戰術。`,
  "scout.notPlaced": () => "該球員沒有被安排在戰術陣型中的任何位置。",
  "scouting.noTactic": () => "遊戲中沒有該球隊的戰術。",
  "season.unavailable": () => "無法在此版本的遊戲中讀取球員的數據。",
  "scout.ownPlayer": (p) => `${p.name} 已在你的球會。`,
  "watch.noList": () => "該觀察名單已不存在。",
  "watch.noName": () => "請為名單命名。",
  "watch.full": () => "名單數量或名單內的球員數量已達到應用程式的上限。",
  "watch.files": (p) => `無法儲存觀察名單：${p.reason}`,
  "scout.unknownRole": (p) => `編輯器不認識「${p.role}」這個角色。`,
  "setup.steamRunning": () =>
    "Steam 正在執行，因此未更改 FM27 的啟動選項；bridge 已安裝。請關閉 Steam 後重試，或自行在 Steam 中填寫啟動選項。",
  "setup.io": (p) => `${p.path}：${p.error}`,
  "setup.noLibrary": (p) => `應用程式中缺少一個 bridge 檔案：${p.path}`,
  "setup.noSteamAccount": () => "在這台 Mac 上找不到 Steam 帳戶；請開啟 Steam 並至少登入一次。",
  "setup.unknownConfig": (p) => `${p.path} 的格式不是 FMLibreEditor 認識的，因此未作變更。`,

  // The app and its change log
  "app.alreadyUndone": () => "此變更已復原。",
  "app.historyOnly": () => "此變更是在應用程式上次連線之前進行的，復原它需要當時的遊戲記憶體：請手動改回。",
  "app.history": (p) => `無法清除歷史記錄：${p.reason}`,
  "app.dataChanged": () => `遊戲中的這些資料已發生變化；${reload}。`,
  "app.internal": () => "應用程式發生意外錯誤。",
  "app.noChange": (p) => `變更 ${p.id} 不存在。`,
  "app.notConnected": () => "尚未連線到遊戲。",
  "app.notFound": (p) => `清單中沒有 ID 為 ${p.uid} 的${recordNoun(p.entity)}；${reload}。`,

  // Connecting to the game, and its memory
  "session.notRunning": () => "Football Manager 27 未在執行。請啟動遊戲、載入存檔後重試。",
  "session.noSuchProcess": (p) => `沒有 PID 為 ${p.pid} 的 ${p.exe ?? "fm.exe"}。`,
  "session.severalRunning": (p) => `有 ${p.count} 個 ${p.exe ?? "fm.exe"} 正在執行（${p.pids}）；請選擇其中一個。`,
  "session.pluginNotLoaded": () => "遊戲資料尚未載入；請等到主選單出現後重試。",
  "session.unsupportedEdition": (p) => `尚不支援 FM${p.edition}。`,
  "session.unknownEdition": () => "無法判斷這是哪一版 Football Manager。",
  "session.playersNotFound": () => "找不到球員清單；請載入存檔（只停在主選單並不足夠）後重試。",
  "memory.win32": (p) => `Windows 拒絕了一項操作（${p.operation}，錯誤 ${p.code}）。`,
  "memory.mach": (p) => `macOS 拒絕了一項操作（${p.operation}，錯誤 ${p.code}）。`,
  "memory.posix": (p) => `macOS 拒絕了一項操作（${p.operation}，errno ${p.code}）。`,
  "memory.bridge": (p) => `遊戲中的 FMLibreEditor bridge 未能交出記憶體存取權限（${p.reason}）。`,
  "memory.read": (p) => `無法讀取遊戲記憶體（系統錯誤 ${p.code}）。`,
  "memory.write": (p) => `無法寫入遊戲記憶體（系統錯誤 ${p.code}）。`,
  "memory.readOnly": () => "遊戲以唯讀方式開啟；Windows 不允許寫入。",
  "memory.notWritable": () => "該位址不在遊戲可寫入的資料記憶體中，因此未寫入。",
  "memory.invalidPe": () => "無法讀取遊戲模組。",
  "memory.invalidMachO": () => "無法讀取遊戲模組。",

  // Transfers, loans and signings
  "move.changed": () => `遊戲在此期間修改了這部分記憶體；${reload}。`,
  "move.moved": () => `該球員在遊戲記憶體中的位置已改變；${reload}。`,
  "move.freeAgent": () => "該球員是自由球員：沒有可離開的球會，也無法用於交換。",
  "move.humanClub": () =>
    "該球員效力於由玩家執教的球會。在此遊戲版本中，編輯器尚找不到該球會的陣容安排，因此只能在遊戲內讓他離隊。",
  "move.menAndWomen": () => "兩家球會一家是男足，一家是女足。",
  "move.noRoom": (p) => `該球會的陣容名單已滿（目前 ${p.players} 人），且編輯器在此系統上無法擴充。`,
  "move.notAClub": () => "這家球會沒有可讓球員加入的一線隊。",
  "move.notApplied": () => "記憶體已寫入，但讀回的內容與寫入的不一致。",
  "move.notListed": () => "陣容名單中沒有在應有的位置找到該球員。",
  "move.bTeam": () =>
    "該球員效力於球會的 B 隊，遊戲把 B 隊當作獨立的球會。請把轉會安排在次日：遊戲會自行完成。",
  "move.notOnLoan": () => "該球員未被租借。",
  "move.onLoan": () => "該球員正在租借中：請先在其資料頁的「租借」部分召回，或將租借轉為永久轉會。",
  "move.playerCoach": () => "球員兼教練無法轉會：他們同時也是職員。",
  "move.sameClub": () => "該球員已在這家球會。",
  "move.unusualContract": () => "該球員的合約不是普通的球員合約。",
  "sign.noDate": () => "編輯器無法讀取遊戲內日期，而新合約需要從該日期開始。",
  "arrange.unknown": () => "編輯器在這個版本的遊戲中找不到遊戲存放轉會的位置。",
  "arrange.underWay": () => "他已有談妥的轉會，或有尚未答覆的報價。談妥的轉會可在「未來的轉會」中取消。",
  "arrange.noMemory": () => "編輯器無法為此在遊戲中申請記憶體：系統不允許它代為執行遊戲自己的函式。",
  "arrange.made": () => "遊戲已經辦理了這筆轉會，或變更了安排時寫入的內容：無法復原。",
  "sign.noModel": () => "該球會一線隊中沒有持普通合約的球員，無法據此擬定新合約。",
  "sign.noPool": () => "在此遊戲版本中，編輯器找不到遊戲存放合約的位置，因此無法為自由球員簽約。",
  "sign.poolFull": () =>
    "在遊戲自行建立新合約（隨日期推進會建立）之前，沒有空位容納新合約：請在遊戲中推進一天後重試。",

  // A player's records
  "ban.notBanned": () => "該球員沒有可解除的禁賽。",
  "recurring.none": () => "該球員沒有可移除的復發性傷病。",
  "heal.notInjured": () => "該球員沒有需要治癒的傷病。",
  "captain.notInTeam": () => "該球員不在這支球隊中效力；隊長只能由本隊球員擔任。",
  "captain.unchanged": () => "該球員已擔任此職務。",
  "clause.missing": () => `合約中已沒有此條款；${reload}。`,
  "clause.noContract": () => "該球員沒有合約。",
  "clause.noRoom": () => "合約的條款清單已滿，編輯器無法擴充；請改為修改其中一項條款。",
  "clause.notInClause": (p) => `此條款沒有可修改的${p.field === "clause.amount" ? "金額" : "條件"}。`,
  "clause.same": () => "合約中已有此項。",
  "relation.missing": () => `球員的清單中已沒有該國籍或培養經歷；${reload}。`,
  "relation.noRoom": () => "球員的清單已滿，編輯器無法擴充；請改為修改其中一項。",
  "relation.rule": (p) => `本土培養規則 ${p.rule} 不在編輯器可寫入的規則之列。`,
  "relation.same": () => "該球員已有此項。",
  "relation.target": () => "這不是此項所接受類型的遊戲內國家/地區或球會。",
  "retirement.none": () => "遊戲沒有安排這名球員退役，他本就打算繼續踢球。",
  "retirement.unknown": () => "在此遊戲版本中，編輯器找不到已計劃的退役資訊。",

  // Clubs, squads and staff
  "squad.noTeam": () => `該球會沒有這支球隊，或其未通過檢查；${reload}。`,
  "names.unknown": () => "編輯器無法在此版本的遊戲中找到人名的存放位置，因此無法修改。",
  "names.noRoom": (p) =>
    `遊戲目前沒有空位再容納新的${({ first: "名", last: "姓", common: "慣用名" } as Record<string, string>)[p.table] ?? "名字"}。` +
    "隨著新球員和職員加入，遊戲會自行騰出空位；也可以儲存遊戲，重新載入存檔後再試。",
  "names.same": () => "這就是現在的名字。",
  "names.bad": (p) =>
    `名和姓不能為空，任何名字都不能以空格開頭或結尾、不能包含控制字元，也不能超過 ${p.max} 位元組。`,
  "stadium.none": () => "無法讀取該球會一線隊的主場。",
  "stadium.badName": () => "球場名稱不能為空，不能以空格開頭或結尾，也不能包含控制字元。",
  "stadium.nameLength": (p) =>
    `為放入遊戲存放它的位置，此球場的新名稱須佔 ${p.min} 到 ${p.max} 位元組；目前名稱佔 ${p.bytes} 位元組。`,
  "stadium.shared": (p) => `遊戲中有 ${p.holders} 處共用此名稱，無法只為這座球場修改。`,
  "staff.job": (p) => `編輯器尚不能轉移擔任${jobName(p.job)}的職員，也不能分配該職位。`,
  "staff.noRoom": (p) =>
    `該球會的${STAFF_DEPARTMENTS[p.department ?? ""] ?? p.department}名單已滿（目前 ${p.staff} 人），且編輯器在此無法擴充。`,
  "staff.notListed": () => "球會的職員名單中沒有在應有的位置找到此人。",
  "staff.role": () =>
    "球會或其某支球隊直接指向這名職員（例如同時擔任足球總監的領隊，或親自執教球隊的主席）；只能由遊戲自行調動他。",
  "staff.unemployed": () => "這名職員沒有球會。",
  "staff.you": () => "這是你本人，即你所控制的領隊。",

  // Mass edits and exports
  "mass.noOperations": () => "請至少選擇一個要修改的欄位。",
  "mass.outOfDate": () => "此預覽已過期。請重新產生批次編輯的預覽。",
  "mass.tooMany": (p) => `共有 ${p.count} 個結果。批次編輯一次最多處理 ${p.limit} 個，請縮小搜尋或篩選範圍。`,
  "export.noFolder": () => "沒有可匯出到的資料夾。",
  "export.notExported": () => "這不是 FMLibreEditor 匯出的檔案。",
};

/**
 * The kinds of contract clauses and bonuses, by the codes contracts hold them as; named as the game's English contract
 * screen names them (6, which only the German one was seen in, after what it does). The game shows no 54, 58 or 63.
 */
const CLAUSE_NAMES_ZH: Partial<Record<number, string>> = {
  0: "最低轉會費解約金條款",
  1: "降級解約金條款",
  2: "未能升級解約金條款",
  3: "年度加薪",
  4: "升級後加薪",
  5: "降級後減薪",
  6: "職員職位解約金條款",
  8: "轉售分成比例",
  9: "轉售利潤分成比例",
  10: "賽季進球里程碑獎金",
  11: "合約最後一年聯賽出賽達到要求後延長一年",
  12: "比照隊內最高薪資條款",
  13: "聯賽出賽達到要求後的薪資",
  14: "升入頂級聯賽後加薪",
  15: "從頂級聯賽降級後減薪",
  16: "最低轉會費解約金條款（國外球會）",
  17: "最低轉會費解約金條款（國內更高級別聯賽球會）",
  18: "最低轉會費解約金條款（國內球會）",
  19: "國際賽出賽達到要求後的薪資",
  20: "贊助商承擔的薪資比例",
  21: "球員獲得的門票收入比例",
  22: "球會可選擇延長合約",
  23: "受聘領隊時免除球會補償金",
  25: "升級後合約最後一年聯賽出賽達到要求可延長一年",
  26: "成功保級後合約最後一年聯賽出賽達到要求可延長一年",
  27: "最低轉會費解約金條款（歐冠球會）",
  28: "MLS 保障合約條款",
  29: "升級後延長合約",
  30: "受傷解約條款",
  31: "最低轉會費解約金條款（參加洲際賽事的球會）",
  32: "出賽費",
  33: "進球獎金",
  34: "零失球獎金",
  37: "國際賽出賽獎金",
  38: "替補未上場費",
  39: "助攻獎金",
  40: "賽季助攻里程碑獎金",
  41: "賽季進球與助攻里程碑獎金",
  54: "遊戲中不顯示（54）",
  55: "生效中的降級解約金條款",
  56: "生效中的未能升級解約金條款",
  58: "遊戲中不顯示（58）",
  63: "遊戲中不顯示（63）",
};

/** Players' traits (preferred moves), by their bit in the game's mask; named as FMRTE names them. */
const TRAIT_NAMES_ZH: readonly (string | undefined)[] = [
  "帶球從左路推進",
  "帶球從右路推進",
  "帶球從中路推進",
  "進入對方禁區",
  "跑入空檔",
  "盡可能前插",
  "傳簡單短傳",
  "經常嘗試致命傳球",
  "遠射",
  "大力射門",
  "喜歡射角度",
  "射弧線球",
  "喜歡盤過門將",
  "喜歡嘗試反越位",
  "常用外腳背",
  "貼身盯人",
  "挑釁對手",
  "與裁判爭論",
  "背身拿球",
  "回撤接球",
  "撞牆配合",
  "喜歡吊射門將",
  "掌控比賽節奏",
  "嘗試倒鉤射門",
  "優先傳球而非射門",
  "不傳直塞球",
  "控球停頓",
  "人球分過",
  "盤球前先把球撥到右腳",
  "盤球前先把球撥到左腳",
  "拿球時間過長",
  "後上插入對方禁區",
  "嘗試擺脫逼搶",
  "始終留在後場",
  "避免使用逆足",
  "嘗試花式動作",
  "嘗試遠距離自由球",
  "經常倒地剷球",
  "避免倒地剷球",
  "內切",
  "緊貼邊線",
  "激勵球迷",
  "嘗試第一時間射門",
  "嘗試長傳",
  "喜歡腳下接球",
  "大力射自由球",
  "喜歡一再過人",
  "喜歡把球轉移到另一側邊路",
  "在巔峰時退役",
  "盡可能延長職業生涯",
  "能擲出平快長界外球",
  "經常帶球",
  "很少帶球",
  "嘗試提升逆足能力",
  "固定支點中鋒",
  "利用長界外球發動反擊",
  "避免遠射",
  "從左翼內切",
  "從右翼內切",
  "提前傳中",
  "從後場帶球推進",
  // Bits 61 and 62: the game shows no trait for them.
  undefined,
  undefined,
  "用腳控球"
];

export const zhTW: Strings = {
  attributes: {
    // Technical
    corners: "角球",
    crossing: "傳中",
    dribbling: "盤球",
    finishing: "射門",
    first_touch: "停球",
    free_kicks: "自由球",
    heading: "頭槌",
    long_shots: "遠射",
    long_throws: "遠擲界外球",
    marking: "盯人",
    passing: "傳球",
    penalty_taking: "十二碼",
    tackling: "剷球",
    technique: "技術",
    // Mental
    aggression: "侵略性",
    anticipation: "預判",
    bravery: "勇敢",
    composure: "冷靜",
    concentration: "專注",
    decisions: "決策",
    determination: "意志力",
    flair: "天賦",
    leadership: "領導力",
    off_the_ball: "無球跑動",
    positioning: "站位",
    teamwork: "團隊合作",
    vision: "視野",
    work_rate: "工作率",
    // Physical
    acceleration: "加速",
    agility: "敏捷",
    balance: "平衡",
    jumping_reach: "彈跳",
    natural_fitness: "先天體能",
    pace: "速度",
    stamina: "耐力",
    strength: "力量",
    // Goalkeeping (first touch and passing are shared with Technical)
    aerial_reach: "制空範圍",
    command_of_area: "禁區控制",
    communication: "溝通",
    eccentricity: "古怪行為",
    handling: "接球",
    kicking: "踢球",
    one_on_ones: "一對一",
    punching: "拳擊球（傾向）",
    reflexes: "反應",
    rushing_out: "出擊（傾向）",
    throwing: "手拋球",
    // Hidden
    consistency: "穩定性",
    dirtiness: "骯髒程度",
    important_matches: "大賽表現",
    injury_proneness: "受傷傾向",
    versatility: "適應多位置",
    // Feet
    left_foot: "左腳",
    right_foot: "右腳",
  },

  staffAttributes: {
    // Coaching
    attacking: "進攻",
    defending: "防守",
    fitness: "體能",
    goalkeeping: "守門",
    possession: "控球",
    set_pieces: "定位球",
    tactical: "戰術",
    technical: "技術",
    working_with_youngsters: "指導年輕球員",
    // Mental
    authority: "威信",
    determination: "意志力",
    motivating: "激勵",
    people_management: "人員管理",
    // Knowledge
    data_analysis: "資料分析",
    judging_ability: "評估球員能力",
    judging_potential: "評估球員潛力",
    judging_staff: "評估職員能力",
    negotiating: "談判",
    tactical_knowledge: "戰術知識",
    // Medical
    physiotherapy: "物理治療",
    sports_science: "運動科學",
  },

  personality: {
    adaptability: "適應性",
    ambition: "野心",
    loyalty: "忠誠",
    pressure: "抗壓性",
    professionalism: "職業精神",
    sportsmanship: "體育精神",
    temperament: "情緒控制",
    controversy: "爭議性",
  },

  personalityTypes: {
    modelCitizen: "模範公民",
    perfectionist: "完美主義者",
    temperamental: "喜怒無常",
    bornLeader: "天生領袖",
    charismaticLeader: "魅力型領袖",
    leader: "領袖",
    modelProfessional: "職業楷模",
    professional: "專業",
    slack: "懶散",
    casual: "隨性",
    driven: "自我驅策",
    mercenary: "唯利是圖",
    fickle: "反覆無常",
    veryAmbitious: "非常有野心",
    ambitious: "有野心",
    determined: "意志堅定",
    unambitious: "缺乏野心",
    unsporting: "缺乏體育精神",
    realist: "現實主義者",
    honest: "誠實",
    sporting: "有體育精神",
    easilyDiscouraged: "容易氣餒",
    lowDetermination: "意志薄弱",
    devoted: "全心奉獻",
    veryLoyal: "非常忠誠",
    loyal: "忠誠",
    spineless: "沒有骨氣",
    lowSelfBelief: "缺乏自信",
    ironWilled: "意志如鋼",
    resilient: "堅韌",
    lightHearted: "輕鬆開朗",
    spirited: "充滿鬥志",
    resolute: "堅決果敢",
    jovial: "樂天",
    fairlyDetermined: "相當有意志力",
    fairlyProfessional: "相當專業",
    fairlyAmbitious: "相當有野心",
    fairlyLoyal: "相當忠誠",
    fairlySporting: "相當有體育精神",
    balanced: "均衡",
  },

  /** The abbreviations of the positions: the same in every language. */
  positions: {
    gk: "GK",
    sw: "SW",
    dl: "DL",
    dc: "DC",
    dr: "DR",
    dm: "DM",
    ml: "ML",
    mc: "MC",
    mr: "MR",
    aml: "AML",
    amc: "AMC",
    amr: "AMR",
    st: "ST",
    wbl: "WBL",
    wbr: "WBR",
  },

  clubFacilities: {
    training: "訓練",
    youth_facilities: "青訓設施",
    youth_coaching: "青訓教練",
    youth_recruitment: "青訓招募",
    /** Only a club with finances has it. */
    corporate: "商務設施",
  },

  supporterTraits: {
    loyalty: "忠誠",
    passion: "熱情",
    patience: "耐心",
    affluence: "富裕程度",
    temperament: "脾氣",
    expectations: "期望",
  },

  /** The kinds of supporters, in the order of the supporter-mix bar. */
  supporterMix: {
    hardcore: "死忠球迷",
    core: "核心球迷",
    family: "家庭球迷",
    fair_weather: "錦上添花型球迷",
    corporate: "企業球迷",
    casual: "一般球迷",
  },

  /** FM's job codes as stored in contracts. */
  jobs: {
    1: "球員",
    2: "教練",
    4: "主席",
    6: "董事",
    10: "足球總監",
    12: "物理治療師",
    14: "球探",
    16: "領隊",
    20: "助理教練",
    22: "定位球教練",
    26: "體能教練",
    34: "守門員教練",
    38: "首席隊醫",
    40: "運動科學主管",
    44: "首席球探",
    46: "隊醫",
    48: "運動科學家",
    50: "首席物理治療師",
    58: "招募分析師",
    60: "表現分析師",
    62: "首席表現分析師",
    64: "青訓主管",
    66: "老闆",
    70: "會長",
    86: "外借經理",
    88: "技術總監",
  },

  /** The names of the fields that are not attributes, personality or positions, by key. */
  fields: {
    current_ability: "目前能力",
    potential_ability: "潛力",
    height: "身高（公分）",
    date_of_birth: "出生日期",
    asking_price: "要價",
    nation: "國籍",
    city_of_birth: "出生地",
    "reputation.home": "本國聲望",
    "reputation.current": "目前聲望",
    "reputation.world": "世界聲望",
    "international.caps": "國際賽出賽次數",
    "international.goals": "國際賽進球",
    "international.u21_caps": "U21 出賽次數",
    "international.u21_goals": "U21 進球",
    // What the game changes every day.
    condition: "體能",
    match_sharpness: "比賽敏銳度",
    jadedness: "疲憊度",
    morale: "士氣",
    cohesion: "凝聚力",
    tactics: "戰術熟悉度",
    "contract.wage": "週薪",
    wageShare: "薪資分擔比例",
    monthlyFee: "月租借費",
    optionFee: "買斷選項",
    instalments: "分期付款",
    instalmentMonths: "分期期限（月）",
    bonuses: "獎金數量",
    bonus: "獎金",
    bonusCount: "獎金條件的次數",
    buyBack: "回購價格",
    wageContribution: "薪資分擔",
    "contract.loyalty_bonus": "每週忠誠獎金",
    "contract.happiness": "滿意度",
    "contract.playing_time_happiness": "上場時間滿意度",
    "contract.unhappiness": "不滿原因",
    "contract.expires": "合約到期日",
    "contract.squad_number": "球衣號碼",
    "contract.squad_status": "陣中地位",
    "contract.transfer_listed": "已掛牌轉會",
    "contract.loan_listed": "已掛牌外借",
    unsackable: "不可解僱",
    "loan.expires": "租借到期日",
    "loan.option_fee": "買斷選項",
    "loan.squad_status": "約定上場時間（租借）",
    // A member of staff's job, which the change log keeps as a change of its code.
    "contract.job": "職位",
    registration: "陣容註冊",
    permit: "工作證",
    window: "轉會窗",
    // A player's ties, which the change log keeps as changes of the nation or club (see `ties`).
    "tie.nationality": "第二國籍",
    "tie.trainedInNation": "在該國受訓",
    "tie.trainedAtClub": "在該球會受訓",
    "tie.workPermit": "無需工作證的國家/地區",
    "bond.club": "與球會的關係",
    "bond.person": "與人物的關係",
    language: "語言",
    "international.retired": "退出國際賽",
    coaching_licence: "教練證照",
    coaching_focus: "執教重點",
    "preferred_job.first": "偏好職位",
    "preferred_job.second": "第二偏好職位",
    knowledge: "對國家/地區的了解",
    // A move to another club, which the change log keeps as a change of the player's club.
    club: "球會",
    // Healing a player, which the change log keeps as a change of his injuries.
    injuries: "傷病",
    recurring_injuries: "復發性傷病",
    // Lifting a player's bans, which the change log keeps as a change of his bans.
    bans: "禁賽",
    // Keeping a player from retiring, which the change log keeps as a change of the date he was to retire on.
    retirement: "退役",
    // A change to a player's contract clauses, which the change log keeps as a change of the clause's amount.
    clause: "合約條款",
    "clause.amount": "條款金額",
    "clause.condition": "條款條件",
    // Making a player the captain or vice-captain of one of a club's teams, which the change log keeps as a change of
    // the club's captain or vice-captain.
    captain: "隊長",
    vice_captain: "副隊長",
    // A club's own reputation, which has no home, current or world.
    reputation: "聲望",
    "facilities.training": "訓練設施",
    "facilities.youth_facilities": "青訓設施",
    "facilities.youth_coaching": "青訓教練",
    "facilities.youth_recruitment": "青訓招募",
    "facilities.corporate": "商務設施",
    youth_rating: "青訓評級",
    game_importance: "足球重要程度",
    fa_financial_power: "足協財力",
    fa_patience: "足協的耐心",
    attendance: "觀眾人數",
    min_attendance: "最低觀眾人數",
    max_attendance: "最高觀眾人數",
    economic_factor: "經濟因素",
    state_of_development: "發展狀況",
    "finance.balance": "餘額",
    "finance.transfer_budget": "轉會預算",
    "finance.wage_budget": "薪資預算（支出）",
    "finance.total_wage_budget": "總薪資預算",
    "finance.next_transfer_budget": "下賽季轉會預算",
    "finance.next_wage_budget": "下賽季薪資預算",
    "finance.transfer_revenue": "轉會收入留用比例",
    "finance.ticket_price": "平均票價",
    "finance.season_ticket_price": "季票價格",
    "finance.backing": "老闆的支持",
    season_tickets: "季票",
    social_media: "社群媒體追蹤人數",
    "record.deals": "贊助合約",
    "record.debts": "債務",
    "record.affiliates": "合作球會",
    "record.objectives": "球會願景",
    "record.kits": "球衣顏色",
    "stadium.capacity": "球場容量",
    "stadium.name": "球場名稱",
    "name.first": "名",
    "name.last": "姓",
    "name.common": "慣用名",
    "name.full": "全名",
    "stadium.seating": "座位容量",
    "stadium.used": "開放容量",
    "stadium.expansion": "擴建容量",
    "prize.win": "聯賽每場勝利獎金",
    "prize.draw": "聯賽每場和局獎金",
    "prize.loss": "聯賽每場落敗獎金",
  },

  profile: {
    close: "關閉資料頁",
    addFavourite: "加入收藏",
    removeFavourite: "取消收藏",
    loading: "正在載入資料頁…",
    /** The handle on the left edge of the panel. */
    resize: "調整資料頁面板大小",
    resizeHint: "拖動可調整面板寬度，雙擊可恢復預設大小",
    /** Shown where a value is missing. */
    none: "—",

    // Header
    freeAgent: "自由球員",
    born: "出生日期",
    height: (cm: number) => `${cm} 公分`,
    /** After the input of the height, while the player is edited. */
    heightUnit: "公分",
    uid: "UID",
    currentAbility: "目前能力",
    currentAbilityShort: "CA",
    potentialAbility: "潛力",
    potentialAbilityShort: "PA",
    /** Hover text of a potential ability that is set as a range (the game stores it as a negative number). */
    potentialRange: "潛力以範圍設定",
    recommendedAbility: "建議值",
    recommendedAbilityTip: "能維持這些屬性的 CA。遊戲會讓屬性逐漸向 CA 靠攏。",
    abilityOverMost: (fitted: number) => `屬性對應 ${fitted}`,
    abilityOverMostTip: (most: number) => `CA 最高為 ${most}。`,
    abilityAbovePotential: "高於 PA",

    // Attributes
    technical: "技術",
    goalkeeping: "守門",
    mental: "心理",
    physical: "身體",
    hidden: "隱藏",
    feet: "左右腳",
    personality: "性格",
    personalityType: "遊戲根據這些數值給出的性格",
    /** Hover text of an attribute: the value as stored, 0–100 unless the game stores it on another scale. */
    raw: (raw: number, scale = 100) => `原始值 ${raw} / ${scale}`,
    lowerIsBetter: "數值越低越好",
    age: (age: number) => `${age} 歲`,

    // Positions
    positions: "位置",
    positionsSummary: (best: string) => `位置能力：${best}`,
    /** The group of every position's rating, under the pitch. */
    positionRatings: "位置能力",
    positionTiers: {
      natural: "天生",
      accomplished: "嫻熟",
      competent: "勝任",
      unconvincing: "不太勝任",
      ineffective: "無法勝任",
    },
    positionTooltip: (position: string, rating: number, tier: string) => `${position} · ${rating} · ${tier}`,

    // Contract
    contract: "合約",
    wage: {
      weekly: "週薪",
      monthly: "月薪",
      yearly: "年薪",
    },
    /** Under the wage: the game keeps money in weekly pounds; `converted` for another currency, `scaled` for monthly/yearly. */
    wageNote: (converted: boolean, scaled: boolean): string =>
      converted && scaled
        ? "遊戲以英鎊週薪記錄；此處按 FM 內建匯率和每年 52 週換算顯示"
        : converted
          ? "遊戲以英鎊記錄金額；此處按 FM 內建匯率換算顯示"
          : scaled
            ? "遊戲以英鎊週薪記錄；此處按每年 52 週換算顯示"
            : "遊戲以英鎊週薪記錄；可在設定中選擇貨幣與薪資週期",
    signed: "簽約日期",
    expires: "到期日",
    joined: "加盟日期",
    extendContract: (years: number) => `延長 ${years} 年`,
    extendingContract: "正在延長…",
    extendContractTitle: (years: number, until: string) => `將合約延長 ${years} 年，至 ${until}`,
    squadStatus: "陣中地位",
    squadStatusName: (status: number) => SQUAD_STATUSES[status] ?? `地位 ${status}`,
    contractType: "合約類型",
    contractTypeName: (code: number) => CONTRACT_TYPES[code] ?? `類型 ${code}`,
    squadNumber: "球衣號碼",
    transferListed: "已掛牌轉會",
    loanListed: "已掛牌外借",

    // Career
    career: "生涯",
    internationalCaps: "國際賽出賽",
    internationalGoals: "國際賽進球",
    u21Caps: "U21 出賽次數",
    u21Goals: "U21 進球",
    askingPrice: "要價",
    notSet: "未設定",
    reputation: "聲望",
    reputationHome: "本國",
    reputationCurrent: "目前",
    reputationWorld: "世界",
    /** The retirement the game has planned for a player, and the button that keeps him playing. */
    retirement: "退役",
    retires: "計劃退役日期",
    noRetirement: "遊戲尚未安排其退役",
    keepPlaying: "阻止退役",
    keepingPlaying: "正在阻止…",
    keepWorkingTitle: "取消他的退役計劃。遊戲之後可能會再次安排。",
    keepPlayingTitle: "取消他的退役計劃，並給他「盡可能延長職業生涯」習慣",

    // Medical (the group's heading is `medical`, below; the names of its values are in `fields`)
    /** A player's morale, 1–20. */
    morale: (value: number) => `${value} / 20`,
    /** Hover text of his morale: the game shows it as his overall happiness. */
    /** A player's traits (preferred moves): the heading, none, and each one's name by its bit. */
    traits: "習慣",
    noTraits: "沒有習慣",
    traitName: (bit: number) => TRAIT_NAMES_ZH[bit] ?? `習慣 ${bit}`,
    /** A player's reasons to be unhappy, as FMRTE lists them, and the button that removes them all. */
    unhappiness: "不滿",
    noUnhappiness: "沒有不滿原因",
    removeUnhappiness: "全部移除",
    removingUnhappiness: "正在移除…",
    removeUnhappinessTitle: "移除此球員的所有不滿原因",
    removeUnhappinessFollows: "隊友對他的不滿會在遊戲推進後消除：請在遊戲中按「繼續」",
    concernSince: (date: string) => `始於 ${date}`,
    concernAbout: (name: string) => `關於 ${name}`,
    concernKind: (kind: number) => (kind === 1 ? "擔憂" : kind === 2 ? "內部問題" : `類型 ${kind}`),
    concernMotive: (concern: Concern) => reasonText(REASONS_ZH_TW, concern) ?? `原因 ${concern.motive}`,
    /** A contract's clauses and bonuses: the heading, and what each kind the game has is called. */
    clauses: "獎金與條款",
    noClauses: "沒有獎金或條款",
    loyaltyBonus: "忠誠獎金",
    happiness: "滿意度",
    playingTimeHappiness: "上場時間滿意度",
    moodTitle: "按 FMRTE 的方式顯示，範圍為 -100 至 100；遊戲中以文字描述",
    /** The name of a clause or bonus by its kind; a kind the app does not know yet by its number. */
    clauseName: (kind: number) => CLAUSE_NAMES_ZH[kind] ?? `條款 ${kind}`,
    /** A player's loan: where he is on loan, and the button that brings him back. */
    loan: "租借",
    loanAt: "租借至",
    loanParent: "所屬球會",
    loanFrom: "起始日期",
    loanUntil: "結束日期",
    loanNumber: "租借球衣號碼",
    loanPlayingTime: "約定上場時間",
    recall: "提前召回",
    recallTitle: "今天就讓他回到原球會；執行前會先確認",
    recallAgain: "再次召回",
    makePermanent: "轉為永久轉會",
    makePermanentTitle: "讓他永久留在目前租借的球會並與其簽約；執行前會先確認",
    /** Where the Recall button was, once the loan ends today: recalled by the editor, or ending today anyway. */
    recalledWaiting: "已召回 · 等待歸隊",
    endsTodayWaiting: "今日結束 · 等待歸隊",
    pendingTitle: (parent: string) => `租借今日結束；在遊戲中推進一天後，球員將返回 ${parent}`,
    endPassed: (date: string) =>
      `租借原定於 ${date} 結束，但遊戲尚未讓球員歸隊。請再次召回，然後在遊戲中推進一天。`,
    /** The loan's terms, as the game's Loan Club tab shows them. */
    loanCanRecall: "可以召回",
    loanCanRecallTitle: "他的球會在遊戲中能否召回他。無論如何，這裡的「提前召回」都有效",
    loanCanTerminate: "可提前結束",
    loanCupMatches: "可參加盃賽",
    loanAgainstClub: "可對陣原球會",
    loanOptionFee: "買斷選項",
    loanOptionFeeTitle: "租借他的球會可以用這筆費用正式簽下他",
    loanMonthlyFee: "月租借費",
    loanMonthlyFeeTitle: "他每出賽一個月，租借他的球會向原球會支付的費用",
    loanUnusedFee: "未出賽時的月租借費",
    loanUnusedFeeTitle: "他未被派上場的月份，租借他的球會向原球會支付的費用",
    /** What a clause depends on, by kind: goals, assists, league games, matches, years or a percentage. */
    clauseCondition: (kind: number, value: number) => {
      switch (kind) {
        case 10:
          return `${value} 個進球`;
        case 40:
          return `${value} 次助攻`;
        case 41:
          return `${value} 個進球和助攻`;
        case 19:
          return `${value} 次國家隊出賽`;
        case 11:
        case 13:
        case 25:
        case 26:
          return `${value} 場聯賽`;
        case 22:
        case 29:
          return `${value} 年`;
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
    clauseExpires: (date: string) => `${date} 到期`,
    clauseExpiresAfter: (days: number) => `簽約 ${format(days)} 天後到期`,
    /** A sell-on clause on the profit: its percentage of what the selling club makes over the amount. */
    clauseProfitShare: (percent: string, amount: string) => `超過 ${amount} 的利潤的 ${percent}`,
    /** The wage a clause gives from then on. */
    clauseWage: {
      weekly: (amount: string) => `每週 ${amount}`,
      monthly: (amount: string) => `每月 ${amount}`,
      yearly: (amount: string) => `每年 ${amount}`,
    },
    /** Hover text of a share of his next sale that a club is owed, listed with his clauses. */
    saleShareTitle: (club: string) => `下次轉會時應付給 ${club}`,
    moraleTitle: "遊戲中的整體心情：10 為滿意，11 為略感開心，15 和 20 為非常開心",
    /** Hover text of jadedness, which the profile shows as stored. */
    jadednessTitle: "他因比賽累積的疲勞：-500 表示完全恢復，數值越高越需要休息",
    noInjuries: "沒有傷病",
    /** The name of an injury the game gave none for. */
    unknownInjury: "未知傷病",
    /** Under the name of an injury: when it began, and when he is expected back (`dates`: one date, or a range). */
    injuryStarted: (date: string) => `${date} 受傷`,
    injuryBack: (dates: string) => `預計復出：${dates}`,
    /** Heals every injury of the player at once. */
    heal: "治癒",
    healTitle: "在遊戲中治癒該球員的所有傷病",
    noRecurringInjuries: "沒有復發性傷病",
    /** Removes every recurring injury of the player at once. */
    removeRecurring: "移除",
    removeRecurringTitle: "在遊戲中移除該球員的所有復發性傷病",
    noBans: "沒有禁賽",
    /** A ban: how many matches the player still has to miss, and under it when it began. */
    banMatches: (matches: number) => `${format(matches)} 場比賽`,
    banStarted: (date: string) => `起始日期：${date}`,
    /** Lifts every ban of the player at once. */
    liftBans: "解除",
    liftBansTitle: "在遊戲中解除該球員的所有禁賽",

    // Above the attributes, while the profile is read
    /** Sets every attribute of the player to its best at once. */
    maxAttributes: "屬性全滿",
    maxAttributesTitle: "將所有屬性設為最佳值：一律 20，受傷傾向和骯髒程度則為 1",
    /** What Max attributes wrote, beside the button that takes it back; then what that undid. */
    maxAttributesDone: (count: number) =>
      count === 0 ? "所有屬性已是最佳值" : `已寫入 ${changeCount(count)}`,
    maxAttributesUndone: (count: number) => (count === 0 ? "沒有可復原的變更" : `已復原 ${changeCount(count)}`),
    undoMax: "復原",
    undoMaxTitle: "將該球員原有的屬性值寫回遊戲",
    /** Freezing his attributes, while the game can be written to, and what that does. */
    freezeAttributes: "凍結屬性",
    freezeAttributesNote: "應用程式保持開啟並連線時，球員屬性不會變差；屬性提升仍會保留。",
    /** The same for a member of staff, who has no injury proneness or dirtiness. */
    maxStaffAttributesTitle: "將該職員的所有屬性設為最高值 20",
    undoMaxStaffTitle: "將原有的屬性值寫回遊戲",
    freezeStaffAttributesNote: "應用程式保持開啟並連線時，職員屬性不會變差；屬性提升仍會保留。",
    /** Freezing his energy and match sharpness, under them in the Medical group, and what that does. */
    freezeFitness: "凍結體能與比賽敏銳度",
    freezeFitnessNote: "應用程式保持開啟並連線時，體能和比賽敏銳度不會下降；提升仍會保留。",
    /** Freezing his position ratings: the box under the pitch, and the (i) after it, which says what that does. */
    freezePositions: "凍結",
    freezePositionsInfo: "凍結位置能力有什麼作用？",
    freezePositionsNote:
      "應用程式保持開啟並連線時，球員的位置能力會保持不變：不會學習新位置，能力值也不會升降。此設定會記在目前存檔中。",

    // Staff
    /** Badge on the manager the user controls. */
    you: "你",
    youTitle: "你在此存檔中控制的領隊",
    unsackableTitle: "遊戲中的「No Sacking」：你永遠不會被解僱。",
    id: "ID",
    job: "職位",
    /** Giving a member of staff another job at their club, under the job in the contract. */
    changeJob: "更換職位",
    changeJobTitle: "在遊戲中為這名職員安排該球會的其他職位",
    staffTeam: "球隊",
    newJob: "新職位",
    applyJob: "套用",
    cancelJob: "取消",
    unemployed: "待業",
    coaching: "執教",
    knowledge: "知識",
    medical: "醫療",
    /** A coaching job held by someone who still plays. */
    playerCoach: (job: string) => `${job}（球員兼教練）`,
    unknownJob: (code: number) => `職位 ${code}`,
  },

  /** The player list: search, filter bar and columns. */
  playerList: {
    /** The entry in the sidebar. */
    nav: "球員",
    /** In the status line, once connected. */
    count: (total: number) => `${format(total)} 名球員`,
    search: "按姓名或 UID 搜尋球員",
    /**
     * The line beside the search box. `sorted` is the order a column header was clicked for, or null while the
     * list is in its default order (best current ability first); its `by` is a name from `sortNames`.
     */
    summary: (total: number, sorted: { by: string; ascending: boolean } | null) => {
      const count = `${format(total)} 名球員`;
      return sorted === null
        ? `${count} · 按目前能力排列`
        : `${count} · 按${sorted.by}${sorted.ascending ? "升序" : "降序"}排列`;
    },
    /** The message under an empty table; `filtered` is whether any filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "沒有符合篩選條件的球員。" : "未找到球員。";
      }
      return filtered ? `在這些篩選條件下，沒有符合「${query}」的球員。` : `沒有符合「${query}」的球員。`;
    },
    columns: {
      name: "姓名",
      age: "年齡",
      positions: "位置",
      nation: "國家/地區",
      club: "球會",
      contractExpires: "合約",
      born: "出生日期",
      currentAbility: "CA",
      potentialAbility: "PA",
      value: "身價",
      uid: "UID",
    } satisfies Record<PlayerSort | "positions" | "born" | "uid", string>,
    /** Hover text of a column header that sorts the list; `by` is a name from `sortNames`. */
    sortBy: (by: string) => `按${by}排序`,
    /** The name of each sortable column, as the summary line and the hover text of a header say it. */
    sortNames: {
      currentAbility: "目前能力",
      potentialAbility: "潛力",
      age: "年齡",
      name: "姓名",
      nation: "國家/地區",
      club: "球會",
      contractExpires: "合約到期日",
      value: "身價",
    } satisfies Record<PlayerSort, string>,
    notForSale: "非賣品",
    /** The filters; the staff list has those that are not about players too (see FilterBar.tsx). */
    filters: {
      /** The button that shows or hides the filters. */
      toggle: "篩選",
      /** Its name for assistive technology while `count` of the filters are in effect. */
      toggleActive: (count: number) => `篩選，已啟用 ${count} 項`,
      nationSecondary: "同時比對第二國籍",
      nationSecondaryActive: "已包含第二國籍",
      more: "更多篩選",
      fewer: "收起篩選",
      chips: "已啟用的篩選",
      removeChip: (label) => `移除篩選：${label}`,
      chipValue: (label, value) => `${label}：${value}`,
      noMatch: "沒有符合的項目",
      clear: "清除",
      /** The entry of the position select that is no filter. */
      any: "不限",
      position: "位置",
      /** Whom the list shows: the select's name, and its choices after `any`. */
      show: "顯示",
      everyone: "全部",
      favourites: "收藏",
      recent: "最近開啟",
      gender: "性別",
      men: "男子",
      women: "女子",
      age: "年齡",
      minAge: "最低年齡",
      maxAge: "最高年齡",
      /** The hint in an empty age input. */
      minPlaceholder: "最低",
      maxPlaceholder: "最高",
      currentAbility: "CA",
      currentAbilityTitle: "目前能力",
      potentialAbility: "PA",
      potentialAbilityTitle: "潛力",
      height: "身高",
      minHeight: "最低身高",
      maxHeight: "最高身高",
      wage: "薪資",
      homegrownNation: "本土培養（國家/地區）",
      homegrownClub: "本土培養（球會）",
      hideOwnClub: "隱藏我的球會",
      strongFoot: "慣用腳",
      footLeft: "左腳",
      footRight: "右腳",
      injured: "受傷",
      injuredOnly: "僅受傷",
      notInjuredOnly: "僅未受傷",
      banned: "禁賽",
      bannedOnly: "僅禁賽",
      notBannedOnly: "僅未禁賽",
      traits: "習慣",
      traitsTitle: "偏好動作：符合所選習慣中至少一項的球員",
      traitsPick: "習慣",
      traitsAdd: "新增習慣",
      traitsRemove: (name: string) => (name ? `移除 ${name}` : "移除此列"),
      /** The hint in an empty ability input: what it accepts. */
      nation: "國家/地區",
      club: "球會",
      freeAgentsOnly: "僅自由球員",
      contractEndsBy: "合約到期不晚於",
      transferListedOnly: "僅已掛牌轉會",
      loanListedOnly: "僅已掛牌外借",
      newgens: "新生代球員",
      newgensTitle: "由遊戲自行產生的球員",
      newgensOnly: "僅顯示",
      newgensExcluded: "排除",
      /** Bounds on attributes, a row each, under the other filters; the staff list has them too. */
      attributes: {
        heading: "屬性",
        /** The select of a row, for assistive technology, and its entry before an attribute is picked. */
        attribute: "屬性",
        pick: "選擇屬性",
        /** The two inputs of a row, for assistive technology; `name` is the attribute, "" before one is picked. */
        min: (name: string) => (name ? `${name} 最低值` : "最低"),
        max: (name: string) => (name ? `${name} 最高值` : "最高"),
        add: "新增屬性",
        /** The button that takes a row away, for assistive technology and as its hover text. */
        remove: (name: string) => (name ? `移除 ${name}` : "移除此列"),
      },
      /** Saving the filters in effect, and the sort, under a name of the user's own; the names stay as typed. */
      saved: {
        /** The button that starts saving, and its hover text. */
        save: "儲存",
        saveTitle: "為目前的篩選條件和排序取名並儲存",
        /** The name input, for assistive technology, and the hint in it while it is empty. */
        name: "已儲存篩選條件的名稱",
        namePlaceholder: "篩選名稱",
        ok: "確定",
        cancel: "取消",
        /** The select of the saved filters: its name, and what it shows while none is the one in effect. */
        select: "已儲存的篩選條件",
        delete: "刪除",
        /** The name and hover text of Delete; `name` is the saved filter's. */
        deleteTitle: (name: string) => `刪除已儲存的篩選條件：${name}`,
        /** The question when the name is taken; `name` is the one typed. */
        replaceQuestion: (name: string) => `已存在名為「${name}」的篩選條件。要取代嗎？`,
        replace: "取代",
        /** When the name is a new one and `max` filters are saved already. */
        full: (max: number) =>
          `最多可儲存 ${max} 個篩選條件。請先刪除一個，或使用已有名稱來取代它。`,
        readyGroup: "內建",
        savedGroup: "已儲存",
      },
      ready: {
        wonderkids: "神童",
      },
    },
  },

  /** The staff list. */
  staffList: {
    /** The entry in the sidebar. */
    nav: "職員",
    /** In the status line, once connected. */
    count: (total: number) => `${format(total)} 名職員`,
    search: "按姓名或 ID 搜尋職員",
    /**
     * The line beside the search box. `sorted` is the order a column header was clicked for, or null while the
     * list is in its default order (the human manager first, then the best current ability); its `by` is a name from
     * `sortNames`.
     */
    summary: (total: number, sorted: { by: string; ascending: boolean } | null) => {
      const count = `${format(total)} 名職員`;
      return sorted === null
        ? `${count} · 按目前能力排列`
        : `${count} · 按${sorted.by}${sorted.ascending ? "升序" : "降序"}排列`;
    },
    /** The message under an empty table; `filtered` is whether any filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "沒有符合篩選條件的職員。" : "未找到職員。";
      }
      return filtered ? `在這些篩選條件下，沒有符合「${query}」的職員。` : `沒有符合「${query}」的職員。`;
    },
    columns: {
      name: "姓名",
      age: "年齡",
      job: "職位",
      club: "球會",
      nation: "國家/地區",
      born: "出生日期",
      currentAbility: "CA",
      potentialAbility: "PA",
      id: "ID",
    } satisfies Record<StaffSort | "job" | "born" | "id", string>,
    /** Hover text of a column header that sorts the list; `by` is a name from `sortNames`. */
    sortBy: (by: string) => `按${by}排序`,
    /** The name of each sortable column, as the summary line and the hover text of a header say it. */
    sortNames: {
      currentAbility: "目前能力",
      potentialAbility: "潛力",
      age: "年齡",
      name: "姓名",
      nation: "國家/地區",
      club: "球會",
    } satisfies Record<StaffSort, string>,
    /** The filters only the staff list has; the others are the player list's (`playerList.filters`). */
    filters: {
      job: "職位",
      /** The entry of the job select that is no filter. */
      anyJob: "不限",
      unemployedOnly: "僅待業職員",
    },
  },

  /** The club profile: what the player and staff panels do not have. */
  clubProfile: {
    // Header
    womensClub: "女子球會",
    /** "Founded 1882", in the line under the name. */
    founded: (year: number) => `${year} 年成立`,
    reputationShort: "聲望",
    reputationTitle: "聲望",

    // The tabs under the header: what the club has, and its squad (see `squad`).
    /** The name of the tabs for assistive technology. */
    tabsLabel: "球會分頁",
    tabs: { overview: "概覽", squad: "陣容", staff: "職員", stadium: "球場" },
    /** Hover text of the Squad tab while the club is edited: its values are on the Overview. */
    squadLocked: "請先完成編輯，再開啟陣容",
    staffLocked: "請先完成編輯，再開啟職員",

    facilities: "設施",

    // Supporters
    supporters: "球迷",
    supporterMix: "球迷構成",
    /** A share of the supporters; `value` is already a percentage (35 for 35%). */
    percent: (value: number) => `${percents.format(value)}%`,
    /** Hover text of a segment of the supporter-mix bar. */
    mixTooltip: (kind: string, percent: string) => `${kind} · ${percent}`,
    mixTotal: (percent: string) => `合計 ${percent}：各部分相加必須為 100%。`,
    supporterField: (group: string, name: string) => `${group}：${name}`,

    // Finances
    finances: "財務",
    balance: "餘額",
    transferBudget: "轉會預算",
    wageBudget: "薪資預算（支出）",
    totalWageBudget: "總薪資預算",
    ticketPrice: "平均票價",
    invalidPrice: (from: string, to: string) => `請輸入 ${from} 至 ${to} 之間的金額，最多兩位小數`,
    seasonTicketPrice: "季票價格",
    seasonTicketPriceTitle: "球會的季票定價，以遊戲計算出的價格的百分比表示",
    transferRevenue: "轉會收入留用比例",
    transferRevenueTitle: "出售球員所得中計入轉會預算的比例",
    backing: "老闆的支持",
    backingTitle: "老闆如何為球會注資",
    backingNames: {
      0: "無",
      1: "台前支持",
      2: "幕後支持",
      3: "包底型",
      4: "包底型，期待回報",
    } as Readonly<Record<number, string>>,
    nextSeason: "下賽季",
    nextWageBudgetTitle: "在賽季接近尾聲之前，遊戲會在每月初清除此值",
    spentAlready: (amount: string) => `其中 ${amount} 已經花掉`,
    /** Under the labels of the two wage budgets, which are amounts per week. */
    perPeriod: {
      weekly: "每週",
      monthly: "每月",
      yearly: "每年",
    },
    /** Clubs outside the leagues being played have no finance record in memory. */
    noFinances: "FM 只為正在進行的聯賽中的球會儲存財務資料。",
    /** Freezing the club's money, while the game can be written to, and what that does. */
    freeze: "凍結資金",
    freezeNote: "應用程式保持開啟並連線時，餘額不會減少；收入仍會計入",
    /**
     * The sell-on clauses in the club's finances, as the game's Finances > Clauses page lists them: the shares of
     * players' next sales the club is owed, and those its own players carry, owed to other clubs.
     */
    sellOnClauses: "轉售分成條款",
    sellOnOwed: "本球會應得",
    sellOnCarried: "其他球會應得",

    // Stadium
    stadium: "球場",
    capacity: "容量",
    seating: "座位數",
    used: "開放容量",
    /** The capacity in use when the game does not limit it (stored as 0). */
    usedAll: "全部",
    usedTitle: "遊戲限制容量時實際開放的部分；0 表示全部開放",
    expansion: "擴建後容量",
    /** When the layout of this build does not know where the stadium is, or the club's stadium did not check out. */
    noStadium: "無法讀取該球會的球場資訊。",
    /** Its name, which can be changed in place: in the block the game gave the old one. */
    stadiumName: "球場名稱",
    rename: "重新命名",
    renameTitle: "為球場取另一個名稱；會立即寫入",
    /** The (i) beside the name: how a new name lasts, and that the app has to stay open for it. */
    renameInfoLabel: "重新命名如何運作？",
    renameInfo:
      "遊戲不會在存檔中保存球場名稱，而是每次載入存檔時從資料庫讀取。因此 FMLibreEditor 會為此存檔記住新名稱；只要應用程式保持開啟並連線，每次遊戲載入存檔後，它都會在數秒內寫回新名稱。如果遊戲載入存檔時應用程式是關閉的，遊戲會顯示原本的名稱，直到應用程式再次連線。若要恢復舊名稱，可在「變更記錄」中復原這次重新命名，或再次為球場改名。",
    saveName: "儲存",
    renaming: "正在儲存…",
    cancelRename: "取消",
    /** How long the name being typed is, in bytes of UTF-8, and how long it may be. */
    nameLength: (bytes: number, min: number, max: number) =>
      min <= 1
        ? `已用 ${bytes} 個字元，最多 ${max} 個（帶重音符號的字母算 2 個，中文字算 3 個）`
        : `已用 ${bytes} 個字元；須為 ${min} 到 ${max} 個，才能放進遊戲存放名稱的位置（帶重音符號的字母算 2 個，中文字算 3 個）`,
    /** Instead of Rename, when other things in the game hold the same name. */
    nameShared: (holders: number) =>
      `遊戲中有 ${holders} 項內容使用了此名稱，因此無法只單獨修改球場名稱。`,

    // Club info
    info: "球會資訊",
    seasonTickets: "季票",
    socialMedia: "社群媒體追蹤人數",

    // Rivals, attendance, and the club's income and expenditure by period (the names are the game's own)
    /** Hover text of the attendance rows on the Stadium tab. */
    attendanceTitle: "到場觀賽的人數；遊戲會讓它保持在最低與最高之間。",
    /** The heading of the rivals, the tags of a rivalry the game calls fierce and one it does not, and the hover texts. */
    rivals: "宿敵",
    rivalFierce: "勢不兩立",
    rivalOther: "其他",
    rivalsTitle: "敵對程度，1 到 100；遊戲只列出 50 以上的。",
    rivalHiddenTitle: "遊戲不會列出這組宿敵關係。",
    /** The group of a club's income and expenditure, over the period picked. */
    incomeAndSpend: "收入與支出",
    periodsLabel: "期間",
    periods: { thisMonth: "本月", lastMonth: "上月", thisSeason: "本賽季", lastSeason: "上賽季" },
    income: "收入",
    expenditure: "支出",
    total: "總計",
    /** What the editor keeps where no row of the game is known yet. */
    unnamedItems: "其他項目",
    /** The rows of the income and expenditure, by the key of `FinanceItem`. */
    financeItems: {
      gate_receipts: "門票收入",
      season_tickets: "季票",
      tv_revenue: "電視轉播收入",
      merchandising: "周邊商品",
      players_sold: "賣出球員",
      prize_money: "獎金",
      interest: "利息",
      sponsorship: "贊助",
      match_day_income: "比賽日收入",
      corporate_facilities: "商務設施",
      grants: "補助",
      solidarity_payments: "團結機制補償金",
      loan_income: "租借收入",
      other_income: "其他",
      player_wages: "球員薪資",
      staff_wages: "職員薪資",
      bonuses: "獎金",
      loyalty_bonuses: "忠誠獎金",
      transfer_expenditure: "轉會支出",
      tax: "稅金",
      ground_maintenance: "場地維護",
      match_day_expenses: "比賽日開支",
      director_emoluments: "董事酬金",
      non_football_costs: "非足球開支",
      agent_fees: "經紀人與中介費用",
      youth_setup: "青訓體系",
      scouting_costs: "球探費用",
      travel_costs: "交通費用",
      insurance: "保險",
      loan_fees: "租借費用",
      loan_repayments: "貸款償還與利息",
      other_expenditure: "其他",
    },
  },

  clubStaff: {
    loading: "正在讀取職員…",
    empty: "遊戲沒有為這家球會保存職員：此存檔中未開放的聯賽，其球會都沒有職員。",
    count: (total: number, staying: number) =>
      staying === 0 ? `${format(total)} 名職員` : `${format(total)} 名職員 · 其餘全部解約後仍有 ${format(staying)} 人留下`,

    actionsLabel: "全體職員操作",
    massEditTitle: "先預覽，再批次修改全體職員",
    releaseAll: (count: number) => (count === 0 ? "解約全部職員" : `解約全部職員（${format(count)}）`),
    releaseAllTitle: "解約球會除你和董事會以外的全部職員；執行前會先確認",
    releaseNone: "這家球會沒有可以解約的職員",
    hint: "除你和董事會外，所有人都會立即離開球會。也可以在「變更記錄」中復原。",
    released: (count: number) => `已解約 ${format(count)} 名職員`,
    refused: (name: string, reason: string) => `${name}：${reason}`,
    undo: "復原",
    undoTitle: "讓已解約的職員以原合約回到球會",

    tableLabel: "球會職員",
    openProfile: "開啟資料頁",
    staysColumn: "留下",
    stays: {
      you: "你",
      board: "董事會",
      player: "兼任球員",
      held: "受球會限制",
      other: "無法解約",
    },

    title: "解約全部職員",
    from: "球會",
    leaving: (count: number) => `${format(count)} 人將離開球會`,
    staying: (count: number) => `${format(count)} 人留下`,
    more: (count: number) => `以及另外 ${format(count)} 人`,
    doesHeading: "執行內容",
    does: [
      "每人立即離開球會並終止合約，成為待業職員，與遊戲中原本就沒有球會的職員一樣",
      "不支付任何費用",
      "領隊或足球總監的職位會空出來，由球會自行填補",
      "你、董事會以及編輯器無法解約的人會留下",
      "變更會列在「變更記錄」中，復原後所有人將恢復原合約",
    ],
    dialogHint: "按下「全部解約」後才會修改遊戲。",
    release: "全部解約",
    releasing: "正在解約…",
    cancel: "取消",

    moveAll: "調動全部職員",
    moveAllTitle: "將球會除你和董事會以外的全部職員調往其他球會；執行前會先確認",
    moveNone: "這家球會沒有可以調動的職員",
    moved: (count: number, club: string) => `已將 ${format(count)} 名職員調往 ${club}`,
    undoMoveTitle: "讓已調動的職員以原合約回到這家球會",
    moveTitle: "調動全部職員",
    moveSearch: "搜尋職員要調往的球會",
    movePick: "請選擇職員要調往的球會。",
    movePlanning: "正在確認哪些人可以調動…",
    movePlan: (count: number, club: string) => `${format(count)} 名職員將調往 ${club}`,
    moveNobody: (club: string) => `這家球會沒有可以調往 ${club} 的職員。`,
    moveStays: {
      managerTaken: (club: string) => `${club} 已有領隊`,
      directorTaken: (club: string) => `${club} 已有足球總監`,
      yourClub: (club: string) => `你正在執教 ${club}`,
      other: "無法調動",
    },
    moveDoes: [
      "每人加入新球會對應的醫療、教練或球探部門",
      "職位、薪資和合約到期日不變；每份合約的起始日期設為遊戲內日期",
      "領隊或足球總監只在新球會該職位空缺時才會加入；這裡空出的職位會保持空缺，由球會自行填補",
      "你、董事會以及編輯器無法調動的人會留下",
      "變更會列在「變更記錄」中，復原後所有人將回到這家球會",
    ],
    moveHint: "按下「全部調動」後才會修改遊戲。",
    move: "全部調動",
    moving: "正在調動…",
  },

  /** The club list, with the sidebar entry and the status-line count that go with it. */
  clubList: {
    /** The entry in the sidebar. */
    nav: "球會",
    /** In the status line, once connected. */
    count: (total: number) => `${format(total)} 家球會`,
    search: "按名稱或 UID 搜尋球會",
    summary: (total: number) => `${format(total)} 家球會 · 按聲望排列`,
    /** The message under an empty table; `filtered` is whether a filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "沒有符合篩選條件的球會。" : "未找到球會。";
      }
      return filtered ? `在這些篩選條件下，沒有符合「${query}」的球會。` : `沒有符合「${query}」的球會。`;
    },
    /** The small tag on a women's club. */
    women: "女子",
    columns: {
      name: "名稱",
      nation: "國家/地區",
      league: "聯賽",
      reputation: "聲望",
      founded: "成立年份",
      uid: "UID",
    },
    filters: {
      /** The label of the select of which clubs to show. */
      kind: "顯示球會",
      all: "所有球會",
      men: "男子球會",
      women: "女子球會",
      nation: "國家/地區",
      league: "聯賽",
      anyLeague: "所有聯賽",
      leagueTitle: "一線隊本賽季參加的聯賽",
      reputation: "聲望",
      reputationTitle: "遊戲中儲存的數值，0 到 10,000",
      minReputation: "最低聲望",
      maxReputation: "最高聲望",
    },
  },
  /** The Clubs tab's national teams: each nation's men's and women's team, its senior team's squad and reputation. */
  national: {
    /** The button of the Clubs tab's switch that lists them, and the palette's command to go there. */
    nav: "國家隊",
    switchLabel: "球會或國家隊",
    search: "按名稱、代碼或 UID 搜尋國家隊",
    summary: (total: number) => `國家隊：${format(total)} · 按聲望排列`,
    /** The message under an empty table; `filtered` is whether a filter is in effect. */
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "沒有符合篩選條件的國家隊。" : "未找到國家隊。";
      }
      return filtered ? `在此篩選條件下，沒有符合「${query}」的國家隊。` : `沒有符合「${query}」的國家隊。`;
    },
    /** The small tag on a women's team. */
    women: "女子",
    columns: {
      name: "國家/地區",
      code: "代碼",
      reputation: "聲望",
      players: "球員",
      uid: "UID",
    },
    filters: {
      /** The label of the select of which teams to show. */
      kind: "顯示球隊",
      all: "所有球隊",
      men: "男子球隊",
      women: "女子球隊",
    },
    /** In the header of a profile, by the name. */
    womensTeam: "女子國家隊",
    mensTeam: "男子國家隊",
    reputationShort: "聲望",
    reputationTitle: "成年隊的聲望，0 到 10,000",
    settings: {
      heading: "國家/地區",
      note: "從遊戲讀取。經濟因素和發展狀況屬於國家/地區，因此男子國家隊和女子國家隊共用。",
      gameImportance: {
        0: "未設定",
        1: "非常重要",
        2: "重要",
        3: "不太重要",
        4: "不重要",
      } as Partial<Record<number, string>>,
      stateOfDevelopment: {
        0: "未設定",
        1: "已開發國家",
        2: "開發中國家",
        3: "低度開發國家",
      } as Partial<Record<number, string>>,
    },
    teamKinds: { 0: "成年隊", 9: "U23", 10: "U21", 18: "U20", 11: "U19", 12: "U18" },
    teamType: (kind: number) => `類型 ${kind}`,
    teamsLabel: "該國的球隊",
    teamReputation: (team: string) => `聲望（${team}）`,
    teamReputationTitle: "這支球隊的聲望，0 至 10,000",
    squadHeading: (team: string, count: number) => `${team}：${format(count)} 名球員`,
    squadLabel: (team: string) => `國家隊球員：${team}`,
    squadNote: "遊戲為這支球隊列出的球員，按遊戲的順序顯示。徵召、隊長和領隊合約不在此處編輯。",
    details: {
      nation: "國家/地區",
      founded: "足協成立年份",
      continent: "大洲",
      ranking: "世界排名",
      rankingValue: (rank: number, points: string) => `第 ${rank} 名 · ${points} 分`,
      staff: (count) => `足協職員 (${format(count)})`,
      noStaff: "未找到足協職員。",
      job: "國家隊職務",
      team: "球隊",
      staffNote: "從遊戲讀取，此處不編輯。職務為國家隊職務，而非球會職務。",
    },
    actionsHint: "這些操作會套用到這支球隊列出的每位球員。也可以在「變更記錄」中復原。",
    atItsBestTitle: "一鍵全隊治癒、激勵並恢復體能；按一次「復原」即可全部撤回",
    noTeams: "遊戲沒有為它保存任何球隊，因此沒有陣容或聲望可顯示。",
    reading: "正在讀取陣容…",
    noPlayers: "遊戲沒有為這支球隊列出球員。",
    /** Where the tab cannot show national teams: why, for a version of the game the editor has not been checked with. */
    unavailableTitle: "此遊戲版本無法使用國家隊",
    unavailableBuild: "還沒有人找到此遊戲版本存放國家隊的位置，因此編輯器寧可不顯示，也不讀取錯誤的記憶體。",
    unavailableUnreadable: "編輯器在此遊戲版本預期的位置查找國家隊，但找到的內容不像遊戲的資料，因此不顯示。",
  },

  /** The app around the lists: the sidebar, the status line and the connect panel. */
  leaguePrizes: {
    title: "聯賽獎金",
    league: (league) => `${league} 本賽季的獎金`,
    reading: "正在從遊戲讀取聯賽獎金…第一次可能需要半分鐘或更久。",
    readAgain: "重新讀取",
    readAgainTitle: "重新從遊戲讀取金額：之後開始的階段也可能有獎金",
    paysNothing: "該球會的聯賽本賽季既不按最終名次也不按場次發放獎金。",
    stageStarted: "進行中的階段",
    stageFuture: "尚未開始的階段",
    alike: (count) => `${format(count)} 個小組或階段的金額相同`,
    byPosition: "按最終名次",
    place: (place) => `第 ${format(place)} 名`,
    perMatch: "每場比賽",
    win: "每場勝利",
    draw: "每場和局",
    loss: "每場落敗",
    noList: "沒有按最終名次的獎金。",
    noPerMatch: "沒有每場比賽的獎金。",
    note: "淘汰賽輪次的獎金（例如決賽的冠軍和亞軍）以及賽事參賽費目前尚未讀取。",
    unavailableBuild: "還沒有人確認此遊戲版本存放獎金的位置，因此編輯器寧可不顯示，也不讀取錯誤的記憶體。",
    unavailableUnreadable: "編輯器在此遊戲版本預期的位置查找獎金，但找到的內容不像遊戲的資料，因此不顯示。",
    edit: "修改金額",
    editTitle: "修改聯賽這一階段向其中每家球會發放的金額",
    save: "儲存金額",
    saving: "正在儲存…",
    cancel: "取消",
    everyClub: (league) =>
      `這會修改 ${league} 向其中每家球會發放的金額，而不只是這家球會。遊戲會把它儲存在存檔中，但僅限本賽季：下個賽季會重新使用遊戲自己的金額。「變更記錄」中的「復原」可恢復原來的金額。`,
    infoLabel: "獎金變更能維持多久",
    invalid: (most) => `請輸入 0 到 ${most} 之間的整數金額。`,
    allNothing: "不發放任何獎金的階段將不再列出：請至少保留一個大於零的金額。",
    placeField: (place) => `聯賽第 ${format(place)} 名獎金`,
    changedIn: (league, groups) =>
      groups > 1 ? `${league} 的每家球會，共 ${format(groups)} 個小組` : `${league} 的每家球會`,
  },

  sponsorships: {
    title: "贊助合約",
    reading: "正在讀取球會的贊助合約…",
    none: "該球會沒有贊助合約。",
    perSeason: "每賽季",
    inAll: (amount: string) => `共 ${amount}`,
    years: (count) => `${format(count)} 年`,
    unnamed: (kind) => `類型 ${format(kind)}`,
    unnamedTitle: "這類合約尚未與遊戲畫面上的名稱對應",
    ended: "已結束",
    endedTitle: "在遊戲日期之前已結束：遊戲的贊助畫面不再列出它",
    falls: (percent) => `降級時減少 ${format(percent)}%`,
    rises: (percent) => `升入頂級聯賽時增加 ${format(percent)}%`,
    note: "合約在每個賽季開始時付款一次。遊戲的贊助畫面不顯示已結束的合約。",
    unavailableBuild: "還沒有人確認此遊戲版本存放贊助合約的位置，因此編輯器寧可不顯示，也不讀取錯誤的記憶體。",
    unavailableUnreadable: "編輯器在此遊戲版本預期的位置查找贊助合約，但找到的內容不像遊戲的資料，因此不顯示。",
  },

  clubRecords: {
    changeTitle: "更改或移除",
    save: "儲存",
    saving: "正在儲存…",
    remove: "移除",
    cancel: "取消",
    kind: "類型",
    start: "開始",
    end: "結束",
    perSeason: (amount: string) => `每賽季 ${amount}`,
    perYear: (amount: string) => `每年 ${amount}`,
    until: (day: string) => `至 ${day}`,

    deals: {
      add: "新增合約",
      addTitle: "新贊助合約",
      changeTitle: "贊助合約",
      kinds: {
        1: "主場球衣",
        3: "球場",
        4: "一般贊助",
        5: "個別電視轉播合約",
        7: "球會會員",
        8: "客場球衣",
        9: "額外球衣贊助商",
        11: "球衣背面",
        12: "球褲",
        13: "訓練球衣",
        14: "青年隊",
        15: "訓練場",
        16: "洲際賽事",
        19: "球衣袖",
        22: "球衣製造商",
        23: "球場",
      } as Readonly<Record<number, string>>,
    },

    debts: {
      title: "債務",
      none: "該球會沒有債務。",
      add: "新增債務",
      addTitle: "新債務",
      changeTitle: "債務",
      left: "尚欠金額",
      interest: "年利率",
      end: "還清日期",
      paid: "把這筆錢計入球會餘額",
      paidIn: (amount: string) => `${amount} 已計入餘額`,
      monthly: (amount: string) => `每月 ${amount}`,
      about: (amount: string) => `每月約 ${amount}`,
      interestShare: (percent: string) => `利息 ${percent}`,
      kinds: {
        0: "貸款",
        1: "銀行貸款",
        2: "球會主席貸款",
        3: "公司自願協議（CVA）",
        4: "球員工會貸款",
        5: "政府貸款",
        6: "球迷信託貸款",
        7: "贈與型貸款",
        8: "贈與型貸款（主席離任時償還）",
        9: "贈與型貸款（無須償還）",
        10: "貸款（升上頂級聯賽時償還）",
        11: "貸款（在頂級聯賽站穩後償還）",
        12: "球會董事貸款",
        13: "PIK 貸款（到期一次性償還）",
        14: "貸款（升上頂級聯賽時償還部分）",
        15: "其他債務",
        16: "抵押貸款",
      } as Readonly<Record<number, string>>,
    },

    ties: {
      title: "合作球會",
      none: "該球會沒有合作球會。",
      add: "新增球會",
      addTitle: "新增合作球會",
      changeTitle: "合作球會",
      pick: "搜尋球會",
      pickAnother: "另選一家",
      main: "主球會",
      affiliate: "附屬球會",
      purpose: "用途",
      fee: "主球會每年支付",
      comesWith: "附帶條件",
      kinds: {
        0: "對雙方都有利",
        0x10: "本地合作：共享訓練設施",
        0x20: "本地合作：租借球員",
        0x40: "國內合作：租借球員",
        0x80: "避開工作證規則",
        0x200: "雙方都有財務收益",
        0x400: "國際合作：租借球員",
        0x800: "附屬球會球員的優先購買權",
        0x1000: "雙方青訓都受益",
        0x4000: "派年輕球員去累積經驗",
        0x8000: "讓預備隊球員展示身手",
        0x10000: "派球員幫助升級",
        0x20000: "派球員幫助保級",
        0x40000: "共用青年隊",
      } as Readonly<Record<number, string>>,
      benefits: {
        2: "主球會可以外借球員過去",
        3: "主球會擁有球員的優先購買權",
        4: "附屬球會可以要求舉辦友誼賽，並保留門票收入",
        5: "附屬球會的青訓球員在主球會訓練",
        13: "主球會在附屬球會所在國家/地區賣出更多周邊商品",
        14: "兩家球會共享球探情報",
        16: "附屬球會可以使用主球會的訓練設施",
        17: "主球會可以租借附屬球會的球員",
        19: "主球會可以派年輕球員過去累積一線隊經驗",
        20: "主球會可以讓邊緣球員過去展示身手",
      } as Readonly<Record<number, string>>,
    },

    vision: {
      title: "球會願景",
      note: "董事會和球迷的要求。遊戲中的頁面會晚一天才顯示變更。",
      none: "對球會沒有任何要求。",
      season: "本賽季",
      culture: "球會文化",
      later: "往後賽季",
      add: "新增目標",
      addTitle: "新目標",
      changeTitle: "目標",
      askedBy: "提出者",
      board: "董事會",
      supporters: "球迷",
      goal: "目標",
      age: "年齡",
      years: "年數",
      between: (least: number, most: number) => `請輸入 ${least} 至 ${most} 之間的整數。`,
      importance: "重要程度",
      importances: { required: "必須達成", desired: "強烈期望", preferred: "偏好", favoured: "樂見" },
      unnamed: (kind: number) => `目標 ${format(kind)}`,
      goals: {
        0x01: "贏得該賽事",
        0x02: "取得參賽資格",
        0x03: "成功升級",
        0x04: "成為豪門以外的最佳球隊",
        0x05: "爭奪冠軍",
        0x06: "打進附加賽",
        0x07: "取得上半區排名",
        0x08: "成為站穩腳跟的球隊",
        0x09: "爭奪獎盃",
        0x0a: "打進後期階段",
        0x0b: "至少進入淘汰賽階段",
        0x0c: "打進正賽",
        0x0d: "贏得一項國內盃賽",
        0x0e: "爭奪一項國內盃賽冠軍",
        0x0f: "留在該賽事",
        0x10: "取得直接升級資格",
        0x1b: "爭取升級",
        0x1c: "努力避免墊底",
        0x1d: "努力避免降級",
        0x1e: "保持競爭力",
        0x1f: "保持競爭力",
        0x20: "取得中游排名",
        0x21: "保持競爭力",
        0x22: "通過該階段",
        0x23: "爭取升級",
        0x24: "避免降級",
        0x25: "避免墊底",
        0x26: "名列前茅",
        0x28: "做到財政自給自足",
        0x29: "修復球會的財務損害",
        0x2a: "增加商業收入",
        0x2b: "簽下年輕球員，培養後出售獲利",
        0x2c: "在薪資預算內運作",
        0x2d: "簽下球員再轉賣獲利",
        0x2e: "花掉原定轉會預算",
        0x2f: "削減薪資預算",
        0x3c: "成為國內聲望最高的球隊",
        0x3d: "成為所在大洲聲望最高的球隊",
        0x3e: "成為全世界聲望最高的球隊",
        0x3f: "維持球會的全球聲望",
        0x40: "提升球會的聲望",
        0x50: "轉會市場收支平衡",
        0x51: "# 歲以上球員的合約最多簽一年",
        0x52: "# 歲以上球員的合約最多簽兩年",
        0x53: "# 歲以上球員的合約最多簽三年",
        0x54: "一線隊球員的合約至少簽 # 年",
        0x55: "先賣後買",
        0x56: "不簽其他國籍的球員",
        0x57: "只能簽非洲球員",
        0x58: "不簽其他國籍的球員",
        0x59: "不簽其他國籍的門將",
        0x5a: "只能簽單一國籍的球員",
        0x5b: "不簽不會說當地語言的球員",
        0x5c: "不能簽任何球員",
        0x5d: "只能簽青訓畢業球員",
        0x5e: "透過出售球員回收資金",
        0x5f: "負轉會預算的經營模式",
        0x60: "遵守財政公平競賽（FFP）規定",
        0x63: "符合所有轉會目標",
        0x64: "簽下單一國籍的球員",
        0x65: "簽下在該國家/地區效力的球員",
        0x66: "簽下國內低級別聯賽的球員",
        0x67: "簽下高聲望球員",
        0x68: "為一線隊簽下未滿 # 歲的球員",
        0x69: "為未來簽下未滿 # 歲的球員",
        0x6a: "簽下國內對手的球員",
        0x6b: "不簽 # 歲以上的球員",
        0x78: "透過球會的青訓體系培養球員",
        0x79: "建立全國最佳青訓體系",
        0x7a: "建立該賽事中的最佳青訓體系",
        0x7b: "建立世界最佳青訓體系",
        0x7c: "為主球會培養球員",
        0x7d: "給一線隊球員上場時間",
        0x96: "踢進攻足球",
        0x97: "踢防守穩固的足球",
        0x98: "踢控球足球",
        0x99: "踢直接足球",
        0x9a: "充分利用定位球",
        0x9b: "踢有娛樂性的足球",
        0x9c: "踢防守反擊足球",
        0x9d: "踢高節奏壓迫足球",
        0xaa: "興建新球場",
        0xab: "擴建球場",
        0xac: "買下目前球場",
        0xb4: "壓過宿敵",
        0xb5: "若兩隊交手，壓過宿敵",
        0xb6: "面對宿敵時保持競爭力",
        0xb7: "若兩隊交手，面對宿敵時保持競爭力",
        0xb8: "聯賽排名高於宿敵",
        0xb9: "聲望高於宿敵",
      } as Readonly<Record<number, string>>,
    },

    kits: {
      title: "球衣",
      note: "遊戲中已有官方球衣的球會，仍會穿著官方球衣。",
      change: "更改顏色",
      dialogTitle: "球衣顏色",
      names: ["主場", "客場", "第三"],
      goalkeeper: "門將",
      club: "球會顏色",
      main: "主色",
      second: "副色",
      number: "號碼",
      parts: { shirt: "上衣", shorts: "球褲", socks: "球襪" },
    },
  },

  competitions: {
    substitutes: "替補",
    substitutesNote: "遊戲會將此規則用於本賽季的聯賽比賽；下賽季的階段會重新採用遊戲檔案中的規則。",
    substitutesUnavailable: "無法讀取換人規則。",
    substitutesMixed: "各階段的換人規則不同。",
    substitutesCounts: (n: string, u: string) => `替補名單 ${n} 人，可換 ${u} 人`,
    substitutesWindows: (w: string) => `，限 ${w} 次換人時機`,
    substitutesExtraTime: (e: string) => `，延長賽可多換 ${e} 人`,
    nav: "賽事",
    search: "按名稱、國家/地區或 UID 搜尋賽事",
    summary: (total: number, shown: number) =>
      total > shown ? `共 ${format(total)} 項賽事，顯示 ${format(shown)} 項` : `${format(total)} 項賽事`,
    empty: (query: string, filtered: boolean) => {
      if (query === "") {
        return filtered ? "該國家/地區沒有設有陣容規則的賽事。" : "未找到設有陣容規則的賽事。";
      }
      return filtered ? `該國家/地區沒有符合「${query}」的賽事。` : `沒有符合「${query}」的賽事。`;
    },
    reading: "正在從遊戲讀取各賽事的陣容規則…這需要幾秒鐘。",
    readAgain: "重新讀取",
    readAgainTitle: "重新從遊戲讀取規則",
    listNote: "只列出遊戲在此存檔中進行的賽事。",
    unavailableTitle: "沒有可顯示的陣容規則",
    unavailableBuild: "還沒有人確認此遊戲版本存放賽事陣容規則的位置，因此編輯器寧可不顯示，也不讀取錯誤的記憶體。",
    unavailableUnreadable: "編輯器在此遊戲版本預期的位置查找陣容規則，但找到的內容不像遊戲的資料，因此不顯示。",
    columns: {
      name: "賽事",
      nation: "國家/地區",
      level: "級別",
      rules: "規則",
      uid: "UID",
    },
    level: (level: number) => format(level),
    rulesCount: (current: number, next: number | null) =>
      next === null || next === current ? format(current) : `${format(current)} · ${format(next)}`,
    rulesCountTitle: "本賽季的陣容規則數；下賽季數量不同時一併顯示",
    international: "國際",
    filters: {
      nation: "國家/地區",
      allNations: "所有國家/地區",
    },
    title: "陣容規則",
    intro: "在此賽事中，陣容可註冊、或球隊單場比賽可選用的某類球員人數。誰算外籍或本土培養球員，由遊戲自行認定。",
    seasons: { current: "本賽季", next: "下賽季" },
    began: (year: number) => `${year} 年開始`,
    begins: (year: number) => `將於 ${year} 年開始`,
    noRules: "沒有陣容規則。",
    noNext: "遊戲中沒有下賽季的規則。",
    noneGiven: "遊戲沒有為這項賽事設定陣容規則，因此這裡沒有可修改的內容。",
    ruleColumns: {
      rule: "規則",
      where: "計入範圍",
      limit: "限制",
      value: "球員",
    },
    atMost: "最多",
    atLeast: "至少",
    scopes: {
      squad: "陣容",
      matchSquad: "比賽名單",
      eleven: "場上十一人",
      startingEleven: "正選十一人",
      bench: "替補席",
    },
    who: {
      squadSize: "陣容人數",
      foreign: "外籍球員",
      foreignExceptAsian: "外籍球員（亞洲球員除外）",
      foreignGoalkeepers: "外籍門將",
      nonEu: "非歐盟球員",
      domestic: "本國球員",
      domesticGoalkeepers: "本國門將",
      goalkeepers: "門將",
      outfield: "非門將球員",
      nonHomegrown: "非本土培養球員",
      youthContract: "青年合約球員",
      fullTime: "全職合約球員",
      amateur: "業餘球員",
      youthOrAmateur: "青年或業餘球員",
      trialists: "試訓球員",
      loans: "租借球員",
      internationals: "國際賽球員",
      otherTeam: "註冊於其他球隊的球員",
      firstTeam: "註冊於一線隊的球員",
      over: (age: number) => `${format(age)} 歲以上的球員`,
      under: (age: number) => `未滿 ${format(age)} 歲的球員`,
      domesticUnder: (age: number) => `未滿 ${format(age)} 歲的本國球員`,
      foreignOver: (age: number) => `${format(age)} 歲以上的外籍球員`,
      goalkeepersOver: (age: number) => `${format(age)} 歲以上的門將`,
      outfieldOver: (age: number) => `${format(age)} 歲以上的非門將球員`,
      homegrown: (from: "club" | "nation" | "clubOrNation", fromAge: number, toAge: number, butLoans: boolean) => {
        const ages = `${format(fromAge)}–${format(toAge)} 歲期間培養${butLoans ? "，不含租借" : ""}`;
        if (from === "club") {
          return `球會培養（${ages}）`;
        }
        return from === "nation" ? `本國培養（${ages}）` : `球會或本國培養（${ages}）`;
      },
      homegrownUnder: (age: number, fromAge: number, toAge: number) =>
        `未滿 ${format(age)} 歲的本國培養球員（${format(fromAge)}–${format(toAge)} 歲期間培養）`,
    },
    ageFrom: (age: number, day: string | null) => `${day === null ? "" : `截至 ${day} `}年滿 ${format(age)} 歲`,
    ageBelow: (age: number, day: string | null) => `${day === null ? "" : `截至 ${day} `}未滿 ${format(age)} 歲`,
    ageYearMore: "上賽季已在隊的球員可再大一歲",
    unnamedKind: (kind: number) => `類型 ${format(kind)} 的規則`,
    gameKey: (key: string) => `遊戲中此規則的名稱：${key}`,
    teamsFrom: (competition: string) => `來自 ${competition} 的球隊`,
    teamsFromUnknown: "來自其他級別的球隊",
    condition: (code: string) => `有條件（${code}）`,
    conditionTitle: "遊戲只在它自己的某個條件下才套用此規則，編輯器目前還無法說明該條件。",
    years: (from: number | null, to: number | null) => {
      if (from !== null && to !== null) {
        return from === to ? `${from}` : `${from}–${to}`;
      }
      return from !== null ? `${from} 年起` : `至 ${to} 年`;
    },
    yearsTitle: "該國規則適用此規則的賽季，按賽季開始的年份計",
    leftAlone: "保持不變",
    notSavedTitle: "存檔中沒有這條規則，因此變更會在載入存檔後消失：編輯器不會更動它",
    notACountTitle: "這是一筆金額，不是球員人數：編輯器不會更動它。",
    noneChangeable: "這些規則目前在任何日期都無法修改：編輯器只會修改它在存檔保存的規則中也找得到的規則，這樣載入存檔後變更仍然存在；而這項賽事的規則還沒有在其中找到。目前女子聯賽、美國職業足球大聯盟和部分盃賽屬於這種情況。",
    unsavedNote: "遊戲不會把這項賽事的規則保存在任何存檔裡：每次載入存檔以及每個新賽季，遊戲都會自行重新產生。因此編輯器會維持這裡的變更：將它寫入執行中的遊戲，為這個生涯記住它，並在每次連線或重新讀取資料時再次寫入。載入存檔後，請讓編輯器連線一次（或按「重新讀取資料」），變更才會恢復。在「變更記錄」中按「復原」即可停止維持。",
    heldTag: "維持中",
    heldTitle: (original: number) => `編輯器保持這個人數，並在每次讀取遊戲時再次寫入；遊戲原本的數值是 ${format(original)}`,
    savedDiffers: (value: number) => `存檔的規則中是 ${format(value)}`,
    savedDiffersTitle: "遊戲依照清單執行，並在載入時根據存檔的規則產生清單；在此變更會同時設定兩者",
    edit: "修改規則",
    editTitle: "修改此賽事陣容規則中的人數",
    save: "儲存規則",
    saving: "正在儲存…",
    cancel: "取消",
    invalid: (most: number) => `請輸入 0 到 ${format(most)} 之間的整數。`,
    shared: (names: string) => `這些規則同時也是 ${names} 的規則：變更也會影響它們。`,
    currentNote: (turn: string | null) =>
      `此處的變更在本賽季結束前有效${turn === null ? "" : `（賽季於 ${turn} 更替）`}。遊戲會立即按變更後的規則統計陣容；遊戲自己的畫面要過一天才會顯示。`,
    nextNote: (turn: string | null) =>
      `此處的變更會在賽季更替時${turn === null ? "" : `（${turn}）`}成為本賽季的規則，並在之後的賽季繼續保留，除非遊戲對更晚的賽季另有規則。遊戲的「下賽季」頁面會立即顯示變更。`,
    lasts: "變更會寫入遊戲所依據的清單，以及存檔中保存的該國規則，因此載入存檔後依然有效。對本賽季規則的變更會在賽季更替時結束，由下賽季的規則取代。在「變更記錄」中按「復原」可恢復原來的人數。",
    infoLabel: "陣容規則的變更能維持多久",
    ruleField: (season: string, rule: string) => `陣容規則，${season}：${rule}`,
    alsoFor: (count: number) =>
      count === 1 ? "同樣適用於另 1 項使用相同規則的賽事" : `同樣適用於另 ${format(count)} 項使用相同規則的賽事`,
    windows: {
      title: "轉會窗",
      info:
        "球會將立即按新日期進行轉會。截止日及相關新聞會在重新載入存檔後跟著更新。這些轉會窗適用於該國這些級別的所有聯賽。",
      reading: "正在讀取轉會窗…",
      none: "遊戲沒有為這項賽事的球會另設轉會窗。",
      columns: { window: "轉會窗", current: "本賽季", next: "下賽季" },
      kinds: { transfers: "轉會", freeAgents: "僅限自由球員" },
      open: "開放中",
      unknown: "由遊戲決定",
      fixedTitle: "這個轉會窗由遊戲自行決定：無法更改",
      change: "更改",
      changeOf: (window: string) => `更改轉會窗 ${window}`,
      opens: "開啟",
      closes: "關閉",
      later: "之後的賽季同樣適用",
      save: "儲存",
      saving: "正在儲存…",
      cancel: "取消",
      invalid: (first: string, last: string) => `需為 ${first} 至 ${last} 之間的兩個日期，且前者早於後者。`,
    },
  },
  app: {
    /** The small line under the name in the sidebar. */
    stage: "Beta",
    /** The settings menu at the right of the masthead: its name, and the headings of its two lists. */
    settingsLabel: "設定",
    languageLabel: "語言",
    currencyLabel: "貨幣",
    wagesLabel: "薪資",
    wagePeriods: {
      weekly: "週薪",
      monthly: "月薪",
      yearly: "年薪",
    },
    themeLabel: "主題",
    themeSystem: "跟隨系統",
    themeLight: "淺色",
    themeDark: "深色",
    themeNavy: "海軍藍",
    themeBlack: "純黑",
    themeContrast: "高對比",
    settingsBack: "返回",

    // The note at the foot of the sidebar; which one shows depends on the connection (see `ConnectionInfo.editable`).
    /** Connected, and the game was opened for writing. */
    noteEditable: "只有按下「套用」後，變更才會寫入遊戲。請先備份存檔。",
    /** Connected, but Windows did not allow writing. */
    noteReadOnly: "唯讀：Windows 不允許 FMLibreEditor 寫入遊戲。",
    /** Read-only because the game is a version FMLibreEditor was not checked with (see `compatibility`). */
    noteUnknownBuild: "唯讀：FMLibreEditor 尚未針對這個遊戲版本驗證過。",
    noteNotConnected: "在你編輯並套用之前，遊戲不會有任何變化。",

    // The status line and the busy texts beside it
    notConnected: "未連線",
    connected: "已連線",
    /** Beside the status line in a plain browser, where fixtures stand in for the game. */
    previewTag: "瀏覽器預覽 · 範例資料",
    /** In place of the game's date when it could not be read, and the note it shows on hover. */
    noDate: "沒有遊戲內日期",
    noDateTitle: "無法讀取遊戲內日期：不會顯示年齡，年齡篩選也找不到任何人。請檢查更新。",
    /** The button that reads the game again, once connected. */
    reload: "重新讀取資料",
    /** The button that looks for the game again, while not connected. */
    refresh: "重新整理",
    detecting: "正在尋找 Football Manager…",
    connecting: "正在讀取球員、職員和球會…",
    reloading: "正在重新讀取球員、職員和球會…",

    /**
     * The notice under the masthead once the game has loaded a save, or gone back to its main menu, since the data was
     * read (`SaveChangedNotice`), beside a Reload data button.
     */
    saveChanged: {
      title: "遊戲的存檔已變更",
      text:
        "自 FMLibreEditor 讀取遊戲以來，遊戲已載入存檔或返回主選單。在你重新讀取資料之前，它不會變更遊戲中的任何內容，也不會維持任何凍結：目前顯示的可能屬於另一個存檔。",
    },

    /** The notice after connecting to a save in which something was frozen before (`FrozenNotice`). */
    refrozen: {
      title: "已重新凍結上次的項目",
      /** When nothing could be frozen again. */
      waitingTitle: "上次凍結的項目目前暫停",
      /** `names` are the players' names, set apart by commas. */
      players: (names: string) => `球員屬性：${names}`,
      staff: (names: string) => `職員屬性：${names}`,
      clubs: (names: string) => `資金：${names}`,
      fitness: (names: string) => `體能和比賽敏銳度：${names}`,
      positions: (names: string) => `位置能力：${names}`,
      /** `names` are the stadiums' new names, given again. */
      stadiums: (names: string) => `球場名稱：${names}`,
      boosted: (names: string) => `比賽強化：${names}`,
      putBack: (names: string) => `比賽強化結束：${names}`,
      development: (names: string) => `成長速度：${names}`,
      putBackTitle: "屬性已恢復原樣",
      /** After the first few names. */
      more: (count: number) => `以及另外 ${format(count)} 項`,
      /** What was left for later: an update of the game, say. */
      waiting: (count: number) =>
        `已記住 ${format(count)} 項，但暫未凍結：FMLibreEditor 還不能寫入這個遊戲版本。`,
      dismiss: "關閉",
    },

    boostInfo: {
      label: "比賽強化如何運作？",
      note:
        "只用於一個比賽日：在球隊有比賽的那天勾選後，所有屬性會保持在最佳值，直到遊戲日期改變，再逐一恢復原樣。在此之前請保持應用程式開啟。",
    },

    /** The (i) beside every box that freezes something: how freezing works, and that the app has to stay open. */
    freezeInfo: {
      label: "凍結如何運作？",
      note:
        "凍結不會永久改變遊戲：FMLibreEditor 每 2 秒把遊戲扣掉的數值寫回去。因此只有在應用程式開啟並連線時才有效；關閉後，遊戲會繼續改變這些數值。應用程式會記住這個存檔中凍結了哪些項目，下次連線到該存檔時再次凍結。",
    },
    moreInfo: "更多資訊",

    /** The panel shown while not connected. */
    connect: {
      title: "連線到 Football Manager 27",
      intro: "FMLibreEditor 會在遊戲執行時讀取其記憶體。請啟動遊戲並載入存檔，然後連線。",
      notRunning: "Football Manager 27 尚未執行。",
      /** `error` is the answer of the Rust side, which stays in English. */
      openFailed: (error: string) => `無法開啟遊戲：${error}`,
      game: "遊戲",
      gameData: "遊戲資料",
      loaded: "已載入",
      stillLoading: "仍在載入，請等待主選單出現",
      process: "處理程序",
      pid: (pid: number) => `PID ${pid}`,
      several: "有多個遊戲正在執行；將使用第一個。",
      button: "連線並讀取球員、職員和球會",

      /** macOS: the bridge FM27 has to load before the app can reach it, and setting it up. */
      bridge: {
        title: "Bridge（macOS）",
        intro:
          "macOS 不允許任何應用程式進入其他應用程式的記憶體，因此必須由 FM27 自行交出記憶體。FM27 載入 FMLibreEditor 的 bridge 後就會這麼做：這是一個小型程式庫，不會攔截或變更遊戲中的任何內容，並且只把遊戲記憶體交給本應用程式。Steam 的啟動選項會讓 FM27 載入它。",
        library: "Bridge",
        installed: "已安裝",
        missing: "未安裝",
        launchOption: "啟動選項",
        set: "已在 Steam 中設定",
        notSet: "未設定",
        ready: "設定完成。請從 Steam 啟動 FM27（如果正在執行，請先關閉再重新啟動），載入存檔，然後連線。",
        steamRunning: "Steam 正在執行，執行期間啟動選項由它保管。請關閉 Steam，讓應用程式替你設定啟動選項，或自行在 Steam 中輸入。",
        setUp: "設定 bridge",
        remove: "移除 bridge",
        manual: "或者在 Steam 中以滑鼠右鍵點擊 Football Manager 27 ›「內容」›「一般」›「啟動選項」，然後輸入：",
        copy: "複製",
        copied: "已複製",
      },
    },
  },

  /** The graphics packs the pictures (club logos, faces, flags) come from: their status at the foot of the sidebar. */
  graphics: {
    /** While the app is still reading the packs, which takes a moment after it starts. */
    reading: "正在讀取圖片包…",
    /** What the packs hold: "Graphics: 68,131 club logos · 250 flags · 0 faces". */
    summary: ({ clubLogos, flags, faces }: Pick<GraphicsCounts, "clubLogos" | "flags" | "faces">) =>
      `圖片：${format(clubLogos)} 個隊徽 · ${format(flags)} 面旗幟 · ${format(faces)} 張頭像`,
    /** When the app found no pack, and under it where packs go. The folder itself is the hover text of both lines. */
    none: "找不到圖片包",
    noneHint: "隊徽和頭像包請放入 FM27 的 graphics 資料夾。",
    /** The game's own pictures, which are shown where the packs have none. */
    game: ({ clubLogos, flags, faces }: Pick<GraphicsCounts, "clubLogos" | "flags" | "faces">) =>
      `遊戲內建：${format(clubLogos)} 個隊徽 · ${format(flags)} 面旗幟 · ${format(faces)} 張頭像`,
    /** The hover text of that line. */
    gameHint: "圖片包中沒有的圖片，會改用遊戲內建的圖片。遊戲只有授權聯賽的圖片。",
  },

  /**
   * The notice under the masthead when the game is a version FMLibreEditor has no profile for, or some of the checks
   * it makes before writing did not pass (`CompatibilityNotice`).
   */
  compatibility: {
    /** The headline for a version without a profile; `game` as the status line names it. */
    unknownBuild: (game: string) => `FMLibreEditor 尚未針對 ${game} 驗證過`,
    unknownBuildText:
      "遊戲可能已更新。FMLibreEditor 已找到並檢查過遊戲資料，但在你允許之前，不會寫入未經測試的版本。新版 FMLibreEditor 通常會在數日內推出。",
    /** The headline when checks did not pass on a version the editor knows or may edit, and what may help. */
    failedTitle: "遊戲中的部分資料未通過檢查",
    reloadHint: "如果存檔仍在載入，請按下「重新讀取資料」再次檢查。",
    /** The in-game date did not check out: shown apart, as it leaves nothing read-only. */
    noDate: "遊戲內日期未通過檢查，因此不顯示年齡。",
    /** The other checks that did not pass, their names joined (see `checks`). */
    failed: (names: string) => `保持唯讀：${names}。`,
    failedCheck: (name: string, fit: number, sampled: number) =>
      `${name}（${format(sampled)} 項中 ${format(fit)} 項符合）`,
    /** Joins the names of the checks that did not pass. */
    join: (names: string[]) =>
      names.length <= 1 ? names.join("") : `${names.slice(0, -1).join("、")}和${names[names.length - 1]}`,
    allow: "仍要編輯",
    allowTitle: "開啟編輯，直到應用程式關閉或重新連線為止。請先備份存檔。",
  },

  diagnostics: {
    copy: "複製診斷資訊",
    copyTitle: "複製應用程式在遊戲中找到的資訊，用於回報問題；不含姓名或路徑",
    copied: "已複製",
    failed: (reason: string) => `無法複製診斷資訊：${reason}`,
  },

  /** What each check is about (`CheckKey`), as the notice lists the ones that did not pass and the errors name them. */
  checks: {
    gameDate: "遊戲內日期",
    players: "球員資訊",
    positions: "位置能力",
    attributes: "屬性",
    personality: "性格",
    liveValues: "體能、比賽敏銳度、疲憊度和士氣",
    contracts: "合約",
    teams: "球隊",
    staff: "職員",
    clubs: "球會",
    cohesion: "對球會的凝聚力",
    tactics: "戰術熟悉度",
  } satisfies Record<CheckKey, string>,

  /** New versions: the notice under the masthead, and the version and Check for updates at the foot of the window. */
  update: {
    /** The notice's headline, and what a check by hand found. */
    available: (version: string) => `FMLibreEditor ${version} 已推出`,
    youHave: (version: string) => `你的版本是 ${version}。`,
    /** Opens the release's page in the browser. */
    download: "下載",
    /** Downloads the new version's installer and runs it, where the app can update itself (see `can_self_update`). */
    install: "更新",
    installTitle: "下載並安裝新版本；應用程式將關閉，並在更新後重新啟動。",
    preparing: "正在準備…",
    /** `percent` is null while the size of the download is not known. */
    downloading: (percent: number | null) => (percent === null ? "正在下載…" : `正在下載… ${percent}%`),
    installing: "正在安裝：FMLibreEditor 將關閉，並在更新後重新啟動。",
    installFailed: (reason: string) => `更新失敗：${reason}。請前往發布頁面下載。`,
    notInstallable: "無法從這裡安裝此版本，請改到發布頁面下載。",
    /** Hides the notice until the app starts again. */
    later: "稍後",
    check: "檢查更新",
    checking: "正在檢查更新…",
    upToDate: "目前已是最新版本。",
    failed: "無法檢查更新。",
  },

  star: {
    title: "喜歡 FMLibreEditor 嗎？",
    text: "在 GitHub 上給它一顆星，能讓更多玩家看到它，也能讓它成長得更快。",
    star: "到 GitHub 給星",
    dismiss: "不用了",
  },

  /** Editing a person or a club: the Edit button, the inputs, and the footer under the profile. */
  edit: {
    /** A nation field's value whose name the app has not read: one no one in the lists belongs to. */
    unknownNation: "未知國家/地區",
    unknownCity: "未知城市",
    /** The button in the header of a profile that can be edited. */
    edit: "編輯",
    editTitle: "在遊戲中變更此資料頁的數值",
    /** Why editing did not start: the field table or the values could not be read. */
    startFailed: (reason: string) => `無法開始編輯：${reason}`,
    /** The name of a position's field, e.g. "ST rating"; `position` is its entry in `positions`. */
    positionRating: (position: string) => `${position} 能力`,
    /** Hover text of a changed input: the value it started from, as shown. */
    was: (value: string) => `原為 ${value}`,
    /** Hover text of an input that cannot be applied; `min` and `max` are the values it takes, as shown. */
    invalid: (min: number, max: number) => `請輸入 ${min} 至 ${max} 之間的整數`,
    /** The same for a date input; `from` and `to` are the earliest and the latest date it takes, as dates are shown. */
    invalidDate: (from: string, to: string) => `請輸入 ${from} 至 ${to} 之間的日期`,
    /**
     * The same for an amount of money, in whole units of the chosen currency; `from` and `to` are the least and the
     * most it takes, as amounts are shown.
     */
    invalidMoney: (from: string, to: string) => `請輸入 ${from} 至 ${to} 之間的整數金額`,
    /** The same for a percentage, in whole percent; `from` and `to` are the least and the most it takes, as shown. */
    invalidPercentage: (from: string, to: string) => `請輸入 ${from} 至 ${to} 之間的整數百分比`,
    /** After the input of a percentage: the game shows energy and match sharpness as 0–100%. */
    percent: "%",
    /** The two values of a yes-or-no field, as the lists of changes and the hover text of its checkbox say them. */
    yes: "是",
    no: "否",
    /**
     * What an input that may be left empty reads as then, in its hint, the hover text and the lists of changes:
     * "Squad number 20 → none". The profile itself shows a dash for it (`profile.none`).
     */
    none: "無",

    // The footer
    footer: "編輯中",
    changes: changeCount,
    /** After the number of changes, while some inputs hold values that cannot be applied. */
    invalidCount: (count: number) => `${count} 項無效`,
    /** Opens the list of the changes Apply would write. */
    review: "檢視變更",
    reviewList: "待套用的變更",
    /** Puts the inputs back to the values the game has. */
    discard: "放棄",
    apply: "套用",
    applying: "正在套用…",
    /** Hover text of Apply while an input holds a value that cannot be written. */
    applyBlocked: "請先修正無效的值",
    /** Leaves edit mode. */
    done: "完成",
    /** Takes the place of the buttons when leaving (Done, close, another row) would lose `count` changes. */
    confirmDiscard: (count: number) => `放棄 ${changeCount(count)}？`,
    keepEditing: "繼續編輯",

    // After Apply
    applied: (count: number) => `已套用 ${changeCount(count)}`,
    /** Every value asked for was the game's already. */
    nothingToChange: "無需變更：遊戲中的值已經是這些了。",
    /** A change the game refused; `label` is the field's name (see `fieldLabel`) and `reason` the game's answer. */
    refused: (label: string, reason: string) => `${label}：${reason}`,
    rereadFailed: (reason: string) => `無法讀回數值：${reason}`,
    dismiss: "關閉",
  },

  /** The Changes view: what was written to the game this session. */
  changes: {
    /** The entry in the sidebar. */
    nav: "變更記錄",
    title: "變更",
    hint:
      "由新到舊排列。應用程式會保存每個生涯的變更，重新啟動後仍會列出。只有遊戲中仍是當初寫入的值時，才能復原變更。",
    /** Under the hint, when the list holds changes from earlier sessions: how many, and how many of them the game did not hold. */
    earlierNote: (count: number, missing: number) =>
      `${changeCount(count)}來自先前的工作階段` + (missing > 0 ? `，其中 ${format(missing)} 項在讀取資料時不在遊戲中` : "") + "。其中的轉會、治癒、身分關聯、條款和姓名變更只保留為歷史記錄，無法復原。",
    /** The small tag after the name of an earlier change, and its hover text. */
    earlierTag: "先前",
    earlierTitle: "在應用程式上次連線之前寫入，保存在此生涯的歷史記錄中",
    /** Under the status of an earlier change: whether the game held its value when the data was last read. */
    inGame: "在遊戲中",
    inGameTitle: "上次讀取資料時，遊戲中是這個值",
    notInGame: "不在遊戲中",
    notInGameTitle: "上次讀取資料時不在遊戲中：變更後沒有存檔，或遊戲後來改了這個值",
    /** In the place of Undo for an earlier change that cannot be undone from here, and its hover text. */
    historyOnly: "歷史",
    historyOnlyTitle: "在應用程式上次連線之前作出：復原它需要當時的遊戲記憶體",
    /** Under a mass edit: how many of its earlier changes the game did not hold. */
    batchNotInGame: (count: number) => `${format(count)} 項不在遊戲中`,
    /** Empties the list and the history of the career; the question that asks first, and its two answers. */
    clearHistory: "清除歷史",
    clearHistoryTitle: "清空此清單並忘記這個生涯的歷史記錄；變更仍保留在遊戲中",
    confirmClear: "要清除這個生涯的歷史記錄嗎？變更仍保留在遊戲中，但無法再從這裡復原。",
    keepHistory: "保留",
    clearConfirm: "清除",
    /** Under the hint: a change shows in the game only after it has moved on once. */
    continueHint: "遊戲推進後才會顯示變更：請在遊戲中按「繼續」。",
    /** Under a move to another club that was a swap: the player who went the other way. */
    swappedWith: (name: string) => `與 ${name} 互換`,
    /** Under a move that released a player of the new club to make room: that player. */
    released: (name: string) => `${name} 已解約`,
    workPermit: (name: string) => `已為 ${name} 取得工作證`,
    noWorkPermit: (name: string) => `${name} 需要工作證，但無法取得`,
    /** Under a transfer that had a fee: the amount, written out. */
    fee: (amount: string) => `轉會費 ${amount}`,
    arranged: (date: string) => `遊戲會在 ${date} 辦理轉會`,
    arrangedLoan: (day: string, until: string) => `遊戲會在 ${day} 辦理租借，至 ${until}`,
    calledOff: (date: string) => `已取消約定於 ${date} 的轉會`,
    changedMove: (date: string) => `已更改約定於 ${date} 的轉會`,
    revised: (term: string, from: string, to: string) => `${term}：${from} → ${to}`,
    revisedTerms: { day: "日期", fee: "轉會費", wage: "薪資", expires: "合約到期", clauses: "條款已更改" },
    registered: "已註冊",
    notRegistered: "未註冊",
    /** Under a recall from loan that took the loan's option to buy away, which its undo writes back. */
    optionRemoved: (amount: string) => `已移除買斷選項（${amount}）`,
    /** What a heal changed, in the place of its values: `count` is how many injuries the player had. */
    healed: (count: number) => `已治癒 ${format(count)} 處傷病`,
    /** The same for lifting bans: `count` is how many bans the player had. */
    lifted: (count: number) => `已解除 ${format(count)} 次禁賽`,
    /** The same for removing recurring injuries. */
    recurringRemoved: (count: number) => `已移除 ${format(count)} 處復發性傷病`,
    /** What keeping a player from retiring changed: the date he was to retire on, or none when only his traits changed. */
    keptPlaying: (date: string | null) => (date === null ? "會繼續踢球" : `已阻止其於 ${date} 退役`),
    /** The line beside the title; `undone` of the `total` changes were undone. */
    count: (total: number, undone: number) => {
      const count = changeCount(total);
      return undone === 0 ? count : `${count} · 已復原 ${undone} 項`;
    },
    empty: "還沒有變更。開啟球員、職員或球會後選擇「編輯」，或在清單中使用「批次編輯」。",
    columns: {
      time: "時間",
      /** The player, member of staff or club the change was made to. */
      name: "姓名",
      field: "欄位",
      before: "之前",
      after: "之後",
      lasts: "持續",
      status: "狀態",
    },
    /** The small tag after a name. */
    kinds: { player: "球員", staff: "職員", club: "球會", nationalTeam: "國家隊", competition: "賽事" } satisfies Record<EditEntity, string>,
    /** Hover text of a change of an attribute: the values as stored; `change` is from `valueChange`. */
    stored: (change: string) => `遊戲儲存為：${change}`,
    undone: (time: string) => `已於 ${time} 復原`,
    undo: "復原",
    /** Hover text of Undo; `label` is the field's name. */
    undoTitle: (label: string) => `將 ${label} 的原值寫回遊戲`,
    /** The small tag after the fields a mass edit changed: a mass edit is one row of the list. */
    batch: "批次編輯",
    /** Under those fields: how many changes the mass edit made, and how many of them are not undone. */
    batchCount: (total: number, remaining: number) =>
      remaining === 0
        ? `${changeCount(total)} · 已全部復原`
        : `${changeCount(total)} · 還有 ${format(remaining)} 項未復原`,
    /** Opens the list of the changes of a mass edit under its row, and closes it again. */
    showChanges: "顯示變更",
    hideChanges: "隱藏變更",
    /** Undoes the whole mass edit. */
    undoBatch: "復原批次編輯",
    /** Hover text of Undo mass edit; `remaining` is how many of its changes are not undone yet. */
    undoBatchTitle: (remaining: number) =>
      `將本次批次編輯前的值寫回遊戲（仍有 ${format(remaining)} 項保持修改狀態）`,

    // Pages: the list, and the changes of a mass edit that is open, are shown a page at a time.
    /** The names of the two groups of buttons for assistive technology. */
    pages: "清單分頁",
    batchPages: "本次批次編輯的變更分頁",
    previous: "上一頁",
    next: "下一頁",
    /** Between the buttons: the rows on show and how many there are, e.g. "101–200 of 450". */
    range: (first: number, last: number, total: number) => `${format(first)}–${format(last)} / ${format(total)}`,

    // Search and filters
    /** The search box: what it looks through. Its name for assistive technology is the same. */
    searchPlaceholder: "按姓名、UID、欄位、球會或備註搜尋變更",
    /** The name of the three buttons that choose which sessions' changes are listed, for assistive technology. */
    sessionGroup: "工作階段",
    sessions: { all: "全部", this: "本次工作階段", earlier: "先前的工作階段" },
    /** The check boxes: only changes still in place, and only earlier ones the game did not hold; their hover text. */
    notUndone: "未復原",
    notUndoneTitle: "只顯示仍然有效的變更",
    notInGameFilterTitle: "只顯示上次讀取資料時不在遊戲中的先前變更",
    /** Takes the search text and every choice away. */
    clearFilter: "清除篩選",
    /** The line beside the title while a search or a filter is on: `matching` of the `total` changes, `undone` of those undone. */
    filteredCount: (matching: number, total: number, undone: number) => {
      const count = `${changeCount(total)}中的 ${format(matching)} 項符合`;
      return undone === 0 ? count : `${count} · 已復原 ${format(undone)} 項`;
    },
    /** Under a mass edit while a search or a filter is on: how many of its changes they leave. */
    batchMatching: (matching: number, total: number) => `${format(total)} 項中有 ${format(matching)} 項符合`,
    /** In the place of the list when the search and the filters leave no change. */
    noMatches: "沒有變更符合搜尋和篩選條件。",

    lasting: { save: "存檔中", season: "本賽季", open: "應用程式開啟時" },
    lastingTitle: {
      save: "遊戲存檔後就會保留。",
      season: "直到遊戲準備下個賽季。",
      open: "遊戲載入存檔時會恢復成自己的值；應用程式連線期間會再次寫入。",
    },
    addNote: "新增備註",
    editNote: "編輯備註",
    pickAll: "選取所有顯示的變更",
    pickChange: "選取此變更",
    picked: (count: number) => `已選 ${format(count)} 項`,
    undoPicked: "復原所選項目",
    clearPicked: "清除",
    redo: "重做",
    redoTitle: "將該值再次寫入，作為一項新變更。",
    mark: "標記",
    markPlaceholder: "標記名稱",
    addMark: "新增",
    saveAs: "另存為…",
    saveName: "名稱",
    asTemplate: "範本",
    asTemplateTitle: "儲存這些數值，可套用到任何人",
    asPackage: "變更包",
    asPackageTitle: "儲存這些變更，可在任何生涯中套用到相同的人員和球會",
    packageTag: "變更包",
    templatePlaceholder: "範本名稱",
    saveTemplateButton: "儲存",
    templateSaved: (name: string) => `已存為「${name}」`,
    markSince: (count: number) => `此後：${changeCount(count)}`,
    undoSince: "復原此後的變更",
    undoSinceTitle: "復原編輯器在此標記之後寫入的內容。遊戲在此期間自行作出的改變會保留。",
    removeMark: "移除標記",
    undoUntilLoad: "在遊戲載入存檔或應用程式關閉之前，都可以復原。",
    undoUntilMove: "在遊戲辦理轉會之前，都可以復原。",
  },

  /** Exporting players or clubs to a file: the button in the toolbar of the player and club lists and its dialog. */
  export: {
    button: "匯出",
    buttonTitle: {
      player: "將目前清單中的球員匯出為 CSV 或 JSON 檔案。",
      staff: "將目前清單中的職員匯出為 CSV 或 JSON 檔案。",
      club: "將目前清單中的球會匯出為 CSV 或 JSON 檔案。",
    } satisfies Record<ExportEntity, string>,
    title: { player: "匯出球員", staff: "匯出職員", club: "匯出球會" } satisfies Record<ExportEntity, string>,
    /** What the export covers: everything the list's search and filters select, in its order. */
    scope: (entity: ExportEntity, count: number) =>
      count === 0
        ? `沒有符合搜尋和篩選條件的${entityNouns[entity]}。`
        : `${entityCount[entity](count)}：符合清單的搜尋和篩選條件，並依清單順序排列。`,
    formatLabel: "格式",
    formats: {
      csv: "CSV，逗號分隔",
      csvSemicolon: "CSV，分號分隔",
      json: "JSON",
    } satisfies Record<ExportFormat, string>,
    formatHints: {
      csv: "適用於大多數試算表和指令碼",
      csvSemicolon: "適用於以逗號作小數點的 Excel，例如土耳其文、西班牙文或德文版",
      json: {
        player: "供指令碼使用：位置、屬性和性格各自為獨立物件",
        staff: "供指令碼使用：屬性、性格和合約各自為獨立物件",
        club: "供指令碼使用：球迷、設施、球場和財務各自為獨立物件",
      } satisfies Record<ExportEntity, string>,
    },
    contents: {
      player:
        "匯出每名球員的能力、位置與位置評分、1–20 級的屬性（包括隱藏屬性）、性格、聲望、國際賽出賽次數，以及合約與其條款，並附上遊戲內日期。另外還有球會及其 UID、是否為女子球員或新生代球員；租借中的球員則另有所屬球會和租借最後一天。金額以英鎊表示，與遊戲的記錄一致。遊戲不會有任何變更。",
      staff:
        "匯出每名職員的職位和僱主、能力、1–20 級的屬性、性格、聲望和合約（薪資與日期），並附上遊戲內日期。金額以英鎊表示，與遊戲的記錄一致。遊戲不會有任何變更。",
      club:
        "匯出每家球會的國家/地區、聯賽、聲望、成立年份、季票、社群媒體追蹤人數、球迷構成與特質、設施、球場及財務（餘額、轉會預算、每週薪資支出、薪資預算和票價），並附上遊戲內日期。FM 只為正在進行的聯賽中的球會保存財務資料。金額以英鎊表示，與遊戲的記錄一致。遊戲不會有任何變更。",
    } satisfies Record<ExportEntity, string>,
    export: "匯出",
    exporting: "正在匯出…",
    /** After the export: what was written, and where. */
    done: (entity: ExportEntity, count: number, file: string) => `已將 ${entityCount[entity](count)} 匯出到 ${file}`,
    folder: (folder: string) => `位於 ${folder}`,
    skipped: (entity: ExportEntity, count: number) => {
      const changed = entityCount[entity](count);
      return (
        `有 ${changed}在讀取期間於遊戲中發生變化，因此未匯出。`
      );
    },
    open: "開啟",
    openTitle: "用系統預設的應用程式開啟檔案",
    show: "在資料夾中顯示",
    showTitle: "在所在資料夾中顯示檔案",
    close: "關閉",

    /** The export of "My club": the players of the shown team, or of all of the club's teams. */
    squad: {
      buttonTitle: "將球會的球員匯出為 CSV 或 JSON 檔案。",
      choiceLabel: "球隊",
      allTeams: "球會的所有球隊",
      teamScope: (count: number) =>
        count === 0 ? "這支球隊沒有球員。" : `${entityCount.player(count)}：目前顯示的球隊的所有球員，由能力最高者排起。`,
      allScope: (count: number) =>
        count === 0 ? "球會的球隊沒有球員。" : `${entityCount.player(count)}：球會所有球隊的球員，每人只列一次，由能力最高者排起。`,
    },

    /** The export of the Changes view: a CSV file of the changes its search and filters show. */
    changes: {
      buttonTitle: "將清單中顯示的變更寫入 CSV 檔案",
      title: "匯出變更",
      /** What the export covers: everything the list's search and filters select, or, with none on, the whole history. */
      scope: (count: number, filtering: boolean) =>
        count === 0
          ? "沒有符合搜尋和篩選條件的變更。"
          : filtering
            ? `${changeCount(count)}：符合搜尋和篩選條件，最新的在前。`
            : `${changeCount(count)}：這個生涯的完整歷史，最新的在前。`,
      contents:
        "每項變更的時間（本地時間，附與 UTC 的時差）、姓名和 UID、欄位、舊值和新值（包括遊戲的儲存值和此處的顯示值）、清單在其下方顯示的說明、所屬的批次編輯、復原時間，以及是否來自先前的工作階段、是否在遊戲中。遊戲不會有任何變更。",
      done: (count: number, file: string) => `已將 ${changeCount(count)} 匯出到 ${file}`,
    },
  },

  /** Mass editing: the button in the toolbar of a list and the dialog it opens. */
  massEdit: {
    /** The button in the toolbar of the player, staff and club lists. */
    button: "批次編輯",
    buttonTitle: "先預覽，再變更清單所示全部項目的數值",
    title: {
      player: "批次編輯球員",
      staff: "批次編輯職員",
      club: "批次編輯球會",
    } satisfies Record<Entity, string>,

    // What it applies to
    /** `total` is the list's: the search and the filters of the list select them. */
    scope: (entity: Entity, total: number) =>
      `清單目前顯示的 ${entityCount[entity](total)}（依搜尋和篩選條件）`,
    /** After the scope, when the list shows only the first `shown` rows of its `total`. */
    scopeAll: (shown: number) => `這是全部符合結果，不只是螢幕上顯示的前 ${format(shown)} 列。`,
    scopeClub: (entity, total, club) => `${club} 的 ${entityCount[entity](total)}`,
    scopeNone: (entity: Entity) =>
      `沒有符合搜尋和篩選條件的${entityNouns[entity]}，因此沒有可變更的項目。`,
    /** `limit` is the most one mass edit takes. */
    scopeTooMany: (entity: Entity, total: number, limit: number) =>
      `清單目前顯示的 ${entityCount[entity](total)}超過單次批次編輯上限（${format(limit)}）。請先縮小搜尋或篩選範圍。`,
    loadingFields: "正在讀取欄位…",
    fieldsFailed: (reason: string) => `無法讀取欄位：${reason}`,
    applyTo: "套用對象",
    targetPicked: (count) => `已選取的列（${format(count)}）`,
    targetView: (count) => `畫面上的列（${format(count)}）`,
    targetAll: (count) => `所有符合項（${format(count)}）`,
    scopePicked: (entity, total) => `清單中已選取的 ${entityCount[entity](total)}`,
    scopeView: (entity, total) => `清單中畫面上的 ${entityCount[entity](total)}`,

    // The fields to change
    /** The groups of the field select, in the order the dialog lists them. */
    groups: {
      ability: "能力",
      technical: "技術屬性",
      mental: "心理屬性",
      physical: "身體屬性",
      goalkeeping: "守門屬性",
      hidden: "隱藏屬性",
      feet: "左右腳",
      coaching: "執教屬性",
      knowledge: "知識屬性",
      medical: "醫療屬性",
      positions: "位置",
      personality: "性格",
      reputation: "聲望",
      international: "國際賽",
      contract: "合約",
      facilities: "設施",
      finances: "財務",
      supporters: "球迷",
      stadium: "球場",
      traits: "習慣",
      /** A player's energy, match sharpness and morale: the Medical group of his profile. */
      health: "醫療",
      /** Whatever the other groups do not have, e.g. a player's height. */
      other: "其他",
    },
    fieldsLabel: "要修改的欄位",
    /** The name of a row of the dialog for assistive technology; `position` counts from 1. */
    row: (position: number) => `第 ${position} 項變更`,
    field: "欄位",
    operation: "操作",
    operations: {
      set: "設為",
      add: "增加",
      percent: "按百分比調整",
      atLeast: "至少",
      atMost: "至多",
      addYears: "增加年數",
    } satisfies Record<OperationKind, string>,
    values: {
      set: "數值",
      add: "數量",
      percent: "百分比",
      atLeast: "數值",
      atMost: "數值",
      addYears: "年數",
    } satisfies Record<OperationKind, string>,
    addTitle: "加到每個顯示數值上；負數則為減去",
    /** The same for a percentage: the amount is in percentage points, not a percent of the value (that is Scale). */
    addPointsTitle: "加到每個數值上的百分點（70% 加 10 得 80%）；負數則為減去",
    /** The hint in an empty value input: what it takes. */
    rangeHint: (min: number, max: number) => `${format(min)}–${format(max)}`,
    /** The same for an amount, which may be negative: up to `max` either way. */
    amountHint: (max: number) => `±${format(max)}`,
    /** After the input of a Scale: the number is a percent of the value the game has now. */
    ofCurrent: "目前值的百分比",
    percentTitle: "目前值的百分比：100 保持不變，110 增加十分之一，50 減半",
    /** Hover text of an amount that cannot be applied; `min` and `max` are what it takes. */
    addYearsTitle: "加到每個日期上的年數；負數則往前推，2 月 29 日可能變成 2 月 28 日",
    years: "年",
    invalidAdd: (min: number, max: number) => `請輸入 ${format(min)} 至 ${format(max)} 之間的整數`,
    invalidPercent: (min: number, max: number) => `請輸入 ${min} 至 ${max} 之間的整數百分比`,
    invalidYears: (min: number, max: number) => `請輸入 ${format(min)} 至 ${format(max)} 之間的整數年數`,
    /** A date cannot be added to or scaled. */
    dateSetOnly: "日期只能直接設定或按年數調整",
    yearsDateOnly: "只有日期可以按年數調整",
    addField: "新增欄位",
    /** Hover text of Add a field when the rows are full; `max` is how many fields one mass edit changes. */
    addFieldFull: (max) => `一次最多 ${max} 個欄位`,
    remove: "移除此欄位",
    /** Hover text of Remove on the only row. */
    removeLast: "至少需要一個欄位",

    // The preview
    preview: "預覽",
    previewing: "正在產生預覽…",
    /** Beside Preview while it cannot be pressed. */
    previewBlocked: "請為每個欄位填入有效的值，才能預覽",
    /** "312 changes for 140 of 237 players · 97 already have these values · 12 values left alone". */
    summary: (entity: Entity, preview: MassPreview) =>
      [
        preview.changes === 0
          ? "沒有變更"
          : `${changeCount(preview.changes)} · ${format(preview.targets - preview.unchanged)} / ` +
            entityCount[entity](preview.targets),
        preview.unchanged > 0 &&
          (preview.unchanged === 1
            ? "1 個對象原本已是這些值"
            : `${format(preview.unchanged)} 個對象原本已是這些值`),
        preview.skippedCount > 0 && valuesLeftAlone(preview.skippedCount),
      ]
        .filter(Boolean)
        .join(" · "),
    tableLabel: "批次編輯將作出的變更",
    columns: { name: "姓名", field: "欄位", change: "變更", reason: "原因" },
    /** Under a table or a list that shows only the first rows; `count` is how many more there are. */
    more: (count: number) => `以及另外 ${format(count)} 項`,
    /** The line that opens the list of the values left alone. */
    skippedHeading: valuesLeftAlone,
    skippedLabel: "批次編輯會保持不變的值",

    // Apply and undo
    apply: "套用",
    applying: "正在套用…",
    /** Hover text of Apply; `changes` is how many values it writes. */
    applyTitle: (changes: number) => `將 ${changeCount(changes)} 寫入遊戲`,
    applyFirst: "請先預覽批次編輯",
    applyNothing: "預覽中沒有需要寫入的變更",
    /** Nothing changes in the game until Apply. */
    hint: "按下「套用」後才會修改遊戲。",
    applied: (count: number) => (count === 0 ? "沒有寫入任何變更" : `已套用 ${changeCount(count)}`),
    /** A change the game refused: who, which field (see `fieldLabel`) and the game's answer. */
    failure: (name: string, label: string, reason: string) => `${name} · ${label}：${reason}`,
    undo: "復原本次批次編輯",
    undoing: "正在復原…",
    undoTitle: "將這次批次編輯前的值寫回遊戲",
    undone: (count: number) => (count === 0 ? "沒有復原任何變更" : `已復原 ${changeCount(count)}`),
    /** A change an undo could not take back: `who` names the person and the field, or the change by its number. */
    undoFailure: (who: string, reason: string) => `${who}：${reason}`,
    changeNumber: (id: number) => `變更 ${id}`,
    close: "關閉",
  },

  /** Comparing players: the button in a player's profile, the tray under the player list and the dialog. */
  comparison: {
    /** The button in the header of a player's profile. */
    compare: "比較",
    /** Hover text of that button while the player is not in the comparison, and while they are. */
    add: "加入比較",
    remove: "從比較中移除",
    /** Hover text of the button while the comparison is full and cannot take this player; `max` is its size. */
    full: (max: number) => `最多可比較 ${max} 名球員。請先移除一名球員，再新增此球員。`,

    // The tray under the player list
    trayLabel: "要比較的球員",
    /** The name and hover text of the × on a player's chip. */
    removePlayer: (name: string) => `從比較中移除：${name}`,
    clear: "清除",
    /** The button that opens the dialog; `count` is how many players are picked. */
    open: (count: number) => `比較（${count}）`,

    // The dialog
    title: "球員比較",
    /** Under the title: what the highlight in the table means. */
    hint: "每列會醒目顯示最佳值：通常是最高值；若數值越低越好，則為最低值。",
    /** What the dialog says when fewer than two players are picked. */
    tooFew: "請至少加入兩名球員才能比較。",
    pick: "選擇要比較的球員",
    pickHint: (max) => `搜尋並選擇球員。最多可並排比較 ${max} 名球員。`,
    loading: "正在讀取球員…",
    tableLabel: "所比較球員的數值",
    /** Said after the highlighted value of a row, for assistive technology. */
    highest: "最高",
    lowest: "最低",
    /** The heading of the rows with the positions, height, reputation and contract. */
    profile: "資料頁",
    close: "關閉",
  },

  /**
   * Moving a player to another club, or swapping him with a player of another club: the button in his profile and the
   * dialog it opens.
   */
  move: {
    /** The button in the header of a player's profile. */
    button: "轉會",
    buttonTitle: "在遊戲中將這名球員轉會到其他球會，也可設定轉會費",

    several: {
      title: (count: number) => `轉會 ${format(count)} 名球員`,
      note: "每人的薪資和合約到期日保持不變。",
      when: "時間",
      whens: { next: "隔天", day: "指定日期", now: "現在，由編輯器執行" },
      fee: "每名球員的轉會費",
      fees: { none: "無", same: "相同金額", value: "身價百分比" },
      summary: (able: number, total: number, money: string | null, date: string | null) =>
        [
          able === total ? `${format(total)} 人都可以轉會` : `${format(total)} 人中有 ${format(able)} 人可以轉會`,
          money !== null && `共 ${money}`,
          date !== null && `遊戲將於 ${date} 辦理`,
        ]
          .filter(Boolean)
          .join(" · "),
      table: "球員、各自的費用，或無法轉會的原因",
      undoNote: "在遊戲辦理轉會之前，都可以復原。",
      move: (count: number) => `轉會 ${playerCount(count)}`,
      moveNone: "轉會",
      working: "正在轉會…",
      moved: (count: number) =>
        count === 0 ? "沒有球員轉會" : count === 1 ? "已轉會 1 名球員" : `已轉會 ${format(count)} 名球員`,
      arranged: (count: number) =>
        count === 0 ? "沒有安排轉會" : count === 1 ? "已安排 1 筆轉會" : `已安排 ${format(count)} 筆轉會`,
    },
    // The dialog
    title: "轉會",
    /** The club the player is at, and the club he moves to (or, in a swap, goes to). */
    from: "轉出",
    to: "轉入",

    // The switch at the top of the dialog: a move to a club, or a swap with one of its players.
    /** Its name for assistive technology. */
    modeLabel: "轉會、租借、立即轉隊或交換",
    modeMove: "立即轉隊",
    modeSwap: "與球員互換",
    modeArrange: "轉會",
    arrangeNote:
      "遊戲會在當天辦理這筆轉會，就像辦理它自己的轉會一樣：他的履歷會保留本賽季在原球會的比賽，並列出新球會及轉會費，費用由遊戲支付。",
    moveNote: "編輯器會立刻讓他轉隊。遊戲的履歷不會列出這次轉會：本賽季會算在新球會名下，也沒有轉會費。",
    arrangeUnavailable:
      "這個遊戲版本或這個系統不支援由編輯器安排、遊戲辦理的轉會：「立即轉隊」會立刻讓他轉隊。",
    arrangeChecking: "正在檢查轉會…第一次需要幾秒鐘尋找遊戲的轉會資料。",
    moveDay: "轉會日期",
    moveDayNext: "遊戲中的隔天；也可以選更晚的日期",
    moveDayLater: "在那之前他仍為原球會效力",
    moreTerms: "附加條款",
    instalments: "分期付款",
    instalmentsNote: "在轉會費之外，分期等額支付",
    instalmentsOver: "付款期限",
    months: (count: number) => `${count} 個月`,
    instalmentsLine: (amount: string, months: number) => `分期付款 ${amount}，${months} 個月`,
    wageContribution: "薪資分擔",
    wageContributionNote: "他離開的球會繼續支付的薪資",
    wageContributionLine: (amount: string) => `原球會繼續支付 ${amount}`,
    buyBack: "回購價格",
    buyBackNote: "他離開的球會可以用此價格再次簽下他：不限日期，或限定在兩個日期之間",
    buyBackFrom: "開始",
    buyBackUntil: "結束",
    buyBackDays: "請填寫兩個日期（較早的在前），或兩個都不填",
    buyBackLine: (amount: string, from: string | null, until: string | null) =>
      from !== null && until !== null ? `回購價格 ${amount}，${from} 至 ${until}` : `回購價格 ${amount}`,
    bonusAdd: "增加獎金",
    bonusRemove: "移除這項獎金",
    bonusAmount: "金額",
    bonusFor: "支付條件",
    bonusCount: "次數",
    bonusCompetition: "賽事",
    bonusKind: {
      leagueAppearances: "聯賽出賽達到次數後",
      eachAppearance: "每次聯賽出賽",
      leagueGoals: "聯賽進球達到數目後",
      caps: "國際賽出賽達到次數後",
      winning: "贏得賽事",
      promotion: "升級",
      survival: "避免降級",
    },
    bonusLine: {
      leagueAppearances: (amount: string, count: number) => `聯賽出賽 ${count} 次後支付 ${amount}`,
      eachAppearance: (amount: string, count: number) => `每次聯賽出賽支付 ${amount}，最多 ${count} 次`,
      leagueGoals: (amount: string, count: number) => `聯賽攻入 ${count} 球後支付 ${amount}`,
      caps: (amount: string, count: number) => `國際賽出賽 ${count} 次後支付 ${amount}`,
      winning: (amount: string, competition: string) => `贏得 ${competition} 後支付 ${amount}`,
      promotion: (amount: string, competition: string) => `從 ${competition} 升級後支付 ${amount}`,
      survival: (amount: string, competition: string) => `在 ${competition} 成功保級後支付 ${amount}`,
    },
    bonusUnknown: "賽事",
    movesOn: (date: string) => `遊戲會在 ${date} 辦理轉會`,
    sellOn: "下次轉會費分成百分比",
    sellOnTip: "這名球員再次出售時，賣方球會可獲得轉會費的這個比例。",
    sellOnSummary: (percent: number) => `下次轉會費的 ${percent}%`,
    sellOnInvalid: "請輸入 1 到 50 之間的百分比。",
    profitShare: "下次轉會利潤分成百分比",
    profitShareTip: "下次轉會費若高於這次，賣方球會可獲得差額的這個比例。",
    profitShareSummary: (percent: number) => `下次轉會利潤的 ${percent}%`,
    profitShareInvalid: "請輸入 1% 到 50% 之間的利潤分成。",
    oneShare: "遊戲只會支付兩種分成的其中一種：請先清空另一項，才能使用這一項。",
    arrangeFee: (amount: string) => `轉會費 ${amount}，當天由遊戲支付`,
    arrangeContract: (wage: string, expires: string) => `合約：${wage}，到期日 ${expires}`,
    arrangeDoes: [
      "現在談妥：到了那一天，遊戲就會辦理轉會",
      "他的履歷會保留本賽季在原球會的比賽，並列出新球會及轉會費",
      "轉會費由遊戲在當天支付，就像支付它自己的轉會一樣",
      "從那天起與新球會簽約；只有在你設定新值時，薪資和合約到期日才會改變",
      "列在「變更記錄」中；在那天之前，按一次「復原」即可取消",
    ],
    arrangeButton: "安排轉會",

    modeLoan: "租借",
    loanNote: "遊戲會在當天辦理這筆租借，就像辦理它自己的租借一樣；租借結束後他會回到原球會。",
    loanChecking: "正在檢查租借…",
    loanOn: (date: string) => `遊戲會在 ${date} 辦理租借`,
    loanUntil: (date: string) => `租借至 ${date}`,
    loanWage: (money: string, share: number) => `球會支付 ${money}（其薪資的 ${format(share)}%）`,
    loanMonthlyFee: (money: string) => `月租借費 ${money}`,
    loanOption: (money: string) => `買斷選項 ${money}`,
    loanMandatory: (money: string) => `強制買斷費 ${money}：租借結束時正式簽下他`,
    loanPlayingTimeLine: (status: string) => `約定上場時間：${status}`,
    loanThirdClub: (club: string, date: string) =>
      `他於 ${date} 離開 ${club}。如果他本賽季曾為該隊出賽，遊戲可能會取消在轉會窗內租借到第三家球會的安排；租回 ${club} 則沒有問題。`,
    loanDoes: [
      "現在談妥：到了那一天，遊戲就會辦理租借",
      "他的履歷會列出這次租借，並在最後一天的隔天回到原球會",
      "租借他的球會支付所分擔的薪資；如有設定月租借費也一併支付",
      "若設有買斷選項，租借結束時，租借他的球會可以用該費用簽下他；若為強制買斷，屆時就會簽下他",
    ],
    loanDoesHeading: "租借內容",
    loanHint: "按下「安排租借」後才會修改遊戲。",
    loanButton: "安排租借",
    loanLastDay: "租借最後一天",
    loanLastDayHint: "隔天就會回到原球會",
    loanLastDayMust: "設有強制買斷費的租借，由遊戲在賽季結束時終止",
    loanShare: "分擔薪資比例",
    loanShareHint: "由他加盟的球會支付；其餘由原球會支付",
    loanShareInvalid: "請輸入 0 至 100 之間的整數",
    loanMonthly: "月租借費",
    loanOptionFee: "買斷選項",
    loanOptionFeeHint: "租借結束時，租借他的球會可以用這筆費用簽下他；留空表示沒有",
    loanMust: "強制",
    loanMustTip: "租借他的球會必須支付這筆費用：租借結束時他就會正式加盟。",
    loanDay: "租借第一天",
    loanPlayingTime: "約定上場時間",
    loanPlayingTimeKept: (status: string) => `${status}（與現在相同）`,

    // Choosing the club
    /** The name of the search box, and of the list of clubs under it, for assistive technology. */
    searchLabel: "搜尋要轉入的球會",
    resultsLabel: "找到的球會",
    searching: "正在搜尋球會…",
    searchFailed: (reason: string) => `無法搜尋球會：${reason}`,
    /** Under the list when the search found more clubs than it lists; `count` is how many more. */
    more: (count: number) => `還有 ${format(count)} 家；輸入文字可縮小搜尋範圍`,
    /** Takes the place of the search once a club is picked: the button that brings it back. */
    change: "更換球會",

    // The fee
    feeHeading: "費用",
    fee: "轉會費",
    /** Under the fee input while it can be sent, and while it cannot. */
    feeHint: "留空表示免費轉會",
    /** `max` is the most a fee can be, as amounts are shown. */
    feeInvalid: (max: string) => `請輸入 0 至 ${max} 之間的整數金額`,
    /**
     * What the fee does to the clubs' money, a line each in the plan. `fee` is the amount, `balance` and `budget` a
     * change written out ("£9,492,232 → £10,726,799"); `budget` is null when the club has no transfer budget set.
     */
    pays: (club: string, fee: string, balance: string, budget: string | null) =>
      `${club} 支付 ${fee}：餘額 ${balance}${budget === null ? "" : `，轉會預算 ${budget}`}`,
    receives: (club: string, fee: string, balance: string) => `${club} 收取 ${fee}：餘額 ${balance}`,
    /** For a club outside the leagues being played, which the game keeps no finances for. */
    noFinances: (club: string) => `遊戲中沒有 ${club} 的財務資料：資金保持不變`,

    // The contract
    /** Under an input that cannot be sent. */
    wageInvalid: "請輸入大於或等於 0 的整數金額",
    expiresInvalid: "請輸入日期",

    // What the dialog says about the move itself
    chooseClub: "請選擇球員轉入的球會。",
    fixTerms: "請先修正轉會費或合約的數值。",
    checking: "正在檢查轉會…",
    /** The move can be made; `from` and `to` are the names of the clubs. */
    route: (from: string, to: string) => `${from} → ${to}`,
    doesHeading: "轉會內容",
    /** What the game does to the player, one line each. */
    does: [
      "加入新球會的一線隊",
      "合約起始日期設為遊戲內日期；清除球衣號碼",
      "從轉會名單和外借名單中移除",
      "只有在你設定新值時，薪資和合約到期日才會改變",
      "轉會費從買方球會的餘額和轉會預算中扣除，並計入賣方球會的餘額",
      "在原球會擔任的隊長或副隊長職務會空出來",
      "遊戲的轉會歷史暫時不會列出這筆轉會",
      "列在「變更記錄」中，按一次「復原」即可撤回轉會和轉會費",
    ],

    // A club whose squad list is full: the box that takes the place of the refusal and offers to make room, by
    // releasing one of its players in the same transfer, or by making it a swap with that player.
    /** The first line; `club` is the club picked. */
    noRoom: (club: string) => `${club} 的陣容沒有空位。`,
    /** The name of the (i) button after the first line, for assistive technology, and the note it shows. */
    noRoomInfoLabel: "為什麼？",
    noRoomInfo:
      "名單已滿時，編輯器會盡可能擴充，但這份名單無法擴充：必須先有球員離隊才能騰出位置。",
    /** The second line, which also names the choices under it; `player` is the player transferred. */
    noRoomNeed: (player: string, club: string) => `${player} 加盟前，必須先有一名球員離開 ${club}。`,
    /** The first choice: a player of the club picked from a list, who becomes a free agent. */
    releaseChoice: "釋出：",
    releasePickLabel: "要釋出的球員",
    releaseOutcome: "→ 將成為自由球員",
    /** After a player's name in that list: what makes him a worse choice. */
    injuredTag: "受傷",
    captainTag: "隊長",
    /** The second choice, which turns the dialog into a swap with the player picked; `club` is the player's club. */
    swapChoice: "改為球員互換：",
    swapChoiceOutcome: (club: string) => `這名球員將轉到 ${club}`,
    /** The button of the foot while a player is released; `name` is that player. */
    moveAndRelease: (name: string) => `轉會並釋出 ${name}`,
    /** What a transfer that makes room does, one line each, in the place of `does`. */
    makeRoomDoes: [
      "加入新球會的一線隊，頂替被釋出球員的位置",
      "被釋出的球員離開該球會的所有球隊並終止合約，成為自由球員",
      "合約起始日期設為遊戲內日期；清除球衣號碼",
      "從轉會名單和外借名單中移除",
      "只有在你設定新值時，薪資和合約到期日才會改變",
      "轉會費從買方球會的餘額和轉會預算中扣除，並計入賣方球會的餘額",
      "兩人在所離開的球會擔任的隊長或副隊長職務都會空出來",
      "遊戲的轉會歷史暫時不會列出這筆轉會",
      "在「變更記錄」中列為一項變更，按一次「復原」即可撤回轉會、釋出和轉會費",
    ],

    // Swapping with a player of the club instead: the title, and the section that picks the player (the club is
    // chosen as for a move).
    swapTitle: "與球員互換",
    /** The player who goes the other way. */
    swapWith: "交換對象",
    /** The name of the search box of the club's players, its hint, and the name of the list under it. */
    playerSearchLabel: "搜尋要交換的球員",
    playerSearch: "按姓名搜尋該球會的球員",
    playersLabel: "找到的球員",
    playersSearching: "正在搜尋球員…",
    playersSearchFailed: (reason: string) => `無法搜尋球員：${reason}`,
    /** Under the list when it is empty: `query` is what was typed. */
    playersEmpty: (query: string) =>
      query === "" ? "該球會沒有球員。" : `該球會沒有符合「${query}」的球員。`,
    /** Takes the place of the list once a player is picked: the button that brings it back. */
    changePlayer: "更換球員",

    // What the dialog says about the swap
    /** A swap has no contract terms to set. */
    swapContract: "雙方保留各自的合約；薪資和合約到期日不變。",
    // Moving a member of staff, who has neither a fee nor terms to set, and no swap.
    staffButtonTitle: "在遊戲中將這名職員轉到其他球會",
    staffChooseClub: "請選擇這名職員要轉入的球會。",
    staffContract: "保留職位、薪資和合約到期日；合約起始日期設為遊戲內日期。",
    /** The select of the job they take at the club, and its first choice for one who has no job yet. */
    staffJob: "職位",
    staffJobChoose: "選擇職位…",
    /** After the name of their own job in that select. */
    staffJobKept: (job: string) => `${job}（保持不變）`,
    /** In the place of `staffContract` when another job is chosen. */
    staffNewJob: "改任新職位，保留薪資和合約到期日；合約起始日期設為遊戲內日期。",
    staffDoes: [
      "加入新球會對應的醫療、教練或球探部門；若擔任足球總監或領隊，則該球會不能已有此職位的人選",
      "薪資和合約到期日不變；合約起始日期設為遊戲內日期",
      "離任的領隊會留下空缺職位，由球會自行填補；董事會由遊戲處理",
      "變更會列在「變更記錄」中，可復原",
    ],
    // Signing a member of staff who has no club: the same dialog with a job to choose and a contract the editor makes.
    staffSignButtonTitle: "在遊戲中為某家球會簽下這名沒有球會的職員",
    staffSignTitle: "簽下職員",
    staffSignChooseClub: "請選擇要為哪家球會簽下這名職員。",
    staffSignChooseJob: "請選擇該職員在球會擔任的職位。",
    /** Under the contract's inputs. */
    staffSignTerms: "留空則採用該球會職位最相近職員的薪資，合約到下賽季結束。",
    /** The signing can be made: `to` is the club. */
    staffSignRoute: (to: string) => `沒有球會 → ${to}`,
    /** The contract the editor makes: `wage` and `expires` written out. */
    staffSignContract: (wage: string, expires: string) => `新合約：${wage}，至 ${expires}`,
    staffSignDoes: [
      "加入球會中該職位所屬的部門，額滿時會擴充；若球會沒有足球總監或領隊，也可擔任該職位",
      "從遊戲內日期起的新合約，存放在遊戲自己的空閒合約位置，與遊戲簽約的方式相同",
      "參照該球會職位相同、能力最接近的職員的合約（若沒有，則參照同部門，再不然為任何職員）",
      "採用你設定的薪資和合約到期日，否則採用所參照合約的薪資並到下賽季結束；不含條款或獎金",
      "列在「變更記錄」中，按一次「復原」即可全部撤回",
    ],
    swapChooseClub: "請選擇交換對象所在的球會。",
    swapChoosePlayer: "請選擇要交換的球員。",
    swapChecking: "正在檢查交換…",
    /** The swap can be made: who goes where, a line each. `from` is the club of the player, `to` that of the other. */
    swapRoute: (player: string, from: string, to: string, other: string) =>
      `${player}: ${from} → ${to}\n${other}: ${to} → ${from}`,
    swapDoesHeading: "交換內容",
    swapDoes: [
      "兩人分別加入對方球會的一線隊",
      "合約起始日期設為遊戲內日期；清除球衣號碼",
      "兩人都從轉會名單和外借名單中移除",
      "在原球會擔任的隊長或副隊長職務會空出來",
      "不支付轉會費；不更新生涯履歷",
      "在「變更記錄」中列為一項變更，復原時會同時撤回兩筆轉會",
    ],

    // Signing a free agent, who has no club: the same dialog with no fee and no swap, and a contract the editor makes.
    signButtonTitle: "在遊戲中為某家球會簽下這名自由球員",
    signTitle: "簽下自由球員",
    signChooseClub: "請選擇要為哪家球會簽下這名球員。",
    signChecking: "正在檢查簽約…",
    /** Under the contract's inputs. */
    signTerms: "留空則採用該球會能力最接近球員的薪資，合約到下賽季結束。",
    /** The signing can be made: `to` is the club. */
    signRoute: (to: string) => `自由球員 → ${to}`,
    /** The contract the editor makes: `wage` and `expires` written out, `status` the squad status's name. */
    signContract: (wage: string, expires: string, status: string) =>
      `新合約：${wage}，至 ${expires}，${status}`,
    signDoesHeading: "簽約內容",
    signDoes: [
      "加入球會的一線隊；陣容名單額滿時會擴充",
      "從遊戲內日期起的新合約，存放在遊戲自己的空閒合約位置，與遊戲簽約的方式相同",
      "參照該球會能力最接近球員的合約：合約類型和陣中地位相同",
      "採用你設定的薪資和合約到期日，否則採用該球員的薪資並到下賽季結束",
      "不含球衣號碼、忠誠獎金、條款或其他獎金",
      "遊戲的轉會歷史暫時不會列出這筆簽約",
      "列在「變更記錄」中，按一次「復原」即可全部撤回",
    ],
    signHint: "按下「簽約」後才會修改遊戲。",
    sign: "簽約",
    signing: "正在簽約…",

    // The foot
    /** Nothing changes in the game until Transfer, or Swap. */
    hint: "按下「轉會」後才會修改遊戲。",
    arrangeHint: "按下「安排轉會」後才會修改遊戲。",
    moveNowHint: "按下「立即轉隊」後才會修改遊戲。",
    move: "轉會",
    moving: "正在轉會…",
    cancel: "取消",
    swapHint: "按下「交換」後才會修改遊戲。",
    swap: "交換",
    swapping: "正在交換…",
  },

  /**
   * A player's ties to nations and clubs: their secondary nationalities, and the nations and clubs they were trained
   * in, which decide whether they count as homegrown under a competition's rules. The group in the profile and its
   * dialog.
   */
  ties: {
    heading: "國籍與本土培養",
    nationalities: "第二國籍",
    trainedInNation: "在該國受訓",
    trainedAtClub: "在該球會受訓",
    /** A nation he needs no work permit in, as the game lets players of the EU who were in the UK before Brexit. */
    workPermit: "無需工作證的國家/地區",
    permit: "工作證",
    permitHas: "有",
    permitLacks: "沒有：無法出賽",
    givePermit: "給予工作證",
    givePermitTitle: "與遊戲在轉會時給予的相同。遊戲會晚一天才顯示。",
    none: "無",
    /** The game's names of its homegrown rules, by code; `rule` names one it has no name for here. */
    rules: {
      1: "本土培養（15–21 歲）",
      2: "本土培養（0–21 歲）",
      5: "本土培養（15–21 歲，不含租借）",
      10: "本土培養（0–19 歲，1 年）",
    } as Readonly<Record<number, string>>,
    rule: (code: number) => `本土培養規則 ${format(code)}`,

    // The button under the group, and the dialog it opens
    change: "變更",
    changeTitle: "變更這名球員在遊戲中的第二國籍和本土培養身分",
    title: "國籍與本土培養",
    hint: "每項變更都會立即寫入遊戲，並列在「變更記錄」中，可在那裡復原。",
    /** When the player's list has no room for another tie. */
    full:
      "遊戲為這名球員分配的清單剛好只夠放現有內容：國籍或受訓經歷可以更改或移除，但不能新增。",
    /** The control of a row, for assistive technology: `name` is the nation's or club's. */
    nationOf: (name: string) => `用來取代 ${name} 的國家/地區`,
    ruleOf: (name: string) => `${name} 的本土培養規則`,
    remove: "移除",
    removeTitle: (name: string) => `移除 ${name}`,
    /** The rows that add a tie, where the list has room. */
    addNationality: "新增國籍…",
    addNation: "新增國家/地區…",
    addPermit: "新增無需工作證的國家/地區…",
    /** After a nation he needs no work permit in. */
    daysLeft: (days: number) => `剩餘 ${format(days)} 天`,
    permitInfoLabel: "這有什麼作用？",
    permitInfo:
      "遊戲允許脫歐前已在英格蘭或蘇格蘭的歐盟球員，在一定天數內無需工作證即可在當地出賽。獲得此項的球員在該國同樣無需工作證，天數與那些球員剩餘的天數相同（若存檔中沒有人有此資格，則為十年）。",
    newRule: "新國家/地區的本土培養規則",
    add: "新增",
    /** A club he was trained at: the button that points it at another club, and the search it opens. */
    changeClub: "更改球會",
    changeClubTitle: (name: string) => `把受訓球會從 ${name} 改為另一家`,
    clubInsteadOf: (name: string) => `用來取代 ${name} 的球會`,
    /** The button that adds a club he was trained at, and what it opens. */
    addClub: "新增球會…",
    addClubTitle: "讓他多一家受訓球會",
    newClub: "新球會",
    pickAnother: "另選一家",
    newClubRule: "新球會的本土培養規則",
    cancel: "取消",
    working: "正在寫入遊戲…",
    close: "關閉",
  },

  registration: {
    title: "陣容註冊",
    openTitle: "任何一天都可以為聯賽和歐洲賽事註冊球員",
    reading: "正在讀取賽事規則和賽程…需要幾秒鐘。",
    none: "該球會參加的賽事都不要求註冊陣容。",
    infoLabel: "註冊如何運作？",
    info: "在遊戲的截止日期之後同樣有效。遊戲自己的頁面會晚一天才顯示變更。年紀輕到無需註冊的球員，不註冊也能出賽。",
    lists: "名單",
    registered: "已註冊",
    columns: { registered: "在名單中", player: "球員", position: "位置", age: "年齡", ability: "CA", counts: "算作" },
    pick: (name: string) => `註冊 ${name}`,
    onLoan: "租入",
    noPermit: "沒有工作證",
    full: "名單已滿",
    limitFull: (who: string) => `${who}：沒有名額`,
    placesFor: (who: string) => `剩餘名額只限：${who}`,
    broken: "超出賽事限制，但仍可註冊。",
    save: "註冊",
    saveCount: (count: number) => `儲存 ${format(count)} 項變更`,
    saving: "正在寫入遊戲…",
    undo: "復原",
    saved: (added: number, removed: number) =>
      [added > 0 && `已註冊 ${format(added)} 人`, removed > 0 && `已移出名單 ${format(removed)} 人`]
        .filter(Boolean)
        .join(" · "),
    check: "查看參賽資格…",
    checkTitle: "他在某項賽事中如何計算：是否算外籍，以及計入哪些名額限制",
    eligibility: "參賽資格",
    competition: "賽事",
    pickCompetition: "選擇賽事",
    foreign: (nation: string) => `在 ${nation} 算外籍球員`,
    notForeign: (nation: string) => `在 ${nation} 不算外籍球員`,
    european: "算歐盟球員",
    notEuropean: "算非歐盟球員",
    needsPermit: (nation: string) => `在 ${nation} 需要工作證`,
    hasPermit: (nation: string) => `在 ${nation} 已有工作證`,
    noLimits: "該賽事沒有此類限制。",
    counts: "計入",
    doesNotCount: "不計入",
  },

  people: {
    heading: "關係與語言",
    withYou: "與你的關係",
    withManager: (name: string) => `與 ${name} 的關係`,
    feelings: {
      veryClose: "非常親密",
      close: "親密",
      acquaintance: "點頭之交",
      distant: "疏離",
      adversary: "對頭",
      rival: "宿敵",
    },
    favouriteClubs: "喜愛的球會",
    dislikedClubs: "討厭的球會",
    favouritePeople: "喜愛的人物",
    dislikedPeople: "討厭的人物",
    clubReasons: {
      1: "身為球迷",
      2: "身為球員",
      3: "身為領隊",
      4: "身為職員",
    } as Readonly<Record<number, string>>,
    personReasons: {
      1: "父母",
      2: "兄弟姐妹",
      3: "子女",
      4: "親屬",
      5: "隊友",
      6: "領隊",
      7: "球員",
      8: "職員",
      9: "偶像",
      10: "朋友",
      11: "青年隊職員",
    } as Readonly<Record<number, string>>,
    languages: "語言",
    levels: { native: "母語", fluent: "流暢", good: "良好", basic: "基本" },
    more: (count: number) => `另有 ${format(count)} 項`,
    changeTitle: "更改他喜歡和討厭的對象，以及他會說的語言",
    changeStaffTitle: "更改他喜歡和討厭的對象、會說的語言，以及了解的國家/地區",
    clubs: "球會",
    people: "人物",
    likes: "喜歡",
    dislikes: "討厭",
    feelingOf: (name: string) => `他對 ${name} 的感覺`,
    strengthOf: (name: string) => `他對 ${name} 的感覺強度`,
    strengthTip: (least: number, most: number) => `${format(least)} 至 ${format(most)}`,
    levelOf: (name: string) => `他的 ${name} 程度`,
    addPerson: "新增人物…",
    newFeeling: "他對新增對象的感覺",
    newStrength: "他對新增對象的感覺強度",
    addLanguage: "新增語言…",
    newLevel: "他的新語言程度",
    international: "國家隊",
    available: "獲徵召時會代表國家隊出賽",
    retired: "已退出國際賽",
    retire: "退出",
    retireTitle: "國家隊不再徵召他",
    comeBack: "重返",
    comeBackTitle: "國家隊可以再次徵召他",
    jobs: "求職意願",
    noJobs: "球員到了 29 歲左右，遊戲才會為他安排未來計劃",
    prepare: "為執教作準備",
    prepareTitle: "把執教和擔任領隊的意願提到最高，並給予最佳教練證照",
    prepared: "已準備好展開執教生涯",
    jobField: (job: string) => `求職意願：${job}`,
    licences: {
      1: "洲際 Pro 級證照",
      2: "洲際 A 級證照",
      3: "洲際 B 級證照",
      4: "洲際 C 級證照",
      5: "國家 A 級證照",
      6: "國家 B 級證照",
      7: "國家 C 級證照",
      0: "無",
    } as Readonly<Record<number, string>>,
    studying: (licence: string) => `進修中：${licence}`,
    promises: {
      heading: "承諾",
      none: "目前沒有承諾",
      field: "承諾",
      to: (name: string) => `對 ${name}`,
      from: (name: string) => `來自 ${name}`,
      until: (date: string) => `至 ${date}`,
      open: "進行中",
      kept: "已兌現",
      broken: "已違背",
      extend: "+1 年",
      extendTitle: (date: string) => `至 ${date}`,
      keep: "標記為已兌現",
      keepTitle: "讓它視為已兌現",
      remove: "移除",
      removeTitle: "移除這項承諾，就像從未許下過一樣",
      about: {
        playing_time: "上場時間",
        first_team: "一線隊位置",
        position: "他的最佳位置",
        contract: "新合約",
        sale: "轉會",
        loan: "租借",
        stay: "不出售他",
        signings: "引進新援",
        youth: "起用年輕球員",
        rivals: "不引進競爭對手",
        captain: "隊長職務",
        vice_captain: "副隊長職務",
        squad_number: "球衣號碼",
        free_kicks: "主罰自由球",
        penalties: "主罰十二碼",
        registration: "註冊陣容席位",
        rest: "比賽之間的休息",
        league_position: "更高的聯賽排名",
        cup: "國內盃賽",
        continental: "取得洲際賽事資格",
        training_facilities: "更好的訓練設施",
        coaching_staff: "更好的教練團隊",
        coaching_course: "教練課程",
        job: "職員職位",
        mood: "隊內氣氛",
        formation: "更換陣型",
        lower_wage: "降低薪資要求",
        accept: "接受決定",
        play_on: "推遲退役",
        board: "董事會的要求",
      } as Readonly<Record<string, string>>,
      win: (competition: string) => `贏得 ${competition}`,
      challenge: (competition: string) => `爭奪 ${competition} 冠軍`,
      reach: (competition: string) => `晉級 ${competition}`,
      finish: (competition: string) => `在 ${competition} 取得好名次`,
      competition: "賽事",
    },
  },

  /** Changing a contract's bonuses and clauses: the button under them in the profile, and the dialog it opens. */
  clauses: {
    change: "變更",
    changeTitle: "修改該球員在遊戲中的獎金與合約條款",
    title: "獎金與條款",
    hint: "每項變更都會立即寫入遊戲，並列在「變更記錄」中，可在那裡復原。",
    /** When the contract has no release clause and its list has no room for one. */
    full:
      "遊戲為這份合約分配的清單剛好只夠放現有內容：獎金或條款可以更改或移除，但不能新增解約金條款。",
    /** The inputs of a row, for assistive technology: `name` is the clause's. */
    amountOf: (name: string) => `${name} 金額`,
    conditionOf: (name: string) => `${name} 條件`,
    save: "儲存",
    remove: "移除",
    removeTitle: (name: string) => `移除 ${name}`,
    /** The row that adds a release clause, where the list has room and the contract has none. */
    addRelease: "新增解約金條款",
    releaseAmount: "新解約金條款的金額",
    add: "新增",
    /** When an amount or condition typed is not a whole number in range: `max` is the most it may be. */
    /** `max` is written out already: an amount as amounts are shown, or a number. */
    outOfRange: (max: string) => `請輸入 0 至 ${max} 之間的整數。`,
    working: "正在寫入遊戲…",
    close: "關閉",
  },

  /** Releasing a player from their club, which leaves them a free agent: the button beside Transfer and its dialog. */
  release: {
    /** The button in the header of a player's profile, beside Transfer. */
    button: "解約",
    buttonTitle: "在遊戲中讓這名球員與球會解約，成為自由球員",
    staffButtonTitle: "在遊戲中讓這名職員與球會解約，成為沒有球會的人",

    // The dialog
    title: "解約",
    /** The club the player leaves. */
    from: "離開",
    checking: "正在檢查解約…",
    /** The player can be released; `club` is the name of their club. */
    ready: (club: string) => `${club} → 自由球員`,
    staffReady: (club: string) => `${club} → 待業`,
    doesHeading: "解約內容",
    /** What the game does to the player, one line each. */
    does: [
      "離開該球會的所有球隊並終止合約，成為任何球會都能簽下的自由球員",
      "不支付任何費用",
      "在該球會擔任的隊長或副隊長職務會空出來",
      "遊戲的轉會歷史不會列出",
      "列在「變更記錄」中，按一次「復原」即可讓球員以原合約回來",
    ],
    staffDoes: [
      "立即離開球會並終止合約，成為待業職員，與遊戲中原本就沒有球會的職員一樣",
      "不支付任何費用",
      "領隊或足球總監的職位會空出來，由球會自行填補",
      "列在「變更記錄」中，按一次「復原」即可讓該職員以原合約回來",
    ],

    // The foot
    /** Nothing changes in the game until Release. */
    hint: "按下「解約」後才會修改遊戲。",
    release: "解約",
    releasing: "正在解約…",
    cancel: "取消",
  },

  /** Changing a player's or a member of staff's names: the button beside Release and its dialog. */
  rename: {
    button: "改名",
    buttonTitle: "更改此人在遊戲中的姓名",

    // The dialog
    title: "改名",
    loading: "正在讀取姓名…",
    first: "名",
    last: "姓",
    common: "慣用名",
    commonHint: "遊戲用來代替名和姓顯示的名字，例如 Pedri 或 Vinícius Júnior。留空表示沒有",
    full: "全名",
    fullHint: "完整的姓名，與資料頁所示一致。留空表示沒有",
    none: "無",
    required: "不能為空",
    tooLong: (max: number) => `太長：最多 ${max} 位元組`,
    noRoom: "遊戲目前沒有空位容納這類新名字：請儲存遊戲並重新載入存檔後再試",
    unavailable: "編輯器無法在這個遊戲版本中更改姓名",
    doesHeading: "執行內容",
    does: [
      "在遊戲中按「繼續」後，遊戲就會顯示新名字",
      "儲存遊戲後名字依然保留",
      "新的名、姓或慣用名會加入遊戲的名字表，遊戲只會將它用於此人",
      "列在「變更記錄」中，每個名字一行，按「復原」即可恢復舊名字",
    ],

    // The foot
    hint: "按下「改名」後才會修改遊戲。",
    rename: "改名",
    renaming: "正在改名…",
    cancel: "取消",
  },

  /** Making a player's loan permanent: the dialog the Make permanent button of the Loan part of his profile opens. */
  permanent: {
    title: "將租借轉為永久轉會",
    /** The club he stays at, and his own club, which he leaves. */
    stays: "留在",
    leaves: "離開",
    checking: "正在檢查…",
    doesHeading: "執行內容",
    /** One line each. */
    does: [
      "他會留在目前效力的球會，並從今天起按上述條件與其簽約",
      "保留他在該球會的球衣號碼和陣中地位",
      "離開原球會的所有球隊，租借終止",
      "遊戲的轉會歷史不會列出",
      "在「變更記錄」中列為轉會，按一次「復原」即可恢復租借",
    ],
    /** The fee, filled in from the loan's option to buy. */
    optionFee: (money: string) => `已按租借的買斷選項填入：${money}`,
    /** Nothing changes in the game until Make permanent. */
    hint: "按下「轉為永久轉會」後才會修改遊戲。",
    confirm: "轉為永久轉會",
    confirming: "正在轉為永久轉會…",
    cancel: "取消",
  },

  /** Recalling a player from his loan: the dialog the Recall button of the Loan part of his profile opens. */
  recall: {
    title: "提前召回",
    /** The club he is on loan at, and the one he goes back to. */
    from: "租借至",
    to: "返回",
    doesHeading: "召回內容",
    /** One line each; `parent` is the club he goes back to. */
    does: (parent: string) => [
      "今天成為租借的最後一天：這一天過後，遊戲會自行結束租借",
      `在遊戲中推進一天後，他就會回到 ${parent}`,
      "在此之前，它會列在「變更記錄」中，按「復原」即可恢復原本的租借到期日",
    ],
    /**
     * What the loan's terms would not allow in the game, when it would not let his club recall him or end the loan
     * early; `parent` is his club. The recall here moves the loan's last day all the same.
     */
    termsHeading: "在遊戲中",
    notRecallable: (parent: string) => `租借條款不允許 ${parent} 召回他`,
    notTerminable: "這份租借不能提前結束",
    worksAnyway: "這裡的召回仍然有效：它不經過遊戲的召回功能，而是直接更改租借的最後一天",
    /**
     * A line of what the recall does, for a loan with an option to buy: `club` is the club he is on loan at. When a loan
     * with one ends, the game may let that club sign him for it.
     */
    dropsOption: (club: string, amount: string) =>
      `${club} 以 ${amount} 買斷他的選項會被移除；否則租借結束時，遊戲可能會把他賣給 ${club}`,
    /** Nothing changes in the game until Recall. */
    hint: "按下「召回」後才會修改遊戲。",
    confirm: "召回",
    confirming: "正在召回…",
    cancel: "取消",
  },

  /**
   * A club's squad: the tab of the club profile that lists the players of each of its teams, with the actions on a
   * whole team and the captains.
   */
  batchTraits: {
    title: "全隊批次設定習慣",
    addMode: "+ 為球隊新增",
    removeMode: "- 從球隊移除",
    addHint: "為這支球隊中沒有所選習慣的球員加上這些習慣。現有習慣會保留。",
    removeHint: "從這支球隊中擁有所選習慣的球員身上移除這些習慣。其他習慣不受影響。",
    noneSelected: "此模式下尚未選擇習慣",
    selectedCount: (count: number) => `已選擇 ${format(count)} 項`,
    deselectAll: "全部取消選取",
    oppositeModeNote: "已在另一模式中選取",
    applyNote: (players: number) => `將套用至 ${format(players)} 名球員 · 可一鍵復原`,
    emptySquad: (players: number) => `共有 ${format(players)} 名球員的陣容`,
    cancel: "取消",
    apply: "套用",
    applying: "正在套用…",
  },

  squad: {
    // The switch between the club's teams
    /** The name of the switch for assistive technology. */
    teamsLabel: "球隊",
    /**
     * The names of the teams (see `teamLabel` in labels.ts): the first team, a B team, a team with an age limit, and
     * any other, which is named by its place in the club's list (`place` counts from 1, the first team being the
     * first).
     */
    teams: {
      first: "一線隊",
      b: "B 隊",
      age: (limit: number) => `U${limit}`,
      other: (place: number) => `球隊 ${place}`,
    },
    /** When the game lists no team for the club. */
    noTeams: "這家球會沒有球隊。",
    loading: "正在讀取陣容…",
    /** The message under an empty table. */
    empty: "這支球隊中沒有球員。",

    // Above the table
    players: (count: number) => `${format(count)} 名球員`,
    /** `age` is written out already, with one decimal. */
    averageAge: (age: string) => `平均年齡 ${age}`,
    averageEnergy: (value: string) => `平均體能 ${value}`,
    averageMorale: (value: string) => `平均士氣 ${value}`,
    /** `captain` and `viceCaptain` are names, or `profile.none` for nobody. */
    captains: (captain: string, viceCaptain: string) => `隊長：${captain} · 副隊長：${viceCaptain}`,

    // The actions on the whole team
    /** The name of the group of buttons for assistive technology. */
    actionsLabel: "全隊操作",
    /** `injured` is how many of the team's players have an injury. */
    healAll: (injured: number) => (injured === 0 ? "治癒全隊" : `治癒全隊（${format(injured)} 人受傷）`),
    healAllTitle: "治癒這支球隊每名球員的所有傷病",
    /** Hover text of Heal all while nobody in the team is injured. */
    healNone: "這支球隊沒有受傷球員",
    /** `banned` is how many of the team's players have a ban. */
    liftAll: (banned: number) => (banned === 0 ? "解除全隊禁賽" : `解除全隊禁賽（${format(banned)} 人禁賽）`),
    liftAllTitle: "解除這支球隊每名球員的所有禁賽",
    /** Hover text of Lift bans while nobody in the team is banned. */
    liftNone: "這支球隊沒有人被禁賽",
    inspireAll: "激勵全隊",
    inspireAllTitle: "將每名球員的士氣設為最高值 20，並移除他們的不滿原因",
    maxCohesion: "凝聚力全滿",
    maxCohesionTitle: "將每名球員對球會的凝聚力設為最高值 100；遊戲推進後才會顯示",
    cohesionNone: "無法讀取：尚未在此遊戲版本上驗證過，或沒有球員有這家球會的凝聚力記錄",
    cohesionWithout: (count: number) => `${format(count)} 名球員對球會還沒有凝聚力`,
    maxTactics: "戰術全滿",
    customTactics: "設定戰術",
    customTacticsTitle: "按最高水準的百分比，設定這支球隊每名球員對球隊戰術的熟悉程度，涵蓋「戰術成效」畫面的八個方面",
    tacticsDialog: {
      title: "設定戰術熟悉度",
      description: "設定這支球隊每名球員在八個戰術方面對球隊戰術的熟悉程度。",
      percentage: "熟悉度",
      range: "10 到 100 之間的整數",
      presets: "常用值",
      hint:
        "從 10%（該畫面為選項顯示的最低值）到 100%。屬性不會改變。隨著訓練過時，約六週後各方面會再次下降；換用其他戰術則需要再按一次。遊戲推進後才會顯示：請在遊戲中按「繼續」",
      apply: "設定",
      applying: "正在設定…",
      cancel: "取消",
    },
    maxTacticsTitle: "讓每名球員對球隊戰術的熟悉度達到最高；與訓練一樣，約六週後會逐漸消退",
    tacticsNone: "無法讀取：尚未在此遊戲版本上驗證過，或這支球隊用的不是你能選擇的戰術",
    tacticsUntrained: (count: number) => `${format(count)} 名球員沒有參加訓練（例如受傷），其訓練記錄保持不變`,
    refreshAll: "恢復全隊體能",
    refreshAllTitle: "將每名球員的體能和比賽敏銳度設為 100%，並完全消除疲勞（疲憊度 -500）",
    batchTraits: "批次設定習慣",
    batchTraitsTitle: "為這支球隊的球員新增或移除習慣",
    maxAll: "屬性全滿",
    maxAllTitle: "將每名球員的所有屬性設為最佳值：一律 20，受傷傾向和骯髒程度則為 1",
    atItsBest: "全隊最佳狀態",
    atItsBestTitle: "一鍵執行治癒全隊、激勵全隊、恢復全隊體能、凝聚力全滿和戰術全滿；按一次「復原」即可全部撤回",
    atItsBestSkipped: (step, reason) => `已跳過「${step}」：${reason}`,
    destroy: "摧毀全隊狀態",
    destroyTitle: "把每名球員的士氣、體能、凝聚力和戰術熟悉度降到最差；執行前會先確認",
    destroySteps: {
      demoralize: "士氣和滿意度",
      exhaust: "體能和比賽敏銳度",
      minCohesion: "凝聚力",
      minTactics: "戰術",
    },
    moreActions: "更多操作",
    moreActionsTitle: "對全隊逐項執行的操作",
    chooseButtons: "選擇按鈕…",
    chooseButtonsTitle: "選擇哪些操作要在這一列顯示為按鈕",
    buttonsDialog: {
      title: "列上的按鈕",
      note: "勾選的操作顯示為按鈕，其餘的在「更多操作」中。",
      reset: "重設",
      close: "關閉",
    },
    destroyDialog: {
      title: "要摧毀這支球隊的狀態嗎？",
      doesHeading: "適用於清單中的每名球員，包括外借球員",
      does: [
        "士氣降到最低值 1；滿意度和上場時間滿意度降到 -100",
        "體能降到 0%，比賽敏銳度降到 35%，疲憊度升到 1000",
        "對球會的凝聚力降到 1（僅限有凝聚力記錄的球員）",
        "戰術熟悉度降到最低（僅限由你選擇戰術的球隊）",
      ],
      keeps: "不會讓任何數值變得更好。屬性、傷病和禁賽保持不變。",
      ownClub: "這是你自己球會的球隊。",
      hint: "在遊戲推進之前，點一次「復原」即可全部撤回。",
      cancel: "取消",
    },
    /** Beside the buttons: whom they cover, and where undoing is. */
    hint: "這些操作適用於清單中的每名球員，包括外借球員。也可以在「變更記錄」中復原。",

    // Freezing the whole team, under the actions
    /** The name of the group of boxes for assistive technology. */
    freezeLabel: "凍結全隊",
    freezeAttributes: "凍結屬性",
    freezeAttributesTitle: "應用程式保持開啟並連線時，全隊球員屬性不會變差。",
    freezeFitness: "凍結體能和比賽敏銳度",
    freezeFitnessTitle: "應用程式連線期間，每名球員的體能和比賽敏銳度都不會下降；若要保持 100%，請先按「恢復全隊體能」",
    freezePositions: "凍結位置能力",
    freezePositionsTitle: "應用程式保持開啟並連線時，全隊球員的位置能力會保持不變。",
    /** After a box: how many of the team's `total` players are frozen that way, while some are and some are not. */
    frozenCount: (frozen: number, total: number) => `${format(frozen)} / ${format(total)}`,
    /** Beside the boxes: whom freezing covers, and for how long. */
    freezeHint:
      "凍結適用於清單中的每名球員，無論他去到哪裡都會跟著他。應用程式會為這個存檔記住此設定。",
    /** What a box did, in the line under the buttons; `count` is how many players it froze or unfroze now. */
    frozeAttributes: (count: number) =>
      count === 0 ? "他們的屬性早已凍結" : `已凍結 ${playerCount(count)} 的屬性`,
    unfrozeAttributes: (count: number) => `已將 ${playerCount(count)} 的屬性解凍`,
    frozeFitness: (count: number) =>
      count === 0
        ? "他們的體能和比賽敏銳度早已凍結"
        : `已凍結 ${playerCount(count)} 的體能和比賽敏銳度`,
    unfrozeFitness: (count: number) => `已將 ${playerCount(count)} 的體能和比賽敏銳度解凍`,
    frozePositions: (count: number) =>
      count === 0 ? "他們的位置能力早已凍結" : `已凍結 ${playerCount(count)} 的位置能力`,
    unfrozePositions: (count: number) => `已將 ${playerCount(count)} 的位置能力解凍`,
    boost: "比賽強化",
    boostTitle: "所有屬性保持最佳值，直到遊戲日期改變才恢復原樣；請保持應用程式開啟",
    boostLooking: "正在尋找這支球隊今天的比賽…",
    boostNoMatch: (next: string | null) =>
      next === null
        ? "僅限比賽日，而遊戲沒有為該球隊安排比賽"
        : `僅限比賽日：該球隊的下一場比賽在 ${next}`,
    boostDone: (count: number) =>
      count === 0 ? "他們已經強化過了" : `已強化 ${playerCount(count)} 的屬性，直到日期改變`,
    boostPutBack: (count: number) => `已將 ${playerCount(count)} 的屬性恢復原樣`,

    // What an action did, under the buttons
    /** `count` is how many values were written. */
    written: (count: number) => `已寫入 ${changeCount(count)}`,
    /** A change the game refused: `name` is the player's, `reason` the game's answer (it names the value). */
    refused: (name: string, reason: string) => `${name}：${reason}`,
    /** Takes back what the line beside it says was written. */
    undo: "復原",
    undoTitle: "將這些變更前的值寫回遊戲",

    // Captains
    /** The badges after the name of the captain and of the vice-captain; their hover texts are the roles' names. */
    captainShort: "C",
    viceCaptainShort: "VC",
    /** The menu button at the end of a row: its name for assistive technology (`name` is the player's), hover text. */
    menuLabel: (name: string) => `${name} 的操作`,
    menuTitle: "操作",
    makeCaptain: "設為隊長",
    makeViceCaptain: "設為副隊長",
    removeUnhappiness: "移除不滿",
    unhappinessRemoved: (name: string) => `${name}：已移除不滿`,
    /** Who holds a role now: said after a change, and in the Changes view under a captaincy that moved the other. */
    nowCaptain: (name: string) => `${name} 現在是隊長`,
    nowViceCaptain: (name: string) => `${name} 現在是副隊長`,
    /** The same when there was nobody to take the role the new holder left, so that it stands empty. */
    noCaptain: "現在沒有隊長",
    noViceCaptain: "現在沒有副隊長",

    // The table
    /** The table's name for assistive technology; `team` is the name of the team. */
    tableLabel: (team: string) => `${team} 的球員`,
    /** Hover text of a player's name, which opens his profile in the player list. */
    openProfile: "開啟球員資料頁",
    columns: {
      name: "姓名",
      position: "位置",
      age: "年齡",
      currentAbility: "CA",
      potentialAbility: "PA",
      condition: "體能",
      matchSharpness: "敏銳度",
      jadedness: "疲憊度",
      morale: "士氣",
      cohesion: "凝聚力",
      tactics: "戰術",
      /** The last column has no heading but this one, for assistive technology: it holds the menus of the rows. */
      actions: "操作",
    } satisfies Record<SquadSort | "actions", string>,
    /** Hover text of a column header that sorts the table; `by` is a name from `sortNames`. */
    sortBy: (by: string) => `按${by}排序`,
    sortNames: {
      name: "姓名",
      position: "位置",
      age: "年齡",
      currentAbility: "目前能力",
      potentialAbility: "潛力",
      condition: "體能",
      matchSharpness: "比賽敏銳度",
      jadedness: "疲憊度",
      morale: "士氣",
      cohesion: "凝聚力",
      tactics: "戰術熟悉度",
    } satisfies Record<SquadSort, string>,

    // The tags after a name, with what each means as hover text
    injured: "受傷",
    /** `count` is how many injuries he has. */
    injuredTitle: (count: number) => `${format(count)} 處傷病`,
    banned: "禁賽",
    /** `count` is how many bans he has. */
    bannedTitle: (count: number) => `${format(count)} 次禁賽`,
    unrest: "隊內不滿",
    unrestTitle: (count: number) => `${format(count)} 名隊友對他不滿；在他的資料頁中按下「全部移除」，遊戲推進後即可化解`,
    onLoan: "外借中",
    onLoanTitle: "外借至其他球會",
    loanee: "租入",
    loaneeTitle: "從其他球會租借而來",
    elsewhere: "其他球隊",
    elsewhereTitle: "效力於球會的另一支球隊",
    boostedTag: "已強化",
    boostedTagTitle: "他的屬性會保持最佳值，直到遊戲日期改變",
    frozen: "已凍結",
    /** Hover text of Frozen: what is frozen, one of them at least. */
    frozenTitle: (attributes: boolean, fitness: boolean, positions: boolean, rules: boolean): string => {
      if (rules && !attributes && !fitness && !positions) {
        return "他的部分數值已單獨凍結";
      }
      const frozen = [
        ...(attributes ? ["屬性"] : []),
        ...(fitness ? ["體能", "比賽敏銳度"] : []),
        ...(positions ? ["位置能力"] : []),
      ];
      const last = frozen.pop() ?? "";
      const listed = frozen.length > 0 ? `${frozen.join("、")}和${last}` : last;
      return `他的${listed}已凍結${rules ? "，另有部分數值單獨凍結" : ""}`;
    },
  },

  /** The game, as `describeGame` in `format.ts` names it. */
  game: {
    /** The game's name when its edition is not known: "FM27" otherwise. */
    name: "Football Manager",
    storefronts: {
      gamePass: "Game Pass",
      steam: "Steam",
      epic: "Epic Games",
      unknown: "未知商店",
    } satisfies Record<Storefront, string>,
    /** Steam's build id of the install, e.g. `"build 26227640`". */
    steamBuild: (id: string) => `組建 ${id}`,
  },

  /** The Scouting tab: an assistant scout who advises on signings, the squad's depth and who could go. */
  scouting: {
    nav: "球探",
    reading: "正在讀取你的球會…",
    refresh: "重新整理",
    refreshTitle: "重新從遊戲讀取球會資料",
    searching: "正在搜尋…",
    none: "—",
    perPeriod: {
      weekly: "/週",
      monthly: "/月",
      yearly: "/年",
    },
    openProfile: "開啟資料頁",
    freeAgent: "自由球員",
    loan: "租借",
    header: {
      transferBudget: "轉會預算",
      wageRoom: "薪資空間",
      wageBudget: "薪資預算",
      squad: "陣容",
      averageAge: "平均年齡",
      players: (count: number) => playerCount(count),
      formation: (formation: string) => `一線隊 · ${formation}`,
    },
    tabs: {
      label: "球探分頁",
      groups: { transfers: "轉會", squad: "陣容", youth: "青年", watch: "觀察名單" },
      planner: "轉會規劃",
      recommend: "轉會建議",
      opportunities: "機會",
      performers: "性價比",
      similar: "相似球員",
      agreed: "未來的轉會",
      tactic: "最佳十一人",
      depth: "陣容深度",
      departures: "可放走的球員",
      wonderkids: "神童",
      youth: "青訓新人",
      quality: "青訓品質",
      watch: "觀察名單",
    },
    /** The depth statuses: the dots on the pitch and the badges of the cards. */
    status: {
      missing: "缺人",
      thin: "偏少",
      fine: "適中",
      crowded: "過多",
    },
    /** The lines of the formation that roles belong to: the groups of the role selects. */
    lines: {
      goalkeeper: "門將",
      centreBack: "中後衛",
      fullBack: "邊後衛",
      wingBack: "翼衛",
      defensiveMidfield: "防守中場",
      centralMidfield: "中場",
      attackingMidfield: "進攻中場",
      wide: "邊路",
      striker: "前鋒",
    },
    /** The squad lines, by key. */
    depthLines: {
      gk: "門將",
      dc: "中後衛",
      rightBack: "右後衛",
      leftBack: "左後衛",
      dm: "防守中場",
      mc: "中場",
      rightWing: "右邊鋒",
      leftWing: "左邊鋒",
      amc: "進攻中場",
      st: "前鋒",
    } as Record<string, string>,
    /** The hover of a position on the pitch: "Right-backs: 2 in the squad (usually 2) — Fine". */
    positionTip: (line: string, count: number, target: number, status: string) =>
      `${line}：陣容 ${format(count)} 人（通常 ${format(target)} 人）· ${status}`,
    brief: {
      heading: "你想尋找什麼？",
      pitch: "位置",
      legend: "圓點表示陣容在各條線上的人手狀況。",
      inPossession: "持球時",
      outOfPossession: "無球時",
      anyRole: "不限（每名球員各自的最佳角色）",
      purpose: "用途",
      filters: "篩選",
      minAge: "最低年齡",
      maxAge: "最高年齡",
      maxFee: "最高轉會費",
      minProbability: "可能性",
      anyProbability: "不限",
      noFreeAgents: "不含自由球員",
    },
    purposes: {
      firstTeam: "一線隊",
      rotation: "輪替",
      future: "未來",
      any: "全部",
    },
    purposeTips: {
      firstTeam: "比你在該位置上的最佳球員更出色",
      rotation: "實力不遜於你的第二選擇，而且價格合理",
      future: "21 歲或以下，仍有成長空間",
      any: "所有符合條件的球員",
    },
    /** The sentence above the advice: before the position, and after it; `roles` and `purpose` follow a dot. */
    ask: {
      before: "位置建議：",
      after: "",
      anyRole: "每名球員的最佳角色",
    },
    own: {
      heading: "你陣中的球員",
      empty: "陣中沒有人踢這個位置。",
      position: "位置",
    },
    summary: (candidates: number, eligible: number, shown: number, purpose: string) =>
      `${format(candidates)} 名球員可踢此位置 · ${format(eligible)} 人符合「${purpose}」 · 推薦 ${format(shown)} 人`,
    how: {
      label: "這份清單是怎麼產生的？",
      note: (rule: string, count: string) =>
        `在此位置評分 10 以上（不含你和其他真人領隊的球員），且符合以下條件的球員：${rule}。依適合度（70%）和可能性（30%）列出最佳的 ${count} 名；「輪替」兩者各半，「未來」也會計入潛力。點擊欄位標題可排序。`,
    },
    purposeRules: {
      firstTeam: "比你在該位置上的最佳球員更適合",
      rotation: "適合度至少不低於你的第二選擇",
      future: "21 歲或以下且有成長空間（潛力至少比目前能力高 15）",
      any: "能踢這個位置",
    },
    sortBy: (by: string) => `按${by}排序`,
    sortNames: {
      rank: "球探推薦順序",
      name: "姓名",
      age: "年齡",
      ca: "目前能力",
      pa: "潛力",
      fit: "適合度",
      probability: "可能性",
      fee: "轉會費",
      similarity: "相似度",
      gain: "增益",
    },
    backToScoutOrder: "恢復球探推薦順序",
    showMore: (count: number) => `再顯示 ${format(count)} 人`,
    moreRows: (count: number) => `再顯示 ${format(count)} 項`,
    /** Under a player whose contract is with another club: the club he plays for, on loan or in its second team. */
    playsFor: (club: string) => `效力於 ${club}`,
    empty: "以目前的設定，此位置沒有建議。請試試「全部」用途，或放寬篩選條件。",
    columns: {
      rank: "#",
      ca: "CA",
      pa: "PA",
      player: "球員",
      age: "年齡",
      fit: "適合度",
      role: "角色",
      probability: "可能性",
      fee: "預估轉會費",
      wage: "薪資",
      note: "球探評語",
      money: "費用",
      gain: "增益",
      value: "身價",
    },
    probabilityInfo:
      "球員加盟你球會的可能性，是根據他的身價、合約、所屬球會和聲望所作的估算。",
    probabilityInfoLabel: "什麼是可能性？",
    /** The hover of the Gain column. */
    gainTitle: "他加入後，最佳十一人的總適合度會提高多少分",
    /** The hover of a fit: his attributes for each role (1–20) and how well he plays the position. */
    fitTitle: (inPossession: string | null, outOfPossession: string | null, position: string) =>
      [
        inPossession !== null && `持球時：${inPossession}`,
        outOfPossession !== null && `無球時：${outOfPossession}`,
        `位置：${position}`,
      ]
        .filter(Boolean)
        .join("\n"),
    note: "適合度根據編輯器為各角色設定的屬性權重計算；轉會費、薪資和可能性均為估算值。",
    depth: {
      summary: (size: number, age: string | null, level: string) =>
        `${format(size)} 名球員${age === null ? "" : ` · 平均年齡 ${age}`} · 最佳十一人平均能力 ${level}`,
      weak: "低於陣容水準",
      ageing: "年齡偏大",
      cover: (names: string) => `也能勝任此位置：${names}`,
      advice: "取得建議",
      adviceTitle: "此位置線的轉會建議",
      empty: "無人",
      ability: "目前能力",
      more: (count: number) => `另有 ${format(count)} 人`,
      columns: {
        line: "位置線",
        status: "狀態",
        count: "球員",
        players: "按能力從高到低",
        cover: "也能勝任此位置",
        age: "平均年齡",
      },
      countTitle: (count: number, target: number) =>
        `${format(count)} 名球員的最佳位置屬於此位置線；球隊通常配置 ${format(target)} 人`,
      statusHelp: {
        missing: "沒有球員能勝任此位置。",
        thin: "人數少於球隊通常配置；能夠客串該位置的球員按半人計算。",
        fine: "人數符合球隊的通常配置。",
        crowded: "比球隊通常配置多出至少兩人。",
      },
      attention: "需要關注：",
      allFine: "各條線配置均衡。",
      /** The switch between the pitch and the table. */
      views: { label: "陣容顯示方式", pitch: "球場", table: "表格" },
      pitchLabel: "球場上的陣容，按位置線排列",
      /** Under a line on the pitch: how many players of other lines can play there. */
      coverCount: (count: number) => `${format(count)} 人可以客串`,
      /** The button under a line picked on the pitch. */
      adviceFor: (position: string) => `${position} 的轉會建議`,
    },
    departures: {
      intro: "球探建議放走的球員，按緊迫程度排序。",
      filter: "建議",
      all: "全部",
      empty: "球探目前沒有建議放走任何球員。",
      sortNames: {
        rank: "球探推薦順序",
        name: "姓名",
        age: "年齡",
        ca: "目前能力",
        pa: "潛力",
        value: "身價",
        wage: "薪資",
        contract: "合約到期日",
      },
      columns: {
        player: "球員",
        age: "年齡",
        ability: "能力",
        value: "身價",
        wage: "薪資",
        contract: "合約到期日",
        advice: "建議",
        reasons: "原因",
      },
      actions: { sell: "出售", loan: "外借", release: "解約" },
      /** "3rd" in a line. */
      rank: (line: string, rank: number) => `${line} · 第 ${rank} 位`,
    },
    agreed: {
      intro: "這些轉會由遊戲在約定當天辦理。在那之前可以更改或取消。",
      empty: "沒有約定在之後日期的轉會。",
      emptyHere: "已約定的轉會中沒有符合條件的。",
      filter: "顯示哪些轉會",
      filters: { all: "全部", mine: "我的球會", editor: "在此安排" },
      view: "顯示方式",
      views: { list: "清單", calendar: "日曆" },
      columns: {
        day: "日期",
        player: "球員",
        from: "原球會",
        to: "新球會",
        fee: "轉會費",
        wage: "薪資",
        until: "合約到期",
      },
      kinds: { transfer: "轉會", endOfContract: "合約結束", loan: "租借" },
      free: "免費",
      monthly: (money: string) => `每月 ${money}`,
      option: (money: string) => `買斷選項 ${money}`,
      mandatory: (money: string) => `強制買斷 ${money}`,
      clauses: (count: number) => `+ ${format(count)} 項條款`,
      byEditor: "由編輯器安排",
      change: "更改",
      monthBefore: "上個月",
      monthAfter: "下個月",
      count: (count: number) => `${format(count)} 筆轉會`,
      more: (count: number) => `+${format(count)}`,
      dialog: {
        title: "更改已約定的轉會",
        noClub: "無球會",
        save: "儲存更改",
        working: "正在儲存…",
        callOff: "取消轉會",
        callOffAsk: (name: string) => `${name} 留在原球會，約定隨之取消。`,
        keep: "保留",
      },
    },
    /** The actions at the end of a row of players the scout found, and on a player he would let go. */
    actions: {
      column: "操作",
      compare: "與你的陣容比較",
      compareLabel: (name: string) => `將 ${name} 與你的陣容比較`,
      similar: "尋找相似球員",
      similarLabel: (name: string) => `尋找與 ${name} 相似的球員`,
      report: "球探報告",
      reportLabel: (name: string) => `${name} 的球探報告`,
      plan: "規劃他的轉會",
      future: "他的未來發展",
      replacement: "尋找接班人",
      replacementLabel: (name: string) => `為 ${name} 尋找接班人`,
      replacementTitle: "與他相似、能接替他位置的球員",
    },
    /**
     * What makes a player an opportunity, by code: `value` is the reason's value as text (days, an amount, a count,
     * a potential), `against` his value for a release clause (null when he is not for sale).
     */
    why: {
      freeAgent: () => "自由球員",
      expiring: (value: string) => `合約將在 ${value} 天後到期`,
      releaseClause: (value: string, against: string | null) =>
        against === null ? `解約金 ${value}` : `解約金 ${value}（身價 ${against}）`,
      unhappy: (value: string) => (value === "1" ? "對所屬球會不滿" : `對所屬球會不滿（${value} 項原因）`),
      inTheRed: (value: string) => `所屬球會財政赤字（${value}）`,
      listed: () => "已列入轉會名單",
      loanListed: () => "已列入外借名單",
      wonderkid: (value: string) => `潛力 ${value}`,
    } as Record<string, (value: string, against: string | null) => string>,
    /** How a player the scout found compares with the club's best player at his position. */
    verdicts: {
      better: "強於你的主力",
      close: "接近你的主力",
      below: "不及你的主力",
      none: "你的陣容中沒有人能勝任此位置",
    },
    /** How likely a player is to join, in words, by the probability: 70% and above, 50% and above, below. */
    chances: { likely: "很可能加盟", possible: "有可能加盟", hard: "很難簽下" },
    opportunities: {
      kindsLabel: "機會名單",
      kinds: {
        bosman: "博斯曼",
        releaseClause: "解約金",
        unhappy: "心懷不滿",
        inTheRed: "財政赤字的球會",
        listed: "轉會名單",
        loanListed: "外借名單",
        wonderkid: "神童",
      } satisfies Record<OpportunityKind, string>,
      hints: {
        bosman: "自由球員，以及合約在六個月內到期的球員",
        releaseClause: "解約金低於他的身價",
        unhappy: "對所屬球會不滿",
        inTheRed: "所屬球會需要資金",
        listed: "所屬球會願意出售",
        loanListed: "所屬球會願意外借",
        wonderkid: "19 歲或以下，前途無量",
      } satisfies Record<OpportunityKind, string>,
      countLabel: "此名單中的球員",
      /** "34", or "300+" for a list that holds more. */
      count: (count: number, more: boolean) => (more ? `${format(count)}+` : format(count)),
      position: "位置",
      anyPosition: "不限位置",
      maxAge: "最高年齡",
      maxFee: "最高轉會費",
      betterOnly: "僅顯示強於我的主力",
      betterOnlyTitle: "僅顯示在該位置上比你的最佳球員更適合的球員",
      summary: (kind: string, lowest: string, highest: string, pool: string) =>
        `${kind} · 能力 ${lowest}–${highest} 的球員，與你的陣容水準相當 · 共評估 ${pool} 人`,
      how: {
        label: "這些名單如何產生？",
        note: "球員目前能力與你的最佳十一人相近（低 30 至高 45），不含你所在球會和其他真人領隊的球員，並在每名球員最擅長的位置（或你選定的位置）上評估。每份名單都按適合度與可能性綜合排序。",
      },
      empty: "此名單中沒有符合這些篩選條件的球員。",
      emptyWonderkids: "沒有符合這些篩選條件的神童。",
      better: "在此位置強於你的主力",
      columns: { position: "位置", why: "原因" },
    },
    performers: {
      league: "聯賽",
      leagues: {
        level: "我的聯賽級別及以上",
        own: "我的聯賽",
        all: "所有聯賽",
      },
      maxValue: "最高身價",
      orders: {
        price: "依身價最超值",
        wage: "依薪資最超值",
        performance: "表現最佳",
      },
      how: {
        label: "這是怎麼算出來的？",
        note: "在同一聯賽、同一位置且上場時間足夠的球員中，按百分制分別為每名球員的表現（比賽評分和關鍵數據）、身價和薪資排位，再以差距決定次序。",
      },
      columns: {
        strengths: "強項",
        againstValue: "表現 / 身價",
        againstWage: "表現 / 薪資",
      },
      gap: {
        label: "這是什麼？",
        value: "圓點代表表現，圓環代表身價。兩者都是在同聯賽、同位置球員中的百分制排位。",
        wage: "圓點代表表現，圓環代表薪資。兩者都是在同聯賽、同位置球員中的百分制排位。",
      },
      gapIs: (performance, cost, byWage) =>
        cost === null
          ? `表現優於 100 人中的 ${format(performance)} 人`
          : byWage
            ? `表現優於 100 人中的 ${format(performance)} 人，薪資高於 ${format(cost)} 人`
            : `表現優於 100 人中的 ${format(performance)} 人，身價高於 ${format(cost)} 人`,
      matches: (count) => `${format(count)} 場`,
      empty: "沒有符合這些篩選條件的球員。",
      note: "數據來自遊戲；球員表現的好壞則是編輯器的估算。",
    },
    similar: {
      intro: "選擇一名球員來尋找與他相似的球員：會比較該位置所需的各項屬性。",
      search: "要比較的球員",
      searchPlaceholder: "按姓名搜尋球員…",
      noMatch: "沒有這個名字的球員。",
      quickPicks: "或從你的球員開始：",
      change: "選擇其他球員",
      reference: "參照球員",
      position: "比較位置",
      cheaper: "更便宜",
      cheaperTitle: "僅顯示身價低於他的球員",
      younger: "更年輕",
      youngerTitle: "僅顯示比他年輕的球員",
      maxFee: "最高轉會費",
      value: "身價",
      notForSale: "非賣品",
      doesNotPlay: (position: string) => `他不踢 ${position}：僅比較屬性。`,
      summary: (candidates: string, shown: string, position: string) =>
        `${candidates} 名球員可踢 ${position} · 最相似的 ${shown} 人`,
      how: {
        label: "相似度如何計算？",
        note: "球探會比較該位置各角色所依賴的屬性，最依賴的屬性權重最高。球員強在哪裡、弱在哪裡，比水準高低更重要，因此更便宜或更年輕的球員仍可能非常相似。",
      },
      empty: "按此設定沒有相似的球員。",
      columns: { similarity: "相似度", value: "身價" },
      similarityTitle: (value: number) => `相似度 ${format(value)}%`,
    },
    compare: {
      title: "與你的陣容比較",
      hint: (position: string, name: string) =>
        `比較對象是你在 ${position} 的最佳球員 ${name}。該角色的關鍵屬性排在最前。`,
      noStarter: "你的陣容中沒有人能勝任此位置。",
      starter: "你的主力",
      candidate: "候選球員",
      inPossession: "持球時",
      outOfPossession: "無球時",
      add: "新增球員",
      addNone: "從清單中選擇…",
      remove: (name: string) => `將 ${name} 移出比較`,
      removeShort: "移除",
      scoutView: "球探的看法",
      rows: {
        fit: "適合度",
        position: (position: string) => `在 ${position}`,
        roleRating: (role: string) => `擔任${role}`,
        probability: "可能性",
        fee: "預估轉會費",
        wage: "薪資",
        contract: "合約到期日",
        verdict: "結論",
      },
      ownPlayer: "你的球員",
      roleAttributes: (roles: string) => `該角色的屬性：${roles}`,
      keyAttribute: "該角色的關鍵屬性",
      versus: (difference: string) => `與你的主力相比 ${difference}`,
      best: "最佳",
      age: (age: number) => `${format(age)} 歲`,
      allAttributes: "全部屬性",
      loading: "正在讀取球員…",
      close: "關閉",
    },
    report: {
      title: (name: string) => `球探報告：${name}`,
      hint: "可儲存為圖片或複製後分享。",
      making: "正在撰寫報告…",
      failed: (reason: string) => `無法產生報告：${reason}`,
      alt: (name: string) => `${name} 的球探報告`,
      save: "儲存為圖片",
      savePdf: "儲存為 PDF",
      saving: "正在儲存…",
      copy: "複製圖片",
      copied: "已複製到剪貼簿。",
      copyFailed: (reason: string) => `無法複製圖片：${reason}`,
      similar: "尋找相似球員",
      saved: (file: string) => `已儲存為 ${file}。`,
      open: "開啟",
      show: "在資料夾中顯示",
      close: "關閉",
      /** The texts on the picture itself. */
      heading: "球探報告",
      age: (age: number) => `${format(age)} 歲`,
      freeAgent: "自由球員",
      contract: "合約至",
      fit: "適合度",
      probability: "可能性",
      fee: "預估轉會費",
      abilities: "CA / PA",
      value: "身價",
      role: "角色",
      strengths: "優點",
      weaknesses: "缺點",
      profile: "性格",
      note: "球探意見",
      similarity: (value: number) => `相似度 ${format(value)}%`,
      footer: "FMLibreEditor 球探報告 · 轉會費、薪資和可能性均為估算值",
      traits: {
        consistent: "表現穩定",
        inconsistent: "表現起伏",
        bigGames: "大賽型球員",
        nervous: "大賽怯場",
        injuryProne: "易受傷",
        robust: "很少受傷",
        versatile: "多面手",
        professional: "職業典範",
        ambitious: "野心勃勃",
        loyal: "忠誠",
        hotHeaded: "脾氣火爆",
      },
    },
    /** "Youth intake": the players the game made at a club's youth intakes, by the day they joined it, and their edits. */
    youth: {
      intro: "遊戲在球會青訓招收的新人中，目前仍在球會的球員，按他們加入的日期分組。",
      otherClub: "查看其他球會",
      searchLabel: "要查看的球會",
      mine: "返回我的球會",
      intakesLabel: "青訓新人",
      /** A day nothing says. */
      noDay: "日期未知",
      /** `best` is a name and the potential in brackets. */
      summary: (count: number, average: string, best: string) =>
        `${format(count)} 名球員 · 平均潛力 ${average} · 最佳：${best}`,
      lent: (count: number) => `${format(count)} 人外借`,
      how: {
        label: "這份名單是怎麼產生的？",
        note: "遊戲產生、17 歲及以下加入本球會且沒有在其他球會訓練過的球員，按加入當天歸為一批。外借中的會列出，已出售或被放走的不會。",
      },
      unmarked:
        "編輯器不清楚這個版本的遊戲如何標記它產生的球員，因此遊戲資料庫中屬於該球會的年輕球員也會一併列出。",
      empty: (club: string) => `${club} 目前沒有青訓新人。`,
      emptyHint: "新人在球會期間會顯示在這裡。查看其他球會，即可看到其青訓新人。",
      columns: {
        player: "球員",
        position: "位置",
        born: "出生日期",
        nation: "國籍",
        city: "出生地",
        ca: "CA",
        pa: "PA",
        actions: "編輯",
      },
      age: (age: number) => `${format(age)} 歲`,
      joinedAt: (age: number) => `${format(age)} 歲加入`,
      onLoan: (club: string) => `外借至 ${club}`,
      youthContract: "青訓合約",
      edit: (name: string) => `編輯 ${name}`,
      editor: {
        label: (name: string) => `正在編輯 ${name}`,
        reading: "正在讀取他的數值…",
        dateOfBirth: "出生日期",
        nation: "國籍",
        city: "出生地",
        /** The city select of a player without a city: the game keeps none for him, and the editor sets none. */
        noCity: "遊戲中沒有",
        /** Above the cities of the nation picked: they are the ones people of the save were born in. */
        cityHint: "本存檔中人物的出生城市",
        ca: "目前能力",
        pa: "潛力",
        save: "儲存",
        saving: "正在儲存…",
        cancel: "取消",
        profile: "完整資料頁",
        profileTitle: "在球員資料頁中查看位置、屬性等資訊",
        nothing: "沒有需要儲存的內容：沒有修改任何數值。",
        saved: (count: number) => `已儲存 ${format(count)} 項變更。`,
        failed: (field: string, reason: string) => `${field}：${reason}`,
        invalid: (field: string) => `${field}：不是可用的數值。`,
      },
      loading: "正在讀取青訓新人…",
      failed: (reason: string) => `無法讀取青訓新人：${reason}`,
    },
    planner: {
      eleven: "正選十一人 · 角色適合度",
      sides: { label: "顯示的陣容", now: "目前", after: "加入後" },
      hint: "在球場上選擇一個位置，查看可以簽下的人選。",
      candidates: (count: number) => `${format(count)} 名候選人`,
      withinBudget: "預算之內",
      better: "僅顯示能提升實力者",
      weigh: "試試其他球員…",
      empty: "按目前設定，這個位置沒有可簽的球員。",
      choose: "試排他",
      threeYears: "3 年",
      foreign: "外籍",
      nonEu: "非歐盟",
      after: "簽約之後",
      instead: (name: string, replaced: string | null) =>
        replaced === null ? `${name} 進入正選` : `${name} 取代 ${replaced}`,
      rows: {
        place: (place: string) => `${place} 適合度`,
        phases: "持球時 / 無球時",
        eleven: "正選平均適合度",
        budget: "剩餘轉會預算",
        wages: "剩餘薪資空間",
        cost: "3 年總成本（轉會費 + 薪資）",
      },
      offer: "輸入你自己的轉會費和薪資，看看會有什麼變化。",
      limits: {
        reading: "正在讀取你所在聯賽的陣容規則…",
        unknown: "無法讀取你所在聯賽的陣容規則。",
        none: "你所在的聯賽沒有陣容限制。",
      },
      overLimit: "要註冊他，必須先在陣容中騰出名額。",
      leaveOut: (name: string) => `不註冊：${name}`,
      moves: (name: string, from: string, to: string) => `${name} 從 ${from} 移到 ${to}。`,
      betterAt: (place: string) => `他在 ${place} 的幫助更大。`,
      planThere: "在那裡試排",
      cheaper: "水準相近，價格更低",
      cheaperBy: (fit: string, less: string) => `適合度 ${fit} · 便宜 ${less}`,
      note: "適合度、轉會費和薪資均為編輯器的估算。這裡不會向遊戲寫入任何內容。",
    },
    tactic: {
      pitch: "正在使用的戰術",
      nobody: "無人",
      back: "回到你的戰術",
      elevens: { label: "顯示", first: "最佳十一人", second: "第二套十一人" },
      phases: { label: "球場上顯示的適合度", fit: "總適合度", fitIn: "持球時", fitOut: "無球時" },
      ownRoles: "每名球員都處在最適合他的角色上。",
      withUnavailable: "也計入傷病和禁賽球員",
      leftOut: (names: string) => `未入選：${names}`,
      sign: "為此位置簽人",
      nobodyFits: "陣容中沒有球員能踢這個位置。",
      columns: { fitIn: "持球", fitOut: "無球", plays: "出場位置", raises: "提升方法", roles: "角色" },
      raisesTitle: "最能提升他在此處適合度的屬性，以及目前數值",
      raise: (attribute: string, value: number, gain: string) =>
        `${attribute} ${format(value)}：每提高 1 點，適合度增加 ${gain}`,
      elevenOf: (formation: string) => `${formation} 最佳十一人`,
      formations: "適合這支陣容的陣型",
      formationBest: (formation: string) => `${formation} 最適合你的陣容。`,
      formationKept: (formation: string) => `你正在使用的 ${formation} 最適合你的陣容。`,
      current: "使用中",
      secondAverage: (fit: string) => `第二套十一人 ${fit}`,
      rotation: "輪替",
      noPlace: "在此戰術中沒有位置",
      note: "適合度（0–100）是編輯器自己的估算，不是遊戲中的數值。",
    },
    wonderkids: {
      minPotential: "最低 PA",
      nation: "國籍",
      anyNation: "不限",
      club: "球會",
      anyClub: "所有球會",
      order: "排序",
      orders: {
        expected: "5 年後的 CA",
        chance: "兌現潛力的可能性",
        potential: "潛力",
        ability: "目前 CA",
        gained: "12 個月的成長",
        profit: "出售利潤",
        price: "同類球員中價格最低",
      },
      onlyNew: "新加入存檔",
      onlyNewTitle: "僅顯示最近半年內出現在存檔中的球員",
      summary: (found: number, shown: number) => `找到 ${format(found)} 人 · 顯示 ${format(shown)} 人`,
      how: {
        label: "這是怎麼算出來的？",
        note: "依據本遊戲球員六個賽季的成長情況：年齡、能力、成長空間、性格、訓練設施（以你的球會為準），以及有記錄時他最近一年的自身成長。不計上場時間。",
      },
      weigh: (count: number) => (count < 2 ? "比較" : `比較 ${format(count)} 人`),
      tick: "比較",
      tickLabel: (name: string) => `將 ${name} 與其他球員比較`,
      columns: {
        ability: "CA / PA",
        chance: "達到 PA",
        pace: "成長速度",
        gained: "3 / 6 / 12 個月",
        character: "性格",
        injury: "受傷風險",
        profit: "利潤",
      },
      peersTitle: "下方：他的 CA 在同齡球員中的位置",
      chanceTitle: "他與潛力差距縮小到 10 點以內的可能性",
      paceTitle: "與一般新秀相比，他成長得有多快",
      gainedTitle: "最近 3、6、12 個月增加的 CA",
      priceTitle: "下方：與同年齡、同能力、同潛力球員相比的轉會費",
      profitTitle: "3 年後出售可能比轉會費多賺多少",
      arrived: (date: string) => `${date} 出現在存檔中`,
      newcomer: "新",
      forAge: (top: string) => `同齡前 ${top}`,
      forAgeShort: (top: string) => `前 ${top}`,
      inYears: (years: number, ability: number) => `${format(years)} 年後 ${format(ability)}`,
      injury: { low: "低", normal: "一般", high: "高" },
      own: "你的球員",
      usualPrice: "正常價格",
      priceAgainst: (percent: string, cheaper: boolean) => `比正常${cheaper ? "低" : "高"} ${percent}`,
      worth: (value: string) => `屆時身價 ${value}`,
      notRecorded: "應用程式記錄此生涯一段時間後，才會顯示成長情況。",
      note: "可能性、成長、轉會費和利潤均為編輯器的估算。",
    },
    prospects: {
      title: "新秀比較",
      ahead: "未來 5 年",
      inFive: "5 年後的 CA",
      between: (low: number, high: number) => `可能為 ${format(low)}–${format(high)}`,
      chance: "兌現潛力",
      pace: "與一般新秀相比的成長",
      decides: "決定因素（5 年內的 CA 點數）",
      pointsTitle: "與一般新秀相比，5 年內",
      money: "資金",
      worthThen: "3 年後的身價",
      alone: (years: number, expected: number, low: number, high: number) =>
        `${format(years)} 年後預計 CA：${format(expected)}，可能在 ${format(low)} 到 ${format(high)} 之間。`,
      reaches: (chance: string, potential: number) => `與潛力 ${format(potential)} 的差距縮小到 10 點以內的可能性：${chance}。`,
      versus: (years: number, one: string, other: string) => `${format(years)} 年後預計 CA：${one}，${other}。`,
      odds: (name: string, other: string, share: string) => `${name} 最終強於 ${other} 的可能性為 ${share}。`,
      even: "兩人成為更好球員的可能性相同。",
      risk: (name: string, more: number, chance: string, other: string, otherChance: string) =>
        `${name} 的潛力高 ${format(more)} 點，但兌現的可能性為 ${chance}，而 ${other} 為 ${otherChance}。`,
      costs: (name: string, trait: string, value: number, points: string) =>
        `${trait} ${format(value)} 使 ${name} 損失約 ${points} 點。`,
      adds: (name: string, trait: string, value: number, points: string) =>
        `${trait} ${format(value)} 為 ${name} 帶來約 ${points} 點。`,
    },
    quality: {
      views: { label: "顯示", nations: "國家/地區", clubs: "球會" },
      how: {
        label: "排名依據是什麼？",
        note: "國家/地區按遊戲自身的青訓評分（0–200）排序，球會按青訓設施、青訓教練和青訓招募（各 1–20）排序。",
      },
      columns: { nation: "國家/地區", club: "球會", talents: "新秀", best: "其中最佳" },
      talentsTitle: "19 歲及以下、潛力 140 以上的球員",
      find: (name: string) => `顯示新秀：${name}`,
    },
    future: {
      parts: { label: "顯示", past: "至今", future: "未來" },
      warning: "這是編輯器的估算，遊戲中的結果可能不同。",
      yearsLabel: "未來年數",
      years: (years: number) => `${format(years)} 年`,
      now: "現在",
      nowIs: (ability: number) => `現在：CA ${format(ability)}`,
      yearIs: (years: number, expected: number, low: number, high: number) =>
        `${format(years)} 年後：CA ${format(expected)}（可能為 ${format(low)}–${format(high)}）`,
      expected: "預計",
      range: "可能範圍",
      rangeTitle: "五種結果中有三種落在此範圍內",
      reach: (chance: string) => `與潛力的差距縮小到 10 點以內的可能性：${chance}。`,
      near: "他與潛力的差距已在 10 點以內。",
      effects: "性格在 5 年內帶來的增減：",
      recent: "近期成長",
      recentTitle: "與同類球員的預期成長相比",
      gainedIn: (gained: string, months: number) => `${format(months)} 個月 ${gained}`,
      recentIs: (gained: string, months: number) => `近期成長（${format(months)} 個月 ${gained}）：`,
      columns: { now: "現在", low: "緩慢", expected: "預計", potential: "兌現潛力" },
      columnTitles: {
        now: "目前的他",
        low: "五種結果中有一種比這更差",
        expected: "最可能的走勢",
        potential: "完全兌現潛力時",
      },
      noChanges: "預計他的屬性都不會變化。",
      allAttributes: "同時顯示不變的屬性",
    },
    watch: {
      menu: "觀察名單",
      more: "更多",
      moreLabel: (name: string) => `${name} 的更多操作`,
      addToNew: "新增觀察名單…",
      newList: "新增觀察名單",
      noCareer: "觀察名單需要一個有你操控的領隊的存檔。",
      putIn: (list: string) => `已加入 ${list}`,
      takenOut: (list: string) => `已從 ${list} 移除`,
      nav: "通知與名單",
      notices: "通知",
      lists: "名單",
      fills: "名單裡有誰",
      filledBy: {
        hand: "我挑選的球員",
        contracts: "合約在一年內到期的我方球員",
        loans: "我外借的球員",
        youth: "某家球會的年輕球員（19 歲及以下）",
      },
      names: { contracts: "合約即將到期", loans: "我外借的球員", youth: (club: string) => `${club}：年輕球員` },
      ideas: ["未來之星", "一月轉會目標"],
      youthClub: "球會",
      otherClub: "更換",
      name: "名稱",
      make: "建立",
      startsWith: (name: string, count: number) =>
        count === 1 ? `將加入 ${name}。` : `將加入 ${format(count)} 名球員。`,
      save: "儲存",
      rename: "重新命名",
      delete: "刪除",
      deleteSure: "刪除這份名單？",
      markRead: "全部標為已讀",
      clear: "清除",
      read: "標為已讀",
      noNotices: "還沒有通知。",
      noNoticesHint: "保持應用程式開啟繼續遊戲：隨著日期推進，合約、身價、成長和新球員的訊息會顯示在這裡。",
      note: "合約和轉會消息會即時通知；身價變化 25% 起、3 個月成長 5 點起才會通知。",
      andMore: (count: number) => `另有 ${format(count)} 人`,
      kinds: {
        contracts: {
          one: (days: string) => `合約還有 ${days} 天到期`,
          many: (count: string) => `${count} 名球員的合約將在 6 個月內到期`,
          amount: (days: string) => `${days} 天`,
        },
        valueUp: {
          one: (percent: string) => `身價上漲 ${percent}`,
          many: (count: string) => `${count} 名球員身價上漲`,
          amount: (percent: string) => `+${percent}`,
        },
        valueDown: {
          one: (percent: string) => `身價下跌 ${percent}`,
          many: (count: string) => `${count} 名球員身價下跌`,
          amount: (percent: string) => `−${percent}`,
        },
        grew: {
          one: (points: string) => `最近 3 個月 CA 提高 ${points}`,
          many: (count: string) => `${count} 名球員在最近 3 個月有所成長`,
          amount: (points: string) => `+${points} CA`,
        },
        moved: {
          one: (_: string, club: string) => (club === "" ? "離開了球會" : `轉會至 ${club}`),
          many: (count: string) => `${count} 名球員更換了球會`,
          amount: () => "自由球員",
        },
        youth: {
          one: (potential: string) =>
            potential === "" ? "你的青訓營出了一名新球員" : `你的青訓營出了一名 PA ${potential} 的新球員`,
          many: (count: string, best: string) =>
            best === "" ? `你的青訓營出了 ${count} 名新球員` : `你的青訓營出了 ${count} 名新球員，最佳 PA ${best}`,
          amount: (potential: string) => `PA ${potential}`,
        },
        newgens: {
          one: (potential: string) => `一名 PA ${potential} 的新生代球員`,
          many: (count: string, best: string) => `${count} 名新生代球員，最佳 PA ${best}`,
          amount: (potential: string) => `PA ${potential}`,
        },
      },
      keeps: {
        contracts: () => "自動更新：合約在一年內到期的你的球員。",
        loans: () => "自動更新：你外借的球員。",
        youth: (club: string) => `自動更新：${club} 19 歲及以下的球員。`,
      },
      add: "新增球員…",
      empty: "名單裡還沒有人。可在此處，或從球員列的 ⋯ 選單中新增球員。",
      emptyKept: "目前沒有人。",
      columns: { lately: "3 個月" },
      latelyTitle: "最近 3 個月增加的 CA",
      sinceTitle: "彩色數字：加入名單以來的變化",
      remove: "移出名單",
      removeLabel: (name: string) => `將 ${name} 移出名單`,
      goneFromSave: "已不在此存檔中",
      notRead: (reload: string) => `該球員在讀取資料後才出現。請按「${reload}」再開啟。`,
      fresh: (count: number) => `${format(count)} 則新通知`,
      show: "查看",
    },
    roles: {
      bgk: "出球門將",
      ngk: "務實型門將",
      sk: "清道夫門將",
      lhk: "門線型門將",
      cb: "中後衛",
      bcb: "出球中後衛",
      ncb: "務實型中後衛",
      acb: "前壓型中後衛",
      ocb: "套邊中後衛",
      scb: "阻截型中後衛",
      ccb: "補位型中後衛",
      wcb: "邊中後衛",
      fb: "邊後衛",
      ifb: "內收型邊後衛",
      pfb: "壓迫型邊後衛",
      hfb: "固守型邊後衛",
      wb: "翼衛",
      iwb: "內收型翼衛",
      pwb: "組織型翼衛",
      awb: "前壓型翼衛",
      hwb: "固守型翼衛",
      dm: "防守中場",
      hb: "拖後防守中場",
      ddm: "回撤型防守中場",
      pdm: "壓迫型防守中場",
      wdm: "邊路補位型防守中場",
      bbm: "全能中場",
      bbp: "全能組織核心",
      dlp: "拖後組織核心",
      cm: "中場",
      pcm: "壓迫型中場",
      scm: "屏障型中場",
      chm: "肋部中場",
      wcm: "拉邊中場",
      ap: "前場組織核心",
      am: "進攻中場",
      oam: "中路支點進攻中場",
      w: "邊鋒",
      if: "內鋒",
      iw: "內收型邊鋒",
      pw: "組織型邊鋒",
      wfd: "邊路前鋒",
      tw: "回追型邊鋒",
      iow: "內收型支點邊鋒",
      wow: "拉邊支點邊鋒",
      cfd: "中鋒",
      dlf: "拖後前鋒",
      chf: "肋部前鋒",
      p: "搶點型前鋒",
      tcf: "回追型中鋒",
      ocf: "中路支點中鋒",
      gk: "門將",
      wm: "邊路中場",
      tf: "站樁中鋒",
      fn: "偽九號",
      ss: "影子前鋒",
      fr: "前場自由人",
      mp: "中場組織核心",
      twm: "回追型邊路中場",
      wowm: "拉邊支點邊路中場",
      wccm: "邊路補位型中場",
      sdm: "屏障型防守中場",
      socf: "拉邊支點中鋒",
      soam: "拉邊支點進攻中場",
      tam: "回追型進攻中場",
      prwb: "壓迫型翼衛",
      swcb: "阻截型邊中後衛",
      cwcb: "補位型邊中後衛",
    } as Record<string, string>,
    reasons: {
      listed: () => "已列入轉會名單",
      freeAgent: () => "自由球員",
      expiring: (value: string) => `合約將在 ${value} 天後到期`,
      releaseClause: (value: string) => `解約金 ${value}`,
      fringe: () => "在球會並非固定正選",
      keyPlayer: () => "球會關鍵球員",
      unwanted: () => "在球會屬戰力外",
      overBudget: (value: string) => `超出預算 ${value}`,
      stretch: (value: string) => `略超預算（+${value}）`,
      wageHigh: (value: string) => `薪資超出可用空間 ${value}`,
      biggerClub: () => "效力於更大的球會",
      smallerClub: () => "效力於規模較小的球會",
      reputationGap: () => "名氣遠超你的球會",
      ambitious: () => "有抱負：願意加盟更高水準的球會",
      notForSale: () => "非賣品",
    } as Record<string, (value: string) => string>,
    /** Why a player could go, by code; `value` is the reason's value as text. */
    departureReasons: {
      surplus: (value: string) => `此位置線人數過多（${value} 人）`,
      belowLevel: () => "低於陣容水準",
      ageing: (value: string) => `年齡偏大（${value} 歲）`,
      expiring: (value: string) => `合約將在 ${value} 天後到期`,
      highWage: (value: string) => `對該角色而言薪資偏高（${value}）`,
      unhappy: () => "不開心",
      lowMorale: () => "士氣低落",
      blocked: () => "需要出賽才能成長",
      unwanted: () => "陣中地位：戰力外",
      listed: () => "已列入轉會名單",
    } as Record<string, (value: string) => string>,
  },

  /** Recipes (`RecipeMenu`): see `en.ts`. */
  recipes: {
    button: "配方",
    buttonTitle: "現成的成套變更，寫入前先預覽",
    names: {
      wonderkid: "打造神童",
      injuryProof: "不易受傷",
      longCareer: "延長職業生涯",
      richClub: "讓球會變富",
      topFacilities: "頂級設施",
    },
    notes: {
      wonderkid: "21 歲或以下：潛力至少 180，目前能力和屬性與年齡相稱。更高的值保持不變。",
      injuryProof: "受傷傾向 1，先天體能 20，耐力至少 15，並治癒傷病。",
      longCareer: "取消計劃中的退役，合約再延長三年，先天體能 20，職業精神至少 18。",
      richClub: "餘額、轉會預算和薪資預算提高到最富有球會的水準。",
      topFacilities: "五項設施全部改為 20。",
    },
    command: (recipe: string) => `配方：${recipe}`,
    working: "正在計算變更…",
    summary: (changes: number, kept: number, left: number) =>
      [changeCount(changes), kept > 0 && `${format(kept)} 個值已經夠好`, left > 0 && valuesLeftAlone(left)]
        .filter(Boolean)
        .join(" · "),
    tableLabel: "配方將作出的變更",
    keptHeading: (count: number) => `${format(count)} 個值保持不變：已經夠好`,
    keptLabel: "已經夠好的值",
    valueColumn: "數值",
    leftLabel: "配方保留不變的內容",
    undo: "復原此配方",
    undoTitle: "將此配方變更的內容全部寫回遊戲",
    templates: "範本",
    templateNow: "目前",
    templateAfter: "之後",
    cancel: "取消",
  },

  templates: {
    title: "範本",
    note: "你自己的變更組合，可用於一人或多人。",
    command: "範本…",
    edit: "編輯範本…",
    name: "名稱",
    for: "適用於",
    kinds: { player: "球員", staff: "職員", club: "球會" },
    actionsColumn: "操作",
    copy: "複製",
    copied: "已複製",
    exported: (file: string) => `已儲存到 ${file}`,
    delete: (name: string) => `刪除 ${name}`,
    confirmDelete: (name: string) => `刪除「${name}」？`,
    deleteConfirm: "刪除",
    empty: "還沒有範本。",
    create: "新增範本",
    import: "匯入…",
    newTitle: "新增範本",
    saveBlocked: "填寫名稱和所有值後才能儲存",
    back: "返回",
    discard: "放棄變更？",
    discardConfirm: "放棄",
    importTitle: "匯入範本",
    paste: "在此貼上範本",
    chooseFile: "選擇檔案…",
    read: "讀取",
    startFrom: "起始內容",
    nothing: "空白",
    mine: "我的範本",
    recipes: "配方",
    saveAs: "另存為範本…",
    teamMassTitle: "修改本隊球員的數值，先預覽",
    wholeGroups: "整組",
    actions: "操作",
    groups: {
      technical: "全部技術屬性",
      goalkeeping: "全部守門屬性",
      mental: "全部心理屬性",
      physical: "全部身體屬性",
      coaching: "全部執教屬性",
      knowledge: "全部知識屬性",
      medical: "全部醫療屬性",
    },
    actionNames: { heal: "治癒傷病", keepPlaying: "阻止退役" },
    onlyThose: "僅限滿足以下條件者",
    addCondition: "新增條件",
    age: "年齡",
    conditionRow: (position: number) => `條件 ${position}`,
    howLabel: "比較方式",
    how: { atLeast: "至少", atMost: "至多", between: "介於" },
    least: "最小值",
    most: "最大值",
    removeCondition: "移除此條件",
    betweenOrder: "第一個值不能大於第二個值",
    keepBetter: "保留更好的數值",
    keepBetterTip: "會讓數值變差的變更不會執行。",
    words: {
      set: (what: string, value: string) => `${what} ${value}`,
      add: (what: string, amount: string) => `${what} ${amount}`,
      percent: (what: string, percent: string) => `${what}：現值的 ${percent}%`,
      atLeast: (what: string, value: string) => `${what}至少 ${value}`,
      atMost: (what: string, value: string) => `${what}至多 ${value}`,
      between: (what: string, least: string, most: string) => `${what} ${least} 至 ${most}`,
      byAge: (what: string, least: string, most: string) => `${what}按年齡至少 ${least} 至 ${most}`,
      addYears: (what: string, years: number) => `${what} ${years < 0 ? "−" : "+"}${format(Math.abs(years))} 年`,
      yearsAhead: (what: string, years: number) => `${what}至少往後 ${format(years)} 年`,
      yearsOld: (what, years) => `${what}：${format(years)} 歲`,
      forWho: {
        goalkeepers: (what: string) => `${what}（門將）：`,
        outfield: (what: string) => `${what}（非門將球員）：`,
      },
    },
    notFor: (name: string) => `不適用於 ${name}。`,
    unmet: (condition: string, value: string) => `${condition}（${value}）`,
    meet: (entity: Entity, matching: number, total: number) =>
      `${format(total)} ${{ player: "名球員", staff: "名職員", club: "家球會" }[entity]}中有 ${format(matching)} 個符合條件。`,
    tableLabel: "範本將作出的變更",
    leftLabel: "範本保持不變的項目",
    undo: "復原此範本",
    undoTitle: "將此範本變更的內容全部寫回遊戲",
  },

  packages: {
    title: "情境與變更包",
    button: "變更包…",
    command: "情境與變更包…",
    scenarios: "情境",
    mine: "我的變更包",
    empty: "將情境或你的變更儲存在這裡，可用於其他生涯或分享給別人。",
    names: {
      openLeague: "開放聯賽",
      healthyClubs: "財務更穩健的球會",
      equalBudgets: "資金均等",
      youngStars: "18 歲的巨星",
      lowerLeagueYouth: "低級別聯賽青訓",
      goldenGeneration: "黃金一代",
    },
    notes: {
      openLeague: "取消一項賽事的外籍球員限制",
      healthyClubs: "增加餘額，以及轉會和薪資的資金",
      equalBudgets: "每家球會的資金都相同",
      youngStars: "全球最頂尖的球員重回 18 歲",
      lowerLeagueYouth: "改善某個國家/地區頂級聯賽以下球會的青訓",
      goldenGeneration: "提高某個國家/地區年輕球員的潛力",
    },
    fromTemplate: "批次套用範本",
    fromTemplateNote: "將你的範本或配方用於球會、聯賽或國家/地區",
    template: "範本",
    competition: "賽事",
    for: "適用於",
    places: {
      everyone: "所有人",
      myClubs: "我的球會",
      clubs: "選定的球會",
      nation: "國家/地區",
      league: "聯賽",
      topDivisions: "所有頂級聯賽",
    },
    nation: "國家/地區",
    league: "聯賽",
    pick: "請選擇",
    addClub: "新增球會",
    amounts: {
      healthyClubs: "餘額至少",
      equalBudgets: "每家球會的資金",
      youngStars: "目前能力至少",
      lowerLeagueYouth: "青訓水準至少",
      goldenGeneration: "額外潛力",
    },
    noCompetitions: "這裡沒有編輯器可更改外籍球員限制的賽事。",
    kinds: {
      player: "球員",
      staff: "職員",
      club: "球會",
      nationalTeam: "國家隊",
      competition: "賽事",
    },
    myClubs: "我的球會",
    divisions: {
      top: "頂級聯賽",
      lower: "低級別聯賽",
    },
    women: "女子足球",
    men: "男子足球",
    foreigners: "外籍球員",
    noLimit: "不限制外籍球員",
    more: (names, count) => `${names}及另外 ${format(count)} 個`,
    include: (part) => `包含「${part}」`,
    working: "正在計算變更…",
    summary: (changes, affected) => `${changeCount(changes)}：${affected}`,
    affected: {
      player: entityCount.player,
      staff: entityCount.staff,
      club: entityCount.club,
      nationalTeam: (count) => `${format(count)} 支國家隊`,
      competition: (count) => `${format(count)} 項賽事`,
    },
    nothing: "無需變更：此存檔已全部符合。",
    changes: (count) => changeCount(count),
    without: (count) => `另有 ${format(count)} 個對象在遊戲中沒有這些數值。`,
    missing: (names) => `不在此存檔中：${names}`,
    tableLabel: "變更包將作出的變更",
    rule: "規則",
    season: "賽季",
    undo: "復原此變更包",
    undoTitle: "將此變更包更改過的內容全部恢復原值，寫回遊戲",
    save: "儲存到我的變更包",
    namePlaceholder: "變更包名稱",
    aboutPlaceholder: "說明（選填）",
    newOne: "新變更包",
    addTo: "加入到",
    importTitle: "匯入變更包",
    paste: "在此貼上變更包",
    fromChanges: "用我的變更建立",
    fromChangesTitle: "將你在此生涯中作出且未復原的變更製作成變更包",
    myChanges: "我的變更",
    left: (count) => `${format(count)} 項變更未包含在內：變更包只存放數值和陣容規則。`,
    newgens: (count) => `其中 ${format(count)} 名球員是新生代球員，只存在於此生涯。`,
  },

  automations: {
    title: "自動化",
    button: "自動化…",
    about: "編輯器開啟且遊戲靜止時，它們會自動執行。",
    mine: "本生涯",
    empty: "還沒有自動化。請從下方選一個開始，或自行新增。",
    starters: "現成可用",
    starterNames: {
      mondays: "每週一恢復狀態",
      season: "賽季預算",
      professional: "年輕球員的職業精神",
      match: "備戰比賽",
      contracts: "即將到期的合約",
      unfreeze: "在指定日期解除凍結",
    },
    on: "啟用",
    off: "已停用",
    next: (date) => `下次：${date}`,
    unknown: "尚未安排比賽",
    nextRun: "下次執行",
    ifNow: "若現在執行",
    over: "已完成",
    when: "時間",
    do: "操作",
    whens: {
      day: "每天",
      season: "每個賽季開始時",
      match: "每個比賽日",
      date: "指定日期",
    },
    weekdays: ["每週一", "每週二", "每週三", "每週四", "每週五", "每週六", "每週日"],
    onDate: (date) => `${date} 當天`,
    day: "日期",
    jobs: {
      team: "照顧一線隊",
      keep: "維持球員的某項數值",
      money: "給球會資金",
      template: "套用範本或配方",
      contracts: "提醒即將到期的合約",
      unfreeze: "全部解除凍結",
    },
    toAge: "年齡上限",
    anyAge: "不限",
    before: "剩餘",
    after: "個月以內",
    endingWithin: (count) => `${format(count)} 個月內到期的合約`,
    moreThanNothing: "請輸入大於 0 的金額。",
    history: "歷史",
    neverRan: "尚未執行過。",
    told: (count) => `${format(count)} 份合約即將到期`,
    failed: (count) => `${format(count)} 項無法更改`,
    nothingToDo: "無需操作",
    gone: "不在此存檔中",
    goneTitle: "遊戲回到了更早的日期。",
    runNow: "立即執行",
    stopAll: "全部停用",
    create: "新增自動化",
    fileUnknown: "應用程式無法判斷這是哪個存檔，因此自動化一開始處於停用狀態。",
    ran: (count) => `已執行 ${format(count)} 個自動化`,
    tag: "自動化",
    undo: "復原這次執行",
  },

  realistic: {
    title: "擬真生涯",
    about: "保留遊戲的驚喜。這些規則只屬於本生涯。",
    faces: {
      rules: "規則",
      report: "報告",
    },
    on: "按這些規則進行本生涯",
    state: {
      on: "已啟用",
      off: "已停用",
    },
    see: "你能看到的內容",
    rules: {
      hidePotential: "不顯示潛力",
      hideHidden: "不顯示隱藏屬性和性格",
      ranges: "以範圍顯示能力，例如 140–159",
      scoutedOnly: "只顯示我的球探了解的內容",
    },
    scouted: (count) => `能力和屬性：你自己的球員，以及球探熟悉的 ${format(count)} 名球員。`,
    change: "你能更改的內容",
    groups: {
      abilities: "能力和屬性",
      fitness: "體能、士氣和傷病",
      contracts: "合約和轉會",
      clubs: "球會和財務",
      competitions: "賽事",
      personal: "個人資料",
    },
    forced: "只顯示球探了解的內容時，此項會關閉。",
    note: "取消勾選後，相關的凍結會暫停。復原功能始終可用。",
    closed: "在你的擬真生涯中已關閉",
    hidden: "在你的擬真生涯中已隱藏",
    unscouted: "你的球探對這名球員還不夠了解。",
    exported: "你的擬真生涯所隱藏的內容不會寫入檔案。",
    tag: "擬真",
    report: {
      since: (date) => `自 ${date} 起`,
      loosened: "放寬規則次數",
      runs: "自動化執行次數",
      held: "目前凍結或加速",
      columns: {
        group: "內容",
        changes: "變更",
        undone: "已復原",
        subjects: "球員、球會",
      },
      cleared: (count) => `其中 ${format(count)} 項已從歷史記錄中清除。`,
      closed: "已關閉",
      copy: "複製報告",
      open: "顯示變更",
    },
  },

  scouts: {
    heading: "球探",
    names: {
      ability: "能力（球探）",
      potential: "潛力（球探）",
      recommendation: "球探推薦",
      knowledge: "球探了解程度",
    },
    heads: {
      ability: "能力",
      potential: "潛力",
      recommendation: "推薦",
      knowledge: "了解",
    },
    stars: (range) => `星級：${range}`,
    silver: (range) => `銀星：${range}`,
    overall: "遊戲中的整體推薦還會計入分析師的推薦",
    only: "僅限球探考察過的球員",
  },

  shaping: {
    copyMenu: "從球員複製…",
    copyTitle: "從球員複製",
    copyNote: "從其他球員複製屬性、性格、位置等",
    buildMenu: "打造球員…",
    buildTitle: "打造球員",
    buildNote: "按位置、角色、能力和球員類型產生新屬性",
    others: (count: number) => `其他會改變的數值（${format(count)}）`,
    buildIntro: "按遊戲中該位置球員的屬性分布，產生新的屬性。",
    written: (count: number) => `已寫入 ${format(count)} 個值`,
    search: "複製來源球員",
    sources: "複製來源球員",
    remove: (name: string) => `移除 ${name}`,
    group: "分組",
    from: "來源",
    share: "比例",
    changes: "變更數",
    sourceFor: (group: string) => `${group} 的來源球員`,
    shareOf: (group: string) => `${group}的比例`,
    shareNote: "100% 採用來源球員的數值；40% 則保留球員本身數值的 60%。",
    fit: (ability: number) => `同時設為與屬性相符的目前能力：${ability}`,
    fitNote: "否則遊戲會把提高的屬性降回去。",
    over: "這些屬性相當於超過 200 的能力值。",
    preview: "複製將寫入的值",
    nothing: "不會有任何變化。",
    copy: "複製",
    copying: "正在複製…",
    anyRole: "不限角色",
    kind: "球員類型",
    types: {
      balanced: "均衡",
      technical: "技術",
      physical: "身體",
      intelligent: "聰明",
      quick: "快速",
      tireless: "不知疲倦",
    },
    weakFoot: "弱勢腳",
    both: "雙腳",
    keep: "保持不變",
    strengths: "強項",
    weaknesses: "弱項",
    add: "新增…",
    fits: (ability: number, short: string, players: string) => `相當於 ${ability} ${short} · 參考 ${players} 名類似球員`,
    another: "換一種分布",
    none: "存檔中沒有可參考的球員。",
    was: (value: number) => `原為 ${value}`,
  },

  /** A player's development: the Development tab of his profile, the note under his abilities, the squad's arrows (see en.ts). */
  progress: {
    tabsLabel: "球員資料頁的分區",
    openTab: "開啟「成長」分頁",
    loading: "正在讀取記錄…",
    failed: (reason: string) => `無法讀取記錄：${reason}`,
    since: (date: string) => `自 ${date} 起`,
    change: (from: string, to: string, date: string) => `自 ${date} 起 ${from} → ${to}`,
    rangeLabel: "期間",
    ranges: { quarter: "3 個月", year: "1 年", all: "全部" },
    recorded: (count: number, first: string) => `記錄：${count} 筆 · 首筆記錄於 ${first}`,
    abilityTitle: "能力",
    valueTitle: "身價",
    attributesTitle: "有變化的屬性",
    noAttributeChanges: (date: string) => `自 ${date} 起沒有屬性發生變化。`,
    gameGave: "遊戲",
    editorGave: "編輯器",
    shares: (game: string, editor: string) => `遊戲 ${game} · 編輯器 ${editor}`,
    emptyTitle: "暫時沒有可比較的記錄",
    emptyText:
      "應用程式開啟期間，會按遊戲內時間每週一次記下所有球員的能力、身價和屬性。保持應用程式開啟並繼續遊戲，這名球員的成長就會顯示在這裡。",
    offTitle: "這個存檔沒有記錄",
    offText:
      "只有存檔裡有你操控的領隊，並且遊戲版本的資料通過了應用程式的檢查時，應用程式才會儲存記錄。",
  },

  /** Development speed (see en.ts). */
  development: {
    label: "成長速度",
    normal: "正常",
    perMonth: (amount: string) => `每月 +${amount}`,
    mixed: "不一致",
    title: "應用程式開啟期間，他每月至少增加的目前能力，上限為 PA",
    info: {
      label: "成長速度如何運作？",
      note: "他每月至少獲得這麼多目前能力；遊戲給予的也計算在內。達到潛力即停止。",
    },
    set: (count: number, amount: string) => `已將 ${playerCount(count)}的成長設為每月 +${amount}`,
    normalAgain: (count: number) => `${playerCount(count)}已恢復正常成長`,
    tagTitle: (amount: string) => `應用程式開啟期間每月至少獲得 ${amount} 點目前能力`,
    nationLabel: "該國球員的成長速度",
    nationTitle: (count: number) => `涵蓋遊戲中該國的 ${playerCount(count)}，無論效力何處`,
    target: {
      label: "目標",
      ability: "要達到的目前能力",
      date: "截止日期",
      set: "設定",
      title: "設定在此日期前讓他達到此目前能力的速度",
    },
  },

  /** The command palette and the names of the keys in the keyboard shortcuts (see en.ts). */
  palette: {
    button: "搜尋",
    title: "搜尋或執行命令",
    placeholder: "搜尋球員、職員、球會和命令",
    placeholderCommands: "搜尋命令",
    commands: "命令",
    recent: "最近開啟",
    favourites: "收藏",
    goTo: (list: string) => `前往${list}`,
    searchList: "在此清單中搜尋",
    editProfile: "編輯此資料頁",
    doneEditing: "結束編輯此資料頁",
    applyChanges: "套用此資料頁的變更",
    showAll: (count: number, list: string) => `在${list}中顯示全部 ${format(count)} 項`,
    searching: "正在搜尋…",
    empty: (query: string) => `沒有與「${query}」符合的結果。`,
    notConnected: "連線至遊戲後即可搜尋球員、職員和球會。",
    failed: (reason: string) => `搜尋失敗：${reason}`,
    hintMove: "移動",
    hintOpen: "開啟",
    hintClose: "關閉",
    undoLast: "復原上一項變更",
    redo: "重做",
    keys: { ctrl: "Ctrl", shift: "Shift", enter: "Enter", escape: "Esc" },
    shortcuts: {
      menu: "鍵盤快捷鍵…",
      title: "鍵盤快捷鍵",
      action: "操作",
      keys: "按鍵",
      press: "請按新的按鍵",
      reset: "重設",
      resetAll: "全部重設",
      taken: (keys, action) => `${keys} 已用於「${action}」`,
      reserved: (keys) => `${keys} 是系統快捷鍵`,
    },
  },

  /** "My club", the page the app opens on (see en.ts). */
  home: {
    nav: "我的球會",
    loading: "正在尋找你的球會…",
    failed: (reason: string) => `無法尋找你的球會：${reason}`,
    manager: (name: string) => `領隊：${name}`,
    following: "你關注的球會",
    nextMatch: (date: string) => `下一場比賽：${date}`,
    atHome: "主",
    away: "客",
    atHomeTitle: "主場",
    awayTitle: "客場",
    opponentTitle: "開啟該球會的資料頁",
    clubsLabel: "你的球會",
    openProfile: "球會資料頁",
    openProfileTitle: "在「球會」分頁中開啟此球會：設施、財務、球場等",
    noClubTitle: "你在此存檔中沒有執教球會",
    noClubText: "可以改為在這裡選擇一家要關注的球會：查看其陣容、需要留意的球員，以及對整支球隊的操作。",
    chooseAnother: "選擇其他球會",
    searchLabel: "要關注的球會",
    squad: "陣容",
    cards: {
      label: "需要留意的球員",
      lowMorale: "士氣低落",
      tired: "疲勞",
      contracts: "合約即將到期",
      injuredHint: "有傷病的球員",
      bannedHint: "被禁賽的球員",
      lowMoraleHint: (below: string) => `士氣低於 ${below} 的球員`,
      tiredHint: (below: string) => `體能低於 ${below} 的球員`,
      contractsHint: (months: number) => `合約將在 ${months} 個月內到期的球員`,
      development: "成長",
      developmentHint: "目前能力與一個月前相比，來自應用程式每週的記錄",
      more: (count: number) => `另有 ${format(count)} 人`,
      listed: (title: string, count: number) => `${title}：${format(count)} 名球員`,
      showAll: "顯示全部",
      lowSharpness: "比賽敏銳度不佳",
      lowCohesion: "凝聚力低",
      lowTactics: "戰術熟悉度低",
      growth: "成長空間",
      lowSharpnessHint: (below: string) => `比賽敏銳度低於 ${below} 的球員`,
      lowCohesionHint: (below: string) => `對球會的凝聚力低於 ${below} 的球員`,
      lowTacticsHint: (below: string) => `戰術熟悉度低於 ${below} 的球員`,
      unrestHint: "部分隊友對其不滿的球員",
      growthHint: (points: number) => `潛力比目前能力至少高 ${points} 的球員`,
      none: "無",
      choose: "選擇卡片",
      chooseNote: "勾選的卡片會顯示，箭頭可調整順序。",
      moveUp: (card: string) => `上移「${card}」`,
      moveDown: (card: string) => `下移「${card}」`,
    },
  },

  /** What's new: what a version brings (see en.ts). */
  whatsNew: {
    title: (version: string) => `${version} 版本的新功能`,
    updated: "FMLibreEditor 已更新。",
    version: (version: string) => `版本 ${version}`,
    thanks: (names: string) => `感謝 ${names}。`,
    allChanges: "所有變更",
    allChangesTitle: "在 GitHub 上開啟此版本的完整說明",
    close: "知道了",
    link: "新功能",
    command: "此版本的新功能",
    versions: {
      "0.6.3": [
        {
          title: "自動化：",
          text: "編輯器會在你的生涯中自動做事，可設在每週一、比賽日或賽季開始時：恢復全隊體能、增加預算、維持某個數值，或提醒你即將到期的合約。可在「變更記錄」中開啟。",
        },
        {
          title: "情境與變更包：",
          text: "取消聯賽的外援限制、讓所有球會擁有同樣多的資金，或讓巨星們重回 18 歲，寫入前就能看到會有哪些變更。也可以把你自己的變更存為變更包，與其他生涯分享。",
        },
        {
          title: "擬真生涯：",
          text: "隱藏潛力和隱藏屬性，只看球探所知的內容，並關閉你不想修改的項目。可在設定中為每個生涯單獨開啟。",
        },
        {
          title: "數據：",
          text: "球員本賽季的表現：清單中的欄位、資料頁中附有聯賽平均值的「數據」分頁，以及「球探」中的「性價比」。球探對球員的評價也會顯示在清單和資料頁中。",
        },
        {
          title: "轉會：",
          text: "可以選擇轉會的日期，加入分期付款、獎金和回購價格，一次為多名球員辦理轉會，並修改已經談妥的轉會。陣容註冊、工作證和轉會窗也可以修改。",
        },
        {
          title: "球員：",
          text: "新增「從球員複製」和「打造球員」、「配方」選單中你自己的範本，以及對單一數值的凍結。資料頁會標出角色所需的屬性。關係、語言和承諾可以編輯，復發性傷病可以移除。",
        },
        {
          title: "職員與球會：",
          text: "可查看教練的星級、戰術和個人傾向，以及球會薪資所能請到的最佳職員。球會的贊助合約、債務、願景、合作球會、球迷和球衣顏色都可以編輯。",
        },
        {
          title: "其他新功能：",
          text: "編輯器新增繁體中文，連接和重新讀取資料時佔用的記憶體也更少。",
        },
        {
          title: "修正：",
          text: "安排好的轉會或租借不再導致遊戲在幾天後當機。B 隊球員可以立即轉會，載入存檔後即可簽下自由球員，在只有小型聯賽的新生涯中轉會也不再被拒絕。",
        },
      ],
      "0.6.2": [
        {
          title: "球探：",
          text: "「轉會規劃」會在你簽人之前，顯示這筆簽約對最佳十一人、預算和陣容限制的影響。此外還有第二套十一人、附上兌現潛力機率的神童、球員未來幾年可能的發展，以及會告訴你有何變化的觀察名單。",
        },
        {
          title: "編輯更快：",
          text: "在資料頁中點擊一個數值即可修改；按一下即可選取整個數字。在陣容中，能力、體能、比賽敏銳度、疲憊度和士氣可直接在儲存格中編輯。點擊資料頁中的球會名稱可開啟該球會。",
        },
        {
          title: "陣中地位：",
          text: "選單列出遊戲提供的所有上場時間選項，門將另有專屬清單。",
        },
        {
          title: "我的球會：",
          text: "「職員」會列出在你球會工作的所有人，「匯出」可將球會的球員寫入檔案，球員那一列的選單可移除他的不滿。",
        },
        {
          title: "其他新功能：",
          text: "可在設定中選擇按週、按月或按年顯示薪資；介面也更清爽：顯示的按鈕更少，球會使用各自的顏色。",
        },
        {
          title: "修正：",
          text: "在新生涯最初幾天安排的轉會現在會如期完成，需要工作證的球員會隨轉會一併獲得。新生涯中的凝聚力檢查、長期生涯中的戰術檢查以及 2040 年代的職員檢查不再失敗。",
        },
      ],
      "0.6.1": [
        {
          title: "FM 27.2.1：",
          text: "已支援 Game Pass、Steam 和 Mac 上的 12 月 15 日更新，一切功能照常可用。",
        },
      ],
      "0.6.0": [
        {
          title: "更快，不再卡頓：",
          text: "編輯器讀取遊戲時，視窗不再停住：最長的停頓從 3.5 秒縮短到五十分之一秒。搜尋約 60 毫秒即有結果（原來要 220 毫秒），資料頁開啟只需 60 毫秒（原來要 170 毫秒），應用程式啟動時載入的內容也只有原來的七分之一左右。",
        },
        {
          title: "表格：",
          text: "清單會顯示所有列，而不只是前幾百列。可以移動、調整寬度、隱藏和新增欄位，依多個欄位排序，並將版面配置以名稱儲存。可以選取多列、在某一列上按右鍵開啟其選單，或在儲存格上按兩下直接修改其中的值。",
        },
        {
          title: "資料頁：",
          text: "資料頁分成多個分頁，上方的標題區固定不動，也可以佔滿整個視窗。可以讓多個資料頁以分頁形式保持開啟、釘選、後退和前進，或讓兩個資料頁並排顯示。將指標停在名字上會顯示小型資料卡，還可以把喜愛的對象加入收藏。",
        },
        {
          title: "生涯互不干擾：",
          text: "凍結的內容、成長速度、變更記錄和每週記錄現在都按存檔檔案區分，因此以其他名稱儲存的生涯副本會有自己獨立的一套資料。",
        },
        {
          title: "成長速度：",
          text: "取代原來的 ×2 到 ×10：改為每月 +1、+2、+3 或 +5 目前能力，或在某個日期前達到目標能力。遊戲給予的成長也計算在內，因此每個月得到的正是成長速度所設定的。",
        },
        {
          title: "變更：",
          text: "每次寫入後會立即跳出提示，提供「復原」。在「變更記錄」中，可以為變更加上備註、一次復原多項、重做已復原的變更、在記錄中加上標記，並把數值存為範本，寫入其他對象。",
        },
        {
          title: "我的球會與球探：",
          text: "「我的球會」會顯示下一場比賽、球隊的平均值和近期有成長的球員，你也可以選擇哪些全隊操作要顯示為按鈕。「球探」會依你使用的戰術列出最佳十一人，以及簽下某人能帶來的提升；球員的「戰術」分頁會列出他對每個角色的適合度。",
        },
        {
          title: "其他新功能：",
          text: "外觀設定（介面縮放、列高、屬性顏色、取自你球會的強調色、新增三種主題）、可自訂的鍵盤快捷鍵、更多球員篩選，以及適用於國家隊的全隊操作和凍結。",
        },
        {
          title: "修正：",
          text: "B 隊的球員不再被誤認為是租借中的球員：可以把他的轉會安排在隔天。",
        },
      ],
      "0.5.7": [
        {
          title: "FM 27.2.0：",
          text: "已支援 Game Pass、Steam 和 Mac 上的 12 月 9 日更新，一切功能照常可用。",
        },
        {
          title: "成長速度：",
          text: "可在球員的「成長」分頁、球隊的「陣容」分頁或國家隊的資料頁中，為一名球員、一支球隊或一國的球員選擇 ×2、×3、×5 或 ×10：應用程式開啟期間，他們能力的每次提升都會按該倍數計算。",
        },
        {
          title: "轉售分成條款：",
          text: "球員合約會顯示其他球會可從他下次轉售中分得的比例，球會財務則會顯示該球會應得的分成，以及旗下球員身上背負的分成。安排轉會時，可以讓賣方球會分得下次轉售金額或利潤的一定比例。",
        },
        {
          title: "球會詳情：",
          text: "球會資料頁會顯示觀眾人數（可變更）、宿敵關係，以及逐項的收入和支出。",
        },
        {
          title: "職員：",
          text: "可以阻止遊戲為職員安排的退役，為其安排所在球會青年隊的職務，或修改其出生日期。球會「職員」分頁中的名字可開啟其資料頁，那裡的批次編輯涵蓋全部職員。",
        },
        {
          title: "球員清單：",
          text: "內建「神童」篩選、新生代球員篩選、可排序和篩選的身價欄，以及可比對第二國籍的國籍篩選。球員資料頁會顯示遊戲賦予他的性格。",
        },
        {
          title: "其他新功能：",
          text: "可在「賽事」分頁中變更聯賽的換人規則，查看國家隊的世界排名和隊長，並可使用歐洲葡萄牙文介面。球探現在認得戰術畫面上的所有角色。",
        },
        {
          title: "修正：",
          text: "球探中的薪資空間改為遊戲中剩餘的薪資預算，評分使用所選語言的小數點符號；當租借會使球員在本賽季效力第三家球會時（遊戲會取消該租借），「轉會」對話方塊會提示。",
        },
      ],
      "0.5.6": [
        {
          title: "不可解僱：",
          text: "可以讓你自己的領隊永遠不會被解僱：編輯他時，在他的資料頁勾選「不可解僱」。",
        },
        {
          title: "遊戲自己的圖片：",
          text: "圖片包中沒有的球會隊徽、頭像、國旗和賽事標誌，會直接取自遊戲本身。",
        },
        {
          title: "比賽強化：",
          text: "在球隊的比賽日，「陣容」分頁中的「比賽強化」會把每名球員的屬性提到最高，應用程式會在隔天恢復原樣。",
        },
        {
          title: "建議 CA：",
          text: "編輯球員時，與其屬性和位置相符的 CA 會顯示在他的 CA 旁邊，點一下即可填入。",
        },
        {
          title: "國家隊：",
          text: "國家隊資料頁會顯示其國家/地區的資訊，還可以修改青訓評級和該國家/地區的設定。",
        },
        {
          title: "其他新功能：",
          text: "可以為職員改名、把球隊的戰術熟悉度設為任意百分比、選擇淺色或深色主題，並使用巴西葡萄牙文介面。球探多認得五種角色，「成長」分頁會在應用程式開啟期間每個遊戲週新增一筆記錄。",
        },
        {
          title: "修正：",
          text: "在所有變更都被拒絕的存檔中，現在又能變更球會資金；錯誤訊息會說明出了什麼問題；沒有陣容規則的賽事也會顯示在「賽事」分頁中。在遊戲中載入存檔後，「重新讀取資料」會將之前的變更列為先前的變更。",
        },
      ],
      "0.5.5": [
        {
          title: "FM 27.1.1：",
          text: "已支援 11 月 24 日的更新，Game Pass、Steam 和 Mac 均可使用，一切照常。今後遊戲再更新時，在支援新版本的應用程式推出之前，仍會繼續讀取球會財務和目前使用的戰術。",
        },
        {
          title: "「賽事」分頁：",
          text: "查看並變更每項賽事的陣容規則，例如陣容最多可註冊多少名外籍球員，本賽季和下賽季分開設定。",
        },
        {
          title: "租借：",
          text: "「轉會」對話方塊新增「租借」，可把租借安排在遊戲中的隔天，轉會窗內外均可。你可以設定最後一天、對方球會分擔的薪資比例、月租借費，以及可選的買斷選項。",
        },
        {
          title: "配方：",
          text: "為球員或球會準備的現成變更組合：「打造神童」「不易受傷」「延長職業生涯」「讓球會變富」和「頂級設施」。每個配方都會先顯示將要變更的內容再寫入，一次「復原」即可還原。",
        },
        {
          title: "成長：",
          text: "應用程式讀取遊戲時，會為每名球員保存每週記錄；球員資料頁新增「成長」分頁，顯示他在你的生涯中能力、潛力、身價和屬性的變化。",
        },
        {
          title: "B 隊：",
          text: "球會的「陣容」分頁會在自家球隊之後顯示其 B 隊（例如皇家馬德里的 Castilla），全隊操作同樣適用。",
        },
        {
          title: "更短的說明：",
          text: "按鈕說明縮短為一行，顯示在小方框中，不再是橫跨視窗的長條。",
        },
      ],
      "0.5.4": [
        {
          title: "轉會寫入球員履歷：",
          text: "「轉會」現在是讓球員轉隊時的第一個選項，會把轉會安排在遊戲中的隔天。遊戲會像處理自己的轉會一樣辦理：支付轉會費，並把這次轉會記入他的生涯履歷，本賽季在原球會的比賽則自成一列。「立即轉隊」仍會立刻讓他轉隊。",
        },
        {
          title: "「全隊最佳狀態」與「摧毀全隊狀態」：",
          text: "在球會的「陣容」分頁，一鍵即可治癒、激勵全隊並恢復體能，把凝聚力和戰術提到最高；「摧毀全隊狀態」則會在確認後做相反的事。兩者都可以按一次「復原」撤回，單項操作在「更多操作」中。",
        },
        {
          title: "批次設定習慣：",
          text: "在球會「陣容」分頁的「更多操作」中，「批次設定習慣」可為全隊每名球員加上或移除所選的習慣，其他習慣保持不變。按一次「復原」即可撤回。",
        },
        {
          title: "調動全部職員：",
          text: "在球會的「職員」分頁，可一次把全部職員調到另一家球會，每人職位不變；按一次「復原」即可全部調回。",
        },
        {
          title: "國家隊：",
          text: "國家隊的成年隊新增「治癒全隊」、「激勵全隊」和「恢復全隊體能」，表格會顯示體能、比賽敏銳度和士氣。",
        },
        {
          title: "贊助合約：",
          text: "球會財務會以唯讀方式列出贊助合約：每份合約每賽季和總共支付的金額、期限，以及降級時的變化。",
        },
        {
          title: "修正：",
          text: "在部分生涯中，職員明明讀取正確，職員檢查卻會失敗，導致職員變成唯讀，治癒、「凝聚力全滿」和「戰術全滿」也被拒絕。現在可以通過檢查了。",
        },
      ],
      "0.5.3": [
        {
          title: "FM27 11 月 17 日的更新：",
          text: "在 Windows 和 macOS 上，Game Pass 0.9.2524.0 和 Steam 組建 26620374 已是支援的版本；球會財務和你球隊使用的戰術，在更新後的新位置也能重新讀取。",
        },
        {
          title: "國家隊：",
          text: "球會清單上方的切換按鈕會顯示每個國家/地區的男子和女子國家隊：包括陣容、青年隊（U21、U20 等）及其陣容，以及每支球隊可編輯的聲望。",
        },
        {
          title: "聯賽獎金：",
          text: "球會概覽會顯示其聯賽本賽季按最終排名和每場比賽支付的獎金，賽季結束前可為聯賽中所有球會修改金額。",
        },
        {
          title: "修正：",
          text: "若存檔中有 2020 年以後出生的青年球員，編輯器寫入前的檢查不會再失敗。",
        },
      ],
      "0.5.2": [
        {
          title: "我的球會：",
          text: "應用程式開啟後會直接顯示你執教的球會：需要留意的球員、資金和陣容操作都在同一處。如果沒有自己的球會，可以關注一家。",
        },
        {
          title: "命令面板：",
          text: "Ctrl+K（Mac 上為 ⌘K）可搜尋球員、職員、球會或命令，快捷鍵可在各分頁之間切換。",
        },
        {
          title: "球探：",
          text: "市場上的機會、與你打算放走的球員相似的球員、與你在該位置主力的比較、可儲存為圖片或 PDF 的球探報告、球場上的陣容，以及青訓新人。",
        },
        {
          title: "為球員改名：",
          text: "名、姓、慣用名和全名。遊戲會在存檔中保留新名字。",
        },
        {
          title: "合約與職員：",
          text: "一鍵將合約延長五年，或用批次編輯為多名球員增加年限。可以解約一名職員或球會的全部職員，並按一次「復原」讓他們回來。",
        },
        {
          title: "戰術全滿：",
          text: "在球會的「陣容」分頁中，將球隊的戰術熟悉度提到最高。不滿的原因現在也按遊戲自己的措辭顯示。",
        },
        {
          title: "保留你的變更：",
          text: "每個生涯的變更在重新啟動後仍保留在「變更記錄」分頁中，你可以搜尋、篩選並匯出。",
        },
        {
          title: "球會篩選：",
          text: "國家/地區、聯賽和聲望；批次編輯和匯出會使用清單中顯示的球會。",
        },
        {
          title: "俄文和日文：",
          text: "新增兩種語言。Steam 11 月 12 日的更新現在也已支援。",
        },
      ],
    } as Record<string, { title: string; text: string }[]>,
  },

  freezer: {
    menu: "凍結項目…",
    byAttribute: "按屬性…",
    title: "按屬性凍結",
    values: "數值",
    add: "新增…",
    wholeGroups: "整組",
    abilities: "能力",
    remove: (name: string) => `移除 ${name}`,
    rule: "規則",
    rules: {
      keep: "不會變差",
      exact: "保持不變",
      least: "至少",
      most: "至多",
      between: "介於",
    },
    notes: {
      keep: "他之後的提升會從此保留。",
      exact: "無論變好或變差，任何變化都會撤回。",
      limits: "超出上下限的值會改為最接近的上限或下限。",
    },
    leastInput: "下限",
    mostInput: "上限",
    until: "截止",
    noEnd: "無期限",
    aDay: "指定日期",
    lastDay: "最後一天",
    ruleKeep: "不會變差",
    ruleExact: (value: number) => `保持 ${value}`,
    ruleLeast: (value: number) => `至少 ${value}`,
    ruleMost: (value: number) => `至多 ${value}`,
    ruleBoth: (least: number, most: number) => `${least} 至 ${most}`,
    untilDay: (day: string) => `截止 ${day}`,
    ended: (day: string) => `已於 ${day} 結束`,
    table: "他的規則",
    value: "數值",
    removeRule: (name: string) => `移除 ${name} 的規則`,
    none: "還沒有單獨凍結的數值。",
    hint: "僅在應用程式開啟並連線時生效。",
    freeze: "凍結",
    takeOff: "解除凍結",
    all: "全部凍結…",
    close: "關閉",
    frozenValues: (count: number) => `已凍結 ${format(count)} 項數值`,
    frozenFor: (count: number) => `已為 ${playerCount(count)}凍結`,
    takenOff: (count: number) => `已為 ${playerCount(count)}解除凍結`,
    removed: (name: string) => `已移除 ${name} 的規則`,
    listTitle: "凍結項目",
    listNote: "FMLibreEditor 開啟期間，在此存檔中維持不變的內容。",
    filter: "按姓名或球會篩選",
    kindLabel: "類型",
    allKinds: "全部",
    byAttributeKind: "按屬性",
    kinds: {
      attributes: "屬性",
      fitness: "體能與比賽敏銳度",
      positions: "位置能力",
      money: "資金",
      development: "成長速度",
    },
    name: "名稱",
    held: "凍結內容",
    heldValues: (names: string, rule: string) => `${names}：${rule}`,
    balance: (amount: string) => `餘額：至少 ${amount}`,
    paced: (pace: string) => `成長：${pace}`,
    unfreezeColumn: "解除凍結",
    unfreeze: (name: string) => `解除 ${name} 的凍結`,
    edit: "編輯",
    editName: (name: string) => `編輯 ${name} 的規則`,
    empty: "此存檔中沒有凍結任何內容。",
    noMatch: "沒有符合的凍結項目。",
    count: (count: number) => `${format(count)} 項凍結`,
    shownOf: (shown: number, total: number) => `${format(total)} 項中的 ${format(shown)} 項`,
    unfreezeAll: "全部解除",
    unfreezeShown: (count: number) => `解除顯示中的 ${format(count)} 項`,
    confirm: (count: number) => `要解除這 ${format(count)} 項凍結嗎？`,
    unfroze: (count: number) => `已解除 ${format(count)} 項`,
  },

  career: {
    heldBack: "應用程式無法判斷這是哪個存檔，因此尚未凍結或加速任何內容。",
    heldLast: (frozen, development) => {
      const parts = [
        frozen > 0 && `${format(frozen)} 項凍結`,
        development > 0 && `${format(development)} 項成長速度`,
      ].filter(Boolean);
      return parts.length === 0 ? "上次有凍結或加速中的內容。" : `上次開啟了 ${parts.join("和 ")}。`;
    },
    turnOn: "開啟",
    notNow: "暫不",
    unseen: "應用程式從未見過這個存檔，因此其中沒有凍結或加速任何內容。",
    continueHint: "如果這是應用程式已知的生涯，請在此接續。",
    continueNamed: (name) => `接續「${name}」`,
    continueEarlier: "接續先前的存檔",
    brings: (frozen, development, count, automations) =>
      [
        frozen > 0 && `${format(frozen)} 項凍結`,
        development > 0 && `${format(development)} 項成長速度`,
        count > 0 && changeCount(count),
        automations > 0 && `${format(automations)} 個自動化`,
      ]
        .filter(Boolean)
        .join("、"),
    newSave: "這是新存檔",
    test: "測試",
    menu: "生涯…",
    title: "生涯",
    name: "名稱",
    save: "儲存",
    noFile: "應用程式無法判斷此存檔的檔案，因此無法區分這個生涯和它的副本。",
    testSave: "測試存檔",
    testNote: "用來試驗各種改動的存檔。會在狀態列中標示。",
    frozen: (count) => `已凍結：${format(count)}`,
    development: (count) => `成長速度：${format(count)}`,
    unfreezeAll: "全部解除凍結",
    allToNormal: "全部恢復正常",
    unfrozen: (count) => `已解除 ${format(count)} 項凍結`,
    normalAgain: (count) => `${format(count)} 項已恢復遊戲原速`,
    close: "關閉",
    allSpeedsNormal: "全部成長速度恢復正常",
  },

  tableColumns: {
    menu: "欄位",
    general: "一般",
    reset: "重設欄位",
    resize: (name: string) => `調整 ${name} 的欄寬`,
    sortKey: (place: number) => `排序鍵 ${place}`,
    layout: "版面配置",
    layoutDefault: "預設",
    layoutCustom: "自訂",
    saveLayout: "版面配置另存為…",
    layoutName: "版面配置名稱",
    layoutPlaceholder: "版面配置名稱",
    deleteLayout: "刪除版面配置",
    replaceLayout: (name: string) => `已存在名為「${name}」的版面配置。要取代嗎？`,
    layoutsFull: (max: number) => `最多可儲存 ${max} 個版面配置。請先刪除一個，或以現有名稱取代其中一個。`,
    ready: {
      wonderkids: "神童搜尋",
      contracts: "合約追蹤",
      hidden: "隱藏屬性",
      transfers: "轉會名單",
      goalkeepers: "門將分析",
      physical: "身體表現",
    },
  },

  listRows: {
    picked: (count) => `已選 ${format(count)} 列`,
    cut: (max) => `Shift+點擊最多可選 ${format(max)} 列`,
    clear: "清除",
    menu: "列操作",
    open: "開啟資料頁",
    favourite: "加入收藏",
    unfavourite: "取消收藏",
    copyUid: "複製 UID",
    copyName: "複製名稱",
    massEdit: "批次編輯…",
    transfer: "將他們轉會…",
    transferMost: (most: number) => `一次最多 ${format(most)} 名球員`,
    cellChanges: "清單中的變更",
    cellProblem: (name: string, problem: string) => `${name}：${problem}`,
  },

  appearance: {
    menu: "外觀…",
    title: "外觀",
    scale: "介面縮放",
    density: "表格密度",
    compact: "緊湊",
    normal: "標準",
    comfortable: "寬鬆",
    bands: "屬性顏色",
    bandColour: (from: number, to: number) => `${from}–${to} 的顏色`,
    limit: (band: number) => `第 ${band} 級的最高值`,
    reset: "重設",
    clubAccent: "強調色取自我的球會",
    clubAccentNote: "取自你球會隊徽的顏色。",
    clubTheme: "動態球會主題",
    clubThemeNote: "在球會及其球員的資料頁中，顯示該球會的顏色。",
    close: "關閉",
  },

  staffStyle: {
    playing: "比賽風格",
    running: "帶隊方式",
    board: "經營球會",
    ratingField: (name: string) => `風格：${name}`,
    ratings: {
      attacking: "進攻",
      directness: "直接程度",
      tempo: "比賽節奏",
      width: "寬度",
      pressing: "壓迫",
      depth: "深度",
      offside: "越位陷阱",
      marking: "盯人",
      sitting_back: "退守",
      free_roles: "自由角色",
      fluidity: "流暢性",
      flexibility: "變通",
      playmaker: "組織核心的運用",
      squad_rotation: "陣容輪替",
      substitutions: "換人",
      buying_players: "購買球員",
      hard_training: "訓練強度",
      mind_games: "心理戰",
      coaching_technique: "執教技巧",
      business: "商業",
      resources: "資源",
      patience: "耐心",
      interference: "干預",
    },
    depthNote: "數值越低，防線越靠前",
    markingNote: "低為區域防守，高為人盯人",

    inPossession: "持球時的陣型",
    outOfPossession: "無球時",
    formationPlaces: { first: "首選", second: "次選", defensive: "防守型", attacking: "進攻型" },
    formationField: (place: string, out: boolean) => `偏好的陣型：${place}，${out ? "無球時" : "持球時"}`,

    setPieces: "定位球",
    setPieceNames: {
      delivery: "傳送方式",
      posts: "門柱防守",
      target: "傳送目標",
      marking: "防守盯人",
      attackers: "進攻人數",
      defenders: "防守人數",
      line: "防線",
    },
    setPieceChoices: {
      delivery: ["內弧球", "外弧球"],
      posts: ["不守門柱", "近門柱", "兩邊門柱"],
      target: ["近門柱", "中路", "遠門柱"],
      marking: ["區域", "平衡", "貼身"],
      attackers: ["防守轉換", "平衡", "進攻禁區"],
      defenders: ["守住禁區", "平衡", "反擊"],
      line: ["高位防線", "平衡", "守住禁區"],
    },
    setPieceField: (name: string) => `定位球：${name}`,

    focus: "重點",
    focusNames: ["無", "綜合", "守門", "體能", "進攻", "防守", "戰術", "技術", "控球", "定位球"],

    traits: "執教風格",
    traitField: (name: string) => `執教風格：${name}`,
    traitNames: {
      finances: "管理財政",
      discipline: "處理球隊紀律",
      loyalty: "對球員的忠誠",
      consistency: "戰術一致性",
      domestic_players: "本國球員偏好",
      hands_on: "親力親為",
      media: "應對媒體",
    },
    traitNotes: {
      finances: "把薪資和轉會控制在預算之內",
      discipline: "對違紀行為處罰的嚴厲程度",
      loyalty: "長年保留同一批球員",
      consistency: "堅持一套戰術而不頻繁更換",
      domestic_players: "偏愛來自球會所在國家/地區的球員",
      hands_on: "親自處理事務，而非交給他人",
      media: "應對媒體的能力",
    },

    tendencies: "個人傾向",
    tendsTo: "傾向於",
    tendsNotTo: "傾向不做",
    between: (count: number) => `另有 ${format(count)} 項介於兩者之間`,
    tendenciesTitle: "修改他傾向做和傾向不做的事",
    tendenciesHint: "在遊戲中，15 及以上代表他傾向做，低於 6 代表他傾向不做。",
    addTendency: "新增傾向…",
    tendencyField: (name: string) => `傾向：${name}`,
    tendencyLevel: (name: string) => `程度：${name}`,
    newTendencyLevel: "新傾向的程度",
    tendencyGroups: {
      transfers: "轉會與合約",
      matches: "戰術與比賽",
      club: "球會與職員",
      board: "董事會聘用的領隊",
      touchline: "場邊",
    },
    tendencyNames: {
      1: "簽入在本國效力的球員",
      2: "花錢簽入年輕球員",
      3: "大量簽入青年球員",
      4: "為一線隊簽入 24 歲以下球員",
      5: "把預算集中花在一名球員上",
      6: "維持龐大的一線隊陣容",
      15: "在次要盃賽起用年輕球員",
      16: "挑選一名替補門將",
      17: "及早作出戰術變化",
      19: "讓球員配合偏好戰術",
      20: "使用站樁中鋒",
      21: "使用防守反擊",
      22: "為國家隊挑選在本國效力的球員",
      24: "簽約低級別聯賽球員",
      25: "使用租借市場",
      27: "聘用經驗豐富的領隊",
      31: "聘用外籍領隊",
      33: "聘用球會內部人士擔任領隊",
      34: "聘用年輕領隊",
      35: "聘用前球員擔任領隊",
      36: "聘用本國領隊",
      37: "聘用同胞擔任領隊",
      38: "依賴定位球",
      39: "聘用足球總監負責一線隊轉會和合約",
      40: "聘用足球總監負責青年隊轉會和合約",
      48: "舉止：煽動球迷",
      49: "舉止：與裁判爭論",
      50: "舉止：安靜坐著",
      51: "舉止：在技術區走動",
      52: "舉止：坐在看台上",
      53: "衣著：西裝",
      54: "衣著：運動服",
      55: "衣著：便服",
      57: "不設助理領隊",
      58: "轉會費一次付清",
      59: "鎖定大牌球員簽入",
      60: "提供較高的升級加薪百分比",
      61: "提供較高的降級減薪百分比",
      62: "願意在低級別聯賽執教",
      63: "國內盃賽起用非一線隊門將",
      64: "在轉會預算上精打細算",
      65: "洲際盃賽起用非一線隊門將",
      66: "為第二隊簽入球員",
      67: "外借潛力新秀",
      69: "不使用分析師",
      72: "重視國內盃賽多於聯賽",
      73: "重視洲際賽事多於聯賽",
      75: "給予球員自由發揮的空間",
      76: "使用人盯人",
      77: "維持高位防線",
      78: "領先後退守保住優勢",
      79: "積極換人",
      80: "使用傳中戰術",
      81: "尋找內側套邊",
      82: "尋找外側套邊",
      84: "把球做進禁區",
      85: "從後場組織出球",
      87: "迫使對手走中路",
      89: "集中兩翼進攻",
      90: "高強度逼搶",
      91: "失去控球後立即反搶",
      92: "大量簽入年輕球員以轉售獲利",
      93: "為一線隊簽入 22 歲以下球員",
      94: "易受球迷影響",
      95: "盡力阻止傳中",
      96: "交由定位球教練負責",
      97: "使用逆足邊鋒",
      98: "使用回購條款",
      99: "簽入多面手球員",
      100: "確保陣容中有經驗豐富的領袖",
    } as Readonly<Record<number, string>>,

    stars: "教練星級",
    starsNote: "與遊戲的「教練分配」頁面相同，按只負責一類訓練計算。負責多類會降低星級。",
    starsOf: (stars: string) => `5 星中的 ${stars} 星`,
    training: {
      attacking_tactical: "進攻 - 戰術",
      attacking_technical: "進攻 - 技術",
      defending_tactical: "防守 - 戰術",
      defending_technical: "防守 - 技術",
      possession_tactical: "控球 - 戰術",
      possession_technical: "控球 - 技術",
      goalkeeping: "守門",
      fitness: "體能",
      set_pieces: "定位球",
    },
    suits: "最適合的工作",
    suitsNote: "他的屬性與每項工作的契合度，按遊戲的權重計算，滿分 100。",

    nations: "了解的國家/地區",
    womenOf: (nation: string) => `${nation}（女足）`,
    knowledgeOf: (nation: string) => `對 ${nation} 的了解`,
    addNation: "新增國家/地區…",
    newKnowledge: "對新國家/地區的了解",
  },

  backroom: {
    button: "最佳職員",
    buttonTitle: "在薪資上限內尋找最好的教練、物理治療師、球探等職員",
    title: "最佳職員",
    wages: "薪資上限",
    now: (wages: string, room: string | null) =>
      room === null ? `目前 ${wages}` : `目前 ${wages}，薪資預算還剩 ${room}`,
    invalid: "請輸入整數金額。",
    employed: "包括其他球會的職員",
    employedTitle: "他們沿用現有合約加入，原球會不會獲得任何補償",
    places: (count: number) => `職位（${format(count)}）`,
    placesOf: (job: string) => `人數：${job}`,
    finding: "正在尋找最佳職員…",
    columns: { place: "職位", now: "目前", suggested: "建議" },
    ratingNote: "教練按星級，其他職員按遊戲對該工作的權重計算，滿分 100。",
    nobody: "無人",
    leaves: "離開",
    change: (name: string) => `進行更換：${name}`,
    release: (name: string) => `解約：${name}`,
    another: "換一個",
    anotherTitle: (name: string) => `推薦 ${name} 以外的人選`,
    staying: (count: number) => `${format(count)} 人留任`,
    noClub: "無球會",
    summary: (joins: number, leaves: number, wages: string) =>
      `加入 ${format(joins)} 人，離開 ${format(leaves)} 人 · ${wages}`,
    noChanges: "這已是該薪資上限內的最佳職員。",
    hint: "被替換的人會立即解約。無球會的人簽約至下賽季結束。",
    apply: "進行變更",
    applying: "正在變更…",
    done: (count: number) => `已對職員進行 ${format(count)} 項變更`,
    undoTitle: "復原這些職員變更",
  },

  season: {
    title: "本賽季",
    loading: "正在讀取本賽季的數據…",
    noMatches: "尚未出賽。",
    none: "–",
    competition: "賽事",
    kinds: {
      league: "聯賽",
      cup: "國內盃賽",
      continental: "洲際賽事",
      club: "所有賽事",
      friendly: "友誼賽",
    },
    stats: {
      rating: "平均評分",
      appearances: "出賽次數",
      minutes: "上場分鐘",
      goals: "進球",
      assists: "助攻",
      xg: "預期進球",
      xa: "預期助攻",
      playerOfTheMatch: "全場最佳球員",
      yellowCards: "黃牌",
      redCards: "紅牌",
      finishing: "超出預期進球",
      shots: "射門",
      shotAccuracy: "射正率",
      keyPasses: "關鍵傳球",
      chances: "創造機會",
      dribbles: "盤球過人",
      crosses: "成功傳中",
      crossSuccess: "傳中成功率",
      passSuccess: "傳球成功率",
      passes: "成功傳球",
      progressivePasses: "推進傳球",
      possessionLost: "失去球權",
      tacklesWon: "成功剷球",
      tackleSuccess: "剷球成功率",
      interceptions: "攔截",
      possessionWon: "奪回球權",
      headersWon: "成功爭頂",
      headerSuccess: "爭頂成功率",
      clearances: "解圍",
      blocks: "封阻射門",
      fouls: "犯規",
      cleanSheets: "零失球",
      conceded: "失球",
      saveSuccess: "撲救成功率",
      saves: "撲救",
      goalsPrevented: "阻止進球",
    },
    short: {
      appearances: "出賽",
      minutes: "分鐘",
      goals: "進球",
      assists: "助攻",
      conceded: "失球",
      cleanSheets: "零失球",
      xg: "xG",
      xa: "xA",
      playerOfTheMatch: "最佳",
      cards: "黃/紅牌",
      rating: "評分",
    },
    appearancesTitle: "出賽次數，括號內為替補上場",
    cardsTitle: "黃牌 / 紅牌",
    cards: (yellow, red) => `黃牌 ${format(yellow)}，紅牌 ${format(red)}`,
    penalties: (scored, taken) => `主罰十二碼 ${format(taken)} 次，罰進 ${format(scored)} 球`,
    groups: {
      goalkeeper: "門將",
      centreBack: "中後衛",
      fullBack: "邊後衛",
      midfielder: "中場",
      attackingMidfielder: "進攻中場",
      striker: "前鋒",
    },
    peers: (group, minutes, count) => `${group}，上場 ${minutes} 分鐘以上：${format(count)} 人`,
    tooLittle: (minutes) => `上場滿 ${minutes} 分鐘後才會進行比較。`,
    tooFew: "同位置的其他球員太少，無法比較。",
    partly: "遊戲只統計這個聯賽的主要數據。",
    statistic: "數據",
    his: "球員",
    average: "聯賽",
    averageIs: (value) => `聯賽平均 ${value}`,
    place: "優於",
    placeTitle: "在每 100 名其他球員中，他優於多少人",
    betterThan: (share) => `優於 ${share} 的球員`,
    radarMiddle: "聯賽中游水準",
    places: {
      performance: "表現",
      price: "身價",
      wage: "薪資",
    },
    placesTitle: {
      performance: (share) => `表現優於其中 ${share} 的球員`,
      price: (share) => `身價高於其中 ${share} 的球員`,
      wage: (share) => `薪資高於其中 ${share} 的球員`,
    },
    how: {
      label: "這是怎麼算出來的？",
      note: "估算值：比賽評分佔 40%，該位置的關鍵數據佔 60%，與同一批球員比較。",
    },
    lists: {
      totals: "本賽季",
      attack: "本賽季：進攻",
      passing: "本賽季：傳球",
      defence: "本賽季：防守",
      goalkeeping: "本賽季：守門",
    },
    filter: {
      heading: "本賽季",
      attribute: "數據",
      pick: "選擇數據",
      add: "新增數據",
    },
  },

  profileTabs: {
    tabs: {
      overview: "概覽",
      attributes: "屬性",
      tactics: "戰術",
      season: "數據",
      contract: "合約",
      health: "健康",
      personal: "個人",
      progress: "成長",
      history: "歷史",
    },
    staffTabsLabel: "職員資料頁的分頁",
    hasChanges: "有變更",
    fullWindow: "佔滿視窗",
    besideList: "在清單旁",
    none: "無",
    frozen: "已凍結",
    frozenParts: { attributes: "屬性", fitness: "體能與比賽敏銳度", positions: "位置能力" },
    noHistory: "尚未用編輯器在此做出任何變更",
    roleMarks: {
      roleIn: (phase: string) => `角色 · ${phase}`,
      none: "未選擇角色",
      others: (phase: string) => `其他角色 · ${phase}`,
      key: "關鍵屬性",
      preferable: "優勢屬性",
    },
    roleFit: {
      title: "角色適合度",
      showAll: (n: number) => `顯示全部 (${format(n)})`,
      showFewer: "收合",
      lowestNote: "提升最低的關鍵屬性最能提高適合度。",
    },
  },

  openProfiles: {
    label: "開啟的資料頁",
    notApplied: "有未套用的變更",
    close: "關閉分頁",
    pin: "釘選分頁",
    unpin: "取消釘選分頁",
    menu: "分頁操作",
    closeOne: "關閉",
    closeOthers: "關閉其他",
    back: "返回",
    forward: "前進",
    noBack: "沒有可返回的資料頁",
    noForward: "沒有可前進的資料頁",
    pair: "兩份資料頁並排",
    single: "一份資料頁",
    openInTab: "在新分頁中開啟",
    reopen: "重新開啟已關閉的資料頁",
  },

  errors,
};

/** What a dictionary has to provide. */
