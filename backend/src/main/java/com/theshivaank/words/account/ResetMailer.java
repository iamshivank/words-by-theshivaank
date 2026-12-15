package com.theshivaank.words.account;

import com.theshivaank.words.config.AppProperties;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class ResetMailer {
    private final String from;
    private final String apiKey;
    private final String resetUrl;
    private final RestClient client;

    public ResetMailer(AppProperties props, @Value("${RESEND_API_KEY:}") String apiKey,
            @Value("${PASSWORD_RESET_FROM:}") String from) {
        this.from = from.strip();
        this.apiKey = apiKey.strip();
        this.resetUrl = props.publicUrl().replaceAll("/+$", "") + "/login#reset=";
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    public boolean configured() {
        return !apiKey.isBlank() && !from.isBlank();
    }

    public void send(String recipient, String token) {
        String text = """
                Follow this link to choose a new password for your Words desk.

                %s

                This link expires in 15 minutes and can be used once.
                If you didn't request a password reset, you can ignore this email.
                """.formatted(resetUrl + token);
        client.post().uri("https://api.resend.com/emails")
                .headers(h -> h.setBearerAuth(apiKey))
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("from", from, "to", List.of(recipient),
                        "subject", "Reset your Words password", "text", text))
                .retrieve().toBodilessEntity();
    }
}
