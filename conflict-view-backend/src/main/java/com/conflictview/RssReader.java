package com.conflictview;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.GZIPInputStream;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import org.springframework.stereotype.Component;
import org.w3c.dom.Element;
import org.xml.sax.SAXException;

@Component
class RssReader {
    private static final int LIMIT = 2_000_000;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();
    private final List<Catalog.Matcher> matchers;

    RssReader(Catalog catalog) {
        this.matchers = catalog.matchers();
    }

    List<Feed.Article> load(Feed feed, Instant now)
            throws IOException, InterruptedException, ParserConfigurationException, SAXException {
        var request = HttpRequest.newBuilder(feed.endpoint())
                .header("User-Agent", "ConflictView/2.0 (+https://github.com/stranger0407/conflict-view)")
                .timeout(Duration.ofSeconds(12)).build();
        var response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
        try (var stream = response.body()) {
            if (response.statusCode() != 200) throw new IOException("Feed status " + response.statusCode());
            String encoding = response.headers().firstValue("Content-Encoding").orElse("identity");
            byte[] bytes = decode(stream, encoding);

            return parse(feed, bytes, now);
        }
    }

    static byte[] decode(InputStream body, String encoding) throws IOException {
        try (var input = "gzip".equalsIgnoreCase(encoding) ? new GZIPInputStream(body) : body) {
            var bytes = input.readNBytes(LIMIT + 1);
            if (bytes.length > LIMIT) throw new IOException("Feed exceeds size limit");
            return bytes;
        }
    }

    List<Feed.Article> parse(Feed feed, byte[] bytes, Instant now)
            throws IOException, SAXException, ParserConfigurationException {
        var factory = DocumentBuilderFactory.newInstance();
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        factory.setExpandEntityReferences(false);
        factory.setXIncludeAware(false);
        var builder = factory.newDocumentBuilder();
        builder.setErrorHandler(new org.xml.sax.helpers.DefaultHandler());
        var document = builder.parse(new ByteArrayInputStream(bytes));
        var items = document.getElementsByTagName("item");
        if (items.getLength() == 0) throw new IOException("No RSS items");
        var articles = new ArrayList<Feed.Article>();
        for (int i = 0; i < Math.min(items.getLength(), 250); i++) {
            var item = (Element) items.item(i);
            String title = field(item, "title");
            if (title.isBlank() || title.length() > 500) continue;
            try {
                Instant date = ZonedDateTime.parse(field(item, "pubDate"), DateTimeFormatter.RFC_1123_DATE_TIME).toInstant();
                if (date.isAfter(now) || date.isBefore(now.minus(Duration.ofDays(7)))) continue;
                URI url = URI.create(field(item, "link").split("[#?]", 2)[0]).normalize();
                if (!feed.accepts(url) || url.getPath().length() < 2) continue;
                var ids = matchers.stream().filter(m -> m.matches(title)).map(Catalog.Matcher::id).toList();
                if (!ids.isEmpty()) articles.add(new Feed.Article(title, url, feed.name(), date, ids));
            } catch (DateTimeParseException | IllegalArgumentException ignored) {
                // One malformed publisher item should not discard its siblings.
            }
        }
        return List.copyOf(articles);
    }

    private String field(Element item, String tag) {
        var child = item.getElementsByTagName(tag).item(0);
        return child == null ? "" : child.getTextContent().strip();
    }
}
