import {combinedExtra} from './forecast-markets.mjs?v=810';
import {primaryQuote,catalogQuote} from './catalog-references.mjs';
export const quoteAvailable=(m,now=Date.now())=>!!catalogQuote(m,now);
export const catalogQuoteAvailable=(m,now=Date.now())=>!!catalogQuote(m,now)||combinedExtra(m,now).length>0;
export function visibleCatalog(rows,view,full=false,now=Date.now()){return !['inicio','deportes'].includes(view)||(view==='deportes'&&full)?rows:rows.filter(m=>catalogQuoteAvailable(m,now));}
