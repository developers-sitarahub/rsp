"""Build the US edition of the Roop Sari theme.

Copies ../roopsari-theme to ../dist/roopsari-theme-us, applies the US changes
below (dollars, US spelling, US sizes, US contact details), and zips it to
../handover/roopsari-theme-us-v<version>.zip.
It also re-zips the Indian theme to ../handover/roopsari-theme-v<version>.zip.

The Indian theme in roopsari-theme/ is never changed. Re-run this script after
editing that theme to rebuild the US edition:  python setup/build-us-edition.py

Every exact replacement must be found, or the build stops, so a change to the
source text can never be silently skipped.
"""
import os
import re
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'roopsari-theme')
OUT = os.path.join(ROOT, 'dist', 'roopsari-theme-us')
VERSION = '1.0.0'
ZIP = os.path.join(ROOT, 'handover', f'roopsari-theme-us-v{VERSION}.zip')
ZIP_IN = os.path.join(ROOT, 'handover', f'roopsari-theme-v{VERSION}.zip')
THEME_DIRS = ['assets', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates', 'blocks']
TEXT_EXT = ('.liquid', '.json', '.css', '.js', '.svg')

# ---------------------------------------------------------------- exact edits
# (file, old, new). Paths are relative to the theme. JSON files are edited as
# raw text, so a line break inside a JSON string is written as \\n here.
EXACT = [
    # Money
    ('assets/theme.js', "T.moneyFormat || '₹{{amount}}'", "T.moneyFormat || '${{amount}}'"),
    ('config/settings_data.json', '"cart_free_shipping": 5000', '"cart_free_shipping": 150'),
    ('config/settings_schema.json', '"label": "Free shipping threshold (₹) for the bar in the cart",\n        "default": 5000,',
     '"label": "Free shipping threshold ($) for the bar in the cart",\n        "default": 150,'),
    ('config/settings_schema.json', '"placeholder": "919999999999"', '"placeholder": "17325550142"'),
    ('config/settings_schema.json', '"placeholder": "https://wa.me/919999999999"', '"placeholder": "https://wa.me/17325550142"'),
    ('sections/stylist-banner.liquid', 'https://wa.me/919999999999', 'https://wa.me/17325550142'),
    ('sections/main-collection.liquid', '"default": "0-5000, 5000-10000, 10000-15000, 15000-25000, 25000-"',
     '"default": "0-100, 100-200, 200-300, 300-500, 500-"'),
    ('sections/main-collection.liquid', 'in whole rupees. Leave the end of the last range empty for \\"and above\\", e.g. 25000-.',
     'in whole dollars. Leave the end of the last range empty for \\"and above\\", e.g. 500-.'),
    ('sections/product-grid.liquid', '"default": "₹15,990"', '"default": "$289"'),
    ('templates/index.json', '"price": "₹15,990"', '"price": "$289"'),
    ('templates/index.json', '"price": "₹13,990"', '"price": "$249"'),
    ('templates/index.json', '"price": "₹16,990"', '"price": "$299"'),
    ('templates/index.json', '"price": "₹8,980"', '"price": "$169"'),
    ('templates/index.json', '"price": "₹9,900"', '"price": "$179"'),
    ('templates/index.json', '"price": "₹8,900"', '"price": "$159"'),
    ('templates/index.json', '"price": "₹9,490"', '"price": "$169"'),
    ('templates/index.json', '"price": "₹7,990"', '"price": "$149"'),

    # Budget collections: Under 10K / 5K (rupees) become Under $200 / $100
    ('templates/index.json', '"heading": "UNDER 10K"', '"heading": "UNDER $200"'),
    ('templates/index.json', '"heading": "UNDER 5K — EXCLUSIVE PICKS"', '"heading": "UNDER $100 — EXCLUSIVE PICKS"'),
    ('templates/index.json', '"title": "UNDER 5K —\\nEXCLUSIVE PICKS"', '"title": "UNDER $100 —\\nEXCLUSIVE PICKS"'),
    ('templates/collection.women.json', '"label": "UNDER 10K"', '"label": "UNDER $200"'),
    ('sections/promo-split.liquid', '"default": "UNDER 5K — EXCLUSIVE PICKS"', '"default": "UNDER $100 — EXCLUSIVE PICKS"'),
    ('sections/promo-split.liquid', '"default": "UNDER 5K —\\nEXCLUSIVE PICKS"', '"default": "UNDER $100 —\\nEXCLUSIVE PICKS"'),

    # Shipping and payments
    ('sections/announcement-bar.liquid', 'FREE shipping on all orders above ₹4,999.', 'FREE shipping on all US orders over $150.'),
    ('sections/header-group.json', 'FREE shipping on all orders above ₹4,999.', 'FREE shipping on all US orders over $150.'),
    ('sections/main-product.liquid', 'Free shipping across India on orders above ₹4,999.', 'Free shipping across the US on orders over $150.'),
    ('templates/product.json', 'Free shipping across India on orders above ₹4,999.', 'Free shipping across the US on orders over $150.'),
    ('templates/page.shipping.json', 'Free, insured shipping across India on orders above ₹4,999.', 'Free, insured shipping across the US on orders over $150.'),
    ('templates/page.shipping.json', 'On all orders above ₹4,999 within India.', 'On all orders over $150 within the contiguous US.'),
    ('templates/page.shipping.json',
     '<ul><li>Metro cities: 2–4 working days after dispatch</li><li>Rest of India: 4–7 working days after dispatch</li><li>Orders below ₹4,999: flat ₹199 shipping fee</li><li>Cash on delivery available on orders up to ₹20,000</li></ul>',
     '<ul><li>East Coast and Midwest: 3–5 business days after dispatch</li><li>Rest of the contiguous US: 4–7 business days after dispatch</li><li>Orders under $150: flat $9.95 shipping fee</li><li>Alaska, Hawaii and US territories: rates shown at checkout</li></ul>'),
    ('templates/page.faq.json', 'delivered in 3–6 working days across India', 'delivered in 3–7 business days across the US'),
    ('templates/page.track-order.json', 'delivered in 3–6 working days across India', 'delivered in 3–7 business days across the US'),
    ('templates/page.faq.json',
     'All major credit and debit cards (Visa, Mastercard, RuPay, Amex), UPI, net banking, wallets and EMI on cards above ₹10,000.',
     'All major credit and debit cards (Visa, Mastercard, Amex, Discover), Apple Pay, Google Pay, PayPal and Shop Pay, including Shop Pay Installments on eligible orders.'),
    ('templates/page.faq.json', 'a fee of ₹999', 'a fee of $49'),
    ('templates/page.custom-fitting.json', 'a fee of ₹999', 'a fee of $49'),

    # Stores and contact details (example details: the client replaces them)
    ('templates/page.stores.json', '12 Linking Road, Bandra West\\nMumbai, Maharashtra 400050', '1520 Oak Tree Road\\nEdison, NJ 08820'),
    ('templates/page.contact.json', '12 Linking Road, Bandra West\\nMumbai, Maharashtra 400050', '1520 Oak Tree Road\\nEdison, NJ 08820'),
    ('templates/page.stores.json', 'M-24, South Extension Part II\\nNew Delhi 110049', '2600 W Devon Avenue\\nChicago, IL 60659'),
    ('templates/page.contact.json', 'M-24, South Extension Part II\\nNew Delhi 110049', '2600 W Devon Avenue\\nChicago, IL 60659'),
    ('sections/store-locator.liquid', '12 Linking Road, Bandra West\\nMumbai 400050', '1520 Oak Tree Road\\nEdison, NJ 08820'),
    ('sections/main-contact.liquid', '12 Linking Road, Bandra West, Mumbai 400050', '1520 Oak Tree Road, Edison, NJ 08820'),
    ('sections/appointment-form.liquid', 'Flagship store, 12 Linking Road, Bandra West, Mumbai 400050', 'Flagship store, 1520 Oak Tree Road, Edison, NJ 08820'),
    ('sections/appointment-form.liquid', 'Mumbai – Bandra, Delhi – South Extension, Video call', 'Edison – Oak Tree Road, Chicago – Devon Avenue, Video call'),
    ('templates/page.stores.json', '10 am – 10 pm IST', '10 am – 10 pm ET'),
    ('templates/page.contact.json', '10 am – 10 pm IST', '10 am – 10 pm ET'),
    ('sections/testimonials.liquid', '"default": "Mumbai"', '"default": "New Jersey"'),
    ('sections/testimonials.liquid', 'Loved by families across India and abroad', 'Loved by families across the US and beyond'),
    ('templates/index.json', 'Loved by families across India and abroad', 'Loved by families across the US and beyond'),
    ('sections/seo-text.liquid', 'across India and around the world', 'across the US and around the world'),
    ('templates/index.json', 'across India and around the world', 'across the US and around the world'),

    # Payment badges (shown only when the store has no payment methods set up)
    ('sections/footer.liquid', '<li class="pay pay--upi">UPI</li>', '<li class="pay pay--amex">AMEX</li>'),
    ('sections/footer.liquid', '<li class="pay pay--rupay">RuPay</li>', '<li class="pay pay--paypal">PayPal</li>'),
    ('assets/theme.css', '.pay--upi { color: #5f6368; font-size: 13px; }', '.pay--amex { color: #2e77bc; font-size: 12px; }'),
    ('assets/theme.css', '.pay--rupay { color: #1b4f9c; font-size: 10.5px; }', '.pay--paypal { color: #003087; font-size: 11px; font-style: italic; }'),
    ('sections/main-cart.liquid', 'Show express checkout buttons (UPI, PayPal…)', 'Show express checkout buttons (Apple Pay, PayPal…)'),
    ('sections/main-contact.liquid', '"default": "Mon – Sun, 11 am – 9 pm IST"', '"default": "Mon – Sun, 11 am – 9 pm ET"'),

    # Address form and size guide
    ('snippets/address-fields.liquid', '>PIN code</label>', '>ZIP code</label>'),
    ('templates/page.size-guide.json', '"columns": "Size, Bust, Waist, Hip, Shoulder"', '"columns": "Size, US size, Bust, Waist, Hip, Shoulder"'),
    ('templates/page.size-guide.json', '"values": "XS, 32, 26, 35, 13.5"', '"values": "XS, 0–2, 32, 26, 35, 13.5"'),
    ('templates/page.size-guide.json', '"values": "S, 34, 28, 37, 14"', '"values": "S, 4–6, 34, 28, 37, 14"'),
    ('templates/page.size-guide.json', '"values": "M, 36, 30, 39, 14.5"', '"values": "M, 8–10, 36, 30, 39, 14.5"'),
    ('templates/page.size-guide.json', '"values": "L, 38, 32, 41, 15"', '"values": "L, 12, 38, 32, 41, 15"'),
    ('templates/page.size-guide.json', '"values": "XL, 40, 34, 43, 15.5"', '"values": "XL, 14, 40, 34, 43, 15.5"'),
    ('templates/page.size-guide.json', '"values": "XXL, 42, 36, 45, 16"', '"values": "XXL, 16, 42, 36, 45, 16"'),
    ('templates/page.size-guide.json', '"columns": "Size, Chest, Waist, Shoulder, Kurta length"', '"columns": "Size (US suit), Chest, Waist, Shoulder, Kurta length"'),
]

# ------------------------------------------------- replaced in every file
# Applied after the exact edits, to every text file, keeping capitalisation.
ALL_FILES = [
    ('+91 98765 43210', '+1 (732) 555-0142'),
    ('+91 98765 43211', '+1 (773) 555-0187'),
    ('+91 98765 43212', '+1 (732) 555-0199'),
    ('Mumbai Flagship', 'Edison Flagship'),
    ('Delhi – South Extension', 'Chicago – Devon Avenue'),
    ('Mumbai and Delhi', 'Edison and Chicago'),
    ('Mumbai or Delhi', 'Edison or Chicago'),
    ('under-10k', 'under-200'),
    ('under-5k', 'under-100'),
]
# US spelling: (british, american). Word stems, so 'colour' also covers
# 'colours' and 'multicolour'; the metafield becomes custom.color.
SPELLING = [
    ('colour', 'color'),
    ('jewellery', 'jewelry'),
    ('centre', 'center'),
    ('customis', 'customiz'),
    ('enquiry', 'inquiry'),
    ('cancelled', 'canceled'),
    ('working day', 'business day'),
]


def case_replace(text, old, new):
    def repl(m):
        s = m.group(0)
        if s.isupper():
            return new.upper()
        if s[0].isupper():
            return new[0].upper() + new[1:]
        return new
    return re.sub(re.escape(old), repl, text, flags=re.IGNORECASE)


def theme_files(root):
    """Every file of the theme, subfolders included (templates/customers)."""
    for d in THEME_DIRS:
        base = os.path.join(root, d)
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = sorted(x for x in dirnames if not x.startswith('.'))
            for name in sorted(filenames):
                if not name.startswith('.'):
                    yield os.path.join(dirpath, name)


def zip_theme(root, dest):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    n = 0
    with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in theme_files(root):
            z.write(f, os.path.relpath(f, root).replace(os.sep, '/'))
            n += 1
    return n


def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    for d in THEME_DIRS:
        p = os.path.join(SRC, d)
        if os.path.isdir(p):
            shutil.copytree(p, os.path.join(OUT, d), ignore=shutil.ignore_patterns('.*'))

    errors = []
    for rel, old, new in EXACT:
        f = os.path.join(OUT, rel)
        s = open(f, encoding='utf8', newline='').read()
        if old not in s.replace('\r\n', '\n'):
            errors.append(f'{rel}: not found: {old[:70]}')
            continue
        s = s.replace('\r\n', '\n').replace(old, new)
        open(f, 'w', encoding='utf8', newline='').write(s)
    if errors:
        print('Build stopped: the source text changed. Update EXACT in this script:')
        print('\n'.join(errors))
        sys.exit(1)

    for f in list(theme_files(OUT)):
        p, name = os.path.split(f)
        if True:
            if name.endswith(TEXT_EXT):
                s = open(f, encoding='utf8', newline='').read()
                t = s
                for old, new in ALL_FILES:
                    t = t.replace(old, new)
                for old, new in SPELLING:
                    t = case_replace(t, old, new)
                if t != s:
                    open(f, 'w', encoding='utf8', newline='').write(t)
            new_name = name
            for old, new in SPELLING:
                new_name = case_replace(new_name, old, new)
            if new_name != name:
                os.rename(f, os.path.join(p, new_name))

    # Anything Indian that is left over is reported, so nothing slips through.
    left = re.compile(r'₹|\+91|\bIST\b|\bINR\b|rupee|Mumbai|Delhi|\bUPI\b|RuPay|PIN code|lakh', re.IGNORECASE)
    leftovers = []
    for f in theme_files(OUT):
        if f.endswith(TEXT_EXT):
            rel = os.path.relpath(f, OUT).replace(os.sep, '/')
            for i, line in enumerate(open(f, encoding='utf8'), 1):
                for m in left.finditer(line):
                    leftovers.append(f'{rel}:{i}: {line[max(0, m.start()-40):m.end()+40].strip()}')
    if leftovers:
        print('Build stopped: India-specific text left in the US edition:')
        print('\n'.join(leftovers))
        sys.exit(1)

    n = zip_theme(OUT, ZIP)
    n_in = zip_theme(SRC, ZIP_IN)
    print(f'Indian edition zipped: {n_in} files -> {os.path.relpath(ZIP_IN, ROOT)} ({os.path.getsize(ZIP_IN) / 1e6:.2f} MB)')
    print(f'US edition built: {n} files -> {os.path.relpath(ZIP, ROOT)} ({os.path.getsize(ZIP) / 1e6:.2f} MB)')


if __name__ == '__main__':
    main()
