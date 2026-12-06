package com.voltfit.api.service;

import com.voltfit.api.domain.entity.MailSettings;
import com.voltfit.api.repository.MailSettingsRepository;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.Properties;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender defaultMailSender;
    private final MailSettingsRepository mailSettingsRepository;
    private final EmailTemplateService templateService;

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
                "⚡ [VOLT.FIT] Teste de configuração SMTP concluído",
                templateService.buildTestEmail()
        );
    }

    private void sendNow(String to, String subject, String htmlBody) {
        ResolvedSender resolved = resolveSender();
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

    private ResolvedSender resolveSender() {
        MailSettings cfg = mailSettingsRepository.findById(MailSettings.SINGLETON_ID).orElse(null);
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

            String from = (cfg.getFromAddress() != null && !cfg.getFromAddress().isBlank())
                    ? cfg.getFromAddress().trim()
                    : (cfg.getSmtpUsername() != null && !cfg.getSmtpUsername().isBlank()
                        ? cfg.getSmtpUsername().trim()
                        : defaultFromAddress);

            return new ResolvedSender(custom, from);
        }
        return new ResolvedSender(defaultMailSender, defaultFromAddress);
    }

    private record ResolvedSender(JavaMailSender sender, String fromAddress) {}
}
