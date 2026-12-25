# ConflictView

A React and Spring Boot dashboard for exploring a reference map of conflicts alongside recent news coverage. Select a map marker or keyboard-accessible index entry to open a case. Search by region, name or country code, save cases on this device, filter the briefing by publisher and compare coverage in Analytics.

[Architecture and design decisions](ARCHITECTURE.md)

## Read a conflict guide

Open a map marker or use the guide index. Search by location, region, named party or milestone year. For example, **RSF 2023** opens the path to Sudan. Use the link button to copy a permanent fragment URL such as [the Sudan guide](http://127.0.0.1:8091/#/conflict/sudan). Back, Forward and Escape work in the reader.

Each of the 24 guides contains a summary, background, consequences for civilians, selected actors and milestones, country indicators, reporting and links to further reading. A locator represents the approximate region. Dates in the timeline belong to specific events. The date beside the severity describes the original catalog rating. The chronology is selective and updated manually. Readers should use dated reports and primary sources for later developments.

## Run locally

Requires JDK 21, Maven 3.9 and Node.js 22.14+ or 24 with npm. Run these commands from the repository root.

```sh
cd conflict-view-frontend
npm ci
npm run build
cd ..
mvn -B -ntp -f conflict-view-backend/pom.xml clean verify -Pbundle
java -jar conflict-view-backend/target/conflictview.jar --server.address=127.0.0.1 --server.port=8091
```

Open [ConflictView](http://127.0.0.1:8091/). The bundle profile includes the already-built web assets in the executable JAR. Stop the process before rebuilding the same file on Windows. Run the JAR with `--conflictview.feeds.enabled=false` for reference-only mode. No API keys, PostgreSQL service, map tile account or Docker installation are required.

## Develop with automatic frontend refresh

Run the following in separate terminals at the repository root.

```sh
mvn -f conflict-view-backend/pom.xml spring-boot:run "-Dspring-boot.run.arguments=--server.address=127.0.0.1 --server.port=8091"
```

```sh
cd conflict-view-frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the development server](http://127.0.0.1:5180/). Vite proxies `/api` to port 8091. Keep the repository layout intact because Vite reads the shared catalog from the backend at build time. If the frontend and API are hosted separately, use a same-origin reverse proxy for `/api`. The historical Render blueprint includes old database resources and is not required for this build.

## Verify

Run `mvn -f conflict-view-backend/pom.xml clean verify` for isolated Java tests. The integration suite uses no database or public feeds. From the frontend folder run the following commands.

```sh
npm run format:check
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Set `CHROMIUM_PATH` to a compatible installed browser executable to skip the browser download. Playwright starts Vite when needed. The development frontend still works in reference mode when the API is offline.

## API and data

| GET endpoint | Response |
| --- | --- |
| `/actuator/health` | API availability, number of cases, successful feeds and reports |
| `/api/v1/snapshot` | Catalog, reports, last check and success timestamps, feed counts and an ETag |
| `/api/v1/refugees` | Two latest available annual UNHCR observations per origin, with separate refresh timestamps |
| `/api/v1/displacement` | Annual internal displacement observations from UNHCR and IDMC via the World Bank |
| `/api/v1/indicators` | Separate mortality and economy series with observation years, last checks and successful refresh timestamps |

### Conflict and economic indicators

Open Analytics to compare locations in the filtered cases. Select a year or sort a numeric column. Case details limit the comparison to locations in that profile. The dashboard shows the latest five available years. Missing values display as a dash (—) and a published zero stays zero.

- [Conflict deaths per 100,000](https://ourworldindata.org/grapher/death-rate-in-armed-conflicts) use Uppsala Conflict Data Program best estimates for civilian and combatant deaths by location, processed by Our World in Data with geoBoundaries and population estimates. The figures include one-sided violence and exclude indirect mortality. Estimates can be incomplete or revised.
- [Real GDP growth](https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG) measures annual percentage change in inflation-adjusted output. [Consumer price inflation](https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG) measures annual percentage change in consumer prices. Both come from World Development Indicators, with CPI data from IMF International Financial Statistics ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

A country listed as a party to a conflict can experience little fighting within its own borders. National indicators cannot measure the severity of one case, establish causation or describe current safety conditions. The map retains its dated catalog classifications.

### Displacement figures

[People displaced internally](https://data.worldbank.org/indicator/SM.POP.IDPC) remain within their country or territory. This annual World Bank series draws on UNHCR and the Internal Displacement Monitoring Centre. Never sum it with refugee observations to infer a conflict total. Reporting years, coverage and causes can differ.

Case details load [UNHCR refugee statistics via World Bank](https://data.worldbank.org/indicator/SM.POP.RHCR.EO) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Figures cover all causes for each country or territory of origin. Each observation shows its own year. The service checks daily and retries hourly on failure, retaining the previous successful response. Missing observations stay unavailable. Setting `RSS_ENABLED=false` disables all external collections.

While visible, the dashboard requests a new news snapshot every five minutes after startup. The reload button requests the cached snapshot without forcing new publisher requests.

The first response can arrive before the initial feed refresh. The API reads eight public RSS feeds from four publishers every 15 minutes by default. A feed is reachable when the fetch and parsing succeed, even if no headlines match. Set `PORT` for the HTTP port, `RSS_ENABLED` for feed collection and `CONFLICTVIEW_FEEDS_INTERVAL` for the ISO 8601 refresh interval.

The case list, status, reference dates and severity tiers come from the original ConflictView SQL catalog. The editorial summaries and selected chronologies draw on the sources listed within each guide. They are background material, and the historical tiers have not been reassessed. Map markers represent broad locations, not incident coordinates. Reports are matched by headline terms, so some matches may be incomplete or irrelevant. Open original publisher links for context. Headlines expire after seven days and the in-memory cache holds at most 400 items. Restarting the API rebuilds the feed from available sources. Bookmarks stay in this browser.

The former Angular UI, database-backed archive, unverified casualty totals, heuristic sentiment and trust scores, external intelligence integrations and STOMP endpoints are not part of this implementation. The SQL migrations remain available as historical reference. The new backend never executes them or changes an existing database.

World geometry comes from Natural Earth via [world-atlas](https://github.com/topojson/world-atlas). See [its license](conflict-view-frontend/public/world-atlas-license.txt).
