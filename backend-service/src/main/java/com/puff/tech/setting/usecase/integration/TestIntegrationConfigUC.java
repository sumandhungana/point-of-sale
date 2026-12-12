package com.puff.tech.setting.usecase.integration;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.IntegrationConfigEntity;
import com.puff.tech.setting.repository.IntegrationConfigRepository;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;

@Singleton
public class TestIntegrationConfigUC implements MonoUC<TestIntegrationConfigRequest, TestIntegrationConfigResponse> {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final HttpClient HTTP_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private final IntegrationConfigRepository repository;

    public TestIntegrationConfigUC(IntegrationConfigRepository repository) {
        this.repository = repository;
    }

    @Override
    public Mono<TestIntegrationConfigResponse> execute(TestIntegrationConfigRequest request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null || request == null) {
            return Mono.error(new IllegalArgumentException("Test payload and organization context are required"));
        }

        Mono<IntegrationConfigEntity> storedMono = request.id() != null
                ? repository.findByIdAndMemberId(request.id(), memberId).defaultIfEmpty(new IntegrationConfigEntity())
                : Mono.just(new IntegrationConfigEntity());

        return storedMono.flatMap(stored -> Mono.fromCallable(() -> runTest(merge(request, stored)))
                .subscribeOn(Schedulers.boundedElastic()));
    }

    private ResolvedConfig merge(TestIntegrationConfigRequest req, IntegrationConfigEntity stored) {
        String category = firstNonBlank(req.category(), stored.getCategory(), "API").toUpperCase();
        return new ResolvedConfig(
                category,
                firstNonBlank(req.provider(), stored.getProvider(), ""),
                firstNonBlank(req.endpointUrl(), stored.getEndpointUrl(), ""),
                firstNonBlank(req.authType(), stored.getAuthType(), "NONE"),
                firstNonBlank(req.apiKey(), stored.getApiKey(), ""),
                firstNonBlank(req.apiSecret(), stored.getApiSecret(), ""),
                firstNonBlank(req.token(), stored.getToken(), ""),
                firstNonBlank(req.username(), stored.getUsername(), ""),
                firstNonBlank(req.password(), stored.getPassword(), ""),
                firstNonBlank(req.senderId(), stored.getSenderId(), ""),
                firstNonBlank(req.smtpHost(), stored.getSmtpHost(), "smtp.gmail.com"),
                req.smtpPort() != null ? req.smtpPort() : (stored.getSmtpPort() != null ? stored.getSmtpPort() : 587),
                req.useTls() != null ? req.useTls() : (stored.getUseTls() == null || stored.getUseTls()),
                firstNonBlank(req.httpMethod(), stored.getHttpMethod(), "GET"),
                firstNonBlank(req.headersJson(), stored.getHeadersJson(), ""),
                firstNonBlank(req.testTarget(), stored.getTestTarget(), ""),
                firstNonBlank(req.sampleMessage(), stored.getSampleMessage(), "")
        );
    }

    private TestIntegrationConfigResponse runTest(ResolvedConfig cfg) {
        long start = System.currentTimeMillis();
        try {
            if ("GMAIL".equals(cfg.category())) {
                return testGmailSmtp(cfg, start);
            }
            return testHttpEndpoint(cfg, start);
        } catch (Exception ex) {
            long elapsed = System.currentTimeMillis() - start;
            return new TestIntegrationConfigResponse(
                    false,
                    null,
                    elapsed,
                    "Connection test failed: " + ex.getMessage(),
                    ex.getClass().getSimpleName()
            );
        }
    }

    private TestIntegrationConfigResponse testHttpEndpoint(ResolvedConfig cfg, long start) throws Exception {
        if (cfg.endpointUrl().isBlank()) {
            return new TestIntegrationConfigResponse(false, null, 0L, "Endpoint / SMS API URL is required", "");
        }

        URI uri = URI.create(cfg.endpointUrl().trim());
        HttpRequest.Builder builder = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(10));

        String auth = cfg.authType().trim().toUpperCase();
        if ("BEARER_TOKEN".equals(auth) && !cfg.token().isBlank()) {
            builder.header("Authorization", "Bearer " + cfg.token().trim());
        } else if ("BASIC_AUTH".equals(auth) && (!cfg.username().isBlank() || !cfg.password().isBlank())) {
            String raw = cfg.username() + ":" + cfg.password();
            String encoded = Base64.getEncoder().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
            builder.header("Authorization", "Basic " + encoded);
        } else if ("API_KEY".equals(auth) && !cfg.apiKey().isBlank()) {
            builder.header("X-API-Key", cfg.apiKey().trim());
            if (!cfg.apiSecret().isBlank()) {
                builder.header("X-API-Secret", cfg.apiSecret().trim());
            }
        } else if ("SMS".equals(cfg.category()) && !cfg.token().isBlank()) {
            builder.header("Authorization", "Bearer " + cfg.token().trim());
        }

        if (!cfg.headersJson().isBlank()) {
            try {
                Map<String, String> extraHeaders = MAPPER.readValue(cfg.headersJson(), new TypeReference<>() {});
                extraHeaders.forEach((k, v) -> {
                    if (k != null && !k.isBlank() && v != null) {
                        builder.header(k.trim(), v);
                    }
                });
            } catch (Exception ignored) {
                // Ignore malformed optional custom headers during probe
            }
        }

        if ("SMS".equals(cfg.category()) && "POST".equalsIgnoreCase(cfg.httpMethod())) {
            String jsonBody = MAPPER.writeValueAsString(Map.of(
                    "token", cfg.token(),
                    "from", cfg.senderId(),
                    "to", cfg.testTarget(),
                    "text", cfg.sampleMessage().isBlank() ? "KhataBook POS Test SMS" : cfg.sampleMessage()
            ));
            builder.header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
        } else if ("POST".equalsIgnoreCase(cfg.httpMethod())) {
            builder.header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(
                            cfg.sampleMessage().isBlank() ? "{}" : cfg.sampleMessage()
                    ));
        } else {
            builder.GET();
        }

        HttpResponse<String> response = HTTP_CLIENT.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        long elapsed = System.currentTimeMillis() - start;
        int code = response.statusCode();
        String body = response.body() != null ? response.body() : "";
        String snippet = body.length() > 300 ? body.substring(0, 300) + "..." : body;
        boolean ok = code >= 200 && code < 400;

        return new TestIntegrationConfigResponse(
                ok,
                code,
                elapsed,
                ok ? "Connected successfully (HTTP " + code + ")" : "Endpoint responded with HTTP " + code,
                snippet
        );
    }

    private TestIntegrationConfigResponse testGmailSmtp(ResolvedConfig cfg, long start) throws IOException {
        if (cfg.username().isBlank() || cfg.password().isBlank()) {
            return new TestIntegrationConfigResponse(
                    false,
                    null,
                    0L,
                    "Gmail address and App Password are required",
                    ""
            );
        }

        String host = cfg.smtpHost().isBlank() ? "smtp.gmail.com" : cfg.smtpHost().trim();
        int port = cfg.smtpPort() > 0 ? cfg.smtpPort() : 587;
        String recipient = cfg.testTarget().isBlank() ? cfg.username().trim() : cfg.testTarget().trim();

        Socket plainSocket = null;
        SSLSocket sslSocket = null;
        try {
            if (port == 465) {
                SSLSocketFactory factory = (SSLSocketFactory) SSLSocketFactory.getDefault();
                sslSocket = (SSLSocket) factory.createSocket();
                sslSocket.connect(new InetSocketAddress(host, port), 8000);
                sslSocket.setSoTimeout(10000);
                sslSocket.startHandshake();
                return executeSmtpConversation(sslSocket, cfg, host, recipient, start, false);
            } else {
                plainSocket = new Socket();
                plainSocket.connect(new InetSocketAddress(host, port), 8000);
                plainSocket.setSoTimeout(10000);
                return executeSmtpConversation(plainSocket, cfg, host, recipient, start, cfg.useTls());
            }
        } finally {
            if (sslSocket != null) try { sslSocket.close(); } catch (IOException ignored) {}
            if (plainSocket != null) try { plainSocket.close(); } catch (IOException ignored) {}
        }
    }

    private TestIntegrationConfigResponse executeSmtpConversation(
            Socket socket,
            ResolvedConfig cfg,
            String host,
            String recipient,
            long start,
            boolean upgradeStartTls
    ) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));

        String greeting = readSmtpResponse(reader);
        if (!greeting.startsWith("220")) {
            return failSmtp(greeting, start);
        }

        sendSmtp(writer, "EHLO localhost");
        String ehlo = readSmtpResponse(reader);
        if (!ehlo.startsWith("250")) {
            return failSmtp(ehlo, start);
        }

        if (upgradeStartTls) {
            sendSmtp(writer, "STARTTLS");
            String startTls = readSmtpResponse(reader);
            if (!startTls.startsWith("220")) {
                return failSmtp(startTls, start);
            }
            SSLSocketFactory factory = (SSLSocketFactory) SSLSocketFactory.getDefault();
            SSLSocket tls = (SSLSocket) factory.createSocket(socket, host, cfg.smtpPort(), true);
            tls.setSoTimeout(10000);
            tls.startHandshake();
            reader = new BufferedReader(new InputStreamReader(tls.getInputStream(), StandardCharsets.UTF_8));
            writer = new BufferedWriter(new OutputStreamWriter(tls.getOutputStream(), StandardCharsets.UTF_8));
            sendSmtp(writer, "EHLO localhost");
            String tlsEhlo = readSmtpResponse(reader);
            if (!tlsEhlo.startsWith("250")) {
                return failSmtp(tlsEhlo, start);
            }
        }

        sendSmtp(writer, "AUTH LOGIN");
        String authPrompt = readSmtpResponse(reader);
        if (!authPrompt.startsWith("334")) {
            return failSmtp(authPrompt, start);
        }

        sendSmtp(writer, Base64.getEncoder().encodeToString(cfg.username().trim().getBytes(StandardCharsets.UTF_8)));
        String userResp = readSmtpResponse(reader);
        if (!userResp.startsWith("334")) {
            return failSmtp(userResp, start);
        }

        sendSmtp(writer, Base64.getEncoder().encodeToString(cfg.password().trim().getBytes(StandardCharsets.UTF_8)));
        String passResp = readSmtpResponse(reader);
        if (!passResp.startsWith("235")) {
            return failSmtp("Gmail SMTP authentication failed: " + passResp, start);
        }

        sendSmtp(writer, "MAIL FROM:<" + cfg.username().trim() + ">");
        String mailFrom = readSmtpResponse(reader);
        if (!mailFrom.startsWith("250")) {
            return failSmtp(mailFrom, start);
        }

        sendSmtp(writer, "RCPT TO:<" + recipient + ">");
        String rcptTo = readSmtpResponse(reader);
        if (!rcptTo.startsWith("250") && !rcptTo.startsWith("251")) {
            return failSmtp(rcptTo, start);
        }

        sendSmtp(writer, "DATA");
        String dataReady = readSmtpResponse(reader);
        if (!dataReady.startsWith("354")) {
            return failSmtp(dataReady, start);
        }

        String displayFrom = cfg.senderId().isBlank() ? "KhataBook Notification" : cfg.senderId();
        String bodyText = cfg.sampleMessage().isBlank()
                ? "This is a verification email from KhataBook POS Gmail Notification Settings."
                : cfg.sampleMessage();

        writer.write("From: " + displayFrom + " <" + cfg.username().trim() + ">\r\n");
        writer.write("To: <" + recipient + ">\r\n");
        writer.write("Subject: KhataBook Notification Test\r\n");
        writer.write("Content-Type: text/plain; charset=UTF-8\r\n\r\n");
        writer.write(bodyText + "\r\n.\r\n");
        writer.flush();

        String queued = readSmtpResponse(reader);
        sendSmtp(writer, "QUIT");

        long elapsed = System.currentTimeMillis() - start;
        boolean ok = queued.startsWith("250");
        return new TestIntegrationConfigResponse(
                ok,
                ok ? 250 : 500,
                elapsed,
                ok ? "Gmail authenticated and test email sent to " + recipient : "SMTP error: " + queued,
                queued
        );
    }

    private static void sendSmtp(BufferedWriter writer, String cmd) throws IOException {
        writer.write(cmd + "\r\n");
        writer.flush();
    }

    private static String readSmtpResponse(BufferedReader reader) throws IOException {
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) {
            if (!sb.isEmpty()) sb.append('\n');
            sb.append(line);
            if (line.length() < 4 || line.charAt(3) != '-') {
                break;
            }
        }
        return sb.toString();
    }

    private static TestIntegrationConfigResponse failSmtp(String details, long start) {
        return new TestIntegrationConfigResponse(
                false,
                535,
                System.currentTimeMillis() - start,
                details,
                details
        );
    }

    private static String firstNonBlank(String preferred, String fallback, String defaultValue) {
        if (preferred != null && !preferred.isBlank()) return preferred.trim();
        if (fallback != null && !fallback.isBlank()) return fallback.trim();
        return defaultValue;
    }

    private record ResolvedConfig(
            String category,
            String provider,
            String endpointUrl,
            String authType,
            String apiKey,
            String apiSecret,
            String token,
            String username,
            String password,
            String senderId,
            String smtpHost,
            int smtpPort,
            boolean useTls,
            String httpMethod,
            String headersJson,
            String testTarget,
            String sampleMessage
    ) {}
}
