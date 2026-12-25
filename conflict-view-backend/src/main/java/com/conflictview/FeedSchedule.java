package com.conflictview;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "conflictview.feeds.enabled", havingValue = "true")
class FeedSchedule {
    private final Monitor monitor;
    private final RefugeeContext refugees;

    FeedSchedule(Monitor monitor, RefugeeContext refugees) {
        this.refugees = refugees;
        this.monitor = monitor;
    }

    @Scheduled(fixedDelayString = "PT1H", initialDelay = 1200)
    void refreshRefugees() {
        refugees.refreshIfDue();
    }

    @Scheduled(fixedDelayString = "${conflictview.feeds.interval}", initialDelay = 500)
    void refresh() throws InterruptedException {
        monitor.refresh();
    }
}
