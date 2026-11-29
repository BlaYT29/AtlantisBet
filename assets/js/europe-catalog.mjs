// European sports calendar only. Do not use these entries to create points tickets.
export const europeanLeagues=Object.freeze({39:['en','Inglaterra','Premier League'],140:['es','España','La Liga'],135:['it','Italia','Serie A'],78:['de','Alemania','Bundesliga'],61:['fr','Francia','Ligue 1']});
export const europeanCompetition=id=>europeanLeagues[Number(id)]||null;
export const europeanCountries=Object.values(europeanLeagues).map(([key,country])=>[key,country]);
