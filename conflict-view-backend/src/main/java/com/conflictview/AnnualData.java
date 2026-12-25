package com.conflictview;

import java.time.Clock;
import org.springframework.stereotype.Service;

@Service
class AnnualData {
    final DailySeries<WorldBankReader.Count> displaced;
    final DailySeries<WorldBankReader.Observation> refugees;
    final DailySeries<IndicatorReader.Point> mortality;
    final DailySeries<IndicatorReader.Point> economy;

    AnnualData(Clock clock, WorldBankReader origins, IndicatorReader reader) {
        displaced = new DailySeries<>("UNHCR / IDMC", clock, origins::internalDisplacement);
        refugees = new DailySeries<>("UNHCR", clock, origins::fetch);
        mortality = new DailySeries<>("UCDP", clock, reader::mortality);
        economy = new DailySeries<>("World Bank", clock, reader::economy);
    }

    Indicators indicators() {
        return new Indicators(mortality.snapshot(), economy.snapshot());
    }

    record Indicators(DailySeries.Snapshot<IndicatorReader.Point> mortality,
                      DailySeries.Snapshot<IndicatorReader.Point> economy) {}
}
