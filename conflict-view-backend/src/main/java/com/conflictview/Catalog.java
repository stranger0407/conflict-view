package com.conflictview;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;

record Catalog(LocalDate asOf, List<Conflict> cases) {
    Catalog {
        cases = List.copyOf(cases);
        var ids = new HashSet<String>();
        if (asOf == null || cases.isEmpty()) throw new IllegalArgumentException("Empty catalog");
        for (var item : cases) {
            if (!ids.add(item.id()) || item.start().isAfter(asOf) || Math.abs(item.lat()) > 90
                    || Math.abs(item.lng()) > 180 || item.terms().isEmpty()) {
                throw new IllegalArgumentException("Invalid catalog entry: " + item.id());
            }
        }
    }

    enum Severity { CRITICAL, HIGH, MEDIUM }

    record Conflict(String id, String name, String region, List<String> countries, double lat, double lng,
                    Severity severity, String kind, String status, LocalDate start, String summary, List<String> terms) {
        Conflict {
            countries = List.copyOf(countries);
            terms = List.copyOf(terms);
        }
    }

    @JsonIgnore
    List<Matcher> matchers() {
        return cases.stream().map(c -> {
            var words = c.terms().stream().map(Pattern::quote).toList();
            var regex = "(?iu)(?<![\\p{L}\\d])(?:" + String.join("|", words) + ")(?![\\p{L}\\d])";
            return new Matcher(c.id(), Pattern.compile(regex));
        }).toList();
    }

    record Matcher(String id, Pattern pattern) {
        boolean matches(String title) {
            return pattern.matcher(title).find();
        }
    }
}

@Configuration(proxyBeanMethods = false)
class CatalogConfig {
    @Bean
    Catalog catalog(ObjectMapper mapper) throws IOException {
        try (var stream = new ClassPathResource("catalog.json").getInputStream()) {
            return mapper.readValue(stream, Catalog.class);
        }
    }
}
