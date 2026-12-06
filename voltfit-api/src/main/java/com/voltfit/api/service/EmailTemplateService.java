package com.voltfit.api.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

@Service
public class EmailTemplateService {

    private static final DateTimeFormatter DATE_FMT =
            DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    @Value("${app.cors.allowed-origin:http://localhost:4200}")
    private String allowedOrigin;

    public String buildNewRequestEmail(String name, String email, String goal) {
        String safeName = esc(name);
        String safeEmail = esc(email);
        String safeGoal = esc(goal);
        String now = ZonedDateTime.now(ZoneId.of("America/Sao_Paulo")).format(DATE_FMT);

        String body = """
                <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#cbd5e1;">
                  Um novo atleta solicitou acesso à plataforma e aguarda sua análise no Painel Admin.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="background-color:#0d0d11;border:1px solid #26262f;border-radius:14px;margin-bottom:24px;">
                  <tr>
                    <td style="padding:16px 18px;border-bottom:1px solid #1e1e26;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">Atleta</div>
                      <div style="font-size:16px;font-weight:800;color:#f8fafc;">{{NAME}}</div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 18px;border-bottom:1px solid #1e1e26;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">E-mail cadastrado</div>
                      <div style="font-size:14px;font-family:'JetBrains Mono',Consolas,monospace;color:#b8ff00;">{{EMAIL}}</div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 18px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td width="50%" valign="top">
                            <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">Objetivo</div>
                            <div style="font-size:14px;font-weight:700;color:#f8fafc;">{{GOAL}}</div>
                          </td>
                          <td width="50%" valign="top">
                            <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">Solicitado em</div>
                            <div style="font-size:13px;font-family:'JetBrains Mono',Consolas,monospace;color:#cbd5e1;">{{DATE}}</div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
                """
                .replace("{{NAME}}", safeName)
                .replace("{{EMAIL}}", safeEmail)
                .replace("{{GOAL}}", safeGoal)
                .replace("{{DATE}}", now);

        return wrapLayout(
                "Nova solicitação de conta de " + safeName + " aguardando aprovação.",
                "#ffb020",
                "#291f0b",
                "#664912",
                "NOVA SOLICITAÇÃO",
                "Novo atleta na fila de aprovação",
                body,
                "Abrir Painel Admin →",
                frontendUrl() + "/app/admin"
        );
    }

    public String buildAccountApprovedEmail(String name) {
        String safeName = esc(name);

        String body = """
                <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#cbd5e1;">
                  Olá, <strong style="color:#f8fafc;">{{NAME}}</strong>! Sua conta foi aprovada pelo administrador e o seu acesso já está liberado.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="background-color:#0d0d11;border:1px solid #2b3a0d;border-radius:14px;margin-bottom:24px;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#b8ff00;margin-bottom:10px;">
                        O QUE JÁ ESTÁ PRONTO PARA VOCÊ
                      </div>
                      <div style="font-size:13px;line-height:1.75;color:#cbd5e1;">
                        <strong style="color:#f8fafc;">⚡ Motor Epley 1RM:</strong> sugestão inteligente de carga por RIR com teto seguro de +5%.<br/>
                        <strong style="color:#f8fafc;">📶 Treino Offline (PWA):</strong> registre séries mesmo sem sinal na academia.<br/>
                        <strong style="color:#f8fafc;">📈 Evolução Visual:</strong> gráficos de força, volume semanal e medidas corporais.
                      </div>
                    </td>
                  </tr>
                </table>
                """.replace("{{NAME}}", safeName);

        return wrapLayout(
                "Sua conta no VOLT.FIT foi aprovada! Entre agora e monte seu treino.",
                "#b8ff00",
                "#1b2608",
                "#3d540c",
                "ACESSO LIBERADO",
                "Bem-vindo ao VOLT.FIT, " + safeName + "!",
                body,
                "Entrar na Minha Conta →",
                frontendUrl() + "/login"
        );
    }

    public String buildAccountRejectedEmail(String name, String reason) {
        String safeName = esc(name);
        String safeReason = esc(reason);

        String body = """
                <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#cbd5e1;">
                  Olá, <strong style="color:#f8fafc;">{{NAME}}</strong>. Sua solicitação de acesso ao VOLT.FIT não pôde ser aprovada neste momento.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="background-color:#1c0d11;border:1px solid #5c1d27;border-radius:14px;margin-bottom:24px;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#ff4d5e;margin-bottom:6px;">
                        MOTIVO INFORMADO
                      </div>
                      <div style="font-size:14px;line-height:1.55;color:#f8fafc;">
                        {{REASON}}
                      </div>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 22px;font-size:13px;line-height:1.6;color:#8b8f9e;">
                  Caso ache que houve algum engano, fale com o administrador ou envie uma nova solicitação pelo aplicativo.
                </p>
                """
                .replace("{{NAME}}", safeName)
                .replace("{{REASON}}", safeReason);

        return wrapLayout(
                "Atualização sobre a sua solicitação de conta no VOLT.FIT.",
                "#ff4d5e",
                "#2b1116",
                "#5c1d27",
                "SOLICITAÇÃO RECUSADA",
                "Atualização sobre seu pedido",
                body,
                "Voltar ao VOLT.FIT",
                frontendUrl() + "/login"
        );
    }

    public String buildTestEmail() {
        String now = ZonedDateTime.now(ZoneId.of("America/Sao_Paulo")).format(DATE_FMT);

        String body = """
                <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#cbd5e1;">
                  A conexão com o seu servidor SMTP foi validada com sucesso. O VOLT.FIT já está enviando e-mails reais automaticamente.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="background-color:#0d0d11;border:1px solid #26262f;border-radius:14px;margin-bottom:24px;">
                  <tr>
                    <td width="50%" style="padding:14px 16px;border-right:1px solid #1e1e26;border-bottom:1px solid #1e1e26;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">Status</div>
                      <div style="font-size:14px;font-weight:800;color:#b8ff00;">● Operacional</div>
                    </td>
                    <td width="50%" style="padding:14px 16px;border-bottom:1px solid #1e1e26;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">Disparo</div>
                      <div style="font-size:13px;font-family:'JetBrains Mono',Consolas,monospace;color:#f8fafc;">{{DATE}}</div>
                    </td>
                  </tr>
                  <tr>
                    <td colspan="2" style="padding:14px 16px;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#8b8f9e;margin-bottom:4px;">Fluxos ativos</div>
                      <div style="font-size:13px;color:#cbd5e1;">Alertas de novas solicitações, aprovação de contas e avisos de recusa.</div>
                    </td>
                  </tr>
                </table>
                """.replace("{{DATE}}", now);

        return wrapLayout(
                "Sua configuração SMTP no VOLT.FIT está ativa e funcionando.",
                "#b8ff00",
                "#1b2608",
                "#3d540c",
                "CONEXÃO VALIDADA",
                "SMTP configurado com sucesso",
                body,
                "Abrir Painel Admin →",
                frontendUrl() + "/app/admin"
        );
    }

    private String wrapLayout(
            String preheader,
            String accentColor,
            String badgeBg,
            String badgeBorder,
            String badgeText,
            String title,
            String bodyHtml,
            String ctaLabel,
            String ctaUrl
    ) {
        return """
                <!doctype html>
                <html lang="pt-BR">
                <head>
                  <meta charset="UTF-8" />
                  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
                  <meta name="color-scheme" content="dark" />
                </head>
                <body style="margin:0;padding:0;background-color:#070709;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#f8fafc;">
                  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">{{PREHEADER}}</div>

                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#070709" style="background-color:#070709;padding:32px 14px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                               style="max-width:560px;background-color:#121217;border:1px solid #26262f;border-radius:20px;overflow:hidden;">
                          <!-- Barra superior de destaque -->
                          <tr>
                            <td style="height:4px;background-color:{{ACCENT}};font-size:0;line-height:0;">&nbsp;</td>
                          </tr>

                          <!-- Cabeçalho VOLT.FIT -->
                          <tr>
                            <td style="padding:26px 28px 18px;border-bottom:1px solid #1f1f28;">
                              <table role="presentation" cellpadding="0" cellspacing="0">
                                <tr>
                                  <td align="center" valign="middle"
                                      style="width:34px;height:34px;border-radius:10px;background-color:#b8ff00;color:#070709;font-size:18px;font-weight:900;">
                                    ⚡
                                  </td>
                                  <td style="padding-left:11px;font-size:20px;font-weight:800;letter-spacing:-0.04em;color:#f8fafc;">
                                    VOLT<span style="color:#b8ff00;">.FIT</span>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>

                          <!-- Conteúdo Principal -->
                          <tr>
                            <td style="padding:28px 28px 26px;">
                              <div style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:{{BADGE_BG}};border:1px solid {{BADGE_BORDER}};color:{{ACCENT}};font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:16px;">
                                {{BADGE_TEXT}}
                              </div>

                              <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.03em;color:#f8fafc;">
                                {{TITLE}}
                              </h1>

                              {{BODY}}

                              <!-- Botão CTA -->
                              <table role="presentation" cellpadding="0" cellspacing="0">
                                <tr>
                                  <td align="center" bgcolor="#b8ff00" style="border-radius:12px;background-color:#b8ff00;">
                                    <a href="{{CTA_URL}}" target="_blank"
                                       style="display:inline-block;padding:14px 24px;font-size:14px;font-weight:800;color:#070709;text-decoration:none;letter-spacing:-0.01em;">
                                      {{CTA_LABEL}}
                                    </a>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>

                          <!-- Rodapé -->
                          <tr>
                            <td style="padding:18px 28px;background-color:#0d0d11;border-top:1px solid #1f1f28;font-size:12px;line-height:1.5;color:#8b8f9e;">
                              <strong style="color:#cbd5e1;">VOLT.FIT</strong> — Performance, Sobrecarga Progressiva &amp; Motor Epley.<br/>
                              E-mail automático enviado pela plataforma.
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """
                .replace("{{PREHEADER}}", preheader)
                .replace("{{ACCENT}}", accentColor)
                .replace("{{BADGE_BG}}", badgeBg)
                .replace("{{BADGE_BORDER}}", badgeBorder)
                .replace("{{BADGE_TEXT}}", badgeText)
                .replace("{{TITLE}}", title)
                .replace("{{BODY}}", bodyHtml)
                .replace("{{CTA_LABEL}}", ctaLabel)
                .replace("{{CTA_URL}}", ctaUrl);
    }

    private String frontendUrl() {
        String first = allowedOrigin.split(",")[0].trim();
        return first.endsWith("/") ? first.substring(0, first.length() - 1) : first;
    }

    private String esc(String value) {
        return HtmlUtils.htmlEscape(value != null ? value : "");
    }
}