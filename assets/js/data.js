import {flagUnverified849} from './catalog-scope-v849.mjs?v=849';
import {enrichTeamLogos} from './catalog-team-logos-v43.mjs?v=846';
import { identityMap, attachIdentity } from './catalog-identity-v42.mjs?v=842';
import { addImported, textKey, normalizeDisplayCompetition, identityKey } from './catalog-v39b.mjs?v=846';
import { canUseLive, canShowSecondaryFinal } from './live-score.mjs?v=770';
import { mergePairedStats } from './paired-stats.mjs?v=750';
import { europeanCompetition, europeanCountries } from './europe-catalog.mjs?v=720';
import { combineSports, supplementaryScores, sportsDetail, normalizeScore } from './catalog-sportscore.mjs?v=848';
import { extraForecasts } from './forecast-markets.mjs?v=810';
import { client } from './supabase-client.js?v=180';
import { visibleStatus } from './competition-menu.js?v=846';

export const leagues = [['cl', 'Chile'], ['lib', 'Copa Libertadores'], ['sud', 'Copa Sudamericana'], ['pe', 'Perú'], ['ar', 'Argentina'], ['br', 'Brasil'], ['co', 'Colombia'], ['uy', 'Uruguay'], ['py', 'Paraguay'], ['ec', 'Ecuador'], ['bo', 'Bolivia'], ['ve', 'Venezuela'], ['rec', 'Recopa Sudamericana'], ['ucl', 'Champions League'], ['uel', 'Europa League'], ['uecl', 'Conference League'], ['intl', 'Internacionales'], ...europeanCountries];
export const matches = [];
export const label = { scheduled: 'Programado', live: 'En juego', finished: 'Finalizado', postponed: 'Aplazado', suspended: 'Suspendido', cancelled: 'Cancelado', abandoned: 'Abandonado', unknown: 'Por confirmar' };
export const name = k => leagues.find(x => x[0] === k)?.[1] || k;
export const img = k => 'assets/images/' + (['lib', 'sud', 'rec', 'ucl', 'uel', 'uecl', 'intl'].includes(k) ? 'leagues/' : 'flags/') + k + '.svg';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const safeLogo = s => {
    const raw = String(s || '').trim();
    if (!raw) return '';
    if (/^(\.\/|\/)?assets\/[a-zA-Z0-9_./-]+$/.test(raw)) return raw;
    try {
        const u = new URL(raw);
        if (u.protocol !== 'https:') return '';
        if (
            u.hostname.endsWith('.supabase.co') ||
            ['media.api-sports.io', 'img.thesports.com'].includes(u.hostname)
        ) {
            return u.href;
        }
        return '';
    } catch {
        return '';
    }
};

const countries = { Chile: 'cl', Argentina: 'ar', Brazil: 'br', Colombia: 'co', Peru: 'pe', Uruguay: 'uy', Paraguay: 'py', Ecuador: 'ec', Bolivia: 'bo', Venezuela: 've' };
// PostgreSQL bigint IDs must arrive as strings; never reconstruct a rounded JS number.
export { exactFixtureId } from './catalog-identity.mjs?v=839';
import { exactFixtureId, ssKey as ssFixtureId, sourceCountries, countryCode } from './catalog-identity.mjs?v=839';
const leagueByTitle = {'argentine reserve league':'ar', 'peruvian liga 1':'pe', 'uruguay cup':'uy'};
// Country override only for the two identified Colombian fixtures; never infer from 'Primera A' alone.
const knownCountryBySportScoreId = new Map([['ss-8yomo4hykv0pq0j','co'],['ss-6ypq3nhk5wljmd7','co']]);
const comps = { 13: 'lib', 11: 'sud', 2: 'ucl' };
const statuses = { NS: 'scheduled', TBD: 'unknown', '1H': 'live', HT: 'live', '2H': 'live', ET: 'live', BT: 'live', P: 'live', LIVE: 'live', FT: 'finished', AET: 'finished', PEN: 'finished', AWD: 'finished', WO: 'finished', PST: 'postponed', SUSP: 'suspended', INT: 'suspended', CANC: 'cancelled', ABD: 'abandoned' };

let lastLoadAt = 0;
let inflightLoad = null;
const CACHE_TTL_MS = 20000;

export function buildManualExtraForecasts(extraMarkets) {
    if (!extraMarkets || typeof extraMarkets !== 'object') return [];
    const out = [];
    const by = Number(extraMarkets.btts_yes);
    const bn = Number(extraMarkets.btts_no);
    if (Number.isFinite(by) && by > 1) {
        out.push({ key: 'btts_yes', group: 'btts', groupName: 'Ambos anotan', title: 'Sí anotan ambos', factor: by });
    }
    if (Number.isFinite(bn) && bn > 1) {
        out.push({ key: 'btts_no', group: 'btts', groupName: 'Ambos anotan', title: 'No anotan ambos', factor: bn });
    }
    const goals = extraMarkets.total_goals;
    if (goals && typeof goals === 'object') {
        const lines = Object.keys(goals).sort((a, b) => Number(a) - Number(b));
        for (const line of lines) {
            const row = goals[line];
            if (!row || typeof row !== 'object') continue;
            const ov = Number(row.over);
            const un = Number(row.under);
            if (Number.isFinite(ov) && ov > 1) {
                out.push({
                    key: `over_${line}`,
                    group: `goals_${line}`,
                    groupName: `Total de goles ${line}`,
                    title: `Más de ${line} goles`,
                    factor: ov
                });
            }
            if (Number.isFinite(un) && un > 1) {
                out.push({
                    key: `under_${line}`,
                    group: `goals_${line}`,
                    groupName: `Total de goles ${line}`,
                    title: `Menos de ${line} goles`,
                    factor: un
                });
            }
        }
    }
    return out;
}

export function normalize(row) {
    const x = row.payload || {}, f = x.fixture || {}, l = x.league || {}, g = x.goals || {};
    const europe = europeanCompetition(l.id), date = new Date(row.fixture_date);
    const exactId = exactFixtureId(row.fixture_id), providerId = ssFixtureId(f.sportscore_id);
    // Imported SportScore records can lack country metadata. Preserve the record without guessing an ambiguous country.
    const league = europe?.[0] || comps[l.id] || (countries[l.country] || countryCode(l.country) || (leagues.some(q=>q[0]===l.country)?l.country:'') || countryCode(x.country)) || (providerId ? (knownCountryBySportScoreId.get(providerId) || leagueByTitle[String(l.name||'').trim().toLowerCase()] || 'intl') : '');
    if (!exactId || !league || !Number.isFinite(+date) || !x.teams?.home?.name || !x.teams?.away?.name) return null;
    return {
        source: 'api',
        calendarOnly: !!europe && !f.odds_api_id && !providerId,
        catalogRegisteredV43: f.catalog_registration_v43===true,
        ssSlug: typeof f.sportscore_slug==='string'?f.sportscore_slug:'',
        oddsApiId: typeof f.odds_api_id==='string' ? f.odds_api_id : null,
        id: 'AF-' + exactId,
        rawFixtureId: exactId,
        sportScoreFixtureId: providerId,
        league,
        competition: europe?.[2] || String(l.name || name(league)),
        competitionId: Number(l.id) || ('feed-' + league + '-' + String(l.name || '')),
        competitionLogo: safeLogo(l.logo),
        homeId: x.teams.home.id,
        awayId: x.teams.away.id,
        home: String(x.teams.home.name),
        away: String(x.teams.away.name),
        homeLogo: safeLogo(x.teams.home.logo),
        awayLogo: safeLogo(x.teams.away.logo),
        status: statuses[f.status?.short] || 'unknown',
        statusCode: f.status?.short,
        elapsed: f.status?.elapsed,
        date,
        score: Number.isInteger(g.home) && Number.isInteger(g.away) ? `${g.home} – ${g.away}` : '—',
        updated: row.updated_at,
        detailsAt: row.details_at,
        details: row.details || {}
    };
}

export function normalizeManual(r) {
    const date = new Date(r.kickoff);
    if (r.archived || !leagues.some(x => x[0] === r.country_key) || !Number.isFinite(+date)) return null;
    const rawFactors = [r.reference_home, r.reference_draw, r.reference_away];
    const validCount = rawFactors.filter(v => v != null && Number.isFinite(Number(v)) && Number(v) > 1).length;
    const hasOdds = validCount >= 2;
    const maxStake = r.max_stake_per_user_clp != null && Number.isFinite(Number(r.max_stake_per_user_clp)) && Number(r.max_stake_per_user_clp) > 0
        ? Number(r.max_stake_per_user_clp)
        : null;
    return {
        source: 'manual',
        id: 'MAN-' + r.id,
        rawManualId: String(r.id),
        league: r.country_key,
        competition: r.competition,
        competitionId: 'manual-' + r.country_key + '-' + r.competition,
        home: r.home,
        away: r.away,
        status: r.status,
        date,
        score: r.home_score != null && r.away_score != null ? `${r.home_score} – ${r.away_score}` : '—',
        elapsed: r.minute,
        updated: r.updated_at,
        detailsAt: r.updated_at,
        details: {},
        references: hasOdds ? rawFactors.map(v => (v != null && Number.isFinite(Number(v)) && Number(v) > 1 ? Number(v) : null)) : null,
        maxStakePerUserClp: maxStake
    };
}

export let feedError = null;
export let secondaryStatus = null;
export let secondaryDateStatus = null;

function mergeOddsRows(rows) {
    const byKey = new Map();
    for (const row of rows || []) {
        const key = exactFixtureId(row.fixture_id);
        if (!key) continue;
        const prev = byKey.get(key);
        if (!prev) {
            byKey.set(key, {
                ...row,
                extra_markets: { ...(row.extra_markets || {}) }
            });
        } else if (Number(row.bookmaker_id) === 999) {
            byKey.set(key, {
                ...prev,
                ...row,
                home: row.home ?? prev.home,
                draw: row.draw ?? prev.draw,
                away: row.away ?? prev.away,
                extra_markets: {
                    ...(prev.extra_markets || {}),
                    ...(row.extra_markets || {})
                }
            });
        } else if (Number(prev.bookmaker_id) === 999) {
            prev.extra_markets = {
                ...(row.extra_markets || {}),
                ...(prev.extra_markets || {})
            };
        } else if (Date.parse(row.provider_updated_at || 0) >= Date.parse(prev.provider_updated_at || 0)) {
            byKey.set(key, {
                ...prev,
                ...row,
                extra_markets: {
                    ...(prev.extra_markets || {}),
                    ...(row.extra_markets || {})
                }
            });
        }
    }
    return byKey;
}

// Odds are attached only to their canonical stored feed ID in runLoadSports.
// Stand-alone secondary fixtures do not inherit prices from similarly named teams.

async function fetchInBatches(ids, fn, size = 100) {
    if (!ids.length) return [];
    const tasks = [];
    for (let i = 0; i < ids.length; i += size) {
        tasks.push(Promise.resolve().then(() => fn(ids.slice(i, i + size))).catch(error => ({data: [], error})));
    }
    return Promise.all(tasks);
}

async function runLoadSports(force = false) {
    const nowMs = Date.now();
    if (!force && matches.length > 0 && nowMs - lastLoadAt < CACHE_TTL_MS && !feedError) {
        return true;
    }

    try {
        // SportScore starts independently; the old feed is optional historical data.
        const browserSecondary = supplementaryScores(nowMs).catch(error => {
            console.warn('SportScore no disponible:', error);
            return {rows: [], status: 'unavailable', dated: null};
        });
        const serverSecondary = Promise.resolve(client.from('atl_ss_snapshots_v846')
            .select('provider_id,kickoff,payload,observed_at').order('kickoff').limit(1000))
            .catch(error=>({data:[],error}));
        const secondaryPromise=Promise.all([browserSecondary,serverSecondary]).then(([browser,server])=>{
            const stored=server?.data||[];
            if(!stored.length)return browser;
            // Only genuine provider observations; newer server observation wins for its exact ID.
            const rows=new Map();
            for(const r of browser.rows||[]){const m=normalizeScore(r,nowMs,true);if(m)rows.set(m.id,r);}
            let at=browser.at||0;
            for(const row of stored){const raw=row.payload,m=normalizeScore(raw,nowMs,true);const observed=Date.parse(row.observed_at);
                if(!m||m.id.toLowerCase()!==('SS-'+row.provider_id).toLowerCase()||!Number.isFinite(observed))continue;
                if(!rows.has(m.id)||observed>=(browser.at||0))rows.set(m.id,raw);
                at=Math.max(at,observed);
            }
            return {...browser,rows:[...rows.values()],at,status:browser.status==='unavailable'?'server':browser.status};
        });
        const identityPromise=Promise.resolve(client.from('atl_identity_v42').select('alias_key,atl_id,settlement_key').limit(2000)).catch(error=>({data:[],error}));
        const serverQuotePromise=Promise.resolve(client.from('atl_active_1x2_v41').select('fixture_key,kickoff,source,home_odd,draw_odd,away_odd,provider_at,expires_at').limit(2000)).catch(error=>({data:[],error}));
        const approvedLinksPromise=Promise.resolve(client.from('atl_odds_links_v41').select('provider_id,fixture_key').limit(2000)).catch(error=>({data:[],error}));
        const logoPromise=Promise.resolve(client.from('atl_team_logos_v43').select('country,league_id,team_name,logo').limit(2000)).catch(error=>({data:[],error}));
        const importedPromise = Promise.resolve(client.from('atl_catalog_odds_events_v39').select('provider_id,country_key,competition,home_team,away_team,kickoff,imported_at,reference_home,reference_draw,reference_away,reference_at').gt('kickoff',new Date(nowMs).toISOString()).order('kickoff').limit(1000)).catch(error=>({data:[],error}));
        const result = [];
        const boundary = new Date(nowMs).toISOString();
        const ranges = [
            [boundary, new Date(nowMs + 8 * 86400000).toISOString(), true],
            [new Date(nowMs - 7 * 86400000).toISOString(), boundary, false]
        ];
        const controller = new AbortController();
        let timer;
        const historical = (async () => {
            for (const [from, to, future] of ranges) {
                for (let offset = 0; offset < 2000; offset += 500) {
                    let q = client.from('atl_sports_feed').select('fixture_id::text,fixture_date,payload,details,updated_at,details_at').gte('fixture_date', from);
                    q = future ? q.lte('fixture_date', to) : q.lt('fixture_date', to);
                    const {data, error} = await q.order('fixture_date', {ascending: future}).order('fixture_id').range(offset, offset + 499).abortSignal(controller.signal);
                    if (error) throw error;
                    if (controller.signal.aborted) return;
                    result.push(...(data || []));
                    if ((data || []).length < 500) break;
                }
            }
        })().catch(error => console.warn('Catálogo histórico no disponible:', error));
        try {
            await Promise.race([historical, new Promise(resolve => {
                timer = setTimeout(() => { controller.abort(); resolve(); }, 5000);
            })]);
        } finally { clearTimeout(timer); }

        const api = result.map(normalize).filter(Boolean);
        const oddsEligible = api.filter(m =>
            m.status === 'live' ||
            (m.status === 'scheduled' && +m.date > nowMs - 4 * 3600 * 1000)
        );
        const oddsIds = [...new Set(oddsEligible.map(m => String(m.id).slice(3).trim()).filter(Boolean))];
        const active = oddsEligible.filter(m => !m.calendarOnly);
        const activeIds = [...new Set(active.map(m => String(m.id).slice(3).trim()).filter(Boolean))];

        const [
            oddsResponses,
            manualResp,
            manualOddsResp,
            fallbackResponses,
            marketsResponses,
            extraResponses,
            secondary
        ] = await Promise.all([
            fetchInBatches(oddsIds, ids =>
                client.from('atl_sports_odds').select('fixture_id::text,bookmaker_id,bookmaker_name,home,draw,away,extra_markets,provider_updated_at').in('fixture_id', ids)
            ),
            client
                .from('atl_manual_fixtures')
                .select('id,country_key,competition,home,away,kickoff,status,home_score,away_score,minute,reference_home,reference_draw,reference_away,max_stake_per_user_clp,archived,updated_at')
                .eq('archived', false)
                .then(r => r, e => ({ data: [], error: e })),
            client
                .from('atl_sports_odds')
                .select('fixture_id::text,bookmaker_id,bookmaker_name,home,draw,away,extra_markets,provider_updated_at')
                .eq('bookmaker_id', 999)
                .then(r => r, e => ({ data: [], error: e })),
            fetchInBatches(oddsIds, ids =>
                client.from('atl_forecast_fallback').select('fixture_id::text,source,kickoff,provider_at,expires_at,home,draw,away').in('fixture_id', ids)
            ),
            fetchInBatches(activeIds, ids =>
                client.from('atl_sports_markets').select('fixture_id::text,bookmakers,provider_updated_at').in('fixture_id', ids)
            ),
            fetchInBatches(oddsIds, ids =>
                client.from('atl_forecast_extra').select('fixture_id::text,source,kickoff,market_key,provider_at,expires_at,factor').in('fixture_id', ids)
            ),
            secondaryPromise
        ]);

        const providerCountries = sourceCountries(secondary.rows);
        for (const m of api) {
            const code = providerCountries.get(m.sportScoreFixtureId);
            if (m.league === 'intl' && code && leagues.some(x => x[0] === code)) {
                m.league = code;
                m.competitionId = 'feed-' + code + '-' + m.competition;
            }
        }

        const allOddsRows = [];
        for (const q of oddsResponses) {
            if (q?.error) { console.warn('Cuotas del proveedor no disponibles', q.error); continue; }
            allOddsRows.push(...(q?.data || []));
        }

        let manualRows = [];
        if (manualResp?.error) {
            console.warn('Encuentros manuales no disponibles', manualResp.error);
        } else {
            manualRows = (manualResp?.data || []).map(normalizeManual).filter(Boolean);
        }

        if (manualOddsResp?.error) {
            console.warn('Cuotas manuales adicionales no disponibles', manualOddsResp.error);
        } else if (Array.isArray(manualOddsResp?.data)) {
            allOddsRows.push(...manualOddsResp.data);
        }

        const manualById = new Map(manualRows.map(m => [m.id, m]));
        const mergedOddsById = mergeOddsRows(allOddsRows);

        for (const m of api) {
            const rawFixtureId = exactFixtureId(m.rawFixtureId);
            const q = mergedOddsById.get(rawFixtureId);
            if (q) {
                const qVals = [q.home, q.draw, q.away].map(v => (v != null && Number.isFinite(Number(v)) && Number(v) > 1 ? Number(v) : null));
                if (qVals.filter(Boolean).length >= 2) {
                    m.quotes = qVals;
                    m.manualQuotes = qVals;
                    m.quoteAt = q.provider_updated_at;
                    m.bookmaker = q.bookmaker_name;
                }
                if (q.extra_markets && Object.keys(q.extra_markets).length) {
                    m.extraMarkets = q.extra_markets;
                    m.manualExtraForecasts = buildManualExtraForecasts(q.extra_markets);
                }
            }
        }

        const fallbackById = new Map();
        for (const res of fallbackResponses) {
            if (res?.error) { console.warn('Cuotas complementarias del servidor no disponibles', res.error); continue; }
            for (const row of res?.data || []) {
                const key = 'AF-' + row.fixture_id;
                const list = fallbackById.get(key) || [];
                list.push(row);
                fallbackById.set(key, list);
            }
        }
        for (const m of oddsEligible) m.serverFallback = fallbackById.get(m.id) || [];

        const extraRows = new Map();
        for (const q of marketsResponses) {
            if (q?.error) { console.warn('Referencias adicionales no disponibles', q.error); continue; }
            for (const row of q?.data || []) extraRows.set('AF-' + row.fixture_id, row);
        }
        for (const m of active) {
            const row = extraRows.get(m.id);
            if (row) {
                m.extraAt = row.provider_updated_at;
                m.extraForecasts = extraForecasts(row, m);
            }
        }

        const serverExtraById = new Map();
        for (const res of extraResponses) {
            if (res?.error) { console.warn('Mercados complementarios del servidor no disponibles', res.error); continue; }
            for (const row of res?.data || []) {
                const key = 'AF-' + row.fixture_id;
                const list = serverExtraById.get(key) || [];
                list.push(row);
                serverExtraById.set(key, list);
            }
        }
        for (const m of oddsEligible) m.serverExtra = serverExtraById.get(m.id) || [];

        for (const m of manualRows) {
            for (const [numKey, qRow] of mergedOddsById.entries()) {
                if (String(numKey) === String(m.rawManualId) || m.id.endsWith('-' + numKey)) {
                    const qVals = [qRow.home, qRow.draw, qRow.away].map(v => (v != null && Number.isFinite(Number(v)) && Number(v) > 1 ? Number(v) : null));
                    if (qVals.filter(Boolean).length >= 2) {
                        m.manualQuotes = qVals;
                        m.references = qVals;
                    }
                    if (qRow.extra_markets && Object.keys(qRow.extra_markets).length) {
                        m.extraMarkets = qRow.extra_markets;
                        m.manualExtraForecasts = buildManualExtraForecasts(qRow.extra_markets);
                    }
                }
            }
            if (!m.manualQuotes && Array.isArray(m.references)) {
                m.manualQuotes = m.references;
            }
        }

        secondaryStatus = secondary.status;
        secondaryDateStatus = secondary.dated;
        const knownSecondaryIds = new Set(api.map(m => m.sportScoreFixtureId).filter(Boolean));
        let merged = combineSports(api, secondary.rows).filter(m =>
            m.source !== 'sportscore' || !knownSecondaryIds.has(ssFixtureId(m.id))
        );
        const secondaryByAlias = new Map();
        for(const raw of secondary.rows||[]){const ss=normalizeScore(raw,nowMs,true);if(!ss)continue;const k=ssFixtureId(ss.id);if(!k)continue;const list=secondaryByAlias.get(k)||[];list.push(ss);secondaryByAlias.set(k,list);}
        for(const m of merged){
            if(!m.sportScoreFixtureId)continue;
            const candidates=secondaryByAlias.get(m.sportScoreFixtureId)||[];
            if(candidates.length!==1||+candidates[0].date!==+m.date)continue;
            const ss=candidates[0];
            if(textKey(ss.home)!==textKey(m.home)||textKey(ss.away)!==textKey(m.away))continue;
            m.homeLogo ||= safeLogo(ss.homeLogo); m.awayLogo ||= safeLogo(ss.awayLogo);
            m.ssSlug ||= ss.ssSlug;
        }
        const existingIds = new Set(merged.map(x => x.id));
        for (const m of manualRows) {
            const matchExisting = merged.find(x => x.id === m.id || manualById.get(x.id)?.id === m.id);
            if (matchExisting) {
                if (m.manualQuotes) matchExisting.manualQuotes = m.manualQuotes;
                if (m.manualExtraForecasts) matchExisting.manualExtraForecasts = m.manualExtraForecasts;
                if (m.extraMarkets) matchExisting.extraMarkets = m.extraMarkets;
            } else if (!existingIds.has(m.id)) {
                merged.push(m);
            }
        }
        for (const m of merged) {
            if (m.source === 'sportscore' || m.secondaryLive) {
                m.updated = secondary.at ? new Date(secondary.at).toISOString() : null;
            }
        }
        const imported = await importedPromise;
        const [serverQuotes,approvedLinks,identityRows]=await Promise.all([serverQuotePromise,approvedLinksPromise,identityPromise]);
        if(identityRows?.error)console.warn("Identidad ATL no disponible",identityRows.error);
        const aliases=identityMap(identityRows?.data||[]);
        if(serverQuotes?.error)console.warn('Cuotas 1X2 verificadas no disponibles',serverQuotes.error);
        if(approvedLinks?.error)console.warn('Vinculos del catalogo no disponibles',approvedLinks.error);
        const approved=new Map((approvedLinks?.data||[]).map(r=>[r.provider_id,r.fixture_key]));
        const quoteMap=new Map((serverQuotes?.data||[]).map(r=>[r.fixture_key,r]));
        // A reviewed provider link supersedes the unlinked calendar row, not existing ticket IDs.
        if(!imported?.error) merged = addImported(merged,(imported?.data||[]).filter(r=>!approved.has(r.provider_id)),nowMs);
        for(const m of merged){
            m.serverQuoteV41=quoteMap.get(m.id)||null;
            m.linkedOddsProvider=[...approved.entries()].find(([,fid])=>fid===m.id)?.[0]||null;
            if(m.serverQuoteV41){m.quotes=[m.serverQuoteV41.home_odd,m.serverQuoteV41.draw_odd,m.serverQuoteV41.away_odd].map(Number);m.bookmaker=m.serverQuoteV41.source;}
        }
        // Keep an unverified SportScore candidate available to the admin even if
        // the visual duplicate was hidden. Only the server may confirm the alias.
        const potentialSS=[...secondaryByAlias.values()].filter(rows=>rows.length===1).map(rows=>rows[0]);
        const byIdentity=new Map();
        for(const m of potentialSS){if(m.status!=='scheduled')continue;const k=identityKey(m);if(!k)continue;const a=byIdentity.get(k)||[];a.push(m);byIdentity.set(k,a);}
        for(const m of merged){if(m.sportScoreFixtureId||m.source==='sportscore')continue;const a=byIdentity.get(identityKey(m))||[];if(a.length===1){m.pendingSS={id:a[0].id,slug:a[0].ssSlug};m.homeLogo ||= safeLogo(a[0].homeLogo);m.awayLogo ||= safeLogo(a[0].awayLogo);}}
        merged=merged.map(m=>flagUnverified849(attachIdentity(m,aliases)));
        const logos=await logoPromise;
        enrichTeamLogos(merged,logos?.data||[],[...secondaryByAlias.values()].flat());
        for (const m of merged) m.status = visibleStatus(m);
        merged=merged.map(normalizeDisplayCompetition);
        merged.sort((a, b) => a.date - b.date);
        matches.splice(0, matches.length, ...merged);
        feedError = null;
        lastLoadAt = Date.now();
        return true;
    } catch (e) {
        feedError = 'No se pudo consultar la fuente deportiva.';
        console.warn('Fuente deportiva no disponible', e);
        return false;
    }
}

export async function loadSports(force = false) {
    if (inflightLoad) return inflightLoad;
    inflightLoad = runLoadSports(force).finally(() => {
        inflightLoad = null;
    });
    return inflightLoad;
}

export function detailContent(m, tab = 'Resumen') {
    if (!m) return '<p>Encuentro no disponible.</p>';
    const events = Array.isArray(m.details?.events) ? m.details.events : [], lineups = Array.isArray(m.details?.lineups) ? m.details.lineups : [];
    const eventNames = { 'Normal Goal': 'Gol', 'Own Goal': 'Autogol', 'Penalty': 'Penal', 'Missed Penalty': 'Penal fallado', 'Yellow Card': 'Tarjeta amarilla', 'Red Card': 'Tarjeta roja', 'Second Yellow card': 'Segunda amarilla', 'Substitution 1': 'Sustitución' };
    const translatedEvent = e => eventNames[e.detail] || ({ Goal: 'Gol', Card: 'Tarjeta', subst: 'Sustitución', Var: 'VAR' })[e.type] || 'Evento registrado';
    const timestamp = m.detailsAt ? new Date(m.detailsAt).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) : 'Sin información detallada importada';
    const foot = `<p class="feed-note">Última consulta de detalles: ${esc(timestamp)}.</p>${m.secondaryDetailsAt ? `<p class="feed-note">Datos complementarios: <a href="https://sportscore.com/" rel="dofollow">SportScore</a> · ${esc(new Date(m.secondaryDetailsAt).toLocaleString('es-CL', { timeZone: 'America/Santiago' }))}</p>` : ''}`;
    if (tab === 'Estadísticas') return renderTeamStats(m, foot);
    if (tab === 'Eventos') return `<h3>Eventos registrados</h3>${events.length ? events.map(e => `<div class="sportevent"><b>${esc(e.time?.elapsed ?? '—')}${e.time?.extra ? '+' + esc(e.time.extra) : ''}′</b><div><strong>${esc(({ Goal: 'Gol', Card: 'Tarjeta', subst: 'Sustitución', Var: 'VAR' })[e.type] || e.type)}</strong><small>${esc(e.team?.name)} · ${esc(e.player?.name)}${e.assist?.name ? ' / ' + esc(e.assist.name) : ''} · ${esc(translatedEvent(e))}</small></div></div>`).join('') : '<p>No hay eventos publicados.</p>'}${m.status === 'finished' ? `<div class="sportevent sport-end"><b>FT</b><div><strong>Partido finalizado</strong><small>Marcador final registrado: ${esc(m.score)}</small></div></div>` : ''}${foot}`;
    if (tab === 'Alineaciones') return `<h3>Alineaciones</h3><div class="lineups">${lineups.map(renderLineup).join('') || '<p>Alineaciones no disponibles.</p>'}</div>${foot}`;
    if (m.secondaryFinal) return `<div class="sport-final"><b>Resultado informado por SportScore</b><strong>${esc(m.secondaryFinal.score)}</strong><small>Pendiente de confirmación del registro principal.</small></div>${foot}`;
    if (m.status === 'finished') return `<div class="sport-final"><b>Partido finalizado</b><strong>${esc(m.score)}</strong><small>Consulta los eventos y estadísticas disponibles.</small></div>${foot}`;
    if (m.status === 'scheduled') return `<div class="sport-final"><b>Partido programado</b><small>Inicio previsto: ${esc(new Date(m.date).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' }))} · Chile</small></div>${foot}`;
    const last = [...events].sort((a, b) => (Number(a.time?.elapsed || 0) * 100 + Number(a.time?.extra || 0)) - (Number(b.time?.elapsed || 0) * 100 + Number(b.time?.extra || 0))).at(-1);
    return `<div class="sport-pitch"><svg viewBox="0 0 320 170" aria-hidden="true"><rect x="5" y="5" width="310" height="160" rx="2"/><path d="M160 5V165M5 38H56V132H5M315 38H264V132H315M5 65H23V105H5M315 65H297V105H315"/><circle cx="160" cy="85" r="23"/></svg><div><b>${esc(label[m.status])}${m.elapsed != null ? ' · ' + esc(m.elapsed) + '′' : ''}</b><span>${last ? esc(last.time?.elapsed ?? '—') + '′ · ' + esc(last.team?.name) + ' · ' + esc(translatedEvent(last)) : 'Sin eventos disponibles'}</span></div></div><p class="feed-note">Último evento recibido · sin seguimiento posicional.</p>${foot}`;
}

export function renderTeamStats(m, foot = '') {
    const stats = Array.isArray(m.details?.statistics) ? m.details.statistics : [];
    const team = id => stats.find(s => s.team?.id != null && id != null && String(s.team.id) === String(id));
    const home = team(m.homeId), away = team(m.awayId);
    const values = t => new Map((Array.isArray(t?.statistics) ? t.statistics : []).filter(x => x && typeof x.type === 'string').map(x => [x.type, x.value]));
    const a = values(home), b = values(away), has = k => a.get(k) != null || b.get(k) != null;
    const groups = [['Rendimiento', [['Ball Possession', 'Posesión'], ['Total passes', 'Pases totales'], ['Passes accurate', 'Pases precisos'], ['Passes %', 'Precisión de pases'], ['expected_goals', 'Goles esperados (xG)']]], ['Ataque', [['Attacks', 'Ataques'], ['Dangerous Attacks', 'Ataques peligrosos'], ['Total Shots', 'Tiros totales'], ['Shots on Goal', 'Tiros al arco'], ['Shots off Goal', 'Tiros desviados'], ['Blocked Shots', 'Tiros bloqueados'], ['Shots insidebox', 'Tiros dentro del área'], ['Shots outsidebox', 'Tiros fuera del área'], ['Corner Kicks', 'Córners'], ['Offsides', 'Fuera de juego']]], ['Defensa y disciplina', [['Goalkeeper Saves', 'Atajadas'], ['Fouls', 'Faltas'], ['Yellow Cards', 'Tarjetas amarillas'], ['Red Cards', 'Tarjetas rojas']]]];
    const num = v => typeof v === 'number' ? v : typeof v === 'string' && /^\d+(?:\.\d+)?%?$/.test(v.trim()) ? parseFloat(v) : NaN;
    const row = (k, label) => { const v = a.get(k), w = b.get(k), n = num(v), z = num(w), valid = Number.isFinite(n) && Number.isFinite(z) && n >= 0 && z >= 0; const percentage = k === 'Ball Possession' || k === 'Passes %'; const l = valid ? (percentage ? Math.min(n, 100) : n + z ? 100 * n / (n + z) : 0) : 0, r = valid ? (percentage ? Math.min(z, 100) : n + z ? 100 * z / (n + z) : 0) : 0; return `<div class="stats34-row"><div class="stats34-label"><b>${esc(v ?? '—')}</b><span>${esc(label)}</span><b>${esc(w ?? '—')}</b></div>${valid ? `<div class="stats34-bars" aria-hidden="true"><span><i style="width:${l}%"></i></span><span><i style="width:${r}%"></i></span></div>` : ''}</div>` };
    const top = [['Shots on Goal', 'Al arco'], ['Total Shots', 'Tiros'], ['Corner Kicks', 'Córners'], ['Yellow Cards', 'Amarillas'], ['Red Cards', 'Rojas']].filter(([k]) => has(k));
    const any = groups.some(([, keys]) => keys.some(([k]) => has(k)));
    const heading = `<h3>Estadísticas del equipo</h3><div class="stats34-teams"><b>${esc(m.home)}</b><b>${esc(m.away)}</b></div>`;
    if (!any) return `${heading}<div class="stats34-empty"><strong>${!m.detailsAt ? 'Detalles pendientes de consulta' : 'Sin estadísticas recibidas'}</strong><p>${!m.detailsAt ? 'Todavía no se han importado los detalles del encuentro.' : m.status === 'scheduled' ? 'El partido aún no ha comenzado.' : 'La última consulta no contiene estadísticas utilizables. La cobertura depende del proveedor.'}</p></div>${foot}`;
    const overview = top.length ? `<div class="stats34-overview">${top.map(([k, label]) => `<div><small>${esc(label)}</small><strong>${esc(a.get(k) ?? '—')} <span>·</span> ${esc(b.get(k) ?? '—')}</strong></div>`).join('')}</div>` : '';
    return `<div class="stats34">${heading}${overview}${groups.map(([title, keys]) => { const rows = keys.filter(([k]) => has(k)); return rows.length ? `<section><h4>${title}</h4>${rows.map(([k, label]) => row(k, label)).join('')}</section>` : '' }).join('')}${foot}<p class="feed-note">— indica un dato no recibido. No se estiman estadísticas.</p></div>`;
}

export async function enrichSports(m) {
    const result = await sportsDetail(m);
    const current = matches.find(x => x.id === m.id);
    if (current !== m) return false;
    if (!result) { m.ssReferences = { failed: true, receivedAt: Date.now() }; return true; }
    m.ssReferences = result.references;
    if (canShowSecondaryFinal(m, result.final, result.at)) m.secondaryFinal = result.final;
    if (canUseLive(m, result.live, result.at)) { m.score = result.live.score; m.elapsed = result.live.elapsed; m.status = 'live'; m.secondaryLive = true; m.updated = new Date(result.at).toISOString(); }
    const old = m.details || {}, next = { ...old };
    let changed = false;
    const paired = mergePairedStats(old.statistics, result.details.statistics, m.homeId ?? m.id + '-home', m.awayId ?? m.id + '-away');
    if (paired.changed) { next.statistics = paired.statistics; changed = true; }
    for (const k of ['events', 'lineups']) {
        const provided = result.details[k];
        if (provided.length && (!Array.isArray(old[k]) || !old[k].length || m.secondaryFields?.includes(k))) { next[k] = provided; changed = true; (m.secondaryFields ??= []); if (!m.secondaryFields.includes(k)) m.secondaryFields.push(k); }
    }
    if (changed) { m.homeId ??= m.id + '-home'; m.awayId ??= m.id + '-away'; m.details = next; m.secondaryDetailsAt = new Date(result.at).toISOString(); }
    return true;
}

function renderLineup(l) {
    const players = Array.isArray(l.startXI) ? l.startXI : [], grid = players.map(x => String(x.player?.grid || ''));
    const valid = players.length === 11 && grid.every(x => /^\d{1,2}:\d{1,2}$/.test(x)) && new Set(grid).size === 11;
    const number = x => `<span class="lineup-number">${esc(x.player?.number ?? '—')}</span>`;
    const person = x => `<div class="lineup-position">${number(x)}<span>${esc(x.player?.name)}</span></div>`;
    const formation = String(l.formation || '');
    const shape = /^[1-5](?:-[1-5]){1,4}$/.test(formation) ? formation.split('-').map(Number) : [];
    const schematic = !valid && shape.reduce((n, x) => n + x, 0) === 10 ? `<div class="lineup-pitch lineup-schematic" aria-label="Esquema táctico sin posiciones individuales">${[1, ...shape].map(n => `<div class="lineup-row">${Array.from({ length: n }, () => '<span class="lineup-dot" aria-hidden="true"></span>').join('')}</div>`).join('')}</div><p class="lineup-note">Esquema de la formación informada, sin asignar jugadores.</p>` : '';
    const rows = new Map();
    if (valid) players.forEach((x, i) => { const [r, c] = grid[i].split(':').map(Number); if (!rows.has(r)) rows.set(r, []); rows.get(r).push({ x, c }) });
    return `<section class="lineup-team"><h4>${esc(l.team?.name)} · ${esc(l.formation || 'Formación no informada')}</h4>${valid ? `<div class="lineup-pitch">${[...rows].sort((a, b) => a[0] - b[0]).map(([, xs]) => `<div class="lineup-row">${xs.sort((a, b) => a.c - b.c).map(y => person(y.x)).join('')}</div>`).join('')}</div>` : `${schematic}<p class="lineup-note">Posiciones individuales no informadas</p>${players.map(x => `<p class="lineup-player">${number(x)}<span>${esc(x.player?.name)}</span></p>`).join('')}`} ${Array.isArray(l.substitutes) && l.substitutes.length ? `<h4>Suplentes</h4>${l.substitutes.map(x => `<p class="lineup-player">${number(x)}<span>${esc(x.player?.name)}</span></p>`).join('')}` : ''}</section>`;
}