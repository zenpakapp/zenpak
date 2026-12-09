// Builds the account emails in the account's language (English when unknown).
const { DEFAULT_LANGUAGE, normalizeLanguage } = require('./user-language.js');
const { TEXTS } = require('./account-email-texts.js');

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));

// kind: 'verify' | 'reset' | 'username'. The username email shows the username in a box and greets
// without it; the others greet by username.
function accountEmail(kind, { language, username, url }) {
    const texts = TEXTS[normalizeLanguage(language) || DEFAULT_LANGUAGE];
    const t = texts[kind];
    const showUsername = kind === 'username';
    const greeting = showUsername ? texts.hello : fill(texts.greeting, { user: username });

    const text = [
        greeting,
        t.intro,
        ...(showUsername ? [`  ${username}`] : []),
        url,
        t.note,
        texts.signature,
    ].join('\n\n');

    const usernameBox = showUsername
        ? `
        <tr><td align="center" style="padding-bottom:28px;">
          <div style="display:inline-block;background:#f0f4f1;border:1px solid #d0e0d8;border-radius:6px;padding:14px 32px;font-size:20px;font-weight:700;color:#2d6a4f;letter-spacing:.5px;">${username}</div>
        </td></tr>`
        : '';

    const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;padding:40px;box-shadow:0 1px 4px rgba(0,0,0,.08);">
        <tr><td style="font-size:22px;font-weight:700;color:#1a1a1a;padding-bottom:8px;">${t.title}</td></tr>
        <tr><td style="font-size:15px;color:#444;padding-bottom:24px;">${greeting}<br><br>${t.intro}</td></tr>${usernameBox}
        <tr><td align="center" style="padding-bottom:28px;">
          <a href="${url}" style="display:inline-block;background:#2d6a4f;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:6px;">${t.button}</a>
        </td></tr>
        <tr><td style="font-size:13px;color:#666;padding-bottom:20px;">${texts.linkHint}<br><a href="${url}" style="color:#2d6a4f;word-break:break-all;">${url}</a></td></tr>
        <tr><td style="font-size:13px;color:#888;border-top:1px solid #eee;padding-top:20px;">${t.note}</td></tr>
        <tr><td style="font-size:13px;color:#aaa;padding-top:20px;">${texts.signature} · <a href="https://zenpak.app" style="color:#aaa;">zenpak.app</a></td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    return { subject: t.subject, text, html };
}

module.exports = { accountEmail };
