import 'server-only';
import { SITE_URL } from '../siteLinks';
import { festiveEmailLine } from '../season';

// Shared branded wrapper for every email the shop sends, so order,
// payment, feedback and admin notifications all look like they came from one
// professional business. Built with tables and inline styles because that is
// what email clients (Gmail, Outlook, Apple Mail) render reliably. Short
// hyphens only in any visible text.

const SHOP_NAME = 'MS Soft GSM';
const SHOP_TAGLINE = 'Phones, Spares, Tools & Repairs';
const SHOP_PHONE = '+256 755 754 880';
const SHOP_WHATSAPP = '256773944288';
const SHOP_WHATSAPP_DISPLAY = '+256 773 944 288';
const SHOP_ADDRESS = 'Kampala, Uganda';

export interface BrandedEmailOptions {
  /** The main heading shown at the top of the message body. */
  heading: string;
  /** The inner HTML of the message (paragraphs, tables, buttons). */
  bodyHtml: string;
  /** Add the seasonal greeting under the body. Use on customer-facing emails. */
  festive?: boolean;
}

/** Wraps message content in the branded header, card and footer. */
export function brandedEmail({ heading, bodyHtml, festive = false }: BrandedEmailOptions): string {
  const year = new Date().getFullYear();
  const season = festive ? festiveEmailLine() : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${SHOP_NAME}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e4e4e7;">

          <!-- Brand header -->
          <tr>
            <td style="background:#0a0a0a;padding:18px 24px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right:12px;vertical-align:middle;">
                    <img src="${SITE_URL}/logo-mark-trimmed.png" width="40" height="40" alt="${SHOP_NAME}" style="display:block;border:0;">
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;color:#ffffff;letter-spacing:0.5px;">
                      MS <span style="color:#f59e0b;">SOFT</span> GSM
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#a1a1aa;margin-top:2px;">
                      ${SHOP_TAGLINE}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:24px;font-family:Arial,Helvetica,sans-serif;color:#171717;">
              <h1 style="margin:0 0 14px;font-size:19px;color:#0a0a0a;">${heading}</h1>
              ${bodyHtml}
              ${season}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#fafafa;border-top:1px solid #e4e4e7;padding:18px 24px;font-family:Arial,Helvetica,sans-serif;">
              <div style="font-size:13px;color:#52525b;line-height:1.7;">
                <strong style="color:#171717;">${SHOP_NAME}</strong><br>
                ${SHOP_ADDRESS}<br>
                Call: <a href="tel:+256755754880" style="color:#52525b;text-decoration:none;">${SHOP_PHONE}</a>
                &nbsp;&bull;&nbsp;
                WhatsApp: <a href="https://wa.me/${SHOP_WHATSAPP}" style="color:#059669;text-decoration:none;font-weight:bold;">${SHOP_WHATSAPP_DISPLAY}</a>
              </div>
              <div style="margin-top:10px;">
                <a href="${SITE_URL}" style="color:#d97706;text-decoration:none;font-size:13px;font-weight:bold;">www.mssoft-gsm.com</a>
              </div>
              <div style="margin-top:12px;font-size:11px;color:#a1a1aa;">
                You are receiving this email because of an order or message with ${SHOP_NAME}.<br>
                &copy; ${year} ${SHOP_NAME}. All rights reserved.
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
