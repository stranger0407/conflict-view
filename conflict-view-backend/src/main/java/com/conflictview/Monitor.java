package com.conflictview;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
class Monitor {
    private static final Logger LOG = LoggerFactory.getLogger(Monitor.class);
    private static final int MAX_REPORTS = 400;
    private final Clock clock;
    private final RssReader reader;
    private final Catalog catalog;
    private volatile Snapshot current;

    Monitor(Clock clock, RssReader reader, Catalog catalog,
            @Value("${conflictview.feeds.enabled:true}") boolean enabled) {
        this.clock = clock;
        this.reader = reader;
        this.catalog = catalog;
        current = new Snapshot(catalog, null, null, 0, enabled ? Feed.SOURCES.size() : 0, List.of());
    }

    Snapshot snapshot() {
        return current;
    }

    // Publish once after the collection window, never one partially updated source at a time.
    synchronized void refresh() throws InterruptedException {
        var now = clock.instant();
        var jobs = Feed.SOURCES.stream()
                .<Callable<List<Feed.Article>>>map(feed -> () -> reader.load(feed, now)).toList();
        var retained = new LinkedHashMap<URI, Feed.Article>();
        current.reports().stream().filter(r -> r.publishedAt().isAfter(now.minus(Duration.ofDays(7))))
                .forEach(r -> retained.put(r.url(), r));

        int successful = 0;
        var executor = Executors.newVirtualThreadPerTaskExecutor();
        try {
            var results = executor.invokeAll(jobs, 16, TimeUnit.SECONDS);
            for (int i = 0; i < results.size(); i++) {
                var result = results.get(i);
                if (result.isCancelled()) continue;
                try {
                    result.get().forEach(r -> retained.put(r.url(), r));
                    successful++;
                } catch (ExecutionException ex) {
                    LOG.warn("Feed {} unavailable: {}", Feed.SOURCES.get(i).endpoint(),
                            ex.getCause().getClass().getSimpleName());
                }
            }
        } finally {
            executor.shutdownNow();
        }

        var articles = retained.values().stream()
                .sorted(Comparator.comparing(Feed.Article::publishedAt).reversed()
                        .thenComparing(Feed.Article::url))
                .limit(MAX_REPORTS).toList();
        var completed = clock.instant();
        current = new Snapshot(catalog, completed, successful == 0 ? current.lastSuccess() : completed,
                successful, jobs.size(), articles);
        LOG.info("Refreshed {}/{} feeds, {} matching reports", successful, jobs.size(), articles.size());
    }

    record Snapshot(Catalog catalog, Instant checkedAt, Instant lastSuccess,
                    int feedsOnline, int feedsTotal, List<Feed.Article> reports) {}
}
