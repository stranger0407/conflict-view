package com.conflictview;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.xml.sax.SAXException;

@SpringBootTest(properties = "conflictview.feeds.enabled=false")
@AutoConfigureMockMvc
class MonitorTests {
    private static final Instant NOW = Instant.parse("2026-06-09T10:00:00Z");
    @Autowired MockMvc mvc;
    @Autowired Catalog catalog;
    @Autowired RssReader reader;

    @Test
    void startsOfflineAndHonorsValidators() throws Exception {
        var response = mvc.perform(get("/api/v1/snapshot")).andExpect(status().isOk())
                .andExpect(jsonPath("$.catalog.cases.length()").value(24))
                .andExpect(jsonPath("$.catalog.cases[0].guide.timeline[0].title").value("1991"))
                .andExpect(jsonPath("$.catalog.cases[0].guide.sources[0].url").isString())
                .andExpect(jsonPath("$.feedsTotal").value(0))
                .andExpect(jsonPath("$.reports").isEmpty()).andReturn().getResponse();
        mvc.perform(get("/api/v1/snapshot").header("If-None-Match", response.getHeader("ETag")))
                .andExpect(status().isNotModified());
        mvc.perform(get("/api/v1/indicators")).andExpect(status().isOk())
                .andExpect(jsonPath("$.mortality.observations").isEmpty())
                .andExpect(jsonPath("$.economy.observations").isEmpty());
        mvc.perform(get("/api/v1/displacement")).andExpect(status().isOk())
                .andExpect(jsonPath("$.observations").isEmpty());
        mvc.perform(get("/api/v1/refugees")).andExpect(status().isOk())
                .andExpect(jsonPath("$.observations").isEmpty());
        mvc.perform(get("/actuator/health")).andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void matchesWholeWordsAndRejectsWrongDomainsAndInvalidDates() throws Exception {
        var rss = "<rss><channel>" +
                item("Sudan and Ukraine", "https://www.bbc.com/news/a?ref=feed", "09") +
                item("Somalia", "https://bbc.com.example.com/a", "09") +
                item("Ukraine", "javascript:alert(1)", "09") +
                item("Ukraine", "https://www.bbc.com/news/b", "10") +
                item("Ukraine", "https://www.bbc.com/news/c", "01") +
                item("Somalia", "https://www.bbc.com/news/d", "09") +
                "</channel></rss>";
        var parsed = reader.parse(Feed.SOURCES.getFirst(), rss.getBytes(StandardCharsets.UTF_8), NOW);
        assertThat(parsed).hasSize(2);
        assertThat(parsed.getFirst().caseIds()).containsExactly("ukraine", "sudan");
        assertThat(parsed.getFirst().url()).hasToString("https://www.bbc.com/news/a");
        assertThat(parsed.getLast().caseIds()).containsExactly("somalia");
    }

    private String item(String title, String link, String day) {
        return "<item><title>" + title + "</title><link>" + link +
                "</link><pubDate>" + day + " Jun 2026 08:00:00 GMT</pubDate></item>";
    }

    @Test
    void boundsDecodedGzip() throws IOException {
        var buffer = new java.io.ByteArrayOutputStream();
        try (var gzip = new java.util.zip.GZIPOutputStream(buffer)) {
            gzip.write(new byte[2_000_001]);
        }
        assertThatThrownBy(() -> RssReader.decode(new java.io.ByteArrayInputStream(buffer.toByteArray()), "gzip"))
                .isInstanceOf(IOException.class).hasMessageContaining("size limit");
    }

    @Test
    void refusesDocumentTypes() {
        var xml = "<!DOCTYPE rss><rss/>";
        assertThatThrownBy(() -> reader.parse(Feed.SOURCES.getFirst(), xml.getBytes(StandardCharsets.UTF_8), NOW))
                .isInstanceOf(SAXException.class);
    }

    @Test
    void deduplicatesAndKeepsLastKnownResultsAfterOutage() throws Exception {
        var fixture = new RssReader(catalog) {
            boolean offline;

            @Override
            List<Feed.Article> load(Feed feed, Instant now) throws IOException {
                if (offline || !feed.name().equals("BBC News")) throw new IOException();
                return List.of(new Feed.Article("Ukraine", URI.create("https://bbc.com/news/a"),
                        feed.name(), now, List.of("ukraine")));
            }
        };
        var monitor = new Monitor(Clock.fixed(NOW, ZoneOffset.UTC), fixture, catalog, true);
        monitor.refresh();
        assertThat(monitor.snapshot().feedsOnline()).isPositive();
        assertThat(monitor.snapshot().reports()).hasSize(1);
        fixture.offline = true;
        monitor.refresh();
        assertThat(monitor.snapshot().feedsOnline()).isZero();
        assertThat(monitor.snapshot().lastSuccess()).isEqualTo(NOW);
        assertThat(monitor.snapshot().reports()).hasSize(1);
    }
}
