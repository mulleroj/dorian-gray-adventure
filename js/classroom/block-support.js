// Classroom support for the ready lessons. English student questions stay unchanged.
// Every evidence sentence is checked against the production text when the content checks run.
export const support = {
  evidence: {
    "chapter-1|What does Lord Henry say about youth?": [
      { sceneId: "c1-youth-question", text: "'Youth is the one thing worth having,' he says." }
    ],
    "chapter-2|What does the theatre audience admire about Sibyl?": [
      { sceneId: "c2-many-heroines", text: "The audience applauds the illusion" }
    ],
    "chapter-3|What does Basil want to understand about Dorian?": [
      { sceneId: "c3-basil-questions", text: "He does not ask you to surrender your privacy. He asks whether trust can move in both directions." }
    ],
    "chapter-4|What do people observe, and what do they only guess?": [
      { sceneId: "c4-whispers", text: "People have observed a pattern of absences and distance." },
      { sceneId: "c4-whispers", text: "They have not proved what the pattern means." }
    ],
    "chapter-5|Why does he initially doubt the rumours?": [
      { sceneId: "c5-what-people-say", text: "Your young face makes the worst stories hard for Basil to believe." }
    ],
    "chapter-6|What is the difference between a kind result and a selfless motive?": [
      { sceneId: "c6-the-good-act", text: "She simply kept the right to choose her own life." },
      { sceneId: "c6-the-good-act", text: "One act can reduce immediate harm, he says. It cannot explain a whole life." }
    ]
  },
  chapterNotesCs: {
    "chapter-1": {
      literaryBasis: "Kapitola vychází z prvního setkání Doriana s Basilem Hallwardem a Lordem Henrym v Basilově ateliéru.",
      adaptation: "Ateliér, Basil, Dorian, Lord Henry a hlavní myšlenky o mládí, kráse a vlivu pocházejí z úvodních kapitol románu. Odpovědi hráče, větvení, nově napsaný dialog a cesta se skrytým plátnem jsou původní interaktivní adaptace.",
      canonAndAlternatives: "Ateliér, první setkání s Lordem Henrym, portrét a myšlenky o mládí, kráse a vlivu vycházejí z úvodních kapitol. Odpovědi hráče, interaktivní větvení, nově napsaný dialog a další varovný detail u portrétu jsou adaptace vytvořené pro tuto aplikaci, nikoli Wildeovo původní znění ani děj.",
      decisions: [
        "Rozhodnutí I: naslouchat Lordu Henrymu, nebo stát při Basilovi.",
        "Rozhodnutí II: požádat Lorda Henryho, aby řekl víc, nebo zpochybnit jeho jistotu.",
        "Rozhodnutí III: zkoumat portrét, nebo od něj odstoupit."
      ]
    },
    "chapter-2": {
      literaryBasis: "Kapitola zhušťuje a znovu inscenuje látku, kterou Wilde zčásti podává přes Dorianovo vyprávění v kapitolách IV–VI, a poté dramatizuje přímé představení Romea a Julie z kapitoly VII. Cesta a živá zakončení jsou původní interaktivní adaptace.",
      adaptation: "Devět scén, čtyři rozhodnutí hráče a dvě živé alternativy jsou původní interaktivní doplnění. Kanonická větev sleduje volby zaměřené na roli, po nich odsoudí nezdařené představení a vysloví následek románu bez převzetí Wildeova znění.",
      canonAndAlternatives: "Obdiv k rolím, krásný veřejný příběh, setrvání ve snu a odsouzení nezdařeného představení vedou ke kanonickému zakončení se smrtí. Otázka na Sibyl samotnou, naslouchání jejímu životu a setrvání u ní mohou vést k tomu, že Dorian a Sibyl zůstanou spolu; ostatní kombinace vedou k životu odděleně. Obě živá zakončení jsou interaktivní alternativy, ne původní Wildeův děj.",
      contentWarning: "Jen u kanonického zakončení se smrtí je následek věcný a negrafický. Upozornění vázané na větev nabízí pokračovat, přeskočit citlivý popis, nebo četbu pozastavit, aniž by se změnil postup.",
      decisions: [
        "Rozhodnutí I: obdivovat Sibyliny role, nebo se ptát na Sibyl samotnou.",
        "Rozhodnutí II: vyprávět krásný veřejný příběh, nebo hájit soukromého člověka.",
        "Rozhodnutí III: naslouchat Sibyl, zůstat ve snu, nebo dát velký slib.",
        "Rozhodnutí IV: odsoudit představení, zůstat a naslouchat, nebo požádat o čas."
      ]
    },
    "chapter-3": {
      literaryBasis: "Kapitola vychází z kapitol IX–XI vydání z roku 1891.",
      adaptation: "Devět scén, volby hráče a pokračování se živou Sibyl jsou interaktivní rozšíření pro úroveň B1. Nejsou vydávány za Wildeovo původní znění ani děj.",
      continuity: "Kanonické zakončení se smrtí nese zármutek a odpovědnost bez opakování smrti; život Doriana a Sibyl odděleně nese odstup; společný život nese blízkost pod tlakem. Dřívější volby mění jen krátké varianty vyprávění.",
      canonAndAlternatives: "Basilova návštěva, zastřený portrét, stará učebna a kniha ve žluté vazbě sledují kanonické kapitoly IX až XI. Odpovědi hráče, částečné odhalení a dvě pokračování se živou Sibyl jsou jasně označená interaktivní rozšíření; nejsou původním Wildeovým dějem.",
      decisions: [
        "Rozhodnutí I: mluvit otevřeně, zopakovat Henryho vysvětlení, nebo požádat Basila o důvěru.",
        "Rozhodnutí II: čelit obrazu sám, nechat Basila vidět zakrytí, nebo pojmenovat nebezpečí bez ukázání tváře.",
        "Rozhodnutí III: přenést portrét sám, říct Basilovi, že existuje soukromý důvod, nebo odklad se zachováním klíče.",
        "Rozhodnutí IV: knihu přijmout, zpochybnit, nebo ji použít jako únik."
      ]
    },
    "chapter-4": {
      literaryBasis: "Kapitola vychází z kapitoly XI vydání z roku 1891; kapitola XII zůstává hranicí budoucí Basilovy konfrontace v kapitole V.",
      adaptation: "Dlouhé časové zhuštění, čtyři rozhodnutí hráče, pokračování se živou Sibyl, podmíněná próza podle vzorce voleb a společná pozdější změna portrétu jsou interaktivní adaptace. Nejsou vydávány za Wildeovo původní znění ani děj.",
      continuity: "Odpověď na žlutou knihu, osud Sibyl, Basilovo podezření a vzorec dřívějších voleb mění krátkou podmíněnou prózu uvnitř jedné společné páteře. Nevznikají nové trvalé skutečnosti ani souběžné cesty.",
      canonAndAlternatives: "Wildeova kapitola XI dodává dlouhodobý vliv žluté knihy, nezměněný vzhled, estetický život, řeči a společenský tlak. Zhuštěný čas, čtyři rozhodnutí, pokračování se živou Sibyl, varianty podle voleb a společná pozdější změna portrétu jsou interaktivní doplnění; kapitola XII zůstává látkou budoucí kapitoly V.",
      decisions: [
        "Rozhodnutí I: sdílet večer, večer řídit, nebo použít šarm jako štít.",
        "Rozhodnutí II: zeptat se, co bylo vidět, klidně odvést řeč, nebo si z řeči udělat žert.",
        "Rozhodnutí III: sdílet hudbu, ovládnout vzpomínku, nebo použít krásu jako štít.",
        "Rozhodnutí IV: hledat viditelnou změnu, ovládnout srovnání, nebo portrét zakrýt a vrátit se."
      ]
    },
    "chapter-5": {
      literaryBasis: "Kapitola adaptuje kapitoly XII a XIII vydání z roku 1891: Basil Doriana konfrontuje, uvidí portrét, nabádá ho ke změně a v kanonickém ději umírá. Kapitola XIV zůstává mimo tuto kapitolu.",
      adaptation: "Deset scén společného sledu, čtyři rozhodnutí, dva způsoby, jak může Basil přežít, tři možná zakončení a společná změna portrétu jsou interaktivní adaptace. Alternativy se živým Basilem nejsou Wildeův kanonický děj.",
      continuity: "Osud Sibyl, žlutá kniha, Basilovo podezření a vzorec voleb ve čtvrté kapitole mění jen krátkou prózu. Nikdy nevytvářejí jiné řetězce scén a nemění pravidla Basilova osudu.",
      canonAndAlternatives: "Kánon: Basil Doriana konfrontuje, uvidí portrét, nabádá ke změně a ve Wildeově ději umírá. Interaktivní alternativy: Basil přežije a drží si odstup, Basil přežije a nabídne omezenou pomoc, a čtyři rozhodnutí hráče. Tyto alternativy nejsou vydávány za Wildeův kánon.",
      contentWarning: "Jen u kanonického zakončení s Basilovou smrtí je přechod zdrženlivý a negrafický; lze pokračovat, přeskočit označený přechod, nebo četbu pozastavit beze změny postupu.",
      decisions: [
        "Rozhodnutí I: zeptat se, co Basil skutečně viděl, hájit veřejné jméno, nebo napadnout pomluvu.",
        "Rozhodnutí II: varovat před dveřmi, vyzvat Basila, aby se podíval, nebo přiznat částečnou pravdu.",
        "Rozhodnutí III: naslouchat a odpovědět, obvinit portrét a Basila, nebo odmítnout jeho soud.",
        "Rozhodnutí IV: vyjádřit ochotu přijmout Basilovu pomoc, ukončit rozhovor, nebo Basilovi pohrozit, aby mlčel."
      ]
    },
    "chapter-6": {
      literaryBasis: "Kapitola adaptuje závěrečný pohyb kapitol XIX a XX vydání z roku 1891: Dorian tvrdí, že se změnil, Henry zpochybňuje jeden dobrý čin a portrét se stává posledním důkazem proti snadnému vysvětlení.",
      adaptation: "Devět scén společné páteře, čtyři rozhodnutí, varianty kontinuity, společná změna portrétu a tři zakončení jsou původní interaktivní adaptace pro úroveň B1. Události kapitol XIV–XVIII jsou shrnuty jako následky; tyto mezilehlé události se v kapitole nehrají.",
      continuity: "Osudy Sibyl a Basila a volby ve čtvrté kapitole ovlivňují krátké pasáže. Odpověď na žlutou knihu zde nevybírá samostatnou pasáž. Žádná z dřívějších voleb nevytváří nový sled scén, skryté morální skóre ani jinou sadu závěrečných voleb.",
      canonAndAlternatives: "Wildeovy kapitoly XIX a XX dodávají Dorianovo tvrzení o změně, Henryho pochybnost, zhoršující se portrét, pokus jej zničit, následek smrti a obnovený mladý obraz. V zakončení podle románu se Dorian pokusí portrét zničit. Obraz se vrátí k původní podobě. Zakončení, v nichž Dorian čelí pravdě nebo tajemství uchová, jsou interaktivní alternativy.",
      contentWarning: "Jen zakončení, v němž se Dorian pokusí portrét zničit, zmiňuje jeho smrt. Lze pokračovat, číst kratší verzi, nebo četbu pozastavit. Kratší verze stále říká, že zemře.",
      decisions: [
        "Rozhodnutí I: čin prostě popsat, použít ho jako důkaz, nebo přiznat nejistotu.",
        "Rozhodnutí II: chránit její důstojnost, chránit vlastní obraz, nebo otázku motivu odmítnout.",
        "Rozhodnutí III: čelit tomu, co portrét ukazuje, nazvat ho kletbou, nebo popřít, že může soudit.",
        "Rozhodnutí IV: přestat skrývat pravdu, portrét znovu zakrýt, nebo se pokusit portrét zničit."
      ]
    }
  }
};
