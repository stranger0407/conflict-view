package com.conflictview;

import java.net.URI;
import java.time.Instant;
import java.util.List;

record Feed(String name, URI endpoint, String publisherDomain) {
    static final List<Feed> SOURCES = List.of(
        bbc("world"), bbc("world/africa"), bbc("world/asia"),
        bbc("world/middle_east"), bbc("world/europe"),
        new Feed("Al Jazeera", URI.create("https://www.aljazeera.com/xml/rss/all.xml"), "aljazeera.com"),
        new Feed("UN News", URI.create("https://news.un.org/feed/subscribe/en/news/all/rss.xml"), "un.org"),
        new Feed("France 24", URI.create("https://www.france24.com/en/rss"), "france24.com")
    );

    private static Feed bbc(String section) {
        return new Feed("BBC News", URI.create("https://feeds.bbci.co.uk/news/" + section + "/rss.xml"), "bbc.com");
    }

    boolean accepts(URI link) {
        if (!"https".equalsIgnoreCase(link.getScheme()) || link.getHost() == null
                || link.getUserInfo() != null || link.getPort() != -1) return false;
        String host = link.getHost().toLowerCase(java.util.Locale.ROOT);
        return belongsTo(host, publisherDomain) || (publisherDomain.equals("bbc.com") && belongsTo(host, "bbc.co.uk"));
    }

    private static boolean belongsTo(String host, String domain) {
        return host.equals(domain) || host.endsWith("." + domain);
    }

    record Article(String title, URI url, String source, Instant publishedAt, List<String> caseIds) {}
}
