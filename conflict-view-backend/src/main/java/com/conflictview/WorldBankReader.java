package com.conflictview;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class WorldBankReader {
    private static final String INDICATOR = "SM.POP.RHCR.EO";
    private static final URI ENDPOINT = URI.create("https://api.worldbank.org/v2/country/all/indicator/"
            + INDICATOR + "?format=json&mrnev=2&per_page=1000");

    private final ObjectMapper mapper;
    private final Set<String> countries;

    WorldBankReader(ObjectMapper mapper, Catalog catalog) {
        this.mapper = mapper;
        countries = catalog.cases().stream().flatMap(c -> c.countries().stream()).collect(Collectors.toSet());
    }

    List<Observation> fetch() throws IOException {
        return parse(IndicatorHttp.get(ENDPOINT, "application/json"));
    }

    List<Observation> parse(byte[] bytes) throws IOException {
        var root = mapper.readTree(bytes);
        var rows = root.path(1);
        if (!rows.isArray() || root.at("/0/pages").asInt() != 1 || root.at("/0/total").asInt() != rows.size()) {
            throw new IOException("Missing or incomplete World Bank response");
        }
        var results = new ArrayList<Observation>();
        var seen = new HashSet<String>();
        for (var row : rows) {
            String code = row.at("/country/id").asText();
            if (!countries.contains(code) || row.path("value").isNull()) continue;
            String year = row.path("date").asText();
            var value = row.path("value");
            if (!INDICATOR.equals(row.at("/indicator/id").asText()) || !year.matches("[12][0-9]{3}")
                    || !value.isIntegralNumber() || !value.canConvertToLong() || value.longValue() < 0
                    || !seen.add(code + year)) {
                throw new IOException("Invalid refugee observation");
            }
            results.add(new Observation(code, Integer.parseInt(year), value.longValue()));
        }
        if (results.isEmpty()) throw new IOException("No matching countries");
        results.sort(Comparator.comparing(Observation::country)
                .thenComparing(Observation::year, Comparator.reverseOrder()));
        return List.copyOf(results);
    }

    record Observation(String country, int year, long refugees) {}
}
