// reshimu-lead - צד השרת של reshimu.co.il.
//
// שני מסלולים:
//   kind ריק  - טופס יצירת הקשר לייעוץ. שולח את הפנייה במייל ליעקב.
//   kind=book - בקשת ספר מעמוד הספר. שולחת את הספר לפונה **אוטומטית**,
//               ובמקביל מודיעה ליעקב מי ביקש.
//   kind=pay  - עמוד התשלום (tashlum.html). פותח טופס תשלום של מורנינג
//               (POST /payments/form) עם פרטי המשלם והסכום ממולאים, מחזיר את
//               כתובת הסליקה של Grow, ומודיע ליעקב. הוראת קבע: החיוב הראשון
//               כאן, והחיובים הבאים מהכרטיס השמור (אסימון) - בצד של ה-AIOS.
//
// למה בכלל: האתר סטטי (GitHub Pages) ולכן אין לו צד שרת. הפונקציה הזאת היא
// כל צד השרת, והיא רצה על Cloudflare Workers בחינם. המייל נשלח דרך Composio
// אל חשבון הג'ימייל שכבר מחובר ל-AIOS, כך ששום שירות טפסים חיצוני לא רואה
// את הלידים.
//
// COMPOSIO_API_KEY, MORNING_API_KEY_ID ו-MORNING_API_SECRET מוזרקים כסודות של
// ה-Worker ואינם נמצאים בקוד.

const ALLOWED = [
  "https://reshimu.co.il",
  "https://www.reshimu.co.il",
  "http://127.0.0.1:8902",
];
const TO = "maor0072@gmail.com";
const FROM = "הרב יעקב מאור <maor0072@gmail.com>";
const COMPOSIO_USER = "maor0072@gmail.com";
const GMAIL_ACCOUNT = "ca_NGVDA1Vrsmz0";

const BOOK_PHONE = "https://reshimu.co.il/files/koach-haemuna-phone.pdf";
const BOOK_DESKTOP = "https://reshimu.co.il/files/koach-haemuna.pdf";
const BOOK_PAGE = "https://reshimu.co.il/book-koach-haemuna.html";
const DONATE = "https://nedar.im/7009579";

// עותק לפונה עצמו - דולק. יעקב אישר את הנוסח ב-02.12.2026, אחרי שערכו בעצמו
// בעורך הטלפון (גרסה 3). הסיבה שזה קיים: מי שממלא את טופס יצירת הקשר או את
// ההרשמה לשיעור אינו מקבל דבר מלבד שורה על המסך, שנעלמת ברגע שהוא
// סוגר את הדף. נמדד בסבב בדיקה כאדם לפי כלל 49. הנוסח שמור גם ב-outputs/_temp/ux-journey-reshimu/mail-text.md.
const CONFIRM_SENDER = true;
const WA = "https://wa.me/972528395189";
const BIZ_MAIL = "jmaor@reshimu.co.il";
const AI_MARK = "הרשמה לשיעור בינה מלאכותית";

function cors(origin) {
  const allow = ALLOWED.includes(origin) ? origin : ALLOWED[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}

const esc = (s) =>
  String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function row(label, value) {
  if (!value) return "";
  return `<tr><td style="padding:6px 14px 6px 0;color:#4a453e;white-space:nowrap">${label}</td>` +
         `<td style="padding:6px 0;color:#1c1a17"><strong>${esc(value)}</strong></td></tr>`;
}

const b64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
};

// בניית ה-MIME בעצמנו, ולא דרך GMAIL_SEND_EMAIL.
// הסיבה: הכלי המובנה שולח את הגוף בלי להצהיר על קידוד, וג'ימייל מפרש אותו
// כ-ASCII - מה שהופך כל אות עברית לג'יבריש. כאן הכותרת מקודדת ב-RFC 2047
// והגוף ב-base64 עם charset=UTF-8 מפורש, ואז אין לג'ימייל מה לנחש.
function mime({ to, replyTo, subject, html }) {
  const lines = [`To: ${to}`, `From: ${encodeHeader(FROM)}`];
  if (replyTo) lines.push(`Reply-To: ${replyTo}`);
  lines.push(
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(html)
  );
  return b64(lines.join("\r\n"))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// שם תצוגה בעברית בכותרת From חייב להיות מקודד; כתובת הדואר עצמה נשארת כמות שהיא.
function encodeHeader(v) {
  const m = /^(.*?)\s*<([^>]+)>$/.exec(v);
  if (!m) return v;
  return `=?UTF-8?B?${b64(m[1])}?= <${m[2]}>`;
}

async function sendMail(env, raw) {
  const res = await fetch(
    "https://backend.composio.dev/api/v3/tools/execute/proxy",
    {
      method: "POST",
      headers: {
        "x-api-key": env.COMPOSIO_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: COMPOSIO_USER,
        connected_account_id: GMAIL_ACCOUNT,
        endpoint: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        method: "POST",
        body: { raw },
      }),
    }
  );
  // ה-proxy מחזיר את תשובת ג'ימייל עטופה: {data, status, headers}.
  // 200 של ה-proxy עצמו לא מעיד על הצלחה - צריך לבדוק את status שבפנים.
  if (!res.ok) {
    console.log("proxy failed", res.status);
    return false;
  }
  const out = await res.json().catch(() => null);
  const ok = out && out.status >= 200 && out.status < 300;
  if (!ok) console.log("gmail rejected", JSON.stringify(out).slice(0, 400));
  return ok;
}

function bookHtml(name) {
  return (
    `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.8;color:#1c1a17">` +
    `<p>שלום ${esc(name)},</p>` +
    `<p>תודה שביקשת את הספר. הנה הוא, במתנה גמורה.</p>` +
    `<p style="margin:26px 0">` +
    `<a href="${BOOK_PHONE}" style="background:#b08434;color:#fff;text-decoration:none;` +
    `padding:13px 26px;border-radius:8px;display:inline-block;margin-left:10px;` +
    `font-weight:bold">להורדה לטלפון</a>` +
    `<a href="${BOOK_DESKTOP}" style="background:#f3ece0;color:#1c1a17;text-decoration:none;` +
    `padding:13px 26px;border-radius:8px;display:inline-block;font-weight:bold">להורדה למחשב</a>` +
    `</p>` +
    `<p style="font-size:14px;color:#4a453e">מהדורת הטלפון עומדה בעמוד קטן כדי שהאותיות ייצאו גדולות במסך. מהדורת המחשב היא בגודל A4.</p>` +
    `<p>זה ספר קליל שמלמד את העקרונות לפיהם העולם מתנהל. אל תאמין למה שכתוב &mdash; תנסה את זה בעצמך, או תבדוק את החיים שלך אחורנית, ותראה איך הכל אמת.</p>` +
    `<p>אפשר וכדאי להעביר את הקישור הלאה: <a href="${BOOK_PAGE}">${BOOK_PAGE}</a></p>` +
    `<hr style="border:0;border-top:1px solid #e5ddd0;margin:28px 0">` +
    `<p>העמותה שלי עוסקת בתמיכה במשפחות יתומים ואלמנות, בהלומי קרב, בנזקקים ובלומדי תורה. לפני החג אנחנו מבקשים מהציבור לתרום. כל שקל הולך ממש לקודש הקודשים, בלי דמי תיווך לאיש.</p>` +
    `<p><a href="${DONATE}" style="background:#b08434;color:#fff;text-decoration:none;` +
    `padding:12px 24px;border-radius:8px;display:inline-block;font-weight:bold">לתרומה לעמותה</a></p>` +
    `<p style="font-size:14px;color:#4a453e">בכרטיס אשראי או בביט, העברה חד פעמית או הוראת קבע.</p>` +
    `<p style="margin-top:28px">שנה טובה וגמר חתימה טובה, לך ולכל בני משפחתך!</p>` +
    `<p>באהבה,<br>יעקב מאור<br>0528395189</p>` +
    `</div>`
  );
}

/** העותק שנשלח לפונה עצמו: מה שהוא כתב, ואיך להשיג אותנו בלעדי המייל הזה.
 *
 * הנוסח מכוון לאדם שיחפש את זה בתיבה בעוד שבועיים, ולכן הכותרת נושאת את
 * המילה "רשימו" והגוף נושא את הטקסט שלו עצמו - בלעדיו אין לו שום עותק.
 */
function senderCopyHtml(d, isAi) {
  const open = isAi
    ? `<p dir="rtl">נרשמת לשיעור על בינה מלאכותית לעסקים. השיעור עוד בהכנה, וברגע שייקבע מועד תגיע הודעה עם כל הפרטים.</p>` +
      `<p dir="rtl" style="color:#4a453e">זה מה שמופיע בהודעה שכתבת:</p>`
    : `<p dir="rtl">הפנייה שלך לרשימו הגיעה. להלן עותק של ההודעה ששלחת:</p>`;
  const close = isAi
    ? `<p dir="rtl">תוכן השיעור נבנה מהתשובות האלה, ולכן מה שכתבת ייכנס לתוכנו.</p>`
    : `<p dir="rtl">בעז"ה אחזור אליך בהקדם לטלפון שהשארת${d.phone ? ", " + esc(d.phone) : ""}.</p>`;
  const body = isAi
    ? String(d.subject || "").replace(AI_MARK, "").replace(/^\s*מה היית רוצה לדעת:\s*/m, "").trim()
    : String(d.subject || "").trim();
  return (
    `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.8;color:#1c1a17">` +
    `<p dir="rtl">שלום ${esc(d.name)},</p>` +
    open +
    `<div dir="rtl" style="background:#f3ece0;border-right:4px solid #b08434;padding:14px 18px;` +
    `border-radius:8px;white-space:pre-wrap">${esc(body)}</div>` +
    close +
    `<p dir="rtl">אם משהו דחוף, או שעבר זמן ולא חזרנו - אפשר לכתוב ל-<span dir="ltr">` +
    `<a href="mailto:${BIZ_MAIL}">${BIZ_MAIL}</a></span>, או בוואטסאפ לטלפון ` +
    `<span dir="ltr"><a href="${WA}">052-8395189</a></span>.</p>` +
    `<hr style="border:0;border-top:1px solid #e5ddd0;margin:28px 0">` +
    `<p dir="rtl" style="font-size:14px;color:#4a453e">הדואר הזה נשלח אוטומטית מהטופס באתר ` +
    `<span dir="ltr"><a href="https://reshimu.co.il">reshimu.co.il</a></span>, ואין צורך להשיב עליו.</p>` +
    `<p dir="rtl" style="margin-top:22px">בברכה,<br>יעקב מאור<br>רשימו - עוסק מורשה 013663737</p>` +
    `</div>`
  );
}

/** האם לדומיין יש בכלל שרת דואר, לפי DNS-over-HTTPS של קלאודפלייר.
 *
 * **נכשל לטובת הפונה.** אם השאילתה עצמה נופלת (רשת, timeout, תשובה
 * שאינה JSON) הפונקציה מחזירה true. עדיף לשלוח ספר לכתובת שגויה מאשר
 * לחסום אדם אמיתי בגלל תקלה אצלנו. רק תשובת DNS מפורשת ושלילית חוסמת.
 */
async function domainAcceptsMail(domain) {
  const ask = async (type) => {
    const r = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
      { headers: { accept: "application/dns-json" } }
    );
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  try {
    const mx = await ask("MX");
    if (mx.Status === 3) return false;            // NXDOMAIN - הדומיין לא קיים
    if (mx.Status !== 0) return true;             // תקלת DNS - לא חוסמים
    if (Array.isArray(mx.Answer) && mx.Answer.length) return true;
    // בלי MX, שרת דואר עדיין נופל חזרה על רשומת A של הדומיין עצמו
    const a = await ask("A");
    return a.Status === 0 && Array.isArray(a.Answer) && a.Answer.length > 0;
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------------------
// תשלום לרשימו דרך מורנינג
// ---------------------------------------------------------------------------
// שלושת הפרמטרים שבלעדיהם מורנינג עונה "לא נמצא מסוף סליקה פעיל" (2600) או
// 2422 נמדדו ב-30.11.2026: מזהה התוסף של מסוף Grow, group 100, ומחיר כולל
// מע"מ (vatType 1 בשורה).
const MORNING_TOKEN_URL = "https://api.morning.co/idp/v1/oauth/token";
const MORNING_API = "https://api.greeninvoice.co.il/api/v1";
const MORNING_PLUGIN = "a200aa19-c836-4763-92fe-f3aa4e043ef2";
const PAY_PAGE = "https://reshimu.co.il/tashlum.html";
const PLANS = { once: "תשלום חד פעמי", months: "הוראת קבע לתקופה", unlimited: "הוראת קבע ללא הגבלה" };

async function morningToken(env) {
  const r = await fetch(MORNING_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.MORNING_API_KEY_ID,
      client_secret: env.MORNING_API_SECRET,
    }),
  });
  if (!r.ok) throw new Error("morning auth " + r.status);
  return (await r.json()).accessToken;
}

async function handlePay(d, env, headers) {
  const json = (obj, status) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
    });

  for (const f of ["name", "phone", "email", "amount", "plan"]) {
    if (!d[f] || !String(d[f]).trim()) return json({ error: "missing " + f }, 400);
  }
  const email = String(d.email).trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "bad email" }, 400);
  if (!(await domainAcceptsMail(email.split("@").pop().toLowerCase())))
    return json({ error: "bad email domain" }, 422);
  const digits = String(d.phone).trim().replace(/[\s\-().]/g, "");
  if (!/^(\+?972|0)\d{8,9}$/.test(digits) && !/^\+\d{9,15}$/.test(digits))
    return json({ error: "bad phone" }, 400);

  const amount = Math.round(Number(d.amount) * 100) / 100;
  if (!(amount >= 1 && amount <= 50000)) return json({ error: "bad amount" }, 400);
  const plan = String(d.plan);
  if (!PLANS[plan]) return json({ error: "bad plan" }, 400);
  let months = 0;
  if (plan === "months") {
    months = parseInt(d.months, 10);
    if (!(months >= 2 && months <= 60)) return json({ error: "bad months" }, 400);
  }

  const purpose = String(d.purpose || "").trim().slice(0, 200) || "תשלום לרשימו";
  const planText =
    plan === "once" ? PLANS.once
    : plan === "months" ? `הוראת קבע חודשית, ${months} חיובים`
    : "הוראת קבע חודשית ללא הגבלה";
  const lineText = plan === "once" ? purpose : `${purpose} - ${planText}, חיוב ראשון`;

  const form = {
    description: "תשלום לרשימו",
    type: 320,
    lang: "he",
    currency: "ILS",
    vatType: 0,
    amount,
    maxPayments: 1,
    pluginId: MORNING_PLUGIN,
    group: 100,
    client: {
      name: String(d.name).trim().slice(0, 100),
      emails: [email],
      phone: digits,
      add: true,
    },
    income: [{ description: lineText, quantity: 1, price: amount, currency: "ILS", vatType: 1 }],
    remarks: planText,
    custom: JSON.stringify({ plan, months, amount }),
    successUrl: PAY_PAGE + "?done=1",
    failureUrl: PAY_PAGE + "?fail=1",
  };

  let url = "";
  let err = "";
  try {
    const tok = await morningToken(env);
    const r = await fetch(MORNING_API + "/payments/form", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok },
      body: JSON.stringify(form),
    });
    const out = await r.json().catch(() => ({}));
    if (r.ok && out.url) url = out.url;
    else err = `${r.status} ${out.errorCode || ""} ${out.errorMessage || ""}`.trim();
  } catch (e) {
    err = String(e && e.message || e);
  }

  // ההודעה ליעקב - גם כשהפתיחה נכשלה, כדי שמשלם שנתקע לא ייעלם בשקט.
  const notice =
    `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">` +
    `<h2 style="margin:0 0 14px">${url ? "נפתח תשלום בעמוד התשלום" : "פתיחת תשלום נכשלה"}</h2>` +
    `<table style="border-collapse:collapse">` +
    row("שם ומשפחה", d.name) +
    row("טלפון", digits) +
    row("דוא\"ל", email) +
    row("עבור", purpose) +
    row("סכום", amount + " ש\"ח") +
    row("מסלול", planText) +
    row("שגיאה", err) +
    `</table>` +
    `<p style="margin-top:22px;font-size:13px;color:#8a8478">` +
    `הקישור נפתח - התשלום עצמו מאומת בחשבונית שמורנינג מפיק. ` +
    `נשלח אוטומטית מעמוד התשלום ב-reshimu.co.il</p></div>`;
  await sendMail(env, mime({
    to: TO,
    replyTo: email,
    subject: `${url ? "תשלום לרשימו" : "תשלום לרשימו נכשל"}: ${d.name} - ${amount} ש"ח`,
    html: notice,
  }));

  if (!url) return json({ error: "payment form failed" }, 502);
  return json({ url }, 200);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST")
      return new Response("method not allowed", { status: 405, headers });

    let d;
    try {
      d = await request.json();
    } catch {
      return new Response("bad json", { status: 400, headers });
    }

    // מלכודת הספאם: שדה שאדם אמיתי לעולם לא רואה ולכן לא ממלא.
    // מחזירים 200 בכוונה - בוט שמקבל שגיאה מנסה שוב, בוט שמקבל אישור הולך.
    if (d.website) return new Response("ok", { status: 200, headers });

    if (d.kind === "pay") return handlePay(d, env, headers);

    const isBook = d.kind === "book";
    const required = isBook
      ? ["name", "phone", "email"]
      : ["name", "phone", "email", "subject"];
    for (const f of required) {
      if (!d[f] || !String(d[f]).trim())
        return new Response("missing " + f, { status: 400, headers });
    }
    const email = String(d.email).trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return new Response("bad email", { status: 400, headers });

    // הדומיין חייב באמת לקבל דואר. בדיקת המבנה לבדה מקבלת בשמחה
    // "gmail.comh", וזה בדיוק מה שקרה ב-10.9.2026: הספר נשלח, ג'ימייל
    // החזיר NXDOMAIN, והפונה כלל לא ידעה שהיא לא תקבל אותו.
    if (!(await domainAcceptsMail(email.split("@").pop().toLowerCase())))
      return new Response("bad email domain", { status: 422, headers });

    // אימות הנייד בצד השרת - הבדיקה בדפדפן לבדה ניתנת לעקיפה, ובלי מספר
    // תקין הרישום חסר את מה שהוא נועד לאסוף.
    // נייד ישראלי (05X, עם או בלי 972) או מספר בינלאומי עם + ו-9 ספרות ומעלה.
    if (isBook) {
      const digits = String(d.phone).trim().replace(/[\s\-().]/g, "");
      if (!/^(\+?972|0)5\d{8}$/.test(digits) && !/^\+\d{9,15}$/.test(digits))
        return new Response("bad phone", { status: 400, headers });
    }

    if (isBook) {
      // הספר לפונה - זה העיקר, ולכן הוא נשלח ראשון.
      const okBook = await sendMail(
        env,
        mime({
          to: email,
          subject: `הספר "כוח האמונה" - במתנה`,
          html: bookHtml(d.name),
        })
      );

      // ההודעה ליעקב. נושא קבוע ומובחן, כדי שאפשר יהיה לסנן ולתייג בג'ימייל.
      // לא נשלח ל-info@reshimu.co.il בכוונה: הכתובת מועברת חזרה לאותה תיבת
      // ג'ימייל, וג'ימייל מדכא עותק של הודעה שהוא עצמו שלח - ההתראה הייתה
      // נעלמת לתיקיית "נשלחו" בלבד.
      const notice =
        `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">` +
        `<h2 style="margin:0 0 14px">הספר נשלח למבקש</h2>` +
        `<table style="border-collapse:collapse">` +
        row("שם ומשפחה", d.name) +
        row("טלפון נייד", d.phone) +
        row("דוא\"ל", email) +
        row("כתובת מגורים", d.address) +
        row("הספר", d.book || "כוח האמונה") +
        row("סטטוס המשלוח", okBook ? "נשלח בהצלחה" : "נכשל - צריך לשלוח ידנית") +
        `</table>` +
        `<p style="margin-top:22px;font-size:13px;color:#8a8478">` +
        `נשלח אוטומטית מעמוד הספר ב-reshimu.co.il</p></div>`;
      await sendMail(
        env,
        mime({
          to: TO,
          replyTo: email,
          subject: `הורדת הספר: ${d.name}`,
          html: notice,
        })
      );

      if (!okBook) return new Response("send failed", { status: 502, headers });
      return new Response("ok", { status: 200, headers });
    }

    const body =
      `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">` +
      `<h2 style="margin:0 0 14px">פנייה חדשה מהאתר</h2>` +
      `<table style="border-collapse:collapse">` +
      row("שם ומשפחה", d.name) +
      row("טלפון", d.phone) +
      row("דוא\"ל", email) +
      row("שם העסק", d.business) +
      row("תחום עיסוק", d.field) +
      row("הופנה על ידי", d.referrer) +
      `</table>` +
      `<p style="margin:18px 0 6px;color:#4a453e">נושא הפנייה:</p>` +
      `<div style="background:#f3ece0;border-right:4px solid #b08434;padding:14px 18px;` +
      `border-radius:8px;white-space:pre-wrap">${esc(d.subject)}</div>` +
      `<p style="margin-top:22px;font-size:13px;color:#8a8478">` +
      `נשלח מטופס יצירת הקשר ב-reshimu.co.il</p></div>`;

    const ok = await sendMail(
      env,
      mime({
        to: TO,
        replyTo: email,
        subject: `פנייה מהאתר: ${d.name}`,
        html: body,
      })
    );

    // העותק לפונה נשלח **אחרי** ההודעה ליעקב, ובכוונה: הליד הוא מה שחייב
    // לעבור, וכשל בעותק לא יפיל פנייה אמיתית.
    if (CONFIRM_SENDER) {
      const isAi = String(d.subject || "").indexOf(AI_MARK) === 0;
      await sendMail(env, mime({
        to: email,
        replyTo: BIZ_MAIL,
        subject: isAi ? "רשימו - נרשמת לשיעור על בינה מלאכותית" : "רשימו - הפנייה שלך הגיעה",
        html: senderCopyHtml(d, isAi),
      }));
    }

    if (!ok) return new Response("send failed", { status: 502, headers });
    return new Response("ok", { status: 200, headers });
  },
};
