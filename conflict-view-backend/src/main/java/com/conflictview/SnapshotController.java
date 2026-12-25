package com.conflictview;

import java.time.Duration;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SnapshotController {
    private final Monitor monitor;
    private final AnnualData annual;

    SnapshotController(Monitor monitor, AnnualData annual) {
        this.annual = annual;
        this.monitor = monitor;
    }

    @GetMapping("/api/v1/snapshot")
    ResponseEntity<Monitor.Snapshot> getSnapshot() {
        var snapshot = monitor.snapshot();
        var revision = "guides-v1-" + snapshot.catalog().asOf() + "-" +
                (snapshot.checkedAt() == null ? "initial" : snapshot.checkedAt().toEpochMilli());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(10)).mustRevalidate())
                .eTag("W/\"" + revision + "\"").body(snapshot);
    }

    @GetMapping("/api/v1/refugees")
    ResponseEntity<DailySeries.Snapshot<WorldBankReader.Observation>> getRefugees() {
        var data = annual.refugees.snapshot();
        var ttl = data.lastSuccess() == null ? Duration.ZERO : Duration.ofMinutes(15);
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(ttl)).body(data);
    }

    @GetMapping("/api/v1/displacement")
    ResponseEntity<DailySeries.Snapshot<WorldBankReader.Count>> getDisplacement() {
        var data = annual.displaced.snapshot();
        var ttl = data.lastSuccess() == null ? Duration.ZERO : Duration.ofMinutes(15);
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(ttl)).body(data);
    }

    @GetMapping("/api/v1/indicators")
    ResponseEntity<AnnualData.Indicators> getIndicators() {
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(annual.indicators());
    }

    @GetMapping("/actuator/health")
    Map<String, Object> health() {
        var snapshot = monitor.snapshot();
        return Map.of("status", "UP", "cases", snapshot.catalog().cases().size(),
                "feedsOnline", snapshot.feedsOnline(), "reports", snapshot.reports().size());
    }
}
