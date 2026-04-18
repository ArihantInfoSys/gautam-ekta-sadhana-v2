"""
Generate a beautiful PDF user manual for Gautam Ekta Sadhana app.
Uses Nirmala UI (Windows) for Hindi/Devanagari rendering.
"""

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, HRFlowable, KeepTogether
)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus.flowables import Flowable

# ─── Colors ──────────────────────────────────────────────────────────────────
SAFFRON = HexColor("#E8860C")
SAFFRON_DARK = HexColor("#C46A00")
SAFFRON_LIGHT = HexColor("#FFF5E6")
GOLD = HexColor("#D4A017")
GREEN = HexColor("#16A34A")
GRAY = HexColor("#6B7280")
DARK = HexColor("#1F2937")
WHITE = HexColor("#FFFFFF")
BG_CREAM = HexColor("#FFFDF7")

# ─── Register Hindi Font ─────────────────────────────────────────────────────
FONT_PATH = "C:/Windows/Fonts/Nirmala.ttc"
pdfmetrics.registerFont(TTFont("Hindi", FONT_PATH, subfontIndex=0))
pdfmetrics.registerFont(TTFont("HindiBold", FONT_PATH, subfontIndex=1))

# ─── Page Setup ──────────────────────────────────────────────────────────────
PAGE_W, PAGE_H = A4
MARGIN = 2 * cm

# ─── Styles ──────────────────────────────────────────────────────────────────
def make_styles():
    return {
        "title": ParagraphStyle(
            "title", fontName="HindiBold", fontSize=28,
            textColor=SAFFRON_DARK, alignment=TA_CENTER,
            spaceAfter=4*mm, leading=36
        ),
        "subtitle": ParagraphStyle(
            "subtitle", fontName="Hindi", fontSize=14,
            textColor=GRAY, alignment=TA_CENTER,
            spaceAfter=8*mm, leading=20
        ),
        "h1": ParagraphStyle(
            "h1", fontName="HindiBold", fontSize=20,
            textColor=SAFFRON_DARK, spaceBefore=10*mm,
            spaceAfter=5*mm, leading=28,
            borderPadding=(0, 0, 2*mm, 0)
        ),
        "h2": ParagraphStyle(
            "h2", fontName="HindiBold", fontSize=15,
            textColor=SAFFRON, spaceBefore=6*mm,
            spaceAfter=3*mm, leading=22
        ),
        "h3": ParagraphStyle(
            "h3", fontName="HindiBold", fontSize=12,
            textColor=DARK, spaceBefore=4*mm,
            spaceAfter=2*mm, leading=18
        ),
        "body": ParagraphStyle(
            "body", fontName="Hindi", fontSize=11,
            textColor=DARK, alignment=TA_JUSTIFY,
            spaceAfter=3*mm, leading=18
        ),
        "bullet": ParagraphStyle(
            "bullet", fontName="Hindi", fontSize=11,
            textColor=DARK, leftIndent=12*mm,
            bulletIndent=5*mm, spaceAfter=2*mm, leading=17
        ),
        "note": ParagraphStyle(
            "note", fontName="Hindi", fontSize=10,
            textColor=SAFFRON_DARK, alignment=TA_LEFT,
            spaceAfter=3*mm, leading=16,
            leftIndent=5*mm, borderPadding=(2*mm, 2*mm, 2*mm, 2*mm),
            backColor=SAFFRON_LIGHT
        ),
        "footer": ParagraphStyle(
            "footer", fontName="Hindi", fontSize=8,
            textColor=GRAY, alignment=TA_CENTER
        ),
        "mantra": ParagraphStyle(
            "mantra", fontName="HindiBold", fontSize=13,
            textColor=SAFFRON_DARK, alignment=TA_CENTER,
            spaceBefore=4*mm, spaceAfter=4*mm, leading=20
        ),
        "center": ParagraphStyle(
            "center", fontName="Hindi", fontSize=11,
            textColor=DARK, alignment=TA_CENTER,
            spaceAfter=3*mm, leading=18
        ),
        "small": ParagraphStyle(
            "small", fontName="Hindi", fontSize=9,
            textColor=GRAY, alignment=TA_CENTER,
            spaceAfter=2*mm, leading=14
        ),
    }

# ─── Decorative Divider ─────────────────────────────────────────────────────
class SaffronDivider(Flowable):
    def __init__(self, width=None):
        Flowable.__init__(self)
        self.width = width or (PAGE_W - 2 * MARGIN)
        self.height = 3 * mm

    def draw(self):
        c = self.canv
        mid = self.width / 2
        # gradient line
        c.setStrokeColor(SAFFRON)
        c.setLineWidth(1.5)
        c.line(0, 1.5*mm, self.width, 1.5*mm)
        # center diamond
        c.setFillColor(SAFFRON)
        c.saveState()
        c.translate(mid, 1.5*mm)
        c.rotate(45)
        c.rect(-2*mm, -2*mm, 4*mm, 4*mm, fill=1, stroke=0)
        c.restoreState()

# ─── Colored Box ─────────────────────────────────────────────────────────────
class ColorBox(Flowable):
    def __init__(self, text, bg_color, text_color, width=None, font="HindiBold", font_size=12):
        Flowable.__init__(self)
        self.text = text
        self.bg_color = bg_color
        self.text_color = text_color
        self.width = width or (PAGE_W - 2 * MARGIN)
        self.height = 14 * mm
        self.font = font
        self.font_size = font_size

    def draw(self):
        c = self.canv
        c.setFillColor(self.bg_color)
        c.roundRect(0, 0, self.width, self.height, 3*mm, fill=1, stroke=0)
        c.setFillColor(self.text_color)
        c.setFont(self.font, self.font_size)
        c.drawCentredString(self.width / 2, 4*mm, self.text)

# ─── Page Template ───────────────────────────────────────────────────────────
def on_page(canvas, doc):
    canvas.saveState()
    # Top saffron stripe
    canvas.setFillColor(SAFFRON)
    canvas.rect(0, PAGE_H - 4*mm, PAGE_W, 4*mm, fill=1, stroke=0)
    # Bottom stripe
    canvas.setFillColor(GOLD)
    canvas.rect(0, 0, PAGE_W, 3*mm, fill=1, stroke=0)
    # Page number
    canvas.setFont("Hindi", 8)
    canvas.setFillColor(GRAY)
    canvas.drawCentredString(PAGE_W / 2, 6*mm, f"- {doc.page} -")
    canvas.restoreState()

def on_first_page(canvas, doc):
    canvas.saveState()
    # Full saffron header band
    canvas.setFillColor(SAFFRON)
    canvas.rect(0, PAGE_H - 8*mm, PAGE_W, 8*mm, fill=1, stroke=0)
    # Gold bottom
    canvas.setFillColor(GOLD)
    canvas.rect(0, 0, PAGE_W, 5*mm, fill=1, stroke=0)
    canvas.restoreState()

# ─── Build Document ──────────────────────────────────────────────────────────
def build():
    doc = SimpleDocTemplate(
        "Gautam_Ekta_Sadhana_User_Manual.pdf",
        pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=MARGIN + 6*mm, bottomMargin=MARGIN + 5*mm,
        title="Gautam Ekta Sadhana - User Manual",
        author="Gautam Labdhi Foundation",
        subject="User Guide for Gautam Ekta Sadhana Prayer App"
    )
    s = make_styles()
    story = []

    # ══════════════════════════════════════════════════════════════════════
    # COVER PAGE
    # ══════════════════════════════════════════════════════════════════════
    story.append(Spacer(1, 30*mm))
    story.append(Paragraph("गौतम एकता साधना", s["title"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 5*mm))
    story.append(Paragraph("उपयोगकर्ता पुस्तिका (User Manual)", s["subtitle"]))
    story.append(Spacer(1, 8*mm))
    story.append(Paragraph(
        "अनंत-लब्धि-निधानाय श्री गौतम स्वामिने नमः",
        s["mantra"]
    ))
    story.append(Spacer(1, 10*mm))
    story.append(Paragraph(
        "गौतम एकता साधना एक डिजिटल प्रार्थना प्लेटफ़ॉर्म है जो गुरुदेव की प्रेरणा से "
        "सभी शाखाओं के साधकों को प्रतिदिन सुबह 6 बजे की एकता प्रार्थना में जोड़ता है। "
        "यह ऐप उपस्थिति ट्रैकिंग, शाखावार रिपोर्ट, लीडरबोर्ड, और आध्यात्मिक प्रेरणा "
        "के माध्यम से साधकों को नियमित साधना के लिए प्रेरित करता है।",
        s["body"]
    ))
    story.append(Spacer(1, 15*mm))

    # Info table
    info_data = [
        ["ऐप का नाम", "गौतम एकता साधना"],
        ["वेबसाइट", "gautam-ekta-sadhana.vercel.app"],
        ["संस्था", "गौतम लाभ्धि फाउंडेशन, नगर रोड, पुणे"],
        ["संस्करण", "1.0 (अप्रैल 2026)"],
        ["प्रार्थना समय", "प्रतिदिन सुबह 6:00 बजे (Zoom)"],
        ["उपस्थिति कटऑफ", "सुबह 6:15 बजे तक"],
    ]
    info_table = Table(info_data, colWidths=[55*mm, 95*mm])
    info_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (0, -1), 'HindiBold'),
        ('FONTNAME', (1, 0), (1, -1), 'Hindi'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('TEXTCOLOR', (0, 0), (0, -1), SAFFRON_DARK),
        ('TEXTCOLOR', (1, 0), (1, -1), DARK),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4*mm),
        ('TOPPADDING', (0, 0), (-1, -1), 2*mm),
        ('LINEBELOW', (0, 0), (-1, -2), 0.5, HexColor("#E5E7EB")),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(info_table)

    story.append(Spacer(1, 20*mm))
    story.append(Paragraph(
        "गुरुदेव को समर्पित",
        s["mantra"]
    ))
    story.append(Paragraph(
        "नगर रोड, गौतम लाभ्धि फाउंडेशन",
        s["center"]
    ))

    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # TABLE OF CONTENTS
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("विषय-सूची", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 5*mm))

    toc_items = [
        ("1.", "गुरुदेव का उद्देश्य और ऐप का लक्ष्य"),
        ("2.", "पंजीकरण (Sign Up) — नया खाता बनाएं"),
        ("3.", "लॉगिन (Login) — अपने खाते में प्रवेश करें"),
        ("4.", "डैशबोर्ड — होम स्क्रीन"),
        ("5.", "प्रार्थना में जुड़ें — Zoom मीटिंग"),
        ("6.", "दैनिक भाव और आध्यात्मिक प्रेरणा"),
        ("7.", "गौतम स्वामी अष्टक"),
        ("8.", "आज की रिपोर्ट — दैनिक उपस्थिति"),
        ("9.", "साप्ताहिक/मासिक रिपोर्ट और Excel डाउनलोड"),
        ("10.", "लीडरबोर्ड — शाखावार प्रदर्शन"),
        ("11.", "मेरी प्रोफ़ाइल"),
        ("12.", "भूमिका (Role) — सदस्य और नेता"),
        ("13.", "महत्वपूर्ण नियम और सुझाव"),
    ]
    for num, title in toc_items:
        story.append(Paragraph(
            f'<font color="{SAFFRON.hexval()}">{num}</font>  {title}',
            s["body"]
        ))
    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # 1. PURPOSE
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("1. गुरुदेव का उद्देश्य और ऐप का लक्ष्य", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "गौतम एकता साधना ऐप गुरुदेव की प्रेरणा से बनाया गया है। इसका मुख्य उद्देश्य है:",
        s["body"]
    ))
    purposes = [
        "प्रतिदिन सुबह 6 बजे सभी शाखाओं के साधकों को एक साथ प्रार्थना में जोड़ना",
        "एकता की शक्ति से आध्यात्मिक ऊर्जा का निर्माण करना",
        "नियमित साधना की आदत विकसित करना",
        "शाखावार उपस्थिति ट्रैकिंग से नेताओं को अपनी शाखा की प्रगति दिखाना",
        "लीडरबोर्ड के माध्यम से स्वस्थ प्रतिस्पर्धा और प्रेरणा प्रदान करना",
        "दैनिक भाव और गौतम स्वामी अष्टक से आध्यात्मिक जागरूकता बढ़ाना",
    ]
    for p in purposes:
        story.append(Paragraph(f"<bullet>&bull;</bullet> {p}", s["bullet"]))

    story.append(Spacer(1, 3*mm))
    story.append(ColorBox(
        "यह सिर्फ प्रार्थना नहीं... एकता का अनुभव है।",
        SAFFRON_LIGHT, SAFFRON_DARK
    ))
    story.append(Spacer(1, 5*mm))

    # ══════════════════════════════════════════════════════════════════════
    # 2. SIGNUP
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("2. पंजीकरण (Sign Up) — नया खाता बनाएं", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "ऐप का उपयोग शुरू करने के लिए पहले पंजीकरण करना आवश्यक है।",
        s["body"]
    ))
    story.append(Paragraph("पंजीकरण के चरण:", s["h3"]))
    signup_steps = [
        "ब्राउज़र में gautam-ekta-sadhana.vercel.app खोलें",
        "\"पंजीकरण करें\" लिंक पर क्लिक करें",
        "अपना पूरा नाम दर्ज करें",
        "भूमिका चुनें — सदस्य (Member) या नेता (Leader)",
        "अपनी शाखा/जिला ड्रॉपडाउन से चुनें",
        "10 अंकों का फ़ोन नंबर दर्ज करें",
        "\"पंजीकरण करें\" बटन दबाएं",
    ]
    for i, step in enumerate(signup_steps, 1):
        story.append(Paragraph(
            f'<font color="{SAFFRON.hexval()}"><b>{i}.</b></font>  {step}',
            s["body"]
        ))

    story.append(Spacer(1, 4*mm))
    story.append(Paragraph(
        "महत्वपूर्ण: नेता (Leader) के रूप में पंजीकरण केवल तभी करें जब आप अपनी "
        "शाखा के अध्यक्ष (Adhyakshya) हैं। अन्य सभी साधक कृपया सदस्य (Member) "
        "के रूप में ही पंजीकरण करें।",
        s["note"]
    ))
    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # 3. LOGIN
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("3. लॉगिन (Login) — अपने खाते में प्रवेश करें", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "पंजीकरण के बाद आप अपने फ़ोन नंबर से लॉगिन कर सकते हैं।",
        s["body"]
    ))
    story.append(Paragraph("लॉगिन के चरण:", s["h3"]))
    login_steps = [
        "ऐप खोलें — लॉगिन पेज दिखेगा",
        "अपना 10 अंकों का पंजीकृत फ़ोन नंबर दर्ज करें",
        "\"लॉगिन करें\" बटन दबाएं",
        "सफल लॉगिन के बाद डैशबोर्ड खुलेगा",
    ]
    for i, step in enumerate(login_steps, 1):
        story.append(Paragraph(
            f'<font color="{SAFFRON.hexval()}"><b>{i}.</b></font>  {step}',
            s["body"]
        ))

    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "सुविधा: ऐप आपका फ़ोन नंबर याद रखता है। अगली बार लॉगिन करते समय "
        "नंबर पहले से भरा होगा — बस \"लॉगिन करें\" दबाएं!",
        s["note"]
    ))

    # ══════════════════════════════════════════════════════════════════════
    # 4. DASHBOARD
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("4. डैशबोर्ड — होम स्क्रीन", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "लॉगिन के बाद डैशबोर्ड खुलता है जहां \"जय जिनेन्द्र\" के साथ आपका स्वागत होता है। "
        "डैशबोर्ड में तीन टैब हैं:",
        s["body"]
    ))

    tabs_data = [
        ["टैब", "विवरण"],
        ["होम", "गुरुदेव की छवि, दैनिक भाव, गौतम स्वामी अष्टक, प्रार्थना बटन, स्ट्रीक और कुल उपस्थिति"],
        ["आज", "आज कितने साधक जुड़े — लाइव उपस्थिति सूची"],
        ["रिपोर्ट", "साप्ताहिक/मासिक शाखावार उपस्थिति रिपोर्ट और Excel डाउनलोड"],
    ]
    tabs_table = Table(tabs_data, colWidths=[25*mm, 125*mm])
    tabs_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, 0), 'HindiBold'),
        ('FONTNAME', (0, 1), (-1, -1), 'Hindi'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BACKGROUND', (0, 0), (-1, 0), SAFFRON),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('TEXTCOLOR', (0, 1), (-1, -1), DARK),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3*mm),
        ('TOPPADDING', (0, 0), (-1, -1), 3*mm),
        ('LEFTPADDING', (0, 0), (-1, -1), 3*mm),
        ('GRID', (0, 0), (-1, -1), 0.5, HexColor("#E5E7EB")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))
    story.append(tabs_table)

    story.append(Spacer(1, 3*mm))
    story.append(Paragraph("होम स्क्रीन पर दिखने वाली जानकारी:", s["h3"]))
    home_items = [
        "गुरुदेव की प्रेरणादायक छवि",
        "\"अनंत-लब्धि-निधानाय श्री गौतम स्वामिने नमः\" — आध्यात्मिक मंत्र",
        "\"आज का संदेश\" — टैप करके रोज़ नई शिक्षा देखें",
        "दैनिक भाव — प्रतिदिन बदलने वाला जैन आध्यात्मिक विचार",
        "गौतम स्वामी अष्टक — YouTube लिंक, सुनें और भक्ति में डूबें",
        "\"आज की प्रार्थना में जुड़ें\" — Zoom मीटिंग बटन + उपस्थिति दर्ज",
        "स्ट्रीक काउंटर — लगातार कितने दिन प्रार्थना में शामिल हुए",
        "कुल उपस्थिति — अब तक कुल कितनी बार प्रार्थना की",
    ]
    for item in home_items:
        story.append(Paragraph(f"<bullet>&bull;</bullet> {item}", s["bullet"]))

    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # 5. PRAYER / ZOOM
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("5. प्रार्थना में जुड़ें — Zoom मीटिंग", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "प्रतिदिन सुबह 6:00 बजे Zoom पर एकता प्रार्थना होती है। "
        "ऐप से सीधे Zoom मीटिंग में जुड़ सकते हैं।",
        s["body"]
    ))
    story.append(Paragraph("प्रार्थना में जुड़ने के चरण:", s["h3"]))
    prayer_steps = [
        "सुबह 6:00 बजे से पहले ऐप खोलें",
        "होम टैब पर \"आज की प्रार्थना में जुड़ें\" बटन दबाएं",
        "Zoom मीटिंग अपने आप खुलेगी और उपस्थिति भी दर्ज हो जाएगी",
        "एक ही क्लिक में दोनों काम हो जाते हैं!",
    ]
    for i, step in enumerate(prayer_steps, 1):
        story.append(Paragraph(
            f'<font color="{SAFFRON.hexval()}"><b>{i}.</b></font>  {step}',
            s["body"]
        ))

    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "ध्यान दें: उपस्थिति सुबह 6:15 बजे तक ही दर्ज होती है। इसके बाद बटन "
        "अक्रिय हो जाता है। कृपया समय पर जुड़ें।",
        s["note"]
    ))

    # ══════════════════════════════════════════════════════════════════════
    # 6. DAILY BHAAV
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("6. दैनिक भाव और आध्यात्मिक प्रेरणा", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "होम स्क्रीन पर प्रतिदिन एक नया जैन आध्यात्मिक विचार दिखता है। "
        "यह 31 प्रेरणादायक विचारों में से स्वचालित रूप से बदलता है।",
        s["body"]
    ))
    story.append(Paragraph("कुछ उदाहरण:", s["h3"]))
    examples = [
        "\"अहिंसा परमो धर्मः — सत्य, अहिंसा और करुणा से जीवन को सार्थक बनाएं।\"",
        "\"क्षमा वीरस्य भूषणम् — क्षमा वीरों का आभूषण है।\"",
        "\"मन को जीतो, जग को जीतोगे — स्वयं पर विजय ही सबसे बड़ी विजय है।\"",
        "\"सेवा ही सबसे बड़ी पूजा है।\"",
    ]
    for ex in examples:
        story.append(Paragraph(f"<bullet>&bull;</bullet> <i>{ex}</i>", s["bullet"]))

    # ══════════════════════════════════════════════════════════════════════
    # 7. ASHTAK
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("7. गौतम स्वामी अष्टक", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "होम स्क्रीन पर \"गौतम स्वामी अष्टक\" का कार्ड दिखता है। "
        "इस पर टैप करने से YouTube पर अष्टक का वीडियो खुलता है। "
        "साधक इसे सुनकर अपनी भक्ति को और गहरा कर सकते हैं।",
        s["body"]
    ))
    story.append(Paragraph(
        "YouTube लिंक: https://youtu.be/xj1Uvi6ZYrA",
        s["center"]
    ))

    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # 8. TODAY REPORT
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("8. आज की रिपोर्ट — दैनिक उपस्थिति", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "\"आज\" टैब पर आज की प्रार्थना में कितने साधक शामिल हुए, "
        "उनके नाम और कुल संख्या दिखती है। यह लाइव अपडेट होता है।",
        s["body"]
    ))

    # ══════════════════════════════════════════════════════════════════════
    # 9. REPORTS + EXCEL
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("9. साप्ताहिक/मासिक रिपोर्ट और Excel डाउनलोड", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "\"रिपोर्ट\" टैब पर शाखावार उपस्थिति रिपोर्ट मिलती है।",
        s["body"]
    ))

    story.append(Paragraph("रिपोर्ट की विशेषताएं:", s["h3"]))
    report_features = [
        "साप्ताहिक (7 दिन) या मासिक (30 दिन) अवधि चुनें",
        "सभी शाखाएं या कोई विशेष शाखा फ़िल्टर करें (डिफ़ॉल्ट: सभी शाखाएं)",
        "सारांश कार्ड — सक्रिय साधक संख्या, औसत उपस्थिति %, कुल उपस्थितियां",
        "साप्ताहिक चार्ट — हर दिन कितने साधक आए",
        "प्रत्येक साधक की विस्तृत रिपोर्ट — नाम, X/Y उपस्थिति अनुपात, प्रतिशत",
        "दिन-प्रतिदिन डॉट विज़ुअलाइज़ेशन — कौन किस दिन आया",
    ]
    for item in report_features:
        story.append(Paragraph(f"<bullet>&bull;</bullet> {item}", s["bullet"]))

    story.append(Spacer(1, 3*mm))
    story.append(Paragraph("Excel डाउनलोड:", s["h3"]))
    story.append(Paragraph(
        "\"Excel डाउनलोड\" बटन से CSV फ़ाइल डाउनलोड होती है जो Excel में सीधे खुलती है। "
        "इसमें सभी साधकों की पूरी उपस्थिति डेटा, प्रतिशत, और दिन-प्रतिदिन का रिकॉर्ड होता है। "
        "यह रिपोर्ट नेताओं और अध्यक्षों के लिए विशेष रूप से उपयोगी है।",
        s["body"]
    ))

    # ══════════════════════════════════════════════════════════════════════
    # 10. LEADERBOARD
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("10. लीडरबोर्ड — शाखावार प्रदर्शन", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "नीचे के नेविगेशन बार में \"लीडरबोर्ड\" पर टैप करें। यहां सभी साधकों की "
        "उपस्थिति रैंकिंग दिखती है।",
        s["body"]
    ))

    story.append(Paragraph("लीडरबोर्ड की विशेषताएं:", s["h3"]))
    lb_features = [
        "अवधि चुनें: आज / साप्ताहिक / मासिक / कुल (Lifetime)",
        "शाखा फ़िल्टर: सभी शाखाएं या विशेष शाखा",
        "\"सभी शाखाएं\" चुनने पर शाखावार ग्रुपिंग — Expand/Collapse",
        "प्रत्येक शाखा ग्रुप में: शाखा का नाम, नेता का नाम, सक्रिय/कुल साधक, कुल उपस्थिति",
        "शीर्ष 3 साधकों को पदक: गोल्ड, सिल्वर, ब्रॉन्ज़",
        "कॉलम: क्रमांक, साधक का नाम, शाखा, उपस्थिति, नेता",
        "\"सभी खोलें\" / \"सभी बंद करें\" बटन से सभी शाखाएं एक साथ खोलें/बंद करें",
    ]
    for item in lb_features:
        story.append(Paragraph(f"<bullet>&bull;</bullet> {item}", s["bullet"]))

    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # 11. PROFILE
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("11. मेरी प्रोफ़ाइल", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "नीचे के नेविगेशन बार में \"प्रोफ़ाइल\" पर टैप करें। यहां आपकी पूरी जानकारी दिखती है:",
        s["body"]
    ))
    profile_items = [
        "नाम — आपका पंजीकृत नाम",
        "फ़ोन — आपका पंजीकृत फ़ोन नंबर",
        "शामिल होने की तिथि — कब ऐप से जुड़े",
        "कुल उपस्थिति — अब तक कुल कितने दिन प्रार्थना में आए",
        "वर्तमान स्ट्रीक — लगातार कितने दिन से आ रहे हैं (स्ट्रीक टूटने पर 0 से शुरू)",
        "अंतिम उपस्थिति — आखिरी बार कब प्रार्थना में आए",
        "लॉगआउट बटन — खाते से बाहर निकलें",
    ]
    for item in profile_items:
        story.append(Paragraph(f"<bullet>&bull;</bullet> {item}", s["bullet"]))

    # ══════════════════════════════════════════════════════════════════════
    # 12. ROLES
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("12. भूमिका (Role) — सदस्य और नेता", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))

    role_data = [
        ["विशेषता", "सदस्य (Member)", "नेता (Leader)"],
        ["कौन बनेगा?", "सभी साधक", "केवल शाखा अध्यक्ष"],
        ["प्रार्थना में जुड़ना", "हां", "हां"],
        ["उपस्थिति दर्ज करना", "हां", "हां"],
        ["दैनिक भाव देखना", "हां", "हां"],
        ["प्रोफ़ाइल देखना", "हां", "हां"],
        ["लीडरबोर्ड देखना", "हां", "हां"],
        ["रिपोर्ट देखना", "हां", "हां"],
        ["Excel डाउनलोड करना", "हां", "हां"],
        ["लीडरबोर्ड में नेता नाम", "—", "शाखा में दिखता है"],
    ]
    role_table = Table(role_data, colWidths=[50*mm, 50*mm, 50*mm])
    role_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, 0), 'HindiBold'),
        ('FONTNAME', (0, 1), (-1, -1), 'Hindi'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BACKGROUND', (0, 0), (-1, 0), SAFFRON),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('TEXTCOLOR', (0, 1), (-1, -1), DARK),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3*mm),
        ('TOPPADDING', (0, 0), (-1, -1), 3*mm),
        ('LEFTPADDING', (0, 0), (-1, -1), 3*mm),
        ('GRID', (0, 0), (-1, -1), 0.5, HexColor("#E5E7EB")),
        ('BACKGROUND', (1, 1), (1, -1), HexColor("#F9FAFB")),
        ('BACKGROUND', (2, 1), (2, -1), SAFFRON_LIGHT),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
    ]))
    story.append(role_table)

    story.append(Spacer(1, 5*mm))
    story.append(ColorBox(
        "नेता (Leader) = केवल शाखा अध्यक्ष (Adhyakshya)। बाकी सभी = सदस्य (Member)",
        SAFFRON, WHITE, font_size=11
    ))

    # ══════════════════════════════════════════════════════════════════════
    # 13. RULES & TIPS
    # ══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("13. महत्वपूर्ण नियम और सुझाव", s["h1"]))
    story.append(SaffronDivider())
    story.append(Spacer(1, 3*mm))

    story.append(Paragraph("नियम:", s["h3"]))
    rules = [
        "उपस्थिति प्रतिदिन सुबह 6:15 बजे तक ही दर्ज होगी",
        "एक दिन में एक ही बार उपस्थिति दर्ज होती है (दोबारा नहीं)",
        "पंजीकरण के लिए सही फ़ोन नंबर दें — यही आपका लॉगिन ID है",
        "नेता (Leader) के रूप में पंजीकरण केवल शाखा अध्यक्ष के लिए है",
        "एक फ़ोन नंबर से एक ही खाता बनता है",
    ]
    for r in rules:
        story.append(Paragraph(f'<bullet><font color="{SAFFRON.hexval()}">&bull;</font></bullet> {r}', s["bullet"]))

    story.append(Paragraph("सुझाव:", s["h3"]))
    tips = [
        "रोज़ सुबह 5:55 बजे अलार्म लगाएं ताकि 6 बजे तैयार रहें",
        "ऐप को मोबाइल ब्राउज़र में बुकमार्क करें या होम स्क्रीन पर Add करें",
        "स्ट्रीक बनाए रखें — लगातार प्रार्थना से आत्मिक शक्ति बढ़ती है",
        "अपनी शाखा के अन्य साधकों को भी ऐप के बारे में बताएं",
        "नेताओं से अनुरोध — साप्ताहिक Excel रिपोर्ट डाउनलोड करके शाखा की प्रगति ट्रैक करें",
        "प्रार्थना के बाद गौतम स्वामी अष्टक ज़रूर सुनें",
    ]
    for t in tips:
        story.append(Paragraph(f'<bullet><font color="{GREEN.hexval()}">&bull;</font></bullet> {t}', s["bullet"]))

    story.append(Spacer(1, 10*mm))
    story.append(SaffronDivider())
    story.append(Spacer(1, 8*mm))

    # Final dedication
    story.append(Paragraph(
        "अनंत-लब्धि-निधानाय श्री गौतम स्वामिने नमः",
        s["mantra"]
    ))
    story.append(Spacer(1, 5*mm))
    story.append(Paragraph(
        "गुरुदेव को समर्पित",
        s["center"]
    ))
    story.append(Paragraph(
        "नगर रोड, गौतम लाभ्धि फाउंडेशन",
        s["center"]
    ))
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph(
        "Version 1.0 | April 2026 | gautam-ekta-sadhana.vercel.app",
        s["small"]
    ))

    # ─── Build ───────────────────────────────────────────────────────────
    doc.build(story, onFirstPage=on_first_page, onLaterPages=on_page)
    print("PDF generated: Gautam_Ekta_Sadhana_User_Manual.pdf")

if __name__ == "__main__":
    build()
