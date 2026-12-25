package com.conflictview;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Each publisher has its own refresh window and last known good result. */
final class DailySeries<T> {
    private static final Logger LOG = LoggerFactory.getLogger(DailySeries.class);
    private final String name;
    private final Clock clock;
    private final Source<T> source;
    private volatile Snapshot<T> current = new Snapshot<>(null, null, List.of());

    DailySeries(String name, Clock clock, Source<T> source) {
        this.name = name;
        this.clock = clock;
        this.source = source;
    }

    Snapshot<T> snapshot() {
        return current;
    }

    synchronized void refreshIfDue() {
        var last = current.lastSuccess();
        if (last != null && clock.instant().isBefore(last.plus(Duration.ofDays(1)))) return;
        try {
            var rows = source.load();
            if (rows.isEmpty()) throw new IOException("No observations");
            var now = clock.instant();
            current = new Snapshot<>(now, now, List.copyOf(rows));
            LOG.info("Loaded {} {} observations", rows.size(), name);
        } catch (IOException ex) {
            current = new Snapshot<>(clock.instant(), last, current.observations());
            LOG.warn("{} unavailable: {}", name, ex.getMessage());
        }
    }

    @FunctionalInterface
    interface Source<T> {
        List<T> load() throws IOException;
    }

    record Snapshot<T>(Instant checkedAt, Instant lastSuccess, List<T> observations) {}
}
