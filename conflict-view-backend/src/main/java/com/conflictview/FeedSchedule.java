package com.conflictview;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "conflictview.feeds.enabled", havingValue = "true")
class FeedSchedule {
    private final Monitor monitor;
    private final AnnualData annual;

    FeedSchedule(Monitor monitor, AnnualData annual) {
        this.annual = annual;
        this.monitor = monitor;
    }

    @Scheduled(fixedRateString = "PT1H", initialDelay = 1200)
    void refreshRefugees() {
        annual.refugees.refreshIfDue();
    }

    @Scheduled(fixedRateString = "PT1H", initialDelay = 1300)
    void refreshMortality() {
        annual.mortality.refreshIfDue();
    }

    @Scheduled(fixedRateString = "PT1H", initialDelay = 1400)
    void refreshEconomy() {
        annual.economy.refreshIfDue();
    }

    @Scheduled(fixedRateString = "PT1H", initialDelay = 1800)
    void refreshDisplacement() {
        annual.displaced.refreshIfDue();
    }

    @Scheduled(fixedDelayString = "${conflictview.feeds.interval}", initialDelay = 500)
    void refresh() throws InterruptedException {
        monitor.refresh();
    }
}
