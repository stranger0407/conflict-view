package com.conflictview;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class RefugeeContextTests {
    private final Catalog catalog = new CatalogConfig().catalog(new ObjectMapper().findAndRegisterModules());
    private final WorldBankReader reader = new WorldBankReader(new ObjectMapper(), catalog);

    RefugeeContextTests() throws IOException {}

    @Test
    void filtersAggregatesAndMissingDataButKeepsZeroAndSortsNewestFirst() throws Exception {
        var rows = reader.parse(response("0"));
        assertThat(rows).containsExactly(new WorldBankReader.Observation("SD", 2025, 0),
                new WorldBankReader.Observation("SD", 2024, 13));
    }

    @Test
    void rejectsIncompleteOrInvalidResponses() {
        assertThatThrownBy(() -> reader.parse(response("-3"))).isInstanceOf(IOException.class);
        assertThatThrownBy(() -> reader.parse("[{},[]]".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(IOException.class);
    }

    @Test
    void distinguishesInternalDisplacementFromRefugees() throws Exception {
        var data = new String(response("11"), StandardCharsets.UTF_8)
                .replace("SM.POP.RHCR.EO", "SM.POP.IDPC").getBytes(StandardCharsets.UTF_8);
        assertThat(reader.parseCounts(data, "SM.POP.IDPC").getFirst().count()).isEqualTo(11);
        assertThatThrownBy(() -> reader.parse(data)).isInstanceOf(IOException.class);
    }

    private byte[] response(String value) {
        return """
                [{"pages":1,"total":4},[
                {"indicator":{"id":"SM.POP.RHCR.EO"},"country":{"id":"SD"},"date":"2024","value":13},
                {"country":{"id":"1W"},"date":"2025","value":20},
                {"country":{"id":"ML"},"date":"2025","value":null},
                {"indicator":{"id":"SM.POP.RHCR.EO"},"country":{"id":"SD"},"date":"2025","value":%s}]]
                """.formatted(value).getBytes(StandardCharsets.UTF_8);
    }

    @Test
    void retainsLastSuccessAndRetriesOnNextTick() throws Exception {
        var clock = mock(Clock.class);
        var source = mock(WorldBankReader.class);
        var rows = List.of(new WorldBankReader.Observation("SD", 2025, 51));
        var start = Instant.parse("2026-01-01T00:00:00Z");
        when(clock.instant()).thenReturn(start);
        when(source.fetch()).thenReturn(rows).thenThrow(new IOException()).thenReturn(rows);
        var context = new DailySeries<>("refugees", clock, source::fetch);
        context.refreshIfDue();
        context.refreshIfDue();
        verify(source, times(1)).fetch();
        var tomorrow = start.plus(Duration.ofDays(1));
        when(clock.instant()).thenReturn(tomorrow);
        context.refreshIfDue();
        assertThat(context.snapshot()).isEqualTo(new DailySeries.Snapshot<>(tomorrow, start, rows));
        context.refreshIfDue();
        assertThat(context.snapshot().lastSuccess()).isEqualTo(tomorrow);
    }
}
