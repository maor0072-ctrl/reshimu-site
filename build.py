#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Build reshimu.co.il - הרב יעקב מאור, ייעוץ וספרים.

Static HTML, no framework. `pages/*.html` holds body fragments; the shared
header, nav and footer live in `_shell-head.html` / `_shell-foot.html`.

    py build/reshimu-site/build.py

LEAD_ENDPOINT is the URL the contact form POSTs to. The site is static
(GitHub Pages), so the form cannot be handled in-page - it goes to a small
Cloudflare Worker that mails the lead onward. Set it here, in one place.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = "הרב יעקב מאור"
# כתובת workers.dev נחסמת בשקט אצל חלק מהגולשים, ולכן ה-Worker יושב על
# דומיין של רשימו: רשומת A מוסווית (192.0.2.1) מסומנת כמוגנת בקלאודפלייר,
# ומעליה route בתבנית api.reshimu.co.il/* שמפנה לסקריפט reshimu-lead.
# אומת 25.10.2026: POST מחזיר 200, OPTIONS מחזיר 204 ו-GET מחזיר 405 - כלומר
# ה-Worker עצמו עונה ולא שגיאת קלאודפלייר. אין להחליף את הכתובת כאן לפני
# שה-route קיים ועונה, אחרת הטופס מת לכולם ולא רק לחלק.
LEAD_ENDPOINT = "https://api.reshimu.co.il/"

# עמודים שאינם לאינדקס: דף התודה שאליו Grow מעביר את הרוכש אחרי התשלום.
NOINDEX = {"todah-tomer-dvora.html", "tashlum.html"}

PAGES = {
    "tashlum.html": ("", f"תשלום לרשימו | {SITE}",
                     "תשלום מאובטח לרשימו - חד פעמי או הוראת קבע חודשית."),
    "todah-tomer-dvora.html": ("books", f"תודה על הרכישה | {SITE}",
                               "הורדת המהדורה האלקטרונית של לחיות תומר דבורה."),
    "index.html": ("home", f"{SITE} | ייעוץ אישי ועסקי",
                   "ייעוץ אישי, משפחתי ועסקי, ותשתיות בינה מלאכותית לעסק. חוכמת התורה "
                   "ועקרונות האמונה לצד כלים מהאקדמיה וניסיון משנת 2001."),
    "contact.html": ("contact", f"יצירת קשר | {SITE}",
                     "יצירת קשר לייעוץ אישי ועסקי או לייעוץ בינה מלאכותית לעסק. "
                     "משאירים פרטים ובעז\"ה חוזרים אליכם."),
    "ai.html": ("ai", f"בינה מלאכותית | {SITE}",
                "מערכות בינה מלאכותית שנבנו ועובדות בפועל - מסך הכיתה, אתרים, "
                "מרכז פיקוד מהטלפון - ושיעור על בינה מלאכותית שמועבר דרך המערכת עצמה."),
    "ai-sinun.html": ("ai", f"בינה מלאכותית בנטפרי ובטלפון כשר | {SITE}",
                      "האם אפשר להפעיל כלי בינה מלאכותית במכשיר עם סינון, מה ההבדל בין "
                      "טלפון חכם מסונן למכשיר כשר בסיסי, ואיך מבקשים לפתוח אתר או אפליקציה."),
    "ai-madrich.html": ("ai", f"בינה מלאכותית - מה זה ואיך זה עובד | {SITE}",
                        "מדריך בעברית למי שעובד מול מחשב: מה זה מודל שפה, למה הוא טועה "
                        "בביטחון, במה הוא באמת טוב, ומה זה משנה ביום העבודה."),
    "ai-shaelot.html": ("ai", f"שאלות ותשובות על בינה מלאכותית - השוואת כלים ומושגים | {SITE}",
                        "מה ההבדל בין ChatGPT, Gemini, Claude, Perplexity ו-Copilot, מתי "
                        "כדאי לשלם, האם זה עובד בעברית, מה זה סוכן AI, ומילון מושגים."),
    "ai-mahshev.html": ("ai", f"כלי בינה מלאכותית בעברית למי שעובד מול מחשב | {SITE}",
                        "חמישה שימושים שחוסכים זמן כל יום במיילים, במסמכים ובאקסל, "
                        "איך מבקשים כדי לקבל תשובה שימושית, ומה אסור להכניס לכלי חיצוני."),
    "ai-asakim.html": ("ai", f"בינה מלאכותית לעסקים קטנים - ייעוץ ואוטומציות | {SITE}",
                       "איפה בינה מלאכותית באמת חוסכת זמן וכסף בעסק קטן, מה זה אוטומציות "
                       "לעסקים, מה זה סוכן AI, ומאיפה מתחילים בלי לשרוף תקציב."),
    "ai-horaa.html": ("ai", f"בינה מלאכותית למורים - כלים, כללים ושימוש בכיתה | {SITE}",
                      "מה באמת חוסך זמן למורה בהכנת שיעור, מה מותר ומה אסור להכניס לכלי "
                      "בינה מלאכותית לפי כללי משרד החינוך, ואיך נראית מערכת שנבנתה לכיתה."),
    "kita.html": ("ai", f"מסך הכיתה | {SITE}",
                  "המורה או המרצה שולט מהטלפון במסך הגדול בחדר, בלי התקנה ובלי כבל, "
                  "ופניו אל הכיתה כל הזמן."),
    "tochnit-iskit.html": ("home", f"איך כותבים תוכנית עסקית לעסק חדש - המבנה והמסלול הקצר | {SITE}",
                           "מה נכנס לכל פרק בתוכנית עסקית, בדיקת כדאיות לפני שמתחילים, "
                           "המסלול הקצר לאומדן ראשוני, ושלוש הטעויות שחוזרות כמעט בכל תוכנית."),
    # הכותרת כאן נוקבת „רשימו" ולא בשם הרב, לפי מפרט ה-SEO שאושר בטופיק
    # „12408 · מחולל תוכן לאתרים". זה העמוד היחיד שחורג מהסיומת של כל האתר.
    "liftoach-esek.html": ("home",
                           "איך לפתוח עסק ב-2026: עוסק פטור, עוסק מורשה או חברה | רשימו",
                           "איך לפתוח עסק בישראל ב-2026: עוסק פטור, עוסק מורשה, חברה "
                           "בע\"מ ומסלול עסק זעיר. התקרה ל-2026 היא 122,833 ש\"ח, "
                           "והסדר שבו פותחים תיק, נרשמים בביטוח לאומי ובודקים רישיון עסק."),
    "tazrim-mezumanim.html": ("home", f"תזרים מזומנים לעסק - תבנית אקסל להורדה חינם | {SITE}",
                              "תבנית תזרים מזומנים באקסל להורדה חינם, ואיך ממלאים אותה: "
                              "המרת מכירות לתקבולים לפי תנאי תשלום, תחזית שנתית, "
                              "והיתרה הריאלית שאינה מה שכתוב בבנק."),
    "books.html": ("books", f"הספרים | {SITE}",
                   "ספרי אמונה ומידות מאת הרב יעקב מאור: כוח האמונה, לחיות תומר דבורה "
                   "ורק הנשמה. מהדורות אלקטרוניות לקריאה בטלפון ועותקים מודפסים."),
    "book-tomer-dvora.html": ("books", f"לחיות תומר דבורה | {SITE}",
                              "לחיות תומר דבורה - שלוש עשרה מידות הרחמים על פי הרמ\"ק כדרך חיים "
                              "מעשית. מהדורה אלקטרונית לקריאה בטלפון, 50 ש\"ח."),
    "book-koach-haemuna.html": ("books", f"כוח האמונה | {SITE}",
                                "כוח האמונה - אמונה תמימה כדרך מעשית לעבור בה ימים קשים. "
                                "מהדורה אלקטרונית לקריאה בטלפון, מחולקת בחינם."),
    "book-rak-haneshama.html": ("books", f"רק הנשמה | {SITE}",
                                "רק הנשמה - מדריך מעשי בהלכות אבלות, אבל, שבעה ויארצייט, ובהבנת "
                              "סוד הנשמה. מהדורה אלקטרונית, 50 ש\"ח, יוצאת בימים אלה."),
    "terms.html": ("", f"תקנון ותנאי שימוש | {SITE}",
                    "תקנון ותנאי השימוש באתר רשימו, בשירותי הייעוץ ובמהדורות "
                    "האלקטרוניות של הספרים."),
    "privacy.html": ("", f"מדיניות פרטיות | {SITE}",
                      "מדיניות הפרטיות של רשימו: אילו פרטים נאספים באתר, מה נעשה בהם, "
                      "ומהן הזכויות שלך לפי חוק הגנת הפרטיות."),
    "refund.html": ("", f"ביטולים והחזרות | {SITE}",
                     "מדיניות ביטולים והחזרות ברשימו: החזר כספי מלא תוך 14 יום, "
                     "בלי צורך בנימוק."),
}


BASE = "https://reshimu.co.il"

# הכתובת הקנונית. `index.html` נגיש גם כ-`/` וגם כ-`/index.html`, ולכן בלי
# הקנוניקל גוגל רואה שני עמודים זהים ומחליט לבד איזה מהם לדרג.
def canonical(name: str) -> str:
    return BASE + "/" if name == "index.html" else BASE + "/" + name


# נתוני המבנה. שתי סיבות שהם כאן ולא ביד בכל עמוד: הפרטים העסקיים מופיעים
# כבר בתחתית כל עמוד ולכן אין כאן שום חשיפה חדשה, ושינוי פרט אחד במקום אחד
# מתקן את 23 העמודים. עמוד מוחרג מאינדקס אינו מקבל נתוני מבנה בכלל.
BIZ = {
    "@type": "ProfessionalService",
    "@id": BASE + "/#biz",
    "name": "רשימו - יעקב מאור",
    "url": BASE + "/",
    "telephone": "+972528395189",
    "email": "jmaor@reshimu.co.il",
    "vatID": "013663737",
    "areaServed": "IL",
    "address": {
        "@type": "PostalAddress",
        "streetAddress": "גבעון 11",
        "addressLocality": "גני תקווה",
        "addressCountry": "IL",
    },
    "founder": {"@type": "Person", "name": "הרב יעקב מאור"},
}


def jsonld(name: str, title: str, desc: str) -> str:
    if name in NOINDEX:
        return ""
    page = {
        "@type": "WebPage",
        "@id": canonical(name) + "#page",
        "url": canonical(name),
        "name": title,
        "description": desc,
        "inLanguage": "he-IL",
        "isPartOf": {"@id": BASE + "/#site"},
        "about": {"@id": BASE + "/#biz"},
    }
    graph = [page]
    if name == "index.html":
        graph.append({"@type": "WebSite", "@id": BASE + "/#site", "url": BASE + "/",
                      "name": SITE, "inLanguage": "he-IL",
                      "publisher": {"@id": BASE + "/#biz"}})
        graph.append(BIZ)
    data = {"@context": "https://schema.org", "@graph": graph}
    return ('<script type="application/ld+json">'
            + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            + "</script>" + chr(10))


# הסדר של llms.txt, והוא לא אלפביתי: ייעוץ, בינה מלאכותית, ספרים, קשר
# ובסוף המשפטי. מודל שקורא את הקובץ קורא אותו מלמעלה, ולכן הסדר הוא מה
# שמסביר לו מה העסק הזה עושה. מחולל מ-PAGES, כדי שעמוד חדש ייכנס מעצמו.
LLMS_GROUPS = ["home", "ai", "books", "contact", ""]
LLMS_TITLES = {
    "home": "ייעוץ עסקי ומדריכים לעסק",
    "ai": "בינה מלאכותית",
    "books": "הספרים",
    "contact": "יצירת קשר",
    "": "מסמכים משפטיים",
}
LLMS_INTRO = (
    "רשימו היא העוסק המורשה של הרב יעקב מאור: ייעוץ אישי, "
    "משפחתי ועסקי משנת 2001, תשתיות בינה מלאכותית לעסק ולכיתה, "
    "וספרי אמונה ומידות. המדריכים באתר נכתבים מהניסיון וממקורות "
    "רשמיים, וכל נתון רגולטורי נושא את קישור המקור שלו."
)


def write_llms() -> int:
    out = ["# רשימו - הרב יעקב מאור", "", "> " + LLMS_INTRO, ""]
    n = 0
    for g in LLMS_GROUPS:
        rows = [(name, t, d) for name, (a, t, d) in PAGES.items()
                if a == g and name not in NOINDEX]
        if not rows:
            continue
        out.append("## " + LLMS_TITLES[g])
        out.append("")
        for name, title, desc in rows:
            out.append("- [%s](%s): %s" % (title.split(" | ")[0], canonical(name), desc))
            n += 1
        out.append("")
    nl = chr(10)
    (HERE / "llms.txt").write_text(nl.join(out).rstrip() + nl, encoding="utf-8")
    return n


def esc(s) -> str:
    return (str(s).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


def main():
    head = (HERE / "_shell-head.html").read_text(encoding="utf-8")
    foot = (HERE / "_shell-foot.html").read_text(encoding="utf-8")
    for name, (active, title, desc) in PAGES.items():
        h = (head.replace("{{TITLE}}", esc(title)).replace("{{DESC}}", esc(desc))
                 .replace("{{LEAD_ENDPOINT}}", LEAD_ENDPOINT)
                 .replace("{{CANONICAL}}", canonical(name))
                 .replace("{{JSONLD}}", jsonld(name, title, desc)))
        for key in ("home", "ai", "books", "contact"):
            h = h.replace("{{NAV_%s}}" % key.upper(),
                          ' class="active"' if key == active else "")
        if name in NOINDEX:
            h = h.replace("</head>", '<meta name="robots" content="noindex, nofollow">\n</head>', 1)
        body = (HERE / "pages" / name).read_text(encoding="utf-8")
        (HERE / name).write_text(h + "\n" + body.rstrip() + "\n" + foot,
                                 encoding="utf-8")
        print("  " + name)
    n = write_llms()
    print(f"נבנו {len(PAGES)} עמודים.")
    print(f"llms.txt: {n} עמודים.")


if __name__ == "__main__":
    main()
