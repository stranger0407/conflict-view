package com.conflictview;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static com.conflictview.IndicatorReader.Metric.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class IndicatorReaderTests {
    private static final String HEADER = "entity,code,year,number_deaths_ongoing_conflicts_per_capita__conflict_type_all,owid_region\n";
    private final ObjectMapper json = new ObjectMapper().findAndRegisterModules();
    private final IndicatorReader reader = new IndicatorReader(new CatalogConfig().catalog(json), json);

    IndicatorReaderTests() throws IOException {}

    @Test
    void readsQuotedNamesMapsIsoCodesAndPreservesReportedZeroes() throws IOException {
        var bytes = (HEADER + """
                "Congo, Dem. Rep.",COD,2025,0.25,Africa
                Taiwan,TWN,2025,0,Asia
                Sudan,SDN,2020,1,Africa
                Sudan,SDN,2024,,Africa
                World,OWID_WRL,2025,2,World
                """).getBytes(StandardCharsets.UTF_8);
        assertThat(reader.parseMortality(bytes)).containsExactly(
                new IndicatorReader.Point("CD", 2025, MORTALITY, 0.25),
                new IndicatorReader.Point("TW", 2025, MORTALITY, 0));
    }

    @Test
    void rejectsWrongSeriesDuplicatesNegativeAndNonFiniteRates() {
        String row = "Ukraine,UKR,2025,5,Europe\n";
        for (String csv : new String[]{HEADER.replace("type_all", "type_other") + row, HEADER + row + row,
                HEADER + row.replace(",5,", ",-5,"), HEADER + row.replace(",5,", ",NaN,")}) {
            assertThatThrownBy(() -> reader.parseMortality(csv.getBytes(StandardCharsets.UTF_8)))
                    .isInstanceOf(IOException.class);
        }
    }

    @Test
    void keepsEconomicContractionsAndMissingYearsDistinct() throws IOException {
        var json = """
                [{"pages":1,"total":3},[
                {"countryiso3code":"SDN","indicator":{"id":"NY.GDP.MKTP.KD.ZG"},"date":"2024","value":-8.2},
                {"countryiso3code":"SDN","indicator":{"id":"FP.CPI.TOTL.ZG"},"date":"2024","value":null},
                {"countryiso3code":"SDN","indicator":{"id":"FP.CPI.TOTL.ZG"},"date":"2023","value":17.2}]]
                """;
        assertThat(reader.parseEconomy(json.getBytes(StandardCharsets.UTF_8))).containsExactly(
                new IndicatorReader.Point("SD", 2024, GDP, -8.2),
                new IndicatorReader.Point("SD", 2023, INFLATION, 17.2));
        assertThatThrownBy(() -> reader.parseEconomy(json.replace("pages\":1", "pages\":2")
                .getBytes(StandardCharsets.UTF_8))).isInstanceOf(IOException.class);
    }
}
