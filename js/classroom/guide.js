import { cards, performances } from "./lessons.js";

export const answerKeys = [
  {"id":"I.1","scenes":["c1-opening","c1-henry-arrives"],"clue":"Ateliér a Henryho příchod","key":"V Basilově ateliéru. Odlišit již existující vztah s malířem od příchodu Henryho."},
  {"id":"I.2","scenes":["c1-portrait-unveiled"],"clue":"Odkrytí plátna a podoba tváře","key":"Portrét Doriana. Uznat detail výrazu tváře nebo okamžik odkrytí."},
  {"id":"I.3","scenes":["c1-youth-question"],"clue":"Slova one thing a fleeting","key":"Henry nazývá mládí jedinou hodnotou. Žák může nesouhlasit, pokud správně přisoudí výrok Henrymu."},
  {"id":"I.4","scenes":["c1-portrait-unveiled","c1-closing"],"clue":"Kontrast plátna a přání při odchodu","key":"Obraz může zůstat mladý, zatímco člověk zestárne. Přijmout obavu ze ztráty i touhu zastavit čas, podle věty v závěru."},
  {"id":"I.5","scenes":["c1-hidden-canvas"],"clue":"Volba podívat se na plátno zblízka","key":"Možnost zvolit Dorianovu reakci a volitelný pohled na detail jsou součástí adaptace. Bez společně dostupného srovnání nepožadovat znalost románu."},
  {"id":"II.1","scenes":["c2-theatre-lights","c2-offstage-sibyl"],"clue":"Hlediště a rozhovor po představení","key":"V souvislosti s malým divadlem. Odlišit první pohled z hlediště od rozhovoru mimo jeviště. Nevyžadovat přesné místo nezobrazeného prvního seznámení."},
  {"id":"II.2","scenes":["c2-many-heroines"],"clue":"Hlas, pohyb nebo potlesk","key":"Publikum tleská iluzi. Proměny hlasu a přesnost pohybu jsou dva možné doklady."},
  {"id":"II.3","scenes":["c2-offstage-sibyl"],"clue":"Otázka, koho vlastně miluje","key":"Mluví o rodině i zázemí divadla. Ptá se, zda má rád ji, nebo pocit z představení."},
  {"id":"II.4","scenes":["c2-final-performance","c2-backstage-choice"],"clue":"Tempo replik Julie a zvolená reakce","key":"Představa dokonalé Julie se rozpadá. Zklamání, ochota naslouchat či odklad se dokládají konkrétní reakcí na dané cestě."},
  {"id":"II.5","scenes":["c2-the-morning-after"],"clue":"Zpráva nebo setkání na čtené cestě","key":"Podle četby úmrtí, samostatný život, nebo pokračování vztahu s hranicemi. Ostatní možnosti sdělit jen po povoleném srovnání."},
  {"id":"III.1","scenes":["c3-basil-arrives"],"clue":"Otázky při návštěvě","key":"Přichází kvůli tomu, co se stalo po představení, a chce vědět, zda s ním přítel mluví upřímně."},
  {"id":"III.2","scenes":["c3-basil-arrives","c3-basil-questions"],"clue":"Vzpomínka na ateliér a otázka po změně","key":"Ptá se, co se změnilo. Henryho vliv v řeči nebo odvracení pozornosti vyžadovat jen ve variantě, kde jsou skutečně zmíněny."},
  {"id":"III.3","scenes":["c3-behind-the-screen"],"clue":"Reakce na žádost podívat se za zástěnu","key":"Bojí se, co Basil spatří a jak se na něj podívá. Použít až po této scéně."},
  {"id":"III.4","scenes":["c3-behind-the-screen"],"clue":"Zástěna a obava z Basilova pohledu","key":"Zástěna kryje plátno, Dorianova reakce prozrazuje strach. Žák může obhájit soukromí i stud."},
  {"id":"III.5","scenes":["c3-the-old-schoolroom"],"clue":"Vzpomínky a využití místnosti","key":"Málo používaná místnost je praktický úkryt. Protiklad vzpomínek na dětství a tajemství je možný výklad."},
  {"id":"III.6","scenes":["c3-the-old-schoolroom","c3-rules-of-secrecy"],"clue":"Přikrývka nebo klíč","key":"Zakrytí, zamčená místnost a klíč pod jeho kontrolou. Stačí konkrétní pravidlo a jeho důsledek."},
  {"id":"III.7","scenes":["c3-henrys-note","c3-the-book-on-the-table"],"clue":"Přesun pozornosti při čtení","key":"Kniha přesouvá pozornost od odpovědnosti k zážitku. Rozlišit nabídku úniku a skutečně zvolenou reakci."},
  {"id":"III.8","scenes":["c3-rules-of-secrecy"],"clue":"Rozdíl mezi kontrolou vstupu a vzpomínkou","key":"Klíč zabrání vstupu, nevymaže zkušenost. Přijmout jinou metaforu, pokud ji žák spojí s konkrétním detailem."},
  {"id":"IV.1","scenes":["c4-locked-room-again"],"clue":"Opakovaný návrat a kontrola obrazu","key":"Vrací se kontrolovat obraz. Zvědavost i obava jsou možné motivy, opakování návštěv je fakt."},
  {"id":"IV.2","scenes":["c4-whispers"],"clue":"Zmlknutí a odchod hosta","key":"Rozhovor ustane, host odejde. Příčina ani pravdivost pověsti nejsou doloženy."},
  {"id":"IV.3","scenes":["c4-house-open","c4-threshold"],"clue":"Reakce okolí na mladou tvář","key":"Mladý vzhled lidi ovlivňuje. Rozlišit přesvědčivý dojem a skutečný důkaz."},
  {"id":"IV.4","scenes":["c4-face-in-mirror"],"clue":"Časový údaj a opakování rozhodnutí","key":"Roky opakovaných rozhodnutí a skrývání. Uvést dvě opakování, nesvádět výsledek na jedinou volbu."},
  {"id":"IV.5","scenes":["c4-the-book-as-habit"],"clue":"Místa, kde kniha leží","key":"Kniha se objevuje večer co večer na různých místech. Lze mluvit o inspiraci i závislosti na zvyku, pokud je doložena."},
  {"id":"IV.6","scenes":["c4-house-open","c4-later-invitation"],"clue":"Otevřený dům a chybějící pozvání","key":"Obdiv mu otevírá společnost, chybějící pozvání ukazuje odstup. Nevyvozovat, že ho odmítají všichni."},
  {"id":"IV.7","scenes":["c4-threshold","c5-fog-at-the-door"],"clue":"Basilova potřeba mluvit na konci IV","key":"Závěr IV potvrzuje potřebu rozhovoru. Míru podezření odvodit z přečtené větve. Basil dosud neviděl proměnu, potvrzení z V neukazovat předem."},
  {"id":"IV.8","scenes":["c4-threshold"],"clue":"Protiklad tváře a obrazu v patře","key":"Kontrast mladé tváře a obrazu připraví Basilův rozhovor. Žáci nemusejí předvídat jeho výsledek."},
  {"id":"V.1","scenes":["c5-what-people-say"],"clue":"Zprávy o osudech přátel","key":"Basil slyší zprávy o změnách v životě lidí kolem Doriana a chce se zeptat přímo."},
  {"id":"V.2","scenes":["c5-what-people-say"],"clue":"Vzhled Doriana nebo omezení svědků","key":"Dorianova mladá tvář ztěžuje uvěřit nejhorším zprávám. Uznat i omezený rozhled svědků."},
  {"id":"V.3","scenes":["c5-fog-at-the-door"],"clue":"Co mohl vidět přede dveřmi","key":"Zná vlastní malbu a Dorianův vzhled. Neviděl proměněné plátno. Rozlišit, co slyšel, a co viděl."},
  {"id":"V.4","scenes":["c5-show-you-the-truth"],"clue":"Přímá řeč cestou k pokoji","key":"Přechází od pověstí k tomu, co může Basil vidět. Přiznání nebo výzva jsou možné výklady jeho tónu."},
  {"id":"V.5","scenes":["c5-basil-sees"],"clue":"Rozpoznání malby a rozsah přiznání","key":"Poznává své dílo a skrytou proměnu. Nezná každý detail Dorianovy minulosti."},
  {"id":"V.6","scenes":["c5-basil-asks-for-change"],"clue":"Basilova přímá výzva","key":"Žádá, aby Dorian čelil svému jednání a změnil se, dokud může. Nežádá pouhé vysvětlení obrazu."},
  {"id":"V.7","scenes":["c5-after-the-truth","c5-final-response"],"clue":"Dvě zvolené repliky","key":"Porovnat skutečnou odpověď s posledním rozhodnutím. Přijetí odpovědnosti, přesun viny či odmítnutí otázky doložit slovy textu."},
  {"id":"V.8","scenes":["c5-after-the-door"],"clue":"Přečtený následek a kapitola XIII románu","key":"V románu Dorian Basila zabije. Obě přežití jsou alternativní. Rozlišit pomoc s hranicemi a odchod. Pouze po upozornění a odhalení výsledku."},
  {"id":"VI.1","scenes":["c6-a-new-life"],"clue":"Příklad nabídnutý Henrymu","key":"Jeden dobrý čin nabízí jako příklad změny. Pokud přizná pochybnost, přijmout odmítnutí předpokladu otázky."},
  {"id":"VI.2","scenes":["c6-a-new-life","c6-the-good-act"],"clue":"Henryho otázka po ceně skutku","key":"Henry se ptá, co prokazuje čin, který nic nestojí. Jeden výsledek nevysvětluje celý život."},
  {"id":"VI.3","scenes":["c6-the-good-act","c6-the-test-of-motive"],"clue":"Právo ženy a otázky po důvodu","key":"Žena si ponechala možnost volby. Jeho motiv může zahrnovat úctu i snahu chránit vlastní obraz."},
  {"id":"VI.4","scenes":["c6-the-last-proof"],"clue":"Očekávání při návratu","key":"Očekává na obraze známku zlepšení. Žák může rozlišit naději a žádost o potvrzení vlastní hodnoty."},
  {"id":"VI.5","scenes":["c6-the-last-proof"],"clue":"Oči či ústa v obraze","key":"Obraz je horší. Popsat oči nebo ústa a vysvětlit, proč se tím zpochybňuje jednoduchá představa nápravy."},
  {"id":"VI.6","scenes":["c6-what-it-shows"],"clue":"Nabídnuté výklady při rozhodování","key":"Přijetí obrazu jako svědectví, výklad jako kletby, pochybnost o právu soudit. Oddělit výklad od konečného jednání."},
  {"id":"VI.7","scenes":["c6-the-final-choice","c6-what-remains"],"clue":"Osud na čtené cestě a jeho trvání","key":"Minulé činy, ztracenou důvěru či zvolený odstup nelze prostě odvolat. Použít jen skutečně dosažený následek."},
  {"id":"VI.8","scenes":["c6-what-remains"],"clue":"Výsledek poslední volby a kapitola XX románu","key":"Zničení obrazu, smrt Doriana a návrat mladého portrétu odpovídají závěru románu. Přiznání a pokračující utajení jsou alternativy. Až po konci a citlivém upozornění. Uznat také doloženou shodu bez rozdílu."}
];

function answerGuide(item, esc) {
  const keys = answerKeys.filter(row => row.id.startsWith(item.number + "."));
  return `<details lang="cs"><summary>Klíč pro učitele · obsahuje výsledky příběhu</summary>
    <p>Otázku použijte až po uvedené scéně. Uznávejte přesnou citaci i věrnou parafrázi a jiné doložené čtení. Bez společné znalosti větve stačí pojmenovat, co nelze rozhodnout. Nevyžadujte citlivou pasáž. Výsledky porovnávejte až po dobrovolném otevření srovnání.</p>
    ${keys.map(({id, scenes, clue, key}, index) => `<section><h3>${id} · <span lang="en">${esc(item.teacherNotes.comprehension[index])}</span></h3>
      <p lang="en">${scenes.map(s => esc(catalog.scenes[s].title)).join(" · ")}</p>
      <p>${esc(key)}</p><p><strong>Opora v textu</strong> · ${esc(clue)}</p></section>`).join("")}</details>`;
}

// Teacher preparation only. These notes may discuss the entire story.
// The guide uses the published content catalogues, never a reader's records.
import { FATE_LABELS } from "./labels.js";
import { catalog } from "./catalog.js";
import { method } from "./methodology.js";
import { support } from "./block-support.js";
import { classroomPrompt as promptFor } from "./prompts.js";
import { JOURNAL_SECTIONS } from "../readers-journal-engine.js";
import { teacherFacingText } from "../teacher-copy.js";

const readings = {
  "chapter-1": {
    portraits: [0],
    literary: [
      "Vedle stručného výroku o mládí si všimněte přirovnání ke stínu na konci Henryho řeči. Jakmile obraz stínu nahradí přímou řeč, může čtenář sledovat, jak se cizí slova zabydlují v Dorianových myšlenkách.",
      "Set Henry’s short declaration about youth beside the simile of the shadow that follows his speech. As the image takes over from direct speech, we can hear someone else’s words becoming part of Dorian’s thoughts."
    ],
    psychological: [
      "Henryho jistota může Doriana přitahovat i zneklidňovat. Basilův výraz nabízí další úhel pohledu. Vraťte se k jeho reakci ještě předtím, než třída pojmenuje příčinu jeho obav.",
      "Henry’s certainty might attract Dorian and unsettle him at the same time. Basil’s expression offers another viewpoint. Revisit his reaction before the class decides what might worry him."
    ],
    activity: [
      "Po odchodu z ateliéru porovnejte Henryho výrok s Basilovou reakcí na jeho příchod. První dojem z Doriana může zůstat otevřený.",
      "After leaving the studio, compare Henry’s claim with Basil’s reaction to his arrival. Leave room for an uncertain first impression of Dorian."
    ],
    section: "first-impressions",
    journal: [
      "Žák si může soukromě připomenout slovo, které nejvíc ovlivnilo jeho první dojem. Až po dočtení se k němu může vrátit.",
      "Readers can privately revisit the word that most shaped their first impression and return to it after finishing the book."
    ],
    feedback: [
      "Ve výpovědi žáka je poznat, co tvrdí Henry a zda s ním žák souhlasí. Pokud obojí splývá, vraťte se ke slovům o ceně mládí.",
      "Listen for a distinction between Henry’s claim and the reader’s own view. If they merge, return to the words about the value of youth."
    ]
  },
  "chapter-2": {
    portraits: [0, 1, 2],
    literary: [
      "Dvojí opakování slova Each vytváří rytmus představení. Spojka Yet jej přeruší a obrátí pozornost od potlesku k tiché tváři. Nechte třídu obě části přečíst s jiným tempem.",
      "The repetition of Each sets up the rhythm of a performance. Yet breaks it and draws attention from the applause to a quiet face. Read the two parts at different speeds."
    ],
    psychological: [
      "Dorian obdivuje proměny, které dovede Sibyl zahrát. Zkuste pojmenovat, jak může takový obdiv omezit jeho zájem o její vlastní přání. Z jediného výrazu tváře nelze spolehlivě určit, co cítí.",
      "Dorian admires Sibyl’s ability to change on stage. Consider how that admiration might limit his curiosity about her wishes. One facial expression leaves her feelings open to interpretation."
    ],
    activity: [
      "Nejprve využijte kontrast jeviště a zákulisí. K ranní scéně se vraťte až po jejím přečtení a jen v prožité větvi. U smíšené třídy zůstaňte u práce s rolí.",
      "Begin with the contrast between stage and backstage. Revisit the morning only after reading it, within the path actually taken. If paths differ, stay with the performance."
    ],
    section: "changing-my-mind",
    journal: [
      "Při soukromém srovnání obou dojmů ze Sibyl má stejnou váhu změna názoru, jeho zachování i nová pochybnost.",
      "When readers compare their two impressions of Sibyl privately, changing a view, keeping it and becoming less certain are equally valid."
    ],
    feedback: [
      "Hledejte konkrétní rozdíl mezi Sibyl na jevišti a mezi scénami. Pokud žák rovnou pojmenuje emoci, požádejte o viditelný detail.",
      "Listen for one specific contrast between Sibyl on stage and between scenes. If a reader names an emotion straight away, ask for a visible detail."
    ]
  },
  "chapter-3": {
    portraits: [3],
    literary: [
      "Zástěna, klíč a zavřený pokoj postupně proměňují vnitřní konflikt v uspořádání prostoru. Vedle klíče postavte knihu, která může Dorianovi otevřít další možnost úniku.",
      "The screen, the key and the locked room gradually turn an inner conflict into a physical space. Set the key beside the book, which might open up another escape for Dorian."
    ],
    psychological: [
      "Basil se dovolává vzájemné důvěry. Dorian může i tichou otázku vnímat jako hrozbu. Porovnejte slova jednoho s mlčením druhého a připusťte rozdíl mezi právem na soukromí a klamáním.",
      "Basil appeals to mutual trust. Even a quiet question may feel threatening to Dorian. Compare one friend’s words with the other’s silence and allow for a difference between privacy and deception."
    ],
    activity: [
      "V rozhovoru nejprve rozlište otázku od obvinění. Až po odhalení změny oddělte popis obrazu od domněnky. U žluté knihy určete, co může Dorian stále ovlivnit.",
      "Start by distinguishing a question from an accusation. Once the change is visible, separate description of the image from inference. With the yellow book, identify what remains within Dorian’s control."
    ],
    section: "changing-portrait",
    journal: [
      "Žák může zkontrolovat, které podrobnosti skutečně viděl v tehdejší podobě portrétu, a oddělit je od svého výkladu.",
      "Readers can check which details they actually saw in the portrait at that point and separate them from their interpretation."
    ],
    feedback: [
      "Oceňte přesné pojmenování Basilovy prosby. Pokud žák Basilovi připisuje jistotu, vraťte se k otázce o vzájemné důvěře.",
      "Acknowledge a precise account of Basil’s request. If readers assume he already knows the answer, return to his question about mutual trust."
    ]
  },
  "chapter-4": {
    portraits: [4],
    literary: [
      "Roky se ve vyprávění zkracují do návyků, ale náhlé ticho v místnosti děj zpomalí. Porovnejte opakované návraty ke knize s jednotlivými projevy odstupu v této místnosti.",
      "Years of narrative time shrink into habits, but a sudden silence in a room slows the story down. Compare the repeated returns to the book with individual signs of distance in that room."
    ],
    psychological: [
      "Někteří lidé pochybují o pověstech kvůli Dorianově mladé tváři. Jiní se odtahují už v nejistotě. Obě reakce ukazují, jak očekávání mění úsudek při nedostatku důkazů.",
      "Some people doubt the rumour because Dorian looks young. Others withdraw while the story is still uncertain. Both reactions suggest how expectations can shape judgement when evidence is scarce."
    ],
    activity: [
      "Začněte u toho, co společnost vidí a co si domýšlí. Při návratu ke knize zachovejte čtenářovu dřívější volbu. U obrazu rozlište pohled společnosti a to, co dosud mohl poznat Basil.",
      "Start with what society sees and what it suspects. When returning to the book, keep the reader’s earlier choice in view. For the portrait, distinguish the public view from what Basil could know so far."
    ],
    section: "words-as-evidence",
    journal: [
      "Žák může ve své ukázce hledat výraz nejistoty. Jeho vynecháním si vyzkouší, jak snadno vznikne zdánlivě jisté tvrzení.",
      "Readers can look for a word of uncertainty in their own evidence. Leaving it out as a thought experiment shows how easily a claim can sound certain."
    ],
    feedback: [
      "Hledejte pozorovatelné jednání a zvlášť jeho možné vysvětlení. Zastavený rozhovor sám o sobě nedokládá příčinu.",
      "Look for an observable action and a possible explanation kept separate. A conversation stopping leaves its cause unproven."
    ]
  },
  "chapter-5": {
    portraits: [5],
    literary: [
      "Zamčený pokoj má tentokrát dalšího svědka. Porovnejte, co čtenář ví při příchodu Basila, s tím, co malíř vidí až za dveřmi. Rozdíl v jejich vědění vytváří napětí.",
      "The locked room now has a second witness. Compare what the reader knows when Basil arrives with what the painter sees only beyond the door. The gap in their knowledge creates suspense."
    ],
    psychological: [
      "Basilovo přání věřit příteli může ovlivnit jeho hodnocení pověstí. Sledujte také, kdy Dorian připouští vlastní odpovědnost a kdy může přesouvat vinu na malíře nebo na obraz.",
      "Basil’s wish to believe his friend may shape his judgement of the rumours. Look too for moments when Dorian accepts responsibility or might shift blame onto the painter or the picture."
    ],
    activity: [
      "Po konfrontaci srovnejte, co Basil tušil při dřívější návštěvě a co nyní sám spatřil. Nežádejte sdílení různých osudů postavy v jedné skupině.",
      "After the confrontation, compare what Basil suspected on his earlier visit with what he has now seen for himself. Avoid asking a group to disclose different outcomes for him."
    ],
    section: "changing-my-mind",
    journal: [
      "Žák se může podívat na dřívější dojem z Basila a pojmenovat detail, který jeho pohled posílil nebo narušil. Stačí jeho vlastní cesta příběhem.",
      "Readers can revisit their earlier impression of Basil and identify one detail that strengthened or challenged it. Their own path is enough."
    ],
    feedback: [
      "V argumentu má být zřejmé, co Basil slyšel od druhých a co mohl sám vidět. Mladá tvář vysvětluje pochybnost, ale nerozhoduje o pravdivosti pověsti.",
      "Check that the argument distinguishes what Basil heard from others from what he could see. A young face explains his doubt while leaving the rumour unresolved."
    ]
  },
  "chapter-6": {
    portraits: [6],
    literary: [
      "Dvě krátké věty o hrdinství a potlesku připomínají divadelní motiv. Srovnejte je s reakcí publika na Sibyl. Sledujte, koho Dorian ve svém vyprávění o dobrém činu staví do středu pozornosti.",
      "Two short sentences about heroism and applause recall the theatre. Compare them with the audience’s response to Sibyl. Consider whom Dorian places centre stage in his account of a good act."
    ],
    psychological: [
      "Dorian chce ve svém jednání najít důkaz proměny. Vedle úlevy pro mladou ženu připusťte i jeho touhu vidět sám sebe v příznivém světle. Motiv může zůstat nejasný i při jasném výsledku.",
      "Dorian wants his action to prove that he has changed. Consider both the relief it brings the young woman and his wish to see himself favourably. A clear result can coexist with an uncertain motive."
    ],
    activity: [
      "U činu oddělte důsledek, motiv a tvrzení o změně. Teprve po dočtení nabídněte návrat k prvnímu dojmu z Doriana. Pracujte jen s přečteným zakončením.",
      "Separate the consequence of the act, its motive and the claim of change. Only after finishing the book, offer a return to the first impression of Dorian. Work with the ending actually read."
    ],
    section: "final-reflection",
    journal: [
      "V závěrečné reflexi může žák sám porovnat první a poslední důkaz. Ponechte mu možnost dál pochybovat a rozhodnout, co si nechá pro sebe.",
      "Readers can compare their first and last pieces of evidence privately. Leave room for continued doubt and for readers to choose what to keep to themselves."
    ],
    feedback: [
      "Oceňte, když žák rozliší možnost ženy rozhodnout o sobě od tvrzení, že se Dorian trvale změnil. Při nejistotě se vraťte k její volbě.",
      "Acknowledge the distinction between the woman’s freedom to choose and the claim that Dorian has changed for good. If in doubt, return to her choice."
    ]
  }
};

function activityRow(activity, level, t, esc) {
  const title = (id) => esc(catalog.activityRules[id].title);
  const scene = esc(catalog.scenes[activity.hostScene].title);
  const linked = activity.requiresPrior;
  const independent = linked && promptFor(activity, level, false);
  const label = activity["promptWithoutPrior" + level] ? t("Bez předchozí odpovědi", "Without an earlier answer")
    : t("Samostatný úkol pro třídu bez předchozí odpovědi · mimo aktivity v knize", "Standalone classroom task without an earlier answer · outside the book activities");
  return `<li>
    <strong lang="en">${title(activity.id)}</strong> · ${t("ve scéně", "in")} <i lang="en">${scene}</i>
    ${linked ? `<br>${t("Navazuje na", "Follows")} <i lang="en">${title(linked)}</i>` : ""}
    <p lang="en">${esc(promptFor(activity, level, true))}</p>
    ${independent ? `<strong>${label}</strong><p lang="en">${esc(independent)}</p>` : ""}
    ${linked && !independent ? `<p>${t("Pokud chybí předchozí odpověď, zvolte samostatnou práci s důkazem v přečteném úseku.", "If the earlier answer is missing, use a separate evidence task on a passage already read.")}</p>` : ""}
  </li>`;
}

// The labels explain a catalogue entry. They do not decide if a class may see it.
function variantLabel(condition, t) {
  const fact = FATE_LABELS[condition.key]?.values[condition.value];
  if (fact) return t(...fact);
  if (condition.type === "all" || condition.type === "any") {
    const joiner = condition.type === "all" ? t(" a ", " and ") : t(" nebo ", " or ");
    return condition.checks.map((check) => variantLabel(check, t)).join(joiner);
  }
  if (condition.type === "not") {
    if (condition.check.key === "chapterSixOutcome" && condition.check.value === "portrait-destroyed") {
      return t("Dorian přežije", "Dorian survives");
    }
    if (condition.check.key === "sibylOutcome" && condition.check.value === "dead-canonical") {
      return t("Sibyl žije", "Sibyl survives");
    }
    return t("Mimo případ", "Except when") + " (" + variantLabel(condition.check, t) + ")";
  }
  if (condition.type === "flag" || condition.type === "choice") {
    const choices = condition.type === "flag"
      ? catalog.rules.flags[condition.name] || []
      : [{ sceneId: condition.sceneId, choiceId: condition.id }];
    const labels = choices.map(({ sceneId, choiceId }) => catalog.scenes[sceneId]?.choices.find((choice) => choice.id === choiceId)?.label);
    if (labels.length && labels.every(Boolean)) return t("Volba", "Choice") + " · " + labels.join(t(" nebo ", " or "));
  }
  if (condition.type === "minPortrait") return condition.value === 1
    ? t("První náznak změny či výraznější změna", "The first sign of change or a more pronounced change")
    : t("Zřetelné varování na portrétu", "A clear warning in the portrait");
  const descriptions = {
    basilSuspicion: {
      uneasy: ["Basil je nesvůj", "Basil is uneasy"],
      suspects: ["Basil má podezření", "Basil has suspicions"],
      clear: ["Basil ví, že Dorian něco skrývá", "Basil knows Dorian is hiding something"]
    },
    yellowBookResponse: {
      accepted: ["Dorian přijímá vliv knihy", "Dorian accepts the book’s influence"],
      questioned: ["Dorian knihu zpochybňuje", "Dorian questions the book"],
      escape: ["Dorian v knize hledá únik", "Dorian seeks an escape in the book"]
    },
    profile: {
      "self-examining": ["Dorian zkoumá vlastní jednání", "Dorian examines his actions"],
      divided: ["Dorian kolísá mezi otevřeností a únikem", "Dorian alternates between openness and escape"],
      "pleasure-as-escape": ["Dorian hledá únik v potěšení", "Dorian seeks escape in pleasure"]
    }
  };
  return t(...(descriptions[condition.key || condition.type]?.[condition.value] || ["Podle čtenářské cesty", "Depends on the reading path"]));
}

function sceneDetails(scene, t, esc) {
  const optional = catalog.rules.optionalScenes.includes(scene.id);
  const warning = scene.contentWarning;
  const text = (value) => `<p lang="en">${esc(value)}</p>`;
  const conditional = t("Podmíněná varianta", "Conditional variant");
  const body = scene.segments.map((segment) => {
    const label = segment.when ? conditional + " · " + variantLabel(segment.when, t)
      : segment.readings ? t("Výchozí znění při absenci dalších variant", "Default wording if no variant applies")
      : optional ? t("Text volitelné scény", "Optional scene text") : t("Společný text", "Common text");
    const readings = (segment.readings || []).map((reading) =>
      `<strong>${conditional} · ${esc(variantLabel(reading.when, t))}</strong>${text(reading.text)}`).join("");
    const sensitive = segment.sensitive
      ? ` · ${t("Citlivý obsah v plném znění", "Sensitive content in the full version")}` : "";
    const shorter = segment.shortText
      ? `<strong>${t("Zkrácené znění", "Shorter wording")}</strong>${text(segment.shortText)}`
      : segment.sensitive ? `<p>${t("Při zkrácené četbě tento odstavec odpadá.", "The shorter reading omits this paragraph.")}</p>` : "";
    return `<div><strong>${esc(label)}${sensitive}</strong>${text(segment.text)}${shorter}${readings}</div>`;
  }).join("");
  return `<li><details>
    <summary><span lang="en">${esc(scene.title)}</span>${optional ? t(" · jen v některých čteních", " · only on some paths") : ""}${warning ? t(" · citlivá větev", " · sensitive branch") : ""}</summary>
    ${warning ? `<strong>${esc(variantLabel(warning.when, t))}</strong>${text(warning.title)}${text(warning.message)}` : ""}
    ${body}
  </details></li>`;
}

export function chapterGuide(item, level, lang, esc) {
  const t = (cs, en) => lang === "cs" ? cs : en;
  const note = (pair) => esc(t(...pair));
  const { id, teacherNotes } = item;
  const local = t(support.chapterNotesCs[id], teacherNotes);
  const reading = readings[id];
  const scenes = catalog.sceneOrder.map((key) => catalog.scenes[key]).filter((scene) => scene.chapterId === id);
  const portraits = catalog.illustrations.filter((asset) => asset.kind === "portrait" && reading.portraits.includes(asset.stage));
  const activities = catalog.activities.filter((activity) => activity.chapter === item.number);
  const journal = JOURNAL_SECTIONS.find((section) => section.id === reading.section);
  const list = (items) => items.map((text) => `<li>${esc(text)}</li>`).join("");
  const heading = (cs, en) => `<h2>${t(cs, en)}</h2>`;
  const field = (cs, en, name) => local[name]
    ? `<p><strong>${t(cs, en)}</strong> · ${esc(teacherFacingText(local[name]))}</p>` : "";
  return `
    <p>${esc(method.chapters[id][lang])}</p>
    ${field("Citlivý obsah", "Sensitive content", "contentWarning")}
    ${heading("Cíle", "Goals")}
    <ul>${list(teacherNotes.goals.map((goal) => method.goals[goal][lang]))}</ul>
    ${heading("Text adaptace", "Adaptation text")}
    <blockquote lang="en">${esc(catalog.scenes[item.firstScene].paragraphs[0])}</blockquote>
    ${id === "chapter-5" ? `<p>${t("Knižní vydání z roku 1891, 20 kapitol. Ve XIII. kapitole Wildeova románu Dorian zabije Basila Hallwarda. Obě cesty, v nichž Basil přežije, patří k této adaptaci.", "1891 book edition, 20 chapters. In Chapter XIII of Wilde’s novel, Dorian kills Basil Hallward. The two paths in which Basil lives belong to this adaptation.")}</p>` : ""}
    ${field("Literární východisko", "Literary basis", "literaryBasis")}
    ${field("Adaptační poznámka", "Adaptation note", "adaptation")}
    ${heading("Literární interpretace", "Literary interpretation")}
    <p>${note(reading.literary)}</p>
    ${heading("Psychologická interpretace", "Psychological interpretation")}
    <p>${note(reading.psychological)}</p>
    ${heading("Slovní zásoba", "Vocabulary")}
    <ul lang="en">${teacherNotes.vocabulary.map((word) => `<li><strong>${esc(word)}</strong> — ${esc(catalog.glossary[word])}</li>`).join("")}</ul>
    ${heading("Porozumění", "Comprehension")}
    <ul lang="en">${list(teacherNotes.comprehension)}</ul>
    ${answerGuide(item, esc)}
    ${heading("Diskuse", "Discussion")}
    <ul lang="en">${list(teacherNotes.discussion)}</ul>
    ${heading("Čtenářské aktivity", "Reading activities")}
    <p><strong>${esc(level)}</strong> · ${note(reading.activity)}</p>
    <ul>${activities.map((activity) => activityRow(activity, level, t, esc)).join("")}</ul>
    ${heading("Čtenářský deník", "Reader’s journal")}
    <p><strong lang="en">${esc(journal.title)}</strong> · ${note(reading.journal)}</p>
    <p>${t("Práce v deníku je dobrovolná a soukromá. Do společné diskuse nabídněte stejnou možnost opřít se přímo o text knihy.", "Journal work is voluntary and private. In class, give readers the same opportunity to work directly from the book.")}</p>
    ${heading("Rozhodnutí", "Decisions")}
    <ul>${list(local.decisions)}</ul>
    ${heading("Příběhové cesty", "Story paths")}
    ${field("Návaznost", "Continuity", "continuity")}
    <p>${esc(teacherFacingText(local.canonAndAlternatives))}</p>
    ${heading("Scény", "Scenes")}
    <p>${t("Rozbalte scénu pro přehled jejího textu. Různé varianty téhož místa představují samostatné možnosti. Při četbě se objeví pouze znění odpovídající zvolené cestě.", "Expand a scene to inspect its text. Different versions of a passage are alternatives. A reader sees only the wording that matches their path.")}</p>
    <ol>${scenes.map((scene) => sceneDetails(scene, t, esc)).join("")}</ol>
    ${heading("Portrét v přípravě", "Portrait in preparation")}
    <p>${t("Výběr pro učitele. Při projekci se dostupnost řídí potvrzenou četbou celé třídy.", "Teacher selection. Presentation uses only what the whole class has confirmed reading.")}</p>
    <div class="row">${portraits.map((asset) => `<img class="lit" lang="en" alt="${esc(asset.description)}" src="${esc(asset.src)}">`).join("")}</div>
    ${heading("Autorské reflexe", "Authorial reflections")}
    <p>${t("Ke každé volbě je připojen text autorky knihy. Odpovědi žáků zůstávají soukromé.", "The author’s reflection follows each choice. Student responses remain private.")}</p>
    <ul lang="en">${scenes.flatMap((scene) => scene.choices.map((choice) => `<li><strong>${esc(choice.label)}</strong> ${esc(choice.reflection)}</li>`)).join("")}</ul>`;
}

const minutesGuide = {
  "15": "Úvod 3, z dalších 7 číst 2 a 5 hledat slovo a vysvětlit je ve dvojici. V závěrečných 5 dát 4 na odpověď a 1 na „Which word helped?“.",
  "30": "Úvod 4, četba 3 a označení důkazu 5, slovní zásoba 4, dvojice 10 ověří tvrzení druhého a nabídne alternativu. Poslední 4 „What is still uncertain?“.",
  "45": "Úvod 5, čtení 3 a vyhledání dokladu 5, porozumění 8, interpretace 12, diskuse 8, závěr 4 „Which claim would you keep or change? Why?“.",
  "90": "Úvod 6. Z 18 u první pasáže číst 4, vyznačit 2 detaily za 6 a 8 obhajovat závěr. Z 12 u druhé číst 3 a 9 porovnávat. Porozumění 12, interpretace 12, diskuse 16 včetně protiargumentu. Závěrečných 14 na vlastní odstavec a vzájemnou kontrolu „Which reading fits both passages better?“.",
  "standalone": "Úvod 5 vymezí jediný úryvek. Z 15 číst 4, označit slova 5, 6 porovnat parafráze. Slovní zásoba 6, porozumění 10, diskuse 6, poslední 3 „What can this passage alone tell us?“."
};

const timing = {
  15: [
    "V posledních pěti minutách stačí jedna otázka a jedna doložená odpověď. Úvodní názor můžete nechat otevřený.",
    "Use the final five minutes for one question and one supported answer. The opening opinion can stay open."
  ],
  30: [
    "Deset minut diskuse rozdělte mezi první výklad, druhé čtení téže věty a porovnání. V závěru zachyťte jednu nejistotu.",
    "Divide the ten minutes of discussion between a first interpretation, a second reading of the same line and a comparison. End with one uncertainty."
  ],
  45: [
    "Ve dvanácti minutách interpretace nejprve vyberte důkaz, pak ověřte, kam až výklad sahá. Při různé četbě využijte stejně dlouhou náhradu nad společným textem.",
    "In the twelve minutes of interpretation, choose evidence first and then test how far it supports the reading. For different paths, use the equal-length alternative on shared text."
  ],
  90: [
    "Po prvním úseku zachyťte předběžný závěr. Ve druhém čtení hledejte oporu i důvod k pochybnosti. Chybí-li společný druhý úsek, věnujte stejný čas jinému čtení prvního.",
    "Record a tentative conclusion after the first passage. In the second reading, look for support and reasons for doubt. If the second passage is unavailable, give the same time to another reading of the first."
  ],
  standalone: [
    "Během patnácti minut společné četby přečtěte potvrzenou ukázku nejprve vcelku a pak po větách. V závěru se vraťte jen k ní. Znalost postav ani dřívější zápis nejsou potřeba.",
    "During the fifteen minutes of shared reading, read the confirmed passage first as a whole and then sentence by sentence. Return only to this passage at the end. No knowledge of the characters or earlier notes is needed."
  ]
};

const differentiation = {
  A2: [
    "Přečtěte krátké věty nahlas. Nechte žáka ukázat na konkrétní slovo nebo větu a říci, co z nich vyčetl.",
    "Read short sentences aloud. Let the reader point to a specific word or sentence and say what it suggests."
  ],
  B1: [
    "Požadujte krátké tvrzení, přesnou větu z ukázky a vysvětlení souvislosti. Jako opora může posloužit spojka because.",
    "Ask for a short claim, an exact line from the passage and an explanation of the link. The word because can help."
  ],
  B2: [
    "Porovnejte dva detaily a připusťte jiný výklad. U jediné věty stačí porovnat účinek dvou výrazů.",
    "Compare two details and allow another interpretation. For a single sentence, compare the effect of two expressions."
  ]
};

export function lessonGuidance(item, level, lang, esc) {
  const reading = readings[item.chapterId];
  const pace = timing[item.kind === "no-previous-reading" ? "standalone" : item.minutes];
  if (!reading || !pace) return "";
  const t = (cs, en) => lang === "cs" ? cs : en;
  const note = (pair) => esc(t(...pair));
  return `
    <h2>${t("Jak vést hodinu", "Teaching the lesson")}</h2>
    <section lang="cs"><h3>Cíl a výstup</h3><p>${esc(performances[item.id])}</p>
      <p lang="en">${esc(cards[item.chapterId][level])} · ${esc(cards[item.chapterId].words)}</p>
      <h3>Možná odpověď a hranice výkladu</h3>
      <p>${esc(cards[item.chapterId].expected)} ${esc(cards[item.chapterId].limits)}</p>
    </section>
    ${sentenceSupport(item, level, esc)}
    <p>${note(pace)}</p>
    <p lang="cs">${esc(minutesGuide[item.kind === "no-previous-reading" ? "standalone" : item.minutes])}</p>
    ${item.minutes === 90 ? `<section lang="cs"><h3>Varianta se střídáním skupin</h3>
      <ol><li> 0–6 min · Uvedení cíle a aktivace předchozí znalosti </li><li> 6–24 min · Individuální četba, označení důkazů a práce ve dvojici </li><li> 24–36 min · Druhá pasáž a porovnání důkazů </li><li> 36–48 min · Kontrola porozumění ve dvojicích </li><li> 48–60 min · Skupinová interpretace nebo obrazová analýza </li><li> 60–76 min · Obhajoba interpretací, diskuse a protiargument </li><li> 76–90 min · Individuální závěr, vzájemná kontrola a reflexe </li></ol>
      <p>Jednodušší varianta ponechá stejné dvojice po celou hodinu. Bez druhého úseku porovnejte dva doklady v prvním a ptejte se „Which reading fits both details better?“ Závěr lze ponechat.</p></section>` : ""}
    ${[45,90].includes(item.minutes) && item.kind === "after-reading" ? '<p lang="cs">Pokud je dostupný společný obraz, rozdělte 12 minut na tiché pozorování (2), popis (4), porovnání výkladů (4) a komentář (2). Jinak pracujte s textem.</p>' : ""}
    <p>${t("Zvolte jednu z možností v čase vyhrazeném pro práci s textem.", "Choose one format within the time set aside for the text.")}</p>
    <ul>
      <li><strong>${t("Samostatně", "Individual work")}</strong> · ${t("Žák označí slova v textu a vedle nich zapíše svůj závěr.", "Each reader marks words in the text and adds a conclusion beside them.")}</li>
      <li><strong>${t("Dvojice", "Pairs")}</strong> · ${t("Jeden nabídne výklad, druhý najde větu, která jej podpoří nebo zpochybní. Pak si role vymění.", "One reader offers an interpretation. The other finds a line to support or challenge it. Then they swap.")}</li>
      <li><strong>${t("Skupiny", "Groups")}</strong> · ${t("Ve trojici čtenář vybere větu, druhý ji vyloží a třetí označí hranici toho, co lze doložit.", "In threes, one reader selects a sentence, another interprets it and the third identifies the limits of the evidence.")}</li>
      <li><strong>${t("Celá třída", "Whole class")}</strong> · ${t("Na tabuli oddělte přesné znění od výkladu. Nechte zaznít i odlišné čtení.", "Keep exact wording and interpretation separate on the board. Invite a different reading.")}</li>
      <li><strong>${t("Bez žákovských zařízení", "Without student devices")}</strong> · ${t("Použijte žákovský tisk potvrzeného textu. Stačí jedna kopie do dvojice nebo hlasitá četba a zápis na tabuli.", "Use the student printout of the confirmed text. One copy per pair or reading aloud with notes on the board is enough.")}</li>
    </ul>
    <p><strong>${esc(level)}</strong> · ${note(differentiation[level])} ${t("Otevřenou odpověď přijměte česky, anglicky i smíšeně. Porozumění posuzujte odděleně od jazyka.", "Accept open answers in Czech, English or both. Consider comprehension separately from language production.")}</p>
    <p><strong>${t("Zpětná vazba", "Feedback")}</strong> · ${note(reading.feedback)}</p>`;
}

const frames = {
  "A2": [
    "I think Dorian is … because …",
    "The word … shows …",
    "Basil feels …"
  ],
  "B1": [
    "The text suggests that …",
    "My evidence is …",
    "This quotation shows that …"
  ],
  "B2": [
    "Although the passage suggests …, it does not prove …",
    "An alternative interpretation would be …",
    "The narrator’s description contrasts with …"
  ]
};

export function sentenceSupport(item, level, esc) {
  const relevant = frames[level].filter(line => !line.startsWith("Basil") || ["chapter-3","chapter-5"].includes(item.chapterId));
  return `<aside class="writing" lang="en"><strong>Optional sentence starters · ${level}</strong>
    <p>Use your own words or try one of these.</p>${relevant.map(line => `<p>${esc(line)}</p>`).join("")}</aside>`;
}

export function rubric() {
  return `<section lang="cs"><h2>Volitelná rubrika · až 8 bodů</h2>
    <p>Za každé kritérium lze přidělit 0 až 2 body. Posuzujte doložené čtení. Herní volba, souhlas s učitelem ani změna názoru body nepřinášejí. Výsledek se do hry nezapisuje.</p>
    <p><strong>Porozumění textu</strong> · 0: odpověď je v rozporu s textem nebo neprokazuje porozumění. 1: částečné porozumění. 2: správné porozumění v rozsahu odpovídajícím úrovni.</p>
    <p><strong>Výběr relevantního důkazu</strong> · 0: žádný relevantní důkaz. 1: částečně relevantní nebo nepřesný důkaz. 2: vhodný a správně použitý textový důkaz.</p>
    <p><strong>Vysvětlení souvislosti</strong> · 0: bez vysvětlení. 1: částečné nebo neúplné vysvětlení. 2: srozumitelné propojení důkazu a závěru.</p>
    <p><strong>Jazyková srozumitelnost</strong> · 0: sdělení nelze v požadovaném rozsahu porozumět. 1: sdělení je částečně srozumitelné. 2: sdělení je srozumitelné a odpovídá očekávané úrovni.</p>
    <p>A2 · slovo nebo krátký úsek, jednoduchá věta a základní vysvětlení.<br>
    B1 · vhodná citace a vysvětlení vztahu k názoru.<br>
    B2 · porovnání důkazů, alternativní výklad a meze závěru.</p>
    <p>České zdůvodnění lze přijmout pro interpretaci. Uveďte zvlášť práci s textem (0–6) a angličtinu (0–2 nebo nehodnoceno). Za českou odpověď nevykazujte úroveň angličtiny ani součet z osmi.</p></section>`;
}
