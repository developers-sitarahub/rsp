# Roop Sari — Shopify theme

Online Store 2.0 theme built to match the reference video, plus every page its links lead to.

## 1. Install the theme

Shopify admin → **Online Store → Themes → Add theme → Upload zip file** → `roopsari-theme.zip`.

## 2. Create pages, collections and menus (one command)

`setup/setup-store.mjs` creates everything below with the right templates attached. It is safe to re-run.

1. Admin → Settings → Apps and sales channels → **Develop apps** → Create an app.
2. Admin API scopes: `write_content`, `write_products`, `write_online_store_navigation`, `write_publications`, `write_files`. Install, copy the Admin API token.
3. In PowerShell, from the project folder:

```powershell
$env:SHOPIFY_STORE="your-store.myshopify.com"; $env:SHOPIFY_ADMIN_TOKEN="shpat_xxx"; node setup/setup-store.mjs
```

Add `--demo-products` to also create 10 sample products (with photos, sizes and prices) so every collection has items.

Prefer doing it by hand? Create the same handles and pick the template shown below in each page/collection's "Theme template" box.

## Pages

| URL | Template | Contents |
|---|---|---|
| `/` | `index` | Hero, Flying off the shelves, trust bar, Him & Her, Under 10K, Under 5K, Authentic wears reels, flagship store |
| `/collections/women` | `collection.women` | Banner, category tiles (Lehengas, Sarees, Anarkalis, Bridal, Under 10K), filterable grid |
| `/collections/men` | `collection.men` | Banner, tiles (Kurta sets, Sherwanis, Indo western, Groom), grid, custom fitting promo |
| `/collections/bridal` | `collection.bridal` | Banner, bridal edit tiles, grid, store appointment banner |
| `/collections/groom` | `collection.groom` | Banner, tiles, grid, fitting promo, appointment banner |
| `/collections/sarees` | `collection.sarees` | Banner, tiles, grid |
| `/collections/jewellery` | `collection.jewellery` | Banner, tiles (Necklaces, Maang tikka, Bangles, Bridal sets), grid |
| other collections | `collection` | Banner from collection image/description, grid |
| `/pages/about-us` | `page.about` | Story, numbers, values, atelier, store banner |
| `/pages/book-appointment` | `page.appointment` | How it works, appointment request form (date, time, store, service), FAQs |
| `/pages/custom-fitting` | `page.custom-fitting` | Tailoring intro, 4-step process, FAQs, booking banner |
| `/pages/faq` | `page.faq` | Orders & delivery, returns, sizing FAQs (with FAQ rich results) |
| `/pages/shipping` | `page.shipping` | Shipping perks + full policy |
| `/pages/returns` | `page.returns` | Return steps + policy |
| `/pages/store-locator` | `page.stores` | Store cards with directions, map, in-store services |
| `/pages/size-guide` | `page.size-guide` | Women's and men's size charts, how to measure |
| `/pages/track-order` | `page.track-order` | Sign-in for order tracking + guest order-status request form |
| `/pages/contact` | `page.contact` | Contact details, contact form with topics, stores |
| `/pages/wishlist` | `page.wishlist` | Saved products (stored in the shopper's browser) |
| product, cart, search, account, login, register, addresses, orders, blog, article, 404, password, gift card | built in | |

All forms (appointment, contact, track order, newsletter) use Shopify's contact form, so submissions arrive at the store's email address. Edit every text, image, store address and phone number in **Customize**.

## Menus created by the setup script

`main-menu` (Women ▾, Men ▾, Bridal, Groom, Sarees, Jewellery), `footer-shop`, `footer-services`, `footer-about`, `footer-legal`.

## Images

The demo pictures in `assets/` were cut from the reference video so pages look complete straight away. They are low resolution: replace them with your own photos in the theme editor (an uploaded image always overrides the "Fallback theme image" field; a collection's own image overrides its banner picture).

## Features

AJAX cart drawer, predictive search, wishlist, product variants & gallery, filters/sorting/pagination, customer accounts, video reels with play/mute/story progress, mobile menu and swipe, floating chat button (Theme settings → Chat button).

## Animations (all editable in the theme editor)

Theme settings → Animations:

| Setting | Default | What it does |
|---|---|---|
| Animation speed | Normal | Slow / normal / fast for every animation |
| Reveal content while scrolling + style | On, fade up | Headings, cards, tiles fade in once as they arrive |
| Stagger cards one after another | On | Rows of cards arrive 70 ms apart |
| Unveil large images | On | Banner and tile photos open like a curtain and settle |
| Hide header when scrolling down | On | Returns as soon as the visitor scrolls up |
| Animate slideshow text | On | Heading, text and button rise in on every slide |
| Hover effects on images | On | Zoom and second product photo, mouse devices only |
| Feedback on bag and wishlist | On | Small pop on the bag count and heart |

Per section: Video reels (fan-out, duration, autoplay), Slideshow (autoplay, speed, slow zoom).
Visitors with "reduce motion" switched on get gentle fades only.
