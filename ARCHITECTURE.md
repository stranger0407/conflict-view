# ConflictView · design and architecture

## Reader journey

The overview puts an interactive world map beside a searchable conflict index. A consistent legend encodes the catalog's severity tiers in coral, amber and sky blue, with a text equivalent in the list. Regional filters, saved entries and search share one selection. The reader can open a case, follow links to original reporting, switch to a chronological briefing or compare coverage across regions. On small screens, the map sits above the list. The type scale, restrained motion and dark maritime palette keep the focus on geography.

## Runtime boundaries

1. The Java 21 Spring Boot application owns an immutable catalog derived from the project's V3/V4 data. Map anchors describe broad regions. Status and severity are reference annotations from June 2026, not live findings. The original PostgreSQL migrations are retained for provenance. No automatic DDL, database account, paid map token or news key is needed.
2. A scheduled adapter reads a fixed allowlist of HTTPS RSS sources with time and size bounds. It rejects unsafe links, future and undated reports, matches topics and deduplicates URLs. Source failures are isolated. Readers get the last complete snapshot with explicit source freshness, even during refresh.
3. The versioned JSON API serves the catalog and recent reports in a single, cacheable snapshot. Conditional HTTP refresh replaces the former polling and socket paths. A fresh process loads the reference data immediately, then pulls reports. The rolling news window is in memory and can be rebuilt from public sources. It is not a permanent historical archive.
4. React, TypeScript and Vite render the same snapshot contract. The world geometry ships locally. The frontend can start from the bundled reference catalog during backend cold starts and retries automatically. Each source is linked and reports are distinguished from verified events. The browser stores only saved case identifiers.
5. The Maven bundle profile embeds the Vite build in the Spring Boot JAR so the UI and API can run on a single origin. During local development Vite proxies /api to Spring Boot. Separate hosting requires a reverse proxy for /api or an equivalent routing rule.

## Guide content and routing

The catalog holds a summary and structured guide per case. The Spring records validate sections and HTTPS references at startup. Vite embeds the same resource for use when the API is unavailable. Update the catalog and rebuild both artifacts together. The UI validates the payload with Zod and uses each stable case ID for fragment routing. A shared URL opens directly without server rewrite rules. Failed news or annual API calls do not block reading historical context.

For editorial updates, check a conflict-specific research source and an independent institutional source. Distinguish claims from observations, keep milestones chronological, explain political and armed roles separately and flag the geographic limits of national data. Keep the date of the original catalog separate from individual events. Run the guide validation and mobile browser tests after changes.

## Annual context

AnnualData maintains independent daily caches for UCDP mortality via Our World in Data, World Bank economic series UNHCR origins and internal displacement from UNHCR and IDMC. Spring schedules hourly checks and skips sources that succeeded within 24 hours. A failed request preserves the previous successful observations and marks that series stale. The research feeds use ISO 3166-1 alpha-3 codes, mapped to catalog alpha-2 codes. Analytics and case panels compare a single observation year with no carry-forward. The refugee panel keeps separate years for each origin. Each adapter validates its response before replacing the cache and keeps only locations in the catalog. Case dialogs load this endpoint on demand. A provider outage leaves the map and news usable. Neither yearly totals nor changes between years alter severity.

## Editorial decisions

Display publication times and attribution. Do not claim that a news count measures casualties, danger or truth. A headline can match several cases. Names, severity and start dates follow the existing reference set. Show missing coverage and stale data explicitly. No unverified casualty estimates, fabricated headlines, sentiment scores or invented reliability percentages.
