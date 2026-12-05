// Display aliases only; never rewrite ticket IDs or stored selections.
export const textKey=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const pairs=[
 ["Toulouse FC","Toulouse"],["Paris SG","Paris Saint-Germain"],["PSG","Paris Saint-Germain"],["Paris Saint-Germain FC","Paris Saint-Germain"],
 ["FC Bayern Munich","Bayern Múnich"],["FC Bayern Munchen","Bayern Múnich"],["SC Paderborn 07","Paderborn"],["Paderborn 07","Paderborn"],
 ["Deportivo Alaves","Alavés"],["RCD Espanyol","Espanyol"],["RCD Espanyol de Barcelona","Espanyol"],
 ["Chelsea FC","Chelsea"],["Liverpool FC","Liverpool"],["Manchester United FC","Manchester United"],["Manchester City FC","Manchester City"],
 ["FC Barcelona","Barcelona"],["Real Madrid CF","Real Madrid"],["Villarreal CF","Villarreal"],["SSC Napoli","Napoli"],["US Lecce","Lecce"],
 ["Bologna FC 1909","Bologna"],["Bologna FC","Bologna"],["FC Internazionale Milano","Inter de Milán"],["Inter Milano","Inter de Milán"],
 ["LOSC Lille","Lille"],["AJ Auxerre","Auxerre"],["RC Strasbourg","Strasbourg"],["RC Strasbourg Alsace","Strasbourg"],["FC Lorient","Lorient"],["Angers SCO","Angers"],["Olympique de Marseille","Marsella"],["OGC Nice","Niza"],

  ["Tristan Suarez","Tristán Suárez"],["Colon de Santa Fe","Colón de Santa Fe"],["Atletico de Madrid B","Atlético de Madrid B"],["CF Rayo Majadahonda","Rayo Majadahonda"],["Merida AD","Mérida"],["Zamora CF","Zamora"],["Mirandes","Mirandés"],["Extremadura UD","Extremadura"],["Burgos CF","Burgos"],["Cadiz CF","Cádiz"],["Cordoba","Córdoba"],["UD Las Palmas","Las Palmas"],
  [
    "Universidad Católica (CHI)",
    "Universidad Católica"
  ],
  [
    "Universidad Catolica (CHI)",
    "Universidad Católica"
  ],
  [
    "Universidad Catolica",
    "Universidad Católica"
  ],
  [
    "Colo Colo",
    "Colo-Colo"
  ],
  [
    "Union La Calera",
    "Unión La Calera"
  ],
  [
    "Universitario De Deportes",
    "Universitario de Deportes"
  ],
  [
    "Talleres Cordoba Reserve",
    "Talleres de Córdoba (Reserva)"
  ],
  [
    "Talleres Córdoba Reserva",
    "Talleres de Córdoba (Reserva)"
  ],
  [
    "Talleres Cordoba Reserves",
    "Talleres de Córdoba (Reserva)"
  ],
  [
    "River Plate R",
    "River Plate (Reserva)"
  ],
  [
    "River Plate Reserves",
    "River Plate (Reserva)"
  ],
  [
    "River Plate Reserve",
    "River Plate (Reserva)"
  ],
  [
    "CSD Flandria U20",
    "Flandria Sub-20"
  ],
  [
    "CD Moron U20",
    "Deportivo Morón Sub-20"
  ],
  [
    "Deportivo Moron U20",
    "Deportivo Morón Sub-20"
  ],
  [
    "CA Rosario Central",
    "Rosario Central"
  ],
  [
    "Club Atlético Rosario Central",
    "Rosario Central"
  ],
  [
    "CA Boca Juniors",
    "Boca Juniors"
  ],
  [
    "CA River Plate",
    "River Plate"
  ],
  [
    "CA Independiente",
    "Independiente"
  ],
  [
    "Paysandu(PA) Youth",
    "Paysandu Juvenil"
  ],
  [
    "Paysandu PA Youth",
    "Paysandu Juvenil"
  ],
  [
    "Capitao Poco EC U20",
    "Capitão Poço Sub-20"
  ],
  [
    "Remo PA Youth",
    "Remo Juvenil"
  ],
  [
    "SC Paraense U20",
    "Paraense Sub-20"
  ],
  [
    "Atletico Bucaramanga",
    "Atlético Bucaramanga"
  ],
  [
    "America de Cali",
    "América de Cali"
  ],
  [
    "Nacional Montevideo",
    "Nacional"
  ],
  [
    "CA Juventud",
    "Juventud"
  ],
  [
    "Brighton and Hove Albion",
    "Brighton & Hove Albion"
  ],
  [
    "Paris Saint Germain",
    "Paris Saint-Germain"
  ],
  [
    "AS Monaco",
    "Mónaco"
  ],
  [
    "RC Lens",
    "Lens"
  ],
  [
    "Le Mans FC",
    "Le Mans"
  ],
  [
    "Lyon",
    "Lyon"
  ],
  [
    "Marseille",
    "Marsella"
  ],
  [
    "Nice",
    "Niza"
  ],
  [
    "Bayern Munich",
    "Bayern Múnich"
  ],
  [
    "FC Bayern München",
    "Bayern Múnich"
  ],
  [
    "SC Paderborn",
    "Paderborn"
  ],
  [
    "Union Berlin",
    "Unión Berlín"
  ],
  [
    "Hamburger SV",
    "Hamburgo"
  ],
  [
    "SC Freiburg",
    "Friburgo"
  ],
  [
    "TSG Hoffenheim",
    "Hoffenheim"
  ],
  [
    "FSV Mainz 05",
    "Mainz 05"
  ],
  [
    "Borussia Monchengladbach",
    "Borussia Mönchengladbach"
  ],
  [
    "1. FC Köln",
    "Colonia"
  ],
  [
    "FC Schalke 04",
    "Schalke 04"
  ],
  [
    "VfB Stuttgart",
    "Stuttgart"
  ],
  [
    "AS Roma",
    "Roma"
  ],
  [
    "Inter Milan",
    "Inter de Milán"
  ],
  [
    "Atalanta BC",
    "Atalanta"
  ],
  [
    "AC Milan",
    "AC Milan"
  ],
  [
    "Real Racing Club de Santander",
    "Racing de Santander"
  ],
  [
    "Deportivo La Coruña",
    "Deportivo de La Coruña"
  ],
  [
    "CA Osasuna",
    "Osasuna"
  ],
  [
    "Elche CF",
    "Elche"
  ],
  [
    "Athletic Bilbao",
    "Athletic Club"
  ],
  [
    "Atletico Madrid",
    "Atlético de Madrid"
  ],
  [
    "Atlético Madrid",
    "Atlético de Madrid"
  ],
  [
    "Celta Vigo",
    "Celta de Vigo"
  ]
];
const display=new Map(pairs.map(([a,b])=>[textKey(a),b]));
export function displayTeam(value){const raw=String(value??'').trim();return display.get(textKey(raw))||raw;}
const leagueNames=new Map(Object.entries({
 'french ligue 1':'Ligue 1','french ligue one':'Ligue 1','german bundesliga':'Bundesliga','spanish la liga':'LaLiga','spanish primera division':'LaLiga','english premier league':'Premier League','chilean primera division':'Primera División','chilean primera division a':'Primera División','liga profesional argentina':'Primera División','argentine primera division':'Primera División','italian serie a':'Serie A','arg prima nacional':'Primera Nacional','arg primera nacional':'Primera Nacional','english u21 liga copa':'Copa de la Liga Sub-21','english u21 league cup':'Copa de la Liga Sub-21','german bundesliga 5':'Quinta división alemana','italian campionato primavera 1':'Primavera 1','spanish primera division rfef':'Primera Federación','spanish segunda division':'Segunda División','peruvian liga 1':'Liga 1','argentine reserve league':'Reserva de Argentina','argentine reserva':'Reserva de Argentina','argentina reserve league':'Reserva de Argentina','argentine youth league':'Liga Juvenil de Argentina','argentine juvenil liga':'Liga Juvenil de Argentina','argentina youth league':'Liga Juvenil de Argentina','bra cp sub-20':'BRA CP Sub-20','bra cp u20':'BRA CP Sub-20','uruguay copa':'Copa Uruguay','uruguay cup':'Copa Uruguay','bolivian primera division':'Primera División','premier liga':'Premier League','english premier league':'Premier League','premier league':'Premier League','la liga':'LaLiga','laliga':'LaLiga','copa libertadores':'Copa Libertadores','colombia primera a':'Primera A','brazilian league':'Brasileirão Serie A','brazil serie a':'Brasileirão Serie A'}));
export function displayCompetition(value){return String(value??'').split(' · ').map(s=>leagueNames.get(textKey(s))||s.trim()).join(' · ');}
