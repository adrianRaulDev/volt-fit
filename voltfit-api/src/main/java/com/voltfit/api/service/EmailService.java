package com.voltfit.api.service;

import com.voltfit.api.domain.entity.MailSettings;
import com.voltfit.api.repository.MailSettingsRepository;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Properties;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private static final String BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

    private final JavaMailSender defaultMailSender;
    private final MailSettingsRepository mailSettingsRepository;
    private final EmailTemplateService templateService;
    private final RestClient restClient = buildRestClient();

    @Value("${app.mail.from}")
    private String defaultFromAddress;

    @Async
    public void sendHtmlEmail(String to, String subject, String htmlBody) {
        try {
            sendNow(to, subject, htmlBody);
            log.info("E-mail enviado com sucesso para {}", to);
        } catch (RuntimeException ex) {
            log.error("Falha ao enviar e-mail para {}: {}", to, ex.getMessage());
        }
    }

    public void sendTestEmailSync(String to) {
        sendNow(
                to,
                "⚡ [VOLT.FIT] Teste de configuração de e-mail concluído",
                templateService.buildTestEmail()
        );
    }

    private void sendNow(String to, String subject, String htmlBody) {
        MailSettings cfg = mailSettingsRepository.findById(MailSettings.SINGLETON_ID).orElse(null);

        if (cfg != null && cfg.isEnabled() && isBrevoApiKey(cfg.getSmtpPassword())) {
            sendViaBrevoApi(cfg, to, subject, htmlBody);
            return;
        }

        ResolvedSender resolved = resolveSmtpSender(cfg);
        try {
            MimeMessage message = resolved.sender().createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(resolved.fromAddress());
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            resolved.sender().send(message);
        } catch (MessagingException | RuntimeException ex) {
            throw new IllegalArgumentException("Falha no envio SMTP: " + ex.getMessage());
        }
    }

    private void sendViaBrevoApi(MailSettings cfg, String to, String subject, String htmlBody) {
        SenderInfo sender = parseSender(resolveFromAddress(cfg));

        Map<String, Object> payload = Map.of(
                "sender", Map.of("name", sender.name(), "email", sender.email()),
                "to", List.of(Map.of("email", to.trim())),
                "subject", subject,
                "htmlContent", htmlBody
        );

        try {
            restClient.post()
                    .uri(BREVO_API_URL)
                    .header("api-key", cfg.getSmtpPassword().trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            throw new IllegalArgumentException(
                    "Falha na API Brevo (" + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString()
            );
        } catch (RuntimeException ex) {
            throw new IllegalArgumentException("Falha ao conectar à API Brevo: " + ex.getMessage());
        }
    }

    private ResolvedSender resolveSmtpSender(MailSettings cfg) {
        if (cfg != null && cfg.isEnabled() && cfg.getSmtpHost() != null && !cfg.getSmtpHost().isBlank()) {
            JavaMailSenderImpl custom = new JavaMailSenderImpl();
            custom.setHost(cfg.getSmtpHost().trim());
            custom.setPort(cfg.getSmtpPort() != null ? cfg.getSmtpPort() : 587);
            custom.setUsername(cfg.getSmtpUsername());
            custom.setPassword(cfg.getSmtpPassword());
            custom.setDefaultEncoding("UTF-8");

            Properties props = custom.getJavaMailProperties();
            props.put("mail.transport.protocol", "smtp");
            props.put("mail.smtp.auth", String.valueOf(cfg.isSmtpAuth()));
            props.put("mail.smtp.starttls.enable", String.valueOf(cfg.isStarttls()));
            props.put("mail.smtp.connectiontimeout", "8000");
            props.put("mail.smtp.timeout", "8000");
            props.put("mail.smtp.writetimeout", "8000");

            return new ResolvedSender(custom, resolveFromAddress(cfg));
        }
        return new ResolvedSender(defaultMailSender, defaultFromAddress);
    }

    private String resolveFromAddress(MailSettings cfg) {
        if (cfg.getFromAddress() != null && !cfg.getFromAddress().isBlank()) {
            return cfg.getFromAddress().trim();
        }
        if (cfg.getSmtpUsername() != null && !cfg.getSmtpUsername().isBlank()) {
            return cfg.getSmtpUsername().trim();
        }
        return defaultFromAddress;
    }

    private boolean isBrevoApiKey(String secret) {
        return secret != null && secret.trim().startsWith("xkeysib-");
    }

    private SenderInfo parseSender(String rawFrom) {
        try {
            InternetAddress[] parsed = InternetAddress.parse(rawFrom, false);
            if (parsed.length > 0 && parsed[0].getAddress() != null && !parsed[0].getAddress().isBlank()) {
                String email = parsed[0].getAddress().trim();
                String personal = parsed[0].getPersonal();
                String name = (personal != null && !personal.isBlank()) ? personal.trim() : "VOLT.FIT";
                return new SenderInfo(name, email);
            }
        } catch (AddressException ignored) {
            // fallback abaixo
        }
        return new SenderInfo("VOLT.FIT", rawFrom.trim());
    }

    private static RestClient buildRestClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(15));
        return RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    private record ResolvedSender(JavaMailSender sender, String fromAddress) {}
    private record SenderInfo(String name, String email) {}
}