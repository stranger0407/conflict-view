package com.conflictview;

import java.io.IOException;
import java.net.URI;
import javax.net.ssl.HttpsURLConnection;

final class IndicatorHttp {
    private static final int LIMIT = 2_000_000;

    private IndicatorHttp() {}

    static byte[] get(URI endpoint, String accept) throws IOException {
        var connection = (HttpsURLConnection) endpoint.toURL().openConnection();
        connection.setConnectTimeout(5000);
        connection.setReadTimeout(15000);
        connection.setInstanceFollowRedirects(false);
        connection.setRequestProperty("Accept", accept);
        connection.setRequestProperty("User-Agent", "ConflictView/2.0 (+https://github.com/stranger0407/conflict-view)");
        try {
            int status = connection.getResponseCode();
            if (status != 200) throw new IOException("Unexpected HTTP status " + status);
            try (var body = connection.getInputStream()) {
                byte[] bytes = body.readNBytes(LIMIT + 1);
                if (bytes.length > LIMIT) throw new IOException("Indicator size limit exceeded");
                return bytes;
            }
        } finally {
            connection.disconnect();
        }
    }
}
