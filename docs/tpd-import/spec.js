// Übungen nach der "Trainingsphilosophie Deutschland" (DFB, 2024) – eigene Formulierungen, eigene Felddiagramme.
// Koordinaten in Metern (x = Spielrichtung/Länge, y = Breite). Tore links/rechts; die Skizzen sind schematisch.
// Aus dieser Datei erzeugt render.js die Datei data/tpd-uebungen.json (inkl. Zeichenobjekten) und die Bilder.
const B='#1565c0', R='#e53935', Y='#f9a825', O='#e65100', W_='#ffffff';
const SRC=(s)=>`\n\nQuelle: nach der Trainingsphilosophie Deutschland (DFB, 2024), ${s}. Eigene Beschreibung und Skizze.`;

// ── Bausteine für Skizzen ──
const d={ // Hilfsfunktionen, geben Objekt-Listen zurück
  pl:(c,x,y,l)=>({t:'player',x,y,color:c,label:String(l??'')}),
  tw:(x,y)=>({t:'player',x,y,color:Y,label:'TW'}),
  an:(x,y,l='A')=>({t:'player',x,y,color:O,label:l}),
  ball:(x,y)=>({t:'ball',x,y}),
  coach:(x,y)=>({t:'coach',x,y}),
  cone:(x,y,c='cone-orange')=>({t:'equip',sub:c,x,y}),
  pole:(x,y)=>({t:'equip',sub:'pole',x,y}),
  goal:(sub,side,x,y,sc=1)=>({t:'goal',sub,side,x,y,scale:sc}),
  pass:(x1,y1,x2,y2,label)=>({t:'pass',x1,y1,x2,y2,label}),
  run:(x1,y1,x2,y2,label)=>({t:'run',x1,y1,x2,y2,label}),
  drib:(x1,y1,x2,y2,label)=>({t:'dribble',x1,y1,x2,y2,label}),
  shot:(x1,y1,x2,y2,label)=>({t:'shot',x1,y1,x2,y2,label}),
  corners:(w,h,c='cone-orange')=>[d.cone(0,0,c),d.cone(w,0,c),d.cone(0,h,c),d.cone(w,h,c)],
  row:(x1,y1,x2,y2,n,c='cone-white')=>Array.from({length:n},(_,i)=>{const f=n>1?i/(n-1):0;return d.cone(x1+(x2-x1)*f,y1+(y2-y1)*f,c);}),
  // Spielfeldrand aus Hütchen (Ecken + Zwischenhütchen)
  frame:(w,h,c='cone-orange')=>[...d.row(0,0,w,0,5,c),...d.row(0,h,w,h,5,c),...d.row(0,0,0,h,4,c).slice(1,-1),...d.row(w,0,w,h,4,c).slice(1,-1)],
};
const {pl,tw,an,ball,coach,cone,pole,goal,pass,run,drib,shot,corners,row,frame}=d;
const teamB=(pts,off=1)=>pts.map(([x,y],i)=>pl(B,x,y,i+off));
const teamR=(pts,off=1)=>pts.map(([x,y],i)=>pl(R,x,y,i+off));

const EX=[];
const add=(o)=>EX.push(o);

// ═════════ GLEICHZAHLSPIELE ═════════
add({key:'tpd-4v4-zwei-tore',name:'4 gegen 4 auf zwei Tore',section:4,difficulty:'Hoch',duration:4,players:'8 + 2 TW',
 ageGroups:['U9','U11','U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['4 GEGEN 4','GLEICHZAHL','KLEINE SPIELFORM','1 GEGEN 1','UMSCHALTEN'],page:19,
 desc:`Aufbau: Spielfeld ca. 25 x 25 m mit zwei Toren und Torhütern. Zwei Teams mit je 4 Spielern.\n\nAblauf: Freies Spiel auf Tore. Geht der Ball ins Aus oder fällt ein Tor, eröffnet der jeweilige Torhüter.\n\nVarianten: Nur Quer- oder Vorwärtspässe erlauben. Pro Ballbesitz nur ein Rückpass zum Torhüter. Mit „Shotclock“: Der Angriff muss in 8 (10) Sekunden abgeschlossen sein.\n\nCoaching: Auf Motivation und schnelles Umschalten achten, nicht auf Details. Wer im Training nicht dribbelt, wird darin nicht besser.`+SRC('S. 19'),
 diagram:{w:25,h:25,items:[...frame(25,25),goal('youth','L',0,12.5),goal('youth','R',25,12.5),tw(1.5,12.5),tw(23.5,12.5),
  ...teamB([[7,6],[9,13],[6,19],[12,10]]),...teamR([[15,8],[17,15],[19,20],[13,17]]),ball(10,12),drib(9,13,14,12),pass(12,10,16,6)]}});

add({key:'tpd-1v1-bis-4v4',name:'1 gegen 1 bis 4 gegen 4',section:3,difficulty:'Hoch',duration:4,players:'8 + 1 TW',
 ageGroups:['U9','U11','U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['1 GEGEN 1','4 GEGEN 4','GLEICHZAHL','AUFBAU STEIGERN','KLEINE SPIELFORM'],page:20,
 desc:`Aufbau: Doppelter Strafraum als Feld, an einer Seite ein Tor mit Torhüter, an der anderen zwei Minitore. Zwei Teams mit je 4 Spielern, jeweils von 1 bis 4 nummeriert. Der Trainer steht mit Bällen an der Seitenlinie.\n\nAblauf: Der Verteidiger eröffnet mit einem Flugball zum Angreifer, danach freies 1 gegen 1. Nach jeweils 30 Sekunden spielt der Trainer einen neuen Ball ein: erst 2 gegen 2, dann 3 gegen 3, dann 4 gegen 4. Bei Tor oder Ball im Aus eröffnet der Torhüter (Blau) bzw. der Trainer (Rot). Danach beginnt der nächste Durchgang mit den Spielern 2 (3, 4). Nach einiger Zeit die Seiten tauschen.\n\nVarianten: Spielzeit verlängern oder verkürzen. Tore nur aus der gegnerischen Hälfte. Mit Abseits spielen.\n\nHinweis: Alle sollen auf ihre Nettospielzeit kommen. Die „Startspieler“ rotieren mit jedem Durchgang.`+SRC('S. 20'),
 diagram:{w:33,h:25,items:[...frame(33,25),goal('youth','L',0,12.5),tw(1.5,12.5),goal('mini','R',33,9),goal('mini','R',33,16),
  ...teamB([[4,10],[4,13],[4,16],[4,19]]),...teamR([[29,10],[29,13],[29,16],[29,19]]),coach(16.5,26.5),ball(16.5,25.5),pl(B,8,12.5,''),pl(R,13,12.5,''),pass(4,13,12,12.5,'Flugball')]}});

add({key:'tpd-2v2-zum-4v4',name:'Vom 2 gegen 2 zum 4 gegen 4',section:3,difficulty:'Hoch',duration:4,players:'8 + 2 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['2 GEGEN 2','4 GEGEN 4','GLEICHZAHL','UMSCHALTEN','AUSDAUER'],page:21,
 desc:`Aufbau: Feld ca. 25 x 25 m mit zwei Toren und Torhütern. Zwei Teams mit je 4 Spielern, innerhalb der Teams Paare bilden.\n\nAblauf: Ein Paar pro Team spielt 15 (20) Sekunden 2 gegen 2. Danach spielen die beiden anderen Paare dazu und es geht für die gleiche Zeit im 4 gegen 4 weiter. Nach dem Durchgang beginnen die anderen Paare.\n\nHinweis: Die Belastung gleichmäßig verteilen, die „Startspieler“ rotieren mit jedem Durchgang. Die Belastungszeit lässt sich im Laufe der Zeit steigern.`+SRC('S. 21'),
 diagram:{w:25,h:25,items:[...frame(25,25),goal('youth','L',0,12.5),goal('youth','R',25,12.5),tw(1.5,12.5),tw(23.5,12.5),
  ...teamB([[8,9],[9,16]]),...teamR([[14,12],[17,18]]),pl(B,3,4,3),pl(B,3,21,4),pl(R,22,4,3),pl(R,22,21,4),ball(8,10),drib(8,9,12,11)]}});

add({key:'tpd-2v2-8-sekunden',name:'2 gegen 2 in 8 Sekunden',section:3,difficulty:'Hoch',duration:3,players:'12 + 1 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['2 GEGEN 2','SHOTCLOCK','GLEICHZAHL','ZIELSTREBIG','TORABSCHLUSS'],page:22,
 desc:`Aufbau: Feld ca. 25 x 20 m mit zwei Toren und Torhütern. Zwei Teams mit je 6 Spielern, neben den Toren verteilt. Der Trainer steht mit Bällen an der Seitenlinie.\n\nAblauf: Der Trainer spielt zu einem Angreifer ein. 2 gegen 2 über 8 Sekunden. Ein Tor oder das Zeitende beenden den Durchgang. Geht der Ball ins Aus, spielt der Trainer innerhalb der 8 Sekunden sofort wieder ein, danach starten sofort die nächsten Paare.\n\nHinweis: Die Zeit nicht mit der Uhr stoppen, sondern beim Einspielen laut herunterzählen. Bei jüngeren Kindern kann man 10 (12) Sekunden geben.\n\nWirkung: Die Angreifer müssen sofort nach vorn und ins Dribbling. Hohe Aktionsdichte für Flügelspieler, Außenverteidiger und Torhüter.`+SRC('S. 22'),
 diagram:{w:25,h:20,items:[...frame(25,20),goal('youth','L',0,10),goal('youth','R',25,10),tw(1.5,10),tw(23.5,10),
  ...teamB([[8,7],[8,13]]),...teamR([[13,8],[14,13]]),...teamB([[2,3],[2,17],[4,2]],3),...teamR([[23,3],[23,17],[21,2]],3),
  coach(12.5,-1.5),ball(12.5,-0.5),pass(12.5,-0.5,8,7),drib(8,7,13,9)]}});

add({key:'tpd-funino-3v3',name:'Funino im 3 gegen 3',section:4,difficulty:'Hoch',duration:4,players:'6',
 ageGroups:['U9','U11','U13','U15'],material:'4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['FUNINO','3 GEGEN 3','MINITORE','DRIBBLING','GLEICHZAHL'],page:23,
 desc:`Aufbau: Feld ca. 20 x 18 m mit zwei 5 m tiefen Abschlusszonen und je 2 Minitoren auf den Grundlinien. Zwischen den Toren ein Balldepot. Der Trainer steht mit Bällen neben dem Feld. Zwei Teams mit je 3 Spielern.\n\nAblauf: Bei Ball im Aus spielt der Trainer ein, sonst holen sich die Spieler selbst einen Ball aus dem Depot. Tore zählen nur aus den Abschlusszonen.\n\nVarianten: Ohne Abschlusszonen spielen. Mit Abseits spielen. Mittellinie markieren: Tore zählen nur in der gegnerischen Hälfte.\n\nCoaching: Hier ist alles drin: 1 gegen 1 offensiv und defensiv, Abschlüsse, schnelles Umschalten, Pressing. Zwei Dinge reichen: Der Spielfluss bleibt erhalten (sofort neuer Ball) und die Stimmung ist positiv. Mehrere Felder aufbauen und im „Champions-League-Modus“ spielen.`+SRC('S. 23'),
 diagram:{w:20,h:18,items:[...frame(20,18),...row(5,0,5,18,5,'cone-yellow'),...row(15,0,15,18,5,'cone-yellow'),
  goal('mini','L',0,5),goal('mini','L',0,13),goal('mini','R',20,5),goal('mini','R',20,13),
  ...teamB([[8,4],[10,10],[7,14]]),...teamR([[13,6],[12,12],[15,9]]),ball(10,10),coach(10,-2),ball(-2,9),ball(22,9),drib(10,10,6,9),run(8,4,5,3)]}});

add({key:'tpd-3v3-drehendes-angriffsrecht',name:'3 gegen 3 mit drehendem Angriffsrecht',section:4,difficulty:'Hoch',duration:4,players:'6 + 1 TW',
 ageGroups:['U9','U11','U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['3 GEGEN 3','DREHENDES ANGRIFFSRECHT','GLEICHZAHL','UMSCHALTEN','SHOTCLOCK'],page:24,
 desc:`Aufbau: Feld ca. 20 x 20 m mit einem Tor mit Torhüter auf der einen und zwei Minitoren auf der anderen Seite. Zwei Teams mit je 3 Spielern. Der Trainer steht mit einem Balldepot neben dem Feld.\n\nAblauf: Trifft ein Team in eines der Minitore, erhält es das Angriffsrecht auf das Tor mit Torhüter. Erobern die Verteidiger den Ball, kontern sie auf die Minitore, um sich ihrerseits das Angriffsrecht auf das große Tor zu holen. Usw.\n\nVariante: Mit Shotclock (z. B. 12 Sekunden) spielen, wie beim 3-gegen-3-Basketball.\n\nCoaching: Direkte Duelle und zielstrebige Aktionen. Solche Spielformen auf ein Tor mit Shotclock sollen in allen Altersklassen fester Bestandteil des Trainings sein.`+SRC('S. 24'),
 diagram:{w:20,h:20,items:[...frame(20,20),goal('youth','R',20,10),tw(18.5,10),goal('mini','L',0,7),goal('mini','L',0,13),
  ...teamB([[8,6],[10,12],[7,15]]),...teamR([[12,8],[13,13],[14,5]]),ball(10,10),coach(10,22.5),pass(8,6,12,10),drib(10,12,16,10),shot(16,10,19,10)]}});

add({key:'tpd-4v4-drehendes-angriffsrecht',name:'4 gegen 4 mit drehendem Angriffsrecht',section:4,difficulty:'Hoch',duration:4,players:'8 + 1 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'1× Jugendtor, Hütchen, Bälle, Leibchen',
 tags:['4 GEGEN 4','DREHENDES ANGRIFFSRECHT','ERÖFFNUNGSZONE','GLEICHZAHL','UMSCHALTEN'],page:25,
 desc:`Aufbau: Feld ca. 20 x 20 m mit einem 5 m tiefen Eröffnungsbereich an einer Seite und einem Tor mit Torhüter an der anderen. Zwei Teams mit je 4 Spielern. Der Trainer steht mit einem Balldepot neben dem Feld.\n\nAblauf: Wer den Ball in die Eröffnungszone dribbelt, erhält das Angriffsrecht auf das Tor mit Torhüter. Erobern die Verteidiger den Ball, kontern sie in die Eröffnungszone, um ihrerseits das Angriffsrecht zu bekommen.\n\nHinweise: Auch ohne Zone spielbar (sofort aufs Tor). Benötigt wenig Platz, sodass sich das Feld sogar zweimal auf einem Viertelfeld aufbauen lässt, notfalls ohne Torhüter mit Minitoren.`+SRC('S. 25'),
 diagram:{w:20,h:20,items:[...frame(20,20),...row(5,0,5,20,5,'cone-yellow'),goal('youth','R',20,10),tw(18.5,10),
  ...teamB([[8,5],[10,10],[8,15],[13,12]]),...teamR([[11,6],[13,9],[10,16],[15,14]]),ball(10,10),coach(10,22.5),drib(8,15,3,15)]}});

add({key:'tpd-3v3-angriffsrecht-anspieler',name:'3 gegen 3 mit drehendem Angriffsrecht und Anspieler',section:4,difficulty:'Hoch',duration:4,players:'7 + 1 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'1× Jugendtor, Hütchen, Bälle, Leibchen',
 tags:['3 GEGEN 3','ANSPIELER','DREHENDES ANGRIFFSRECHT','ABSEITS','SPIELAUFBAU'],page:26,
 desc:`Aufbau: Feld ca. 25 x 25 m mit einem Tor mit Torhüter. Eine Abseitslinie 15 m vor dem Tor. Zwei Teams mit je 3 Spielern, ein Anspieler steht an der Grundlinie gegenüber dem Tor.\n\nAblauf: Nach einem Zuspiel zum Anspieler bekommt das jeweilige Team das Angriffsrecht auf das Tor mit Torhüter (Richtung Tor mit Abseits). Erobern die Verteidiger den Ball, kontern sie zur anderen Seite und passen ebenfalls zum Anspieler, um selbst das Angriffsrecht zu erhalten.\n\nVarianten: Mit 6 Spielern statt des Anspielers eine Dribbellinie nutzen. Ohne Abseits spielen.\n\nIdee: Löst ein typisches Problem im Jugendtraining (nur ein Torhüter, keine Minitore). Schult den Spielaufbau gegen hohes Pressing und das Spiel im letzten Drittel. Zwei Felder nebeneinander (z. B. bei 14 Feldspielern und 2 Torhütern) erhöhen die Aktionsdichte gegenüber einem 7 gegen 7 deutlich.`+SRC('S. 26/27'),
 diagram:{w:25,h:25,items:[...frame(25,25),goal('youth','R',25,12.5),tw(23.5,12.5),...row(10,0,10,25,6,'cone-white'),an(1,12.5),
  ...teamB([[8,8],[10,14],[7,18]]),...teamR([[13,10],[14,16],[12,6]]),ball(8,12),pass(8,12,1.5,12.5),run(8,8,15,6)]}});

add({key:'tpd-funino-2v2-anspieler',name:'Funino im 2 gegen 2 mit Anspieler und drehendem Angriffsrecht',section:4,difficulty:'Hoch',duration:4,players:'5',
 ageGroups:['U9','U11','U13','U15'],material:'2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['FUNINO','2 GEGEN 2','ANSPIELER','DREHENDES ANGRIFFSRECHT','MINITORE'],page:28,
 desc:`Aufbau: Feld ca. 25 x 18 m mit Mittellinie und zwei Minitoren auf einer Grundlinie. Zwei Teams mit je 2 Spielern, ein Anspieler an der anderen Grundlinie. Bälle zwischen den Toren bereitlegen.\n\nAblauf: Nach einem Zuspiel zum Anspieler erhält das Team das Angriffsrecht auf die Minitore (Richtung Minitore mit Abseits). Erobern die Verteidiger den Ball, kontern sie zur anderen Seite und passen ebenfalls zum Anspieler.\n\nVarianten: Statt des Anspielers mit Dribbellinie spielen (passt sich geraden und ungeraden Spielerzahlen an). Ohne Abseits spielen.\n\nIdee: Flexible Form, wenn nur wenige Minitore vorhanden sind.`+SRC('S. 28'),
 diagram:{w:25,h:18,items:[...frame(25,18),...row(12.5,0,12.5,18,6,'cone-white'),goal('mini','R',25,6),goal('mini','R',25,12),an(1,9),
  ...teamB([[8,6],[8,12]]),...teamR([[13,7],[14,12]]),ball(8,9),pass(8,9,1.5,9),run(8,6,17,7)]}});

add({key:'tpd-4tw-v-4-anspieler',name:'4 plus Torwart gegen 4 plus Anspieler',section:3,difficulty:'Hoch',duration:4,players:'9 + 1 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['4 GEGEN 4','ANSPIELER','FLUGBALL','WEITRÄUMIG','STANDARDS'],page:29,
 desc:`Aufbau: Doppelter Strafraum mit einem Tor mit Torhüter an einer Seite und zwei Minitoren an der anderen. Zwei Teams mit je 4 Spielern, dazu ein Anspieler mit Bällen am Mittelkreis.\n\nAblauf: Der Anspieler eröffnet mit einem Flugball ins Feld, danach freies Spiel. Nach jedem Tor oder Ball im Aus eröffnet wieder der Anspieler. Nach einiger Zeit die Aufgaben tauschen.\n\nVariante: Nach Tor oder Aus mit einer seitlichen Standardsituation (Ecke, Einwurf, Freistoß) weiterspielen.\n\nIdee: Der Flugball bringt Weiträumigkeit in die kleine Spielform. Er kann aus verschiedenen Positionen oder als Flanke von der Seite kommen.`+SRC('S. 29'),
 diagram:{w:33,h:25,items:[...frame(33,25),goal('youth','R',33,12.5),tw(31.5,12.5),goal('mini','L',0,9),goal('mini','L',0,16),
  ...teamB([[12,7],[14,13],[10,18],[18,10]]),...teamR([[20,8],[21,15],[17,19],[25,12]]),an(16.5,26.5),ball(16.5,25.5),pass(16.5,25.5,16,12,'Flugball')]}});

// ═════════ GLEICHZAHLSPIELE MIT ANSPIELERN ═════════
const hex=(w,h,c='cone-orange',cut=5)=>[cone(cut,0,c),cone(w-cut,0,c),cone(w,h/2,c),cone(w-cut,h,c),cone(cut,h,c),cone(0,h/2,c)];
add({key:'tpd-4tw2-diagonale-anspieler',name:'4 + TW + 2 gegen 4 + TW + 2 mit diagonalen Anspielern',section:3,difficulty:'Hoch',duration:4,players:'12 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['ANSPIELER','ÜBERZAHL','SECHSECK','SPIEL ÜBER DEN DRITTEN','BOXBESETZUNG'],page:32,
 desc:`Aufbau: Sechseckfeld ca. 20 x 30 m mit zwei Toren und Torhütern, Bälle in den Toren. Zwei Teams mit je 6 Spielern (4 + 2 Anspieler). Je zwei Anspieler stehen an den Diagonalen in der gegnerischen Hälfte.\n\nAblauf: Die Anspieler spielen mit maximal 2 Kontakten. Tore können, müssen aber nicht über die Anspieler vorbereitet werden. Nach einiger Zeit die Anspieler tauschen.\n\nVarianten: Tore nach Vorbereitung über die Anspieler zählen doppelt. Direktspiel für die Anspieler. Mit Mittellinie und ab dort mit Abseits (auch für die Anspieler).\n\nCoaching: Einfache Themen rücken in den Vordergrund: Spielen-Gehen, Spiel über den Dritten, zum Tor durchlaufen, Boxbesetzung. Verteidiger müssen Ball und Gegner im Blick haben („dort verteidigen, wo es brennt“).`+SRC('S. 32'),
 diagram:{w:30,h:20,items:[...hex(30,20),goal('youth','L',0,10),goal('youth','R',30,10),tw(1.5,10),tw(28.5,10),
  ...teamB([[9,6],[10,14],[14,9],[17,13]]),an(22,1.5,'A'),an(22,18.5,'A'),...teamR([[13,5],[15,15],[18,8],[20,12]]),an(8,1.5,'A'),an(8,18.5,'A'),ball(14,9),pass(14,9,22,2),pass(22,2,26,9)]}});

add({key:'tpd-3tw2-anspieler-neben-tor',name:'3 + TW + 2 gegen 3 + TW + 2 mit Anspielern neben dem Tor',section:3,difficulty:'Hoch',duration:4,players:'10 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['ANSPIELER','SECHSECK','TIEFENPASS','ÜBERZAHL','VERTEIDIGEN'],page:33,
 desc:`Aufbau: Sechseckfeld ca. 20 x 30 m mit zwei Toren und Torhütern, Bälle in den Toren. Zwei Teams mit je 5 Spielern (3 + 2 Anspieler). Die Anspieler stehen jeweils neben dem gegnerischen Tor.\n\nAblauf: Die Anspieler spielen mit maximal 2 Kontakten. Tore können, müssen aber nicht über die Anspieler vorbereitet werden. Nach einiger Zeit die Anspieler tauschen.\n\nVarianten: Tore nach Vorbereitung über die Anspieler zählen doppelt. Den Korridor neben den Toren vergrößern. In einem Rechteck spielen. Direktspiel für die Anspieler.\n\nCoaching: Verteidiger müssen neben ihrem Gegenspieler den Tiefenpass zum Anspieler verhindern; Positionierung und Drehbewegungen unterscheiden sich von den diagonalen Anspielern. Angreifer halten die Dynamik nach dem Pass mit Anschlussaktionen aufrecht.`+SRC('S. 33'),
 diagram:{w:30,h:20,items:[...hex(30,20),goal('youth','L',0,10),goal('youth','R',30,10),tw(1.5,10),tw(28.5,10),
  ...teamB([[10,6],[12,14],[16,10]]),an(29,5,'A'),an(29,15,'A'),...teamR([[14,7],[17,13],[20,9]]),an(1,5,'A'),an(1,15,'A'),ball(12,14),pass(12,14,28.5,15)]}});

add({key:'tpd-4tw2-anspieler-flanken',name:'4 + TW + 2 gegen 4 + TW + 2 mit Anspielern zum Flanken',section:3,difficulty:'Hoch',duration:4,players:'12 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['FLANKEN','ANSPIELER','KOPFBALL','BOXBESETZUNG','ABSEITS'],page:34,
 desc:`Aufbau: Sechseckfeld ca. 20 x 40 m mit zwei Toren und Torhütern, Bälle in den Toren. Zwei Teams mit je 6 Spielern (4 + 2 Anspieler). Je zwei Anspieler stehen an den Diagonalen in der gegnerischen Hälfte, weiter außen als bei der Grundform.\n\nAblauf: Mit Abseits (auch für die Anspieler) spielen. Tore können, müssen aber nicht über die Anspieler vorbereitet werden. Die Anspieler müssen nach maximal zwei Kontakten zielgerichtet flanken. Nach einiger Zeit die Anspieler tauschen.\n\nVariante: Tore nach Vorbereitung über die Anspieler zählen doppelt.\n\nCoaching: Es entstehen flache und hohe Flanken. Auf das Timing der Einlaufwege („in den Ball laufen“, nicht zu früh vor dem Tor stehen) und die Besetzung der Box achten. Flanken zusätzlich ohne Gegnerdruck üben.`+SRC('S. 34'),
 diagram:{w:40,h:20,items:[...hex(40,20),goal('youth','L',0,10),goal('youth','R',40,10),tw(1.5,10),tw(38.5,10),
  ...teamB([[12,6],[14,14],[22,9],[27,12]]),an(30,0.5,'A'),an(30,19.5,'A'),...teamR([[16,5],[18,15],[25,8],[28,14]]),an(10,0.5,'A'),an(10,19.5,'A'),ball(30,0.5),pass(30,0.5,35,9,'Flanke')]}});

add({key:'tpd-4tw-flankengeber',name:'4 + TW gegen 4 + TW mit Flankengebern',section:3,difficulty:'Hoch',duration:4,players:'10 + 2 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['FLANKEN','FLANKENGEBER','KOPFBALL','MITTELSTÜRMER','4 GEGEN 4'],page:35,
 desc:`Aufbau: Doppelter Strafraum mit zwei Toren und Torhütern, Bälle in den Toren. Zwei Teams mit je 5 Spielern (4 + 1 Flankengeber). Je ein Flankengeber steht an der Seitenlinie in der gegnerischen Hälfte.\n\nAblauf: Der Torhüter eröffnet mit einem Abwurf zum Flankengeber, der hereingibt. Danach freies 4 gegen 4. Bei Tor oder Ball im Aus eröffnet der Torhüter des ballbesitzenden Teams.\n\nVarianten: Der Flankengeber hat den Ball bereits am Fuß und flankt nach Tor oder Aus in die unorganisierte Abwehr. Nach Tor oder Aus mit einer seitlichen Standardsituation weiterspielen. Die Flankengeber stehen neben dem eigenen Tor und eröffnen mit einem Chipball ins Zentrum.\n\nCoaching: Timing im Einlaufen, Duell behaupten, beide Füße nutzen, Flanken zum Tor oder vom Tor weg.`+SRC('S. 35'),
 diagram:{w:33,h:25,items:[...frame(33,25),goal('youth','L',0,12.5),goal('youth','R',33,12.5),tw(1.5,12.5),tw(31.5,12.5),
  ...teamB([[14,7],[16,13],[11,18],[22,12]]),an(24,0.5,'F'),...teamR([[19,8],[20,15],[24,18],[27,11]]),an(9,24.5,'F'),ball(24,0.5),pass(24,0.5,29,12,'Flanke'),pass(3,10,24,1)]}});

add({key:'tpd-funino-3v3-anspieler',name:'Funino im 3 gegen 3 mit Anspieler',section:4,difficulty:'Hoch',duration:4,players:'8',
 ageGroups:['U11','U13','U15'],material:'4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['FUNINO','3 GEGEN 3','ANSPIELER','MINITORE','ENTSCHEIDUNGEN'],page:36,
 desc:`Aufbau: Feld ca. 20 x 18 m mit zwei 5 m tiefen Abschlusszonen und je 2 Minitoren auf den Grundlinien. Zwischen den Toren je ein Balldepot. Der Trainer steht mit Bällen neben dem Feld. Zwei Teams mit je 4 Spielern (3 im Feld + 1 Anspieler), der Anspieler steht zwischen den Minitoren.\n\nAblauf: Der Anspieler spielt mit maximal 2 Kontakten oder direkt. Tore zählen nur in den Abschlusszonen. Nach Seitenaus spielt der Trainer ein, sonst holen sich die Spieler Bälle aus dem Depot. Die Anspieler wechseln nach einiger Zeit.\n\nVarianten: Tore nach Vorlage des Anspielers zählen doppelt. Ohne Abschlusszonen. Mit Abseits. Mittellinie markieren (Tore nur in der gegnerischen Hälfte).\n\nCoaching: Die Spieler lernen ohne Coaching, Situationen zu lesen: Spiel in die Tiefe nur, wenn weitere Passoptionen bestehen. Verteidiger dürfen nicht „stumpf“ in jedes Duell, weil der tiefe Pass verhindert werden muss.`+SRC('S. 36'),
 diagram:{w:20,h:18,items:[...frame(20,18),...row(5,0,5,18,5,'cone-yellow'),...row(15,0,15,18,5,'cone-yellow'),
  goal('mini','L',0,5),goal('mini','L',0,13),goal('mini','R',20,5),goal('mini','R',20,13),an(-1.5,9),an(21.5,9),
  ...teamB([[8,4],[10,10],[7,14]]),...teamR([[13,6],[12,12],[15,9]]),ball(10,10),pass(10,10,0,9),coach(10,-2)]}});

add({key:'tpd-3-plus-2-diagonal-v-3-plus-1',name:'3 + 2 diagonale Anspieler gegen 3 + TW + 1 Anspieler',section:3,difficulty:'Hoch',duration:4,players:'9 + 1 TW',
 ageGroups:['U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['HYBRIDFELD','ANSPIELER','ÜBERZAHL','ASYMMETRISCH','TORABSCHLUSS'],page:37,
 desc:`Aufbau: Sechseckfeld ca. 20 x 25 m mit einem Tor und Torhüter sowie zwei Minitoren. Ein Team mit 5 Spielern (Blau: 3 + 2 diagonale Anspieler in der gegnerischen Hälfte), ein Team mit 4 Spielern (Rot: 3 + 1 Anspieler zwischen den Minitoren). Bälle im Tor und zwischen den Minitoren.\n\nAblauf: Blau greift das Großtor an, Rot die Minitore. Die Anspieler spielen mit maximal 2 Kontakten. Tore können, müssen aber nicht über die Anspieler vorbereitet werden. Nach einiger Zeit Anspieler und Aufgaben tauschen.\n\nIdee: Hybridfelder kombinieren zwei Formate und passen sich der Spieler- und Torzahl an. So lässt sich auch mit wenig Material auf mehreren Feldern trainieren.`+SRC('S. 37'),
 diagram:{w:25,h:20,items:[...hex(25,20),goal('youth','R',25,10),tw(23.5,10),goal('mini','L',0,7),goal('mini','L',0,13),
  ...teamB([[8,6],[10,14],[14,10]]),an(18,1.5,'A'),an(18,18.5,'A'),...teamR([[12,8],[13,13],[16,9]]),pl(R,1.5,10,'A'),ball(10,14),pass(10,14,18,18),shot(18,18,23,10)]}});

add({key:'tpd-3v3-angriffsrecht-diagonal',name:'3 gegen 3 mit drehendem Angriffsrecht plus 2 diagonale Anspieler',section:3,difficulty:'Hoch',duration:4,players:'8 + 1 TW',
 ageGroups:['U13','U15','U17','U19'],material:'1× Jugendtor, Hütchen, Bälle, Leibchen',
 tags:['3 GEGEN 3','DREHENDES ANGRIFFSRECHT','ANSPIELER','HYBRIDFELD','SECHSECK'],page:37,
 desc:`Aufbau: Sechseckfeld ca. 20 x 25 m mit einem Tor und neutralem Torhüter. Zwei Teams mit je 3 Spielern, dazu 2 diagonale Anspieler. Der Trainer steht mit einem Balldepot neben dem Feld.\n\nAblauf: Nach einem Dribbling über die Grundlinie erhält das jeweilige Team das Angriffsrecht und behält es, bis sich das andere Team es erspielt oder der Ball ins Aus geht. Nach einem Ballgewinn kontern die Verteidiger über die Grundlinie und erhalten damit das Angriffsrecht.`+SRC('S. 37'),
 diagram:{w:25,h:20,items:[...hex(25,20),goal('youth','R',25,10),tw(23.5,10),...row(0,2,0,18,5,'cone-yellow'),
  ...teamB([[9,6],[11,12],[8,15]]),...teamR([[13,8],[14,14],[16,5]]),an(18,1.5,'A'),an(18,18.5,'A'),ball(11,12),coach(12,22.5),drib(8,15,1,15)]}});

// ═════════ LINIE VERTEIDIGEN / BESPIELEN ═════════
add({key:'tpd-4v4-linie-verteidigen',name:'4 gegen 4 auf Linie verteidigen',section:3,difficulty:'Hoch',duration:5,players:'8 + 1 TW',
 ageGroups:['U13','U15','U17','U19'],material:'1× Jugendtor, 3× Minitore, Hütchen, Bälle, Leibchen',
 tags:['LINIE VERTEIDIGEN','4 GEGEN 4','ABSEITS','VIERERKETTE','GRUPPENTAKTIK'],page:40,
 desc:`Aufbau: Doppelter Strafraum mit Mittellinie, auf einer Seite ein Tor mit Torhüter, auf der anderen Seite 3 Minitore. Zwei Teams mit je 4 Spielern. Der Trainer steht mit Bällen neben dem Feld.\n\nAblauf: Mit Abseits spielen. Die Verteidiger agieren auf der Mittellinie, dabei darf jeweils einer herausrücken. Gewinnen die Verteidiger den Ball, wird 20 (30) Sekunden frei und ohne Abseits im 4 gegen 4 weitergespielt.\n\nVariante: Auf je 2 Minitore spielen.\n\nCoaching: Verschieben, Herausrücken und Absichern in der Viererkette, Kommunikation. Offensiv: Tiefe bedrohen, Gegner binden, freie Räume anlaufen (mit Abseitsregel). Drei Spieler können eine Linie verteidigen, einer darf immer heraus, die anderen schließen die Mitte.`+SRC('S. 40'),
 diagram:{w:33,h:25,items:[...frame(33,25),...row(16.5,0,16.5,25,8,'cone-white'),goal('youth','R',33,12.5),tw(31.5,12.5),goal('mini','L',0,5),goal('mini','L',0,12.5),goal('mini','L',0,20),
  ...teamB([[19,5],[18.5,10],[18.5,15],[19,20]]),...teamR([[24,6],[26,11],[22,15],[27,19]]),ball(26,11),coach(16.5,27),run(24,6,28,4),pass(26,11,22,15)]}});

add({key:'tpd-4v4-linie-verteidigen-breit',name:'4 gegen 4 auf Linie verteidigen (breites Feld)',section:3,difficulty:'Hoch',duration:5,players:'8 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['LINIE VERTEIDIGEN','4 GEGEN 4','FLÜGELSPIEL','1 GEGEN 1','SECHSECK'],page:41,
 desc:`Aufbau: Sechseckfeld ca. 30 x 45 m mit Mittellinie und zwei Toren mit Torhütern. Zwei Teams mit je 4 Spielern. Der Trainer steht mit Bällen neben dem Feld.\n\nAblauf: Mit Abseits spielen. Die Verteidiger agieren auf der Mittellinie, dabei darf jeweils einer herausrücken. Nach Ballgewinn 20 (30) Sekunden frei und ohne Abseits im 4 gegen 4 weiterspielen.\n\nVarianten: Auf 1 Großtor und 2 Minitore spielen. Auf je 2 Minitore spielen.\n\nIdee: Das breitere Feld erzeugt mehr 1 gegen 1 von außen, weil die Verteidiger mehr Raum abdecken müssen. Ideal, um Flügelspieler auszubilden.`+SRC('S. 41'),
 diagram:{w:45,h:30,items:[...hex(45,30,'cone-orange',8),...row(22.5,0,22.5,30,9,'cone-white'),goal('youth','L',0,15),goal('youth','R',45,15),tw(1.5,15),tw(43.5,15),
  ...teamB([[28,5],[26,12],[26,18],[28,25]]),...teamR([[34,7],[36,14],[32,21],[38,26]]),ball(36,14),coach(22.5,32.5),drib(28,5,36,3)]}});

add({key:'tpd-3v3-tw-linie-verteidigen',name:'3 gegen 3 plus Torwart auf Linie verteidigen',section:3,difficulty:'Hoch',duration:5,players:'6 + 1 TW',
 ageGroups:['U11','U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['LINIE VERTEIDIGEN','3 GEGEN 3','HYBRIDFELD','ABSEITS','KLEINE SPIELFORM'],page:42,
 desc:`Aufbau: Feld ca. 25 x 20 m mit Mittellinie, auf einer Seite ein Tor mit Torhüter, auf der anderen zwei Minitore. Zwei Teams mit je 3 Spielern. Der Trainer steht mit Bällen neben dem Feld.\n\nAblauf: Mit Abseits spielen. Die Verteidiger agieren auf der Mittellinie, dabei darf jeweils einer herausrücken. Nach Ballgewinn 20 (30) Sekunden frei und ohne Abseits im 3 gegen 3 weiterspielen.\n\nIdee: Hybridfelder (Tor mit Torhüter plus Minitore) sind im Alltag oft besser umsetzbar als zwei klassische Felder mit vier Toren, vor allem bei großen Kadern mit einem dritten Feld.`+SRC('S. 42'),
 diagram:{w:25,h:20,items:[...frame(25,20),...row(12.5,0,12.5,20,7,'cone-white'),goal('youth','R',25,10),tw(23.5,10),goal('mini','L',0,7),goal('mini','L',0,13),
  ...teamB([[15,4],[14.5,10],[15,16]]),...teamR([[19,6],[20,11],[17,16]]),ball(20,11),coach(12.5,22),run(19,6,22,4)]}});

add({key:'tpd-5tw-v-5tw-linie',name:'5 + TW gegen 5 + TW auf Linie verteidigen',section:3,difficulty:'Hoch',duration:6,players:'10 + 2 TW',
 ageGroups:['U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['LINIE VERTEIDIGEN','5 GEGEN 5','ABSEITSLINIE','POSITIONSSPEZIFISCH','VIERERKETTE'],page:43,
 desc:`Aufbau: Feld ca. 25 x 50 m mit zwei Toren, Torhütern und einer Abseitslinie. Zwei Teams mit je 5 Spielern. Das angreifende Team spielt im 2-3-System, das verteidigende im 4-1-System. Der Trainer steht mit einem Balldepot neben dem Feld.\n\nAblauf: Mit Abseits spielen. Die Verteidiger agieren auf der Abseitslinie, zusätzlich zum Sechser darf jeweils einer herausrücken. Nach Ballgewinn 20 (30) Sekunden frei und ohne Abseits im 5 gegen 5 weiterspielen.\n\nVariante: Abseitslinie tiefer oder höher markieren und die Feldtiefe anpassen.\n\nCoaching: Offensiv werden Achter, Flügelspieler und Stürmer geschult, defensiv Viererkette plus Sechser (alle Positionen aus dem 4-3-3). Je höher die Linie, desto mehr geht es um den Raum im Rücken und um Tiefenläufe; je tiefer, desto mehr um Blocken und schnelle Abschlüsse.`+SRC('S. 43'),
 diagram:{w:50,h:25,items:[...frame(50,25),...row(30,0,30,25,7,'cone-white'),goal('youth','L',0,12.5),goal('youth','R',50,12.5),tw(1.5,12.5),tw(48.5,12.5),
  ...teamB([[32,3],[31,8],[31,17],[32,22],[26,12.5]]),...teamR([[38,6],[36,12.5],[38,19],[42,9],[42,16]]),ball(36,12.5),coach(30,27),drib(38,6,44,5)]}});

add({key:'tpd-3v3-liniendribbling-1',name:'3-gegen-3-Liniendribbling I',section:4,difficulty:'Hoch',duration:4,players:'6',
 ageGroups:['U11','U13','U15','U17'],material:'4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['LINIENDRIBBLING','3 GEGEN 3','DRIBBLING','1 GEGEN 1','MINITORE'],page:44,
 desc:`Aufbau: Feld ca. 20 x 18 m mit Mittellinie und je 2 Minitoren auf den Grundlinien. Zwischen den Toren ein Balldepot. Der Trainer steht mit Bällen neben der Mittellinie. Zwei Teams mit je 3 Spielern.\n\nAblauf: 3 gegen 3. Das Überdribbeln der Mittellinie bringt 1 Punkt (maximal einmal pro Ballbesitzphase). Tore zählen ebenfalls einfach. Bei Ball im Seitenaus spielt der Trainer ein, sonst holen sich die Spieler Bälle selbst aus dem Depot.\n\nVarianten: Eine Abschlusszone markieren, aus der Tore erzielt werden müssen. Das Überspielen der Mittellinie bringt 1 Punkt. Mit Abseits spielen.\n\nCoaching: Gruppentaktik entsteht ohne Anleitung: Die Spieler stellen sich nicht in die Tore, verteidigen die Linie, einer presst davor. Viele frontale 1-gegen-1-Situationen. Geduld haben, es sieht anfangs nicht gut aus.`+SRC('S. 44'),
 diagram:{w:20,h:18,items:[...frame(20,18),...row(10,0,10,18,6,'cone-white'),goal('mini','L',0,5),goal('mini','L',0,13),goal('mini','R',20,5),goal('mini','R',20,13),
  ...teamB([[6,4],[7,10],[5,15]]),...teamR([[13,6],[12,12],[15,9]]),ball(7,10),coach(10,-2),drib(7,10,13,9,'Linie')]}});

add({key:'tpd-3v3-liniendribbling-2',name:'3-gegen-3-Liniendribbling II (Zentrumslinie)',section:4,difficulty:'Hoch',duration:4,players:'6',
 ageGroups:['U11','U13','U15','U17'],material:'4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['LINIENDRIBBLING','3 GEGEN 3','ZENTRUM','VERTEIDIGEN','MINITORE'],page:45,
 desc:`Aufbau: Wie Liniendribbling I (Feld ca. 20 x 18 m, Mittellinie, je 2 Minitore), zusätzlich wird die Mittellinie in drei Teile geteilt, nur der mittlere Teil (Zentrumslinie) zählt. Balldepot zwischen den Toren, Trainer mit Bällen neben der Mittellinie. Zwei Teams mit je 3 Spielern.\n\nAblauf: 3 gegen 3. Das Überspielen oder Überdribbeln der Zentrumslinie (maximal einmal pro Ballbesitzphase) bringt 1 Punkt. Tore zählen ebenfalls einfach. Bei Ball im Seitenaus spielt der Trainer ein.\n\nVarianten: Abschlusszone markieren. Das Überdribbeln der Mittellinie bringt 2 Punkte. Mit Abseits spielen.\n\nIdee: Die Zentrumslinie zwingt zum Verteidigen des Zentrums und hält den Gegner außen. Das Steuerungsmittel lässt sich in anderen Spielformen einbauen.`+SRC('S. 45'),
 diagram:{w:20,h:18,items:[...frame(20,18),...row(7,9,13,9,4,'cone-yellow'),...row(10,0,10,6,3,'cone-white'),...row(10,12,10,18,3,'cone-white'),goal('mini','L',0,5),goal('mini','L',0,13),goal('mini','R',20,5),goal('mini','R',20,13),
  ...teamB([[6,4],[7,10],[5,15]]),...teamR([[13,6],[12,12],[15,9]]),ball(7,10),coach(10,-2),drib(7,10,13,9)]}});

// ═════════ ÜBER-/UNTERZAHL ═════════
add({key:'tpd-4tw-v-4tw-plus-1',name:'4 + TW gegen 4 + TW plus Neutraler',section:3,difficulty:'Hoch',duration:4,players:'9 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['ÜBERZAHL','NEUTRALER','2 KONTAKTE','ABSEITS','PASSSPIEL'],page:48,
 desc:`Aufbau: Doppelter Strafraum mit Mittellinie und zwei Toren mit Torhütern, Bälle in den Toren. Zwei Teams mit je 4 Spielern, dazu ein Neutraler.\n\nAblauf: Der Neutrale spielt mit dem ballbesitzenden Team zusammen und darf Tore erzielen. In der eigenen Hälfte maximal 2 Kontakte, in der gegnerischen Hälfte frei. Mit Abseits spielen.\n\nVariante: Das Feld auf 30 m Breite verengen.\n\nCoaching: Der erste Kontakt nach vorn und das Auslösen von Dynamik durch Passspiel stehen im Vordergrund; der Torhüter spielt als Überzahlspieler mit. Verteidiger müssen in Unterzahl den jeweils gefährlicheren Gegner decken. Innenverteidiger spielen eher hinten, Stürmer vorn (Positionsspezifik).`+SRC('S. 48'),
 diagram:{w:33,h:25,items:[...frame(33,25),...row(16.5,0,16.5,25,8,'cone-white'),goal('youth','L',0,12.5),goal('youth','R',33,12.5),tw(1.5,12.5),tw(31.5,12.5),
  ...teamB([[8,7],[10,14],[14,18],[20,9]]),...teamR([[22,6],[25,13],[18,16],[28,10]]),an(17,12.5,'N'),ball(10,14),pass(10,14,17,12.5),run(20,9,26,8)]}});

add({key:'tpd-4tw-v-4-plus-1-direkt',name:'4 + TW gegen 4 plus Neutraler – Tore nur direkt',section:3,difficulty:'Hoch',duration:4,players:'9 + 1 TW',
 ageGroups:['U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['DIREKTABSCHLUSS','ÜBERZAHL','NEUTRALER','TORABSCHLUSS','LETZTER PASS'],page:49,
 desc:`Aufbau: Feld ca. 20 x 25 m mit einem Tor mit Torhüter und zwei Minitoren, Bälle in den Toren. Zwei Teams mit je 4 Spielern, dazu ein Neutraler.\n\nAblauf: Der Neutrale spielt mit dem ballbesitzenden Team zusammen und darf Tore erzielen. Tore zählen nur nach direktem Abschluss. Nach einiger Zeit die Seiten wechseln.\n\nVarianten: Mit Abseits spielen. Tore zählen nur nach einer direkt gespielten Vorlage und direktem Abschluss.\n\nCoaching: Der Präzisionsdruck steigt: Positionierung, Abschluss und letzter Pass müssen stimmen. Auf Topniveau fallen die meisten Treffer nach einem Direktabschluss.`+SRC('S. 49'),
 diagram:{w:25,h:20,items:[...frame(25,20),goal('youth','R',25,10),tw(23.5,10),goal('mini','L',0,7),goal('mini','L',0,13),
  ...teamB([[8,5],[10,10],[8,15],[14,12]]),...teamR([[13,6],[15,9],[12,16],[19,14]]),an(16,10,'N'),ball(10,10),pass(10,10,16,10),shot(16,10,24,10,'direkt')]}});

add({key:'tpd-4v3-fliegender-torhueter',name:'4 gegen 3 mit „fliegendem“ Torhüter',section:3,difficulty:'Hoch',duration:3,players:'7 + 1 TW',
 ageGroups:['U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['ÜBERZAHL','UNTERZAHL','UMSCHALTEN','KONTER','TORHÜTER'],page:50,
 desc:`Aufbau: Feld ca. 20 x 18 m mit einer 5 m tiefen Schusszone vor den Minitoren, an der anderen Seite ein Tor mit Torhüter. Ein Team mit 4 Spielern (Überzahl, Blau), eines mit 3 Spielern (Unterzahl, Rot). Der Trainer steht mit einem Balldepot neben dem Feld.\n\nAblauf: 4 gegen 3 auf die Minitore, Tore zählen nur aus der Schusszone. Erobert das Unterzahlteam den Ball, kontert es auf das Großtor. Ein Spieler des Überzahlteams läuft dann schnellstmöglich als Torhüter ins Tor („der Letzte hält“). Bei Tor oder Aus startet der Trainer die nächste Aktion.\n\nHinweis: So wechseln, dass jeder mal in Über- und Unterzahl spielt.`+SRC('S. 50'),
 diagram:{w:20,h:18,items:[...frame(20,18),...row(5,0,5,18,5,'cone-yellow'),goal('mini','L',0,6),goal('mini','L',0,12),goal('youth','R',20,9),
  ...teamB([[8,4],[9,9],[8,14],[12,9]]),...teamR([[6,7],[7,11],[11,5]]),ball(9,9),coach(10,-2),shot(8,9,2,9),run(13,10,19,9,'läuft ins Tor')]}});

add({key:'tpd-funino-3v3-plus-1-direkt',name:'Funino im 3 gegen 3 plus 1 – Tore nur direkt',section:4,difficulty:'Hoch',duration:4,players:'7',
 ageGroups:['U11','U13','U15','U17'],material:'4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['FUNINO','SHOTCLOCK','NEUTRALER','DIREKTABSCHLUSS','3 GEGEN 3'],page:51,
 desc:`Aufbau: Feld ca. 20 x 20 m mit je 2 Minitoren auf den Grundlinien, Balldepots zwischen den Toren. Der Trainer steht mit Bällen neben der Mittellinie. Zwei Teams mit je 3 Spielern, dazu ein Neutraler (Stürmer).\n\nAblauf: Der Neutrale spielt immer mit dem ballbesitzenden Team. Angriffe müssen innerhalb von 10 Sekunden abgeschlossen werden (Shotclock). Tore zählen nur nach direktem Abschluss.\n\nVarianten: Abschlusszone markieren. Tore nur nach direkt gespieltem Assist und direktem Abschluss. Mit Abseits spielen. Je ein Tor mit Torhüter aufstellen und eine Mittellinie markieren (3 + TW gegen 3 + TW): Bei jedem Torerfolg müssen alle Spieler die Mittellinie überquert haben.\n\nIdee: Die Shotclock verhindert Ballgeschiebe durch den Überzahlspieler und bringt Intensität und Entscheidungsdruck.`+SRC('S. 51'),
 diagram:{w:20,h:20,items:[...frame(20,20),goal('mini','L',0,6),goal('mini','L',0,14),goal('mini','R',20,6),goal('mini','R',20,14),
  ...teamB([[6,5],[8,11],[6,16]]),...teamR([[13,7],[12,13],[15,10]]),an(10,10,'N'),ball(8,11),coach(10,-2),pass(8,11,10,10),shot(10,10,19,6,'direkt')]}});

// ═════════ TRAININGSEINHEITEN ═════════
// Bambini
add({key:'tpd-weisser-hai',name:'Fangspiel „Weißer Hai“',section:1,difficulty:'Leicht',duration:10,players:'12',
 ageGroups:['U7'],material:'Hütchen, Bälle (optional)',
 tags:['FANGSPIEL','AKTIVIERUNG','BAMBINI','DRIBBLING','SPIELERISCH'],page:54,
 desc:`Aufbau: Zwei Felder (ca. 20 x 16 m) nebeneinander mit einem Streifen „tiefes Meer“ dazwischen. 2 Kinder sind „weiße Haie“ (Fänger) im tiefen Meer, alle anderen sind Fische und starten im „flachen Meer“ (Feld 1).\n\nAblauf: Die Fische versuchen, durch das tiefe Meer an den Haien vorbei ins andere Feld zu kommen. Wer gefangen wird, wird ebenfalls Hai. Sind die Haie in Überzahl, beginnt das Spiel mit 2 neuen Fängern.\n\nVarianten: Jedes Kind hat einen Ball und dribbelt an den Haien vorbei. Die Fische legen ihre „Eier“ (Bälle) am Feldende ab.\n\nIdee: Viele Aktionen bei wenig Standzeit; Bambini denken noch sehr in der Ich-Perspektive (Ich, Ball, Tor).`+SRC('S. 54'),
 diagram:{w:40,h:16,items:[...corners(16,16),...corners(40,16).slice(1,2),...row(24,0,40,0,3,'cone-orange'),...row(24,16,40,16,3,'cone-orange'),...row(16,0,24,0,2,'cone-blue'),...row(16,16,24,16,2,'cone-blue'),
  pl(W_,20,5,'H'),pl(W_,20,11,'H'),...Array.from({length:6},(_,i)=>pl(B,3+(i%3)*4,3+Math.floor(i/3)*8,'')),run(5,4,34,5),run(9,12,34,12)]}});

add({key:'tpd-1v1-turnier-bambini',name:'1-gegen-1-Turnier auf drei Feldern',section:3,difficulty:'Hoch',duration:20,players:'12',
 ageGroups:['U7'],material:'4× Minitore, 8× Hütchen, 8× Stangen, Bälle, Leibchen',
 tags:['1 GEGEN 1','TURNIER','BAMBINI','DRIBBLING','VERSCHIEDENE TORE'],page:54,
 desc:`Aufbau: Drei Felder (ca. 20 x 16 m, jeweils in zwei „Spuren“ geteilt): Feld 1 mit 4 Minitoren, Feld 2 mit 4 Dribbeltoren (Hütchen), Feld 3 mit 4 Stangentoren. „Ballinseln“ an allen Feldern für schnelle Fortsetzung.\n\nAblauf: Zwei Teams mit je 6 Kindern. 1-gegen-1-Turnier auf allen Feldern. Feld 1: Torerzielung per Schuss. Feld 2: nur per Dribbling durch das Hütchentor. Feld 3: per Pass oder Dribbling durch das Stangentor. Nach zwei Durchgängen à 2–3 Minuten Trink- und Wechselpause. Den Feldwechsel spielerisch einbauen („durch die Wellen tauchend zur nächsten Insel“, z. B. Krebsgang, Hüpfen). 6 Durchgänge, bis jedes Kind in jedem Feld gegen ein anderes Kind gespielt hat.\n\nHinweis: Nach Entwicklungsstand ähnlich starke Kinder gegeneinander spielen lassen.`+SRC('S. 54'),
 diagram:{w:40,h:30,items:[...frame(12,8).map(o=>({...o,x:o.x,y:o.y})),...frame(12,8).map(o=>({...o,x:o.x+14,y:o.y})),...frame(12,8).map(o=>({...o,x:o.x+28,y:o.y})),
  goal('mini','L',0,2),goal('mini','L',0,6),goal('mini','R',12,2),goal('mini','R',12,6),
  ...[14,26].flatMap(x=>[cone(x,3),cone(x,5)]),...[28,40].flatMap(x=>[cone(x-0,3,'cone-blue'),cone(x-0,5,'cone-blue')]).map(o=>({...o,x:o.x-0})),
  pl(B,3,2,1),pl(R,8,2,1),pl(B,17,6,2),pl(R,22,6,2),pl(B,31,2,3),pl(R,36,2,3),ball(5,2.5),drib(3,2,9,2)]}});

add({key:'tpd-ballraub-bambini',name:'Ballraub („Piratenschätze“)',section:1,difficulty:'Mittel',duration:10,players:'12',
 ageGroups:['U7','U9'],material:'Hütchen, 16 Bälle (oder Leibchen/Hütchen)',
 tags:['BALLRAUB','DRIBBLING','BAMBINI','WETTKAMPF','SPIELERISCH'],page:55,
 desc:`Aufbau: Ein Feld (ca. 20 x 16 m). Zwei Teams mit je 6 Kindern stehen an den gegenüberliegenden Seitenlinien („Piratenschiffe“). Hinter jeder Seitenlinie liegen 8 Bälle (oder Leibchen/Hütchen) als „Piratenschätze“.\n\nAblauf: Auf Kommando laufen die Kinder durch das „Wasser“ zum gegnerischen Schiff, holen dort einen Schatz und dribbeln ihn zurück zum eigenen Schiff. Welches Team hat nach einer Minute mehr Bälle auf seiner Seite?\n\nIdee: Zwischenblock mit vielen Ballkontakten und Spaß am Wettkampf.`+SRC('S. 55'),
 diagram:{w:20,h:16,items:[...frame(20,16),...[2,4,6,8,10,12,14].map(y=>ball(-1.5,y+1)),...[2,4,6,8,10,12,14].map(y=>ball(21.5,y)),
  ...teamB([[1,3],[1,6],[1,9],[1,12],[1,14]],1),...teamR([[19,3],[19,6],[19,9],[19,12],[19,14]],1),drib(1,6,19,6),drib(19,9,1,9)]}});

add({key:'tpd-2v2-turnier-bambini',name:'2-gegen-2-Turnier auf drei Feldern',section:3,difficulty:'Hoch',duration:20,players:'12',
 ageGroups:['U7','U9'],material:'4× Minitore, Hütchen, Stangen, Bälle, Leibchen',
 tags:['2 GEGEN 2','TURNIER','BAMBINI','VERSCHIEDENE TORE','KLEINE SPIELFORM'],page:55,
 desc:`Aufbau: Wie beim 1-gegen-1-Turnier drei Felder: Feld 1 mit Minitoren (Schuss erlaubt), Feld 2 mit Hütchentoren (Tor nur per Dribbling), Feld 3 mit Stangentor (per Schuss oder Dribbling).\n\nAblauf: Zwei 6er-Teams, jeweils in drei 2er-Teams geteilt. Die Paare spielen 2 gegen 2 gegeneinander. Nach je 5 Minuten Trink- und Wechselpause (Blau wechselt gegen den Uhrzeigersinn mit Rot). 3 Durchgänge, bis jedes Team auf jedem Feld gegen ein anderes Team gespielt hat.\n\nHinweise: Die Erkenntnisse aus dem 1-gegen-1-Turnier zur Einteilung gleich starker Teams nutzen. Verschiedene Bälle verwenden. Pro 4 Kinder ein Spielfeldbegleiter (z. B. Eltern).`+SRC('S. 55'),
 diagram:{w:40,h:10,items:[...frame(12,10),...frame(12,10).map(o=>({...o,x:o.x+14})),...frame(12,10).map(o=>({...o,x:o.x+28})),
  goal('mini','L',0,3),goal('mini','L',0,7),goal('mini','R',12,3),goal('mini','R',12,7),
  ...[14,26].flatMap(x=>[cone(x,4),cone(x,6)]),pole(28,4),pole(28,6),pole(40,4),pole(40,6),
  pl(B,3,3,1),pl(B,3,7,2),pl(R,9,3,1),pl(R,9,7,2),pl(B,17,3,1),pl(B,17,7,2),pl(R,22,3,1),pl(R,22,7,2),ball(5,5)]}});

// F-/E-Junioren
add({key:'tpd-schatzjaeger',name:'Schatzjäger (Fangspiel mit Ball)',section:1,difficulty:'Mittel',duration:15,players:'18',
 ageGroups:['U9','U11'],material:'Hütchen, 18 Bälle (3 davon Nicht-Fußbälle)',
 tags:['FANGSPIEL','AKTIVIERUNG','DRIBBLING','ABSCHIRMEN','SPIELERISCH'],page:56,
 desc:`Aufbau: Ein Feld ca. 25 x 20 m. 15 Kinder haben einen Fußball am Fuß, 3 sind „Schatzjäger“ und halten einen andersartigen Ball (kein Fußball) in der Hand.\n\nAblauf: Die Schatzjäger versuchen, mit ihren Bällen die Bälle der anderen Kinder (die „Schätze“) abzuwerfen. Die anderen dribbeln umher und schirmen ihren Schatz ab. Trifft ein Schatzjäger einen Ball, wird das betroffene Kind ebenfalls Schatzjäger. Die letzten 3 Kinder mit Schatz haben gewonnen. So lange spielen, bis alle einmal Schatzjäger waren.\n\nIdee: Viele Ballkontakte, kaum Standzeiten, gute Aktivierung zum Einstieg.`+SRC('S. 56'),
 diagram:{w:25,h:20,items:[...frame(25,20),...[[4,4],[8,8],[12,5],[16,10],[20,6],[6,14],[11,15],[17,16],[21,13]].map(([x,y],i)=>pl(B,x,y,'')),...[[5,10],[14,12],[19,3]].map(([x,y])=>pl(R,x,y,'J')),...[[4.5,4.5],[8.5,8.5],[12.5,5.5],[16.5,10.5],[20.5,6.5],[6.5,14.5]].map(([x,y])=>ball(x,y)),drib(8,8,11,11),run(5,10,8,8)]}});

add({key:'tpd-3v3-variationen-ef',name:'3-gegen-3-Variationen auf zwei Feldern',section:3,difficulty:'Hoch',duration:12,players:'18 + 2 TW',
 ageGroups:['U9','U11'],material:'2× Jugendtore, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['3 GEGEN 3','DREHENDES ANGRIFFSRECHT','MEHRERE FELDER','KINDERFUSSBALL','WECHSELMODUS'],page:56,
 desc:`Aufbau: Feld 1 (Hybridfeld ca. 25 x 20 m): ein Jugendtor mit Torwart und 2 Minitore, Balldepot zwischen den Minitoren. Feld 3 (ca. 25 x 20 m): zwei Jugendtore mit Torhütern. Je Feld 3er-Teams (Feld 1: zwei Teams, Feld 3: drei Teams, eines wartet außen).\n\nFeld 1: Die Ballbesitzer spielen zunächst auf die Minitore. Nach einem Tor auf die Minitore darf das Team auf das Tor mit Torwart angreifen (drehendes Angriffsrecht).\n\nFeld 3: 3 gegen 3 auf die Tore mit Torhütern. Kassiert ein Team einen Gegentreffer, verlässt es sofort das Feld, das wartende Team startet an dem Tor, an dem der letzte Treffer fiel. Der Torwart, der das Gegentor bekam, spielt den nächsten Ball ein.\n\nIdee: Kinder in viele persönliche Duelle verwickeln. Insgesamt ca. 30 Minuten als erster Spielblock, die Teams wechseln zwischen den Feldern.`+SRC('S. 56'),
 diagram:{w:60,h:20,items:[...frame(25,20),...frame(25,20).map(o=>({...o,x:o.x+33})),goal('youth','R',25,10),tw(23.5,10),goal('mini','L',0,7),goal('mini','L',0,13),
  goal('youth','L',33,10),goal('youth','R',58,10),tw(34.5,10),tw(56.5,10),
  ...teamB([[8,6],[10,12],[7,15]]),...teamR([[12,8],[13,13],[14,5]]),...teamB([[40,6],[42,12],[39,15]]),...teamR([[46,8],[48,13],[47,5]]),...teamB([[44,-2],[46,-2],[48,-2]],4).map(o=>({...o,color:W_})),ball(10,12),drib(10,12,15,10)]}});

add({key:'tpd-2v2-1v1-zwischenblock',name:'2 gegen 2 und 1 gegen 1 (Zwischenblock)',section:2,difficulty:'Hoch',duration:15,players:'18',
 ageGroups:['U9','U11'],material:'4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['1 GEGEN 1','2 GEGEN 2','FINTE','SHOTCLOCK','ZWISCHENBLOCK'],page:57,
 desc:`Aufbau: Zwei Felder (ca. 25 x 20 m), Feld 2 mit Mittellinie und Minitoren (4 Spieler), Feld 3 mit Tor (14 Spieler im Wechsel).\n\nAblauf Feld 2 (1 gegen 1): Der erste Spieler dribbelt ins Feld, führt eine Finte aus und schließt vor der Mittellinie in eines der Minitore ab. Danach macht er eine Rolle vorwärts (oder setzt sich kurz auf den Boden und steht wieder auf), bevor er Verteidiger gegen den nächsten Spieler wird. Dieser startet gleichzeitig mit dem Abschluss seines Vorgängers. Tore zählen nur nach Überdribbeln der Mittellinie. Gewinnt der Verteidiger den Ball, kontert er auf die gegenüberstehenden Minitore.\n\nAblauf 2 gegen 2 mit Shotclock: Der Trainer passt zum Angreiferpaar, das sofort mit Ball startet und innerhalb von 10 Sekunden abschließen soll (nicht jede Sekunde laut zählen). Erobern die Verteidiger den Ball, kontern sie auf das Tor gegenüber. Höchstens ein Umschaltmoment.`+SRC('S. 57'),
 diagram:{w:25,h:20,items:[...frame(25,20),...row(12.5,0,12.5,20,6,'cone-white'),goal('mini','L',0,7),goal('mini','L',0,13),goal('mini','R',25,7),goal('mini','R',25,13),
  pl(B,5,10,1),pl(R,10,10,1),pl(B,3,4,2),pl(R,22,15,2),coach(12.5,22),drib(5,10,11,8),shot(11,8,24,7)]}});

add({key:'tpd-3v3-turnier-ef',name:'3-gegen-3-Turnier mit Sonderregeln',section:4,difficulty:'Hoch',duration:30,players:'18 + 2 TW',
 ageGroups:['U9','U11'],material:'2× Jugendtore, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['3 GEGEN 3','TURNIER','RÜCKPASSREGEL','DOPPELTE TORE','KINDERFUSSBALL'],page:57,
 desc:`Aufbau: 6 Mannschaften mit je 3 Spielern gleichmäßig auf drei Felder (jeweils mit Mittellinie) verteilen.\n\nAblauf: Auf allen Feldern zählen Tore nur in der gegnerischen Hälfte.\nFeld 1: 3 gegen 3 mit Rückpassregel. Hat sich ein Team in die gegnerische Hälfte kombiniert, darf nicht mehr in die eigene Hälfte zurückgespielt werden.\nFeld 2: Sind bei der Torerzielung alle Spieler des angreifenden Teams in der gegnerischen Hälfte, zählt der Treffer doppelt.\nFeld 3: 3 gegen 3 mit kurzfristiger Unterzahl. Bälle liegen auf Hütchen um das Feld. Wer den Ball ins Aus spielt, holt ihn schnellstmöglich zurück und legt ihn auf das freie Hütchen (sein Team ist solange in Unterzahl).\n\nIdee: Wettbewerb mit eigenem Zählen der Tore, hohe Nettospielzeit und viele Duelle.`+SRC('S. 57'),
 diagram:{w:60,h:16,items:[...frame(18,16),...frame(18,16).map(o=>({...o,x:o.x+21})),...frame(18,16).map(o=>({...o,x:o.x+42})),
  ...row(9,0,9,16,5,'cone-white'),...row(30,0,30,16,5,'cone-white'),...row(51,0,51,16,5,'cone-white'),
  goal('youth','L',0,8),goal('youth','R',18,8),goal('mini','L',21,5),goal('mini','L',21,11),goal('mini','R',39,5),goal('mini','R',39,11),goal('youth','L',42,8),goal('youth','R',60,8),
  ...teamB([[4,4],[6,10],[3,13]]),...teamR([[13,6],[12,12],[14,4]]),...teamB([[25,4],[27,10],[24,13]]),...teamR([[34,6],[33,12],[35,4]]),...teamB([[46,4],[48,10],[45,13]]),...teamR([[55,6],[54,12],[56,4]])]}});

// D- bis A-Junioren
add({key:'tpd-ballgeschicklichkeit',name:'Ballgeschicklichkeit mit Lauf-ABC',section:1,difficulty:'Mittel',duration:15,players:'20',
 ageGroups:['U13','U15','U17','U19'],material:'Hütchen, je Team 2 Bälle',
 tags:['BALLGESCHICKLICHKEIT','LAUF-ABC','AKTIVIERUNG','PASSEN','STABILISATION'],page:58,
 desc:`Aufbau: Ein Hybridfeld. Vier Teams mit je 5 Spielern, jedes Team hat 2 Bälle.\n\nAblauf: Ein Ball wird im Team zugepasst, der andere zugeworfen. Nach seinem Zuspiel umläuft der Passgeber eines der äußeren Hütchen und baut dabei Übungen aus dem Lauf-ABC ein (Anfersen, Kniehebelauf, Sidesteps, Kreuzschritt …). Wird ein Ball aus dem Feld gespielt, machen alle eine vorgegebene Stabilisationsübung.\n\nVarianten: Kontaktbeschränkungen vorgeben. Alle Bälle liegen am Boden, auf Kommando wird ein Team zu „Balljägern“ und versucht, so schnell wie möglich alle gegnerischen Bälle ins Tor zu passen; wer beide Bälle verloren hat, unterstützt die Jäger.`+SRC('S. 58'),
 diagram:{w:30,h:20,items:[...frame(30,20),...[[6,6],[24,6],[6,14],[24,14]].flatMap(([x,y])=>[cone(x-3,y-3,'cone-yellow'),cone(x+3,y+3,'cone-yellow')]),
  ...teamB([[5,5],[7,7],[4,8],[8,4],[6,9]]),...teamR([[23,5],[25,7],[22,8],[26,4],[24,9]]),...teamB([[5,13],[7,15],[4,16],[8,12],[6,17]]).map(o=>({...o,color:O})),...teamR([[23,13],[25,15],[22,16],[26,12],[24,17]]).map(o=>({...o,color:B})),pass(5,5,7,7),run(7,7,10,3)]}});

add({key:'tpd-sechseckspiel',name:'Sechseckspiel mit Drehrecht (zwei Felder)',section:3,difficulty:'Hoch',duration:12,players:'16 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, 2× Minitore, Hütchen, Bälle, Leibchen',
 tags:['SECHSECK','DREHENDES ANGRIFFSRECHT','ANSPIELER','FLANKEN','MEHRERE FELDER'],page:58,
 desc:`Aufbau: Zwei Hybridfelder, je ca. 33 m tief (doppelter Strafraum) und 25 m breit, je mit einem Jugendtor und 2 Minitoren, Bälle zwischen den Minitoren.\n\nFeld 1: Die Eckhütchen so einrücken, dass ein Sechseck entsteht. 4 gegen 4 im Feld plus je 2 diagonal-tiefe Anspieler (2 Kontakte). Tore zählen einfach, nach einer Hereingabe von außen doppelt.\n\nFeld 2: 3 + Torwart gegen 3 mit drehendem Angriffsrecht. Die Angreifer starten vom Balldepot zwischen den Minitoren und versuchen, aufs Tor mit Torwart abzuschließen. Erobern die Verteidiger den Ball, kontern sie auf die Minitore und drehen bei Erfolg das Angriffsrecht.\n\nOrganisation: Nach je 6 Minuten Felderwechsel (3 Spieler pro Team wechseln), 4 Durchgänge, damit alle auf beiden Feldern gespielt haben. Spielblock ca. 30 Minuten.`+SRC('S. 58'),
 diagram:{w:60,h:25,items:[...hex(30,25,'cone-orange',6),...hex(30,25,'cone-orange',6).map(o=>({...o,x:o.x+34})),goal('youth','L',0,12.5),goal('youth','R',30,12.5),tw(1.5,12.5),tw(28.5,12.5),goal('youth','R',64,12.5),tw(62.5,12.5),goal('mini','L',34,9),goal('mini','L',34,16),
  ...teamB([[8,6],[10,18],[14,10],[18,15]]),an(22,2,'A'),an(22,23,'A'),...teamR([[12,7],[14,16],[19,9],[22,13]]),an(8,2,'A'),an(8,23,'A'),
  ...teamB([[43,8],[46,14],[42,18]]),...teamR([[50,9],[52,15],[55,7]]),ball(46,14),pass(10,18,22,23)]}});

add({key:'tpd-3-farben-spiel',name:'3-Farben-Spiel / 2 gegen 2',section:2,difficulty:'Hoch',duration:12,players:'12 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'1× Jugendtor, 2× Minitore, Hütchen, Bälle, Leibchen in 3 Farben',
 tags:['BALLBESITZ','2 GEGEN 2','3 FARBEN','ZWISCHENBLOCK','UMSCHALTEN'],page:59,
 desc:`Feld 1 (Ballhalten mit Abschluss): Das Tor mit Torwart besetzen, drei 2er-Teams bilden. In der Mitte ein 10 x 10 m großes Innenfeld. Zwei Teams (hier Gelb und Blau) spielen gegen das dritte (Rot) auf Ballhalten. Erobern die Verteidiger den Ball, übernimmt das Team, das den Ball verloren hat, die Verteidigerrolle. Nach 8 erfolgreichen Pässen ist das Jugendtor für Abschlüsse frei.\n\nFeld 2 (2 gegen 2 mit Zuspiel): Das Tor mit Torwart besetzen, Paare gleichmäßig an Pfosten bzw. Minitoren verteilen. Zwischen den Minitoren eine Dribbellinie markieren. Der Trainer spielt in Richtung der Angreifer zwischen den Minitoren zu. Die Verteidiger reagieren schnellstmöglich und kontern nach Ballgewinn auf die Minitore oder die Dribbellinie. Höchstens ein Umschaltmoment, nach jeder Aktion Rollentausch.\n\nNach 6 Minuten wechseln alle ins andere Feld, 2 Durchgänge (ca. 15 Minuten Zwischenblock).`+SRC('S. 59'),
 diagram:{w:54,h:25,items:[...frame(24,25),...row(7,7.5,17,7.5,3,'cone-yellow'),...row(7,17.5,17,17.5,3,'cone-yellow'),goal('youth','R',24,12.5),tw(22.5,12.5),
  pl(Y,9,9,'G'),pl(Y,11,15,'G'),pl(B,15,10,'B'),pl(B,16,15,'B'),pl(R,12,12,'R'),pl(R,13,13,'R'),
  ...frame(24,25).map(o=>({...o,x:o.x+30})),goal('youth','R',54,12.5),tw(52.5,12.5),goal('mini','L',30,9),goal('mini','L',30,16),
  pl(B,33,8,1),pl(B,33,17,2),pl(R,40,12,1),pl(R,42,14,2),coach(35,27)]}});

add({key:'tpd-4v4-linie-anspieler-einheit',name:'4 + TW gegen 4 auf Linie verteidigen mit Anspieler',section:3,difficulty:'Hoch',duration:12,players:'8 + 1 Anspieler + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, 4× Minitore, Hütchen, Bälle, Leibchen',
 tags:['LINIE VERTEIDIGEN','4 GEGEN 4','ANSPIELER','VIERERKETTE','ABSEITS'],page:59,
 desc:`Aufbau: Beide Felder nutzen und jeweils die Mittellinie markieren. Tore mit Torhütern besetzen, pro Feld zwei 4er-Teams und ein Anspieler.\n\nAblauf: 4 + Torwart gegen 4 „auf Linie verteidigen“. Die Teams organisieren sich in Viererketten an der Mittellinie (Mittellinie = Abseitslinie). Der Anspieler steht am Balldepot zwischen den Minitoren und startet den Durchgang mit einem Pass zu den Angreifern. Blau greift das Tor mit Torwart an, Rot kontert auf die Minitore. Für die Viererkette gilt: Nur ein Verteidiger darf die Linie verlassen. Nach Tor, pariertem Schuss oder Ausball läuft eine Minute freies Spiel im 4 gegen 4. Nach jedem Durchgang wechselt der Anspieler ins Feld. Das Angriffsrecht nach mehreren Durchgängen wechseln. (Spielblock ca. 30 Minuten)`+SRC('S. 59'),
 diagram:{w:33,h:25,items:[...frame(33,25),...row(16.5,0,16.5,25,8,'cone-white'),goal('youth','R',33,12.5),tw(31.5,12.5),goal('mini','L',0,9),goal('mini','L',0,16),an(-1.5,12.5),
  ...teamB([[19,5],[18.5,10],[18.5,15],[19,20]]),...teamR([[24,6],[26,11],[22,15],[27,19]]),ball(-0.5,12.5),pass(-0.5,12.5,10,12,'Start')]}});

add({key:'tpd-fintieren-abkappen',name:'Fintieren und Abkappen im Dreieck',section:0,difficulty:'Mittel',duration:12,players:'14',
 ageGroups:['U11','U13','U15','U17','U19'],material:'Hütchen, 14 Bälle',
 tags:['FINTIEREN','ABKAPPEN','BALLBEHERRSCHUNG','DRIBBLING','ENGE RÄUME'],page:60,
 desc:`Aufbau: Sieben Dreiecke (ca. 15 x 4 m) mit den Hütchen A, B, C markieren, an Hütchen A stehen je 2 Spieler mit Ball.\n\nAblauf: Ein Spieler „zieht“ an Hütchen A im Stand den Ball abwechselnd mit rechter Innenseite, rechter Sohle, linker Innenseite und linker Sohle hin und her. Der andere dribbelt von A nach B, führt eine Finte aus und dribbelt weiter nach C. Dort kappt er den Ball ab und dribbelt zurück zu B, fintiert wieder und dribbelt zu A. Aufgabenwechsel nach 45 Sekunden.\n\nVariante: Der Spieler bei A nutzt statt der Innenseite den Außenrist.\n\nCoaching: Den Dribbelfuß abwechseln. Nach der Finte einen Tempowechsel einbauen. Finte und Abkappbewegung selbst variieren lassen, das fördert Kreativität. Der zweite Spieler wartet nicht, sondern trainiert die Ballbehandlung.`+SRC('S. 60'),
 diagram:{w:30,h:14,items:[cone(0,7,'cone-red'),cone(15,3,'cone-yellow'),cone(15,11,'cone-yellow'),cone(0,7.2,'cone-red'),pl(B,-1,6,1),pl(B,-1,8,2),ball(0.5,6),drib(1,6,14,3),drib(15,3,15,11),drib(15,11,2,7),
  cone(15,7,'cone-yellow'),...[0,1,2].map(i=>cone(18+i*4,7,'cone-white'))].slice(0,10)}});

add({key:'tpd-3v3-wechselndes-angriffsrecht-einheit',name:'3 gegen 3 mit wechselndem Angriffsrecht (zwei Felder)',section:3,difficulty:'Hoch',duration:12,players:'12 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['3 GEGEN 3','DREHENDES ANGRIFFSRECHT','ANSPIELER','FINTE','MEHRERE FELDER'],page:60,
 desc:`Aufbau: Zwei Felder (ca. 25 x 20 m) mit je einem Tor mit Torhüter. 3 gegen 3 mit neutralem Anspieler.\n\nAblauf: Nach einem Pass zum Anspieler darf auf das Tor angegriffen werden. Geht der Ball ins Aus oder fällt ein Tor, eröffnet der Torhüter. Nach Ballgewinn kontern die Verteidiger zum Anspieler und erhalten damit ihrerseits das Recht, aufs Tor anzugreifen.\n\nVarianten: Statt des Anspielers eine Dribbellinie markieren. Nach einem Treffer bleibt das angreifende Team in Ballbesitz, muss für das Angriffsrecht aber wieder beim Anspieler beginnen. Treffer nach vorheriger Finte zählen doppelt. Mit Abseits spielen.\n\nIdee: Die meisten Teams haben nur einen oder zwei Torhüter. Durch das wechselnde Angriffsrecht spielt jeder auf ein Tor, die Intensität bleibt hoch.`+SRC('S. 60'),
 diagram:{w:25,h:20,items:[...frame(25,20),goal('youth','R',25,10),tw(23.5,10),an(1,10),...row(11,0,11,20,6,'cone-white'),
  ...teamB([[6,5],[8,11],[6,16]]),...teamR([[13,7],[14,13],[16,4]]),ball(8,11),pass(8,11,1.5,10),run(6,5,16,6)]}});

add({key:'tpd-flankenwettbewerb',name:'Flankenwettbewerb',section:2,difficulty:'Mittel',duration:10,players:'12 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['FLANKEN','TORABSCHLUSS','WETTKAMPF','DIREKTABSCHLUSS','ZWISCHENBLOCK'],page:61,
 desc:`Aufbau: Feld ca. 25 x 20 m, 4 Teams mit je 3 Spielern auf den Positionen A bis C.\n\nAblauf: A hat jeweils den Ball und passt zu B, der zur Grundlinie mitnimmt. B flankt zu den einlaufenden A und C. Tore müssen direkt erzielt werden. Alle rotieren eine Position weiter und wechseln nach jeder Aktion das Tor. Als Wettbewerb organisieren, die Teams zählen die Tore selbst.\n\nVarianten: Nach der Flanke sind 2 Kontakte erlaubt. Kopfballtore zählen doppelt.\n\nCoaching: Der Ball darf nicht ruhen. Die Flanke so scharf wie möglich spielen. Direkte Tore erhöhen die Anforderung an den Flankengeber und sind spielnäher.`+SRC('S. 61'),
 diagram:{w:25,h:20,items:[...frame(25,20),goal('youth','L',0,10),goal('youth','R',25,10),tw(1.5,10),tw(23.5,10),
  pl(B,16,10,'A'),pl(B,10,16,'B'),pl(B,19,7,'C'),pl(R,6,3,'A'),pl(R,10,3,'B'),pl(R,4,12,'C'),ball(16,10),pass(16,10,10,16),drib(10,16,23,17),pass(23,17,20,9,'Flanke'),shot(20,9,24.5,10)]}});

add({key:'tpd-4plus2-v-4plus2',name:'4 plus 2 gegen 4 plus 2 (Wandspieler)',section:3,difficulty:'Hoch',duration:3,players:'12 + 2 TW',
 ageGroups:['U13','U15','U17','U19'],material:'2× Jugendtore, Hütchen, Bälle, Leibchen',
 tags:['ANSPIELER','WANDSPIELER','SECHSECK','STEIL-KLATSCH','NACHRÜCKEN'],page:61,
 desc:`Aufbau: Sechseckfeld ca. 25 x 20 m mit zwei Toren an den Stirnseiten. Zwei Teams mit je 7 Spielern inklusive Torhüter (4 + 2 + TW). Die Anspieler stehen neben den Toren bzw. in den Feldecken.\n\nAblauf: 4 plus 2 gegen 4 plus 2. Die Anspieler agieren mit maximal 2 Kontakten. Spielzeit 3 Minuten pro Durchgang. Die Wechsel so organisieren, dass alle Spieler alle Positionen und Aufgaben kennenlernen.\n\nVariante: Die Anspieler seitlich positionieren.\n\nCoaching: Die Anspieler nutzen bei Bedarf 2 Kontakte, ohne den Ball totzustoppen. Nach dem Pass zum Anspieler rücken alle Spieler im Feld sofort gestaffelt nach. So entstehen Steil-klatsch-Kombinationen, längere Passdistanzen, und auch defensive Spieler kommen zu Abschlüssen.`+SRC('S. 61'),
 diagram:{w:30,h:20,items:[...hex(30,20),goal('youth','L',0,10),goal('youth','R',30,10),tw(1.5,10),tw(28.5,10),
  ...teamB([[9,6],[11,14],[15,9],[18,13]]),an(21,1.5,'A'),an(21,18.5,'A'),...teamR([[13,7],[14,15],[19,8],[22,12]]),an(9,1.5,'A'),an(9,18.5,'A'),ball(11,14),pass(11,14,21,18.5),pass(21,18.5,25,11)]}});

module.exports={EX};
