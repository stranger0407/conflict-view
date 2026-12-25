package com.conflictview;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.csv.CsvMapper;
import com.fasterxml.jackson.dataformat.csv.CsvSchema;
import java.io.IOException;
import java.net.URI;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class IndicatorReader {
    private static final URI MORTALITY = URI.create("https://ourworldindata.org/grapher/"
            + "death-rate-in-armed-conflicts.csv?v=1&csvType=full&useColumnShortNames=true");
    private static final String RATE = "number_deaths_ongoing_conflicts_per_capita__conflict_type_all";
    private static final URI ECONOMY = URI.create("https://api.worldbank.org/v2/country/all/indicator/"
            + "NY.GDP.MKTP.KD.ZG;FP.CPI.TOTL.ZG?source=2&format=json&mrnev=5&per_page=4000");
    private final Map<String, String> iso3To2;
    private final ObjectMapper json;
    private final CsvMapper csv = new CsvMapper();

    IndicatorReader(Catalog catalog, ObjectMapper json) {
        this.json = json;
        iso3To2 = catalog.cases().stream().flatMap(c -> c.countries().stream()).distinct()
                .collect(Collectors.toUnmodifiableMap(code -> Locale.of("", code).getISO3Country(), code -> code));
    }

    List<Point> mortality() throws IOException {
        return parseMortality(IndicatorHttp.get(MORTALITY, "text/csv"));
    }

    List<Point> economy() throws IOException {
        return parseEconomy(IndicatorHttp.get(ECONOMY, "application/json"));
    }

    List<Point> parseMortality(byte[] bytes) throws IOException {
        var points = new ArrayList<Point>();
        var seen = new HashSet<Key>();
        var reader = csv.readerForMapOf(String.class).with(CsvSchema.emptySchema().withHeader());
        try (var rows = reader.<Map<String, String>>readValues(bytes)) {
            while (rows.hasNextValue()) {
                var row = rows.nextValue();
                if (!row.containsKey(RATE)) throw new IOException("Unexpected OWID series");
                String code = iso3To2.get(row.getOrDefault("code", ""));
                String value = row.get(RATE);
                if (code == null || value == null || value.isBlank()) continue;
                double rate = Double.parseDouble(value);
                if (rate < 0) throw new IOException("Negative death rate");
                add(points, seen, code, row.get("year"), Metric.MORTALITY, rate);
            }
        } catch (NumberFormatException ex) {
            throw new IOException("Invalid death rate", ex);
        }
        int latest = points.stream().mapToInt(Point::year).max().orElseThrow(() -> new IOException("No rates"));
        return points.stream().filter(point -> point.year() > latest - 5).toList();
    }

    List<Point> parseEconomy(byte[] bytes) throws IOException {
        var root = json.readTree(bytes);
        var rows = root.path(1);
        if (!rows.isArray() || root.at("/0/pages").asInt() != 1 || root.at("/0/total").asInt() != rows.size()) {
            throw new IOException("Incomplete World Bank indicators");
        }
        var points = new ArrayList<Point>();
        var seen = new HashSet<Key>();
        for (var row : rows) {
            String code = iso3To2.get(row.path("countryiso3code").asText());
            var value = row.path("value");
            if (code == null || value.isNull()) continue;
            if (!value.isNumber()) throw new IOException("Invalid economic value");
            var metric = switch (row.at("/indicator/id").asText()) {
                case "NY.GDP.MKTP.KD.ZG" -> Metric.GDP;
                case "FP.CPI.TOTL.ZG" -> Metric.INFLATION;
                default -> throw new IOException("Unexpected economic indicator");
            };
            add(points, seen, code, row.path("date").asText(), metric, value.doubleValue());
        }
        return List.copyOf(points);
    }

    private static void add(List<Point> points, Set<Key> seen, String code, String year, Metric metric, double value)
            throws IOException {
        if (year == null || !year.matches("(19|20)[0-9]{2}") || !Double.isFinite(value)
                || !seen.add(new Key(code, year, metric))) throw new IOException("Invalid or duplicate observation");
        points.add(new Point(code, Integer.parseInt(year), metric, value));
    }

    enum Metric { MORTALITY, GDP, INFLATION }
    private record Key(String country, String year, Metric metric) {}
    record Point(String country, int year, Metric metric, double value) {}
}
