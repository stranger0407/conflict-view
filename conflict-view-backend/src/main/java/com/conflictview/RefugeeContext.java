package com.conflictview;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
class RefugeeContext {
    private static final Logger LOG = LoggerFactory.getLogger(RefugeeContext.class);
    private final Clock clock;
    private final WorldBankReader reader;
    private volatile Snapshot current = new Snapshot(null, null, List.of());

    RefugeeContext(Clock clock, WorldBankReader reader) {
        this.clock = clock;
        this.reader = reader;
    }

    Snapshot snapshot() {
        return current;
    }

    // Daily on success. After a failed refresh keep serving the previous rows and retry hourly.
    synchronized void refreshIfDue() {
        var last = current.lastSuccess();
        if (last != null && clock.instant().isBefore(last.plus(Duration.ofDays(1)))) return;
        try {
            var observations = reader.fetch();
            var now = clock.instant();
            current = new Snapshot(now, now, observations);
            LOG.info("Loaded {} annual refugee observations", observations.size());
        } catch (IOException ex) {
            current = new Snapshot(clock.instant(), last, current.observations());
            LOG.warn("Refugee statistics unavailable: {}", ex.getClass().getSimpleName());
        }
    }

    record Snapshot(Instant checkedAt, Instant lastSuccess, List<WorldBankReader.Observation> observations) {}
}
