#!/usr/bin/env node
/**
 * Roop Sari — store setup
 * Creates every page, collection and menu the theme links to, with the right templates.
 * Safe to run more than once: existing items (matched by handle) are updated, not duplicated.
 *
 * Usage (PowerShell), with an app from the Shopify Dev Dashboard installed on the store:
 *   $env:SHOPIFY_STORE="your-store.myshopify.com"
 *   $env:SHOPIFY_CLIENT_ID="..."                # from the app's Overview page
 *   node setup/setup-store.mjs                 # asks for the client secret (hidden), then
 *                                              # creates pages, collections, menus
 *   node setup/setup-store.mjs --demo-products # also adds the sample products with photos
 *   node setup/setup-store.mjs --colours       # only sets each product's Colour (used by the colour filter)
 * (An existing Admin API token also works: set SHOPIFY_ADMIN_TOKEN instead of the client ID.)
 *
 * App scopes needed: write_content, write_products, write_online_store_navigation,
 * write_publications, write_files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep a copy of everything printed in setup/setup-log.txt (never includes the secret)
const LOG = path.join(path.dirname(fileURLToPath(import.meta.url)), 'setup-log.txt');
fs.writeFileSync(LOG, `Run ${new Date().toISOString()}\n`);
for (const k of ['log', 'error']) {
  const orig = console[k].bind(console);
  console[k] = (...args) => { orig(...args); fs.appendFileSync(LOG, args.map(String).join(' ') + '\n'); };
}

const STORE = process.env.SHOPIFY_STORE;
let TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;
const CLIENT_ID = process.env.SHOPIFY_CLIENT_ID;
const API = '2026-10';
const WITH_PRODUCTS = process.argv.includes('--demo-products');
const ONLY_COLOURS = process.argv.includes('--colours');
const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'roopsari-theme', 'assets');

if (!STORE || (!TOKEN && !CLIENT_ID)) {
  console.error('Set SHOPIFY_STORE (e.g. my-store.myshopify.com) and SHOPIFY_CLIENT_ID (or SHOPIFY_ADMIN_TOKEN) first.');
  process.exit(1);
}

// Ask for a value without echoing it to the screen
function askHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = '';
    stdin.setRawMode && stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode && stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          return resolve(value.trim());
        }
        if (c === '\u0003') process.exit(1);
        if (c === '\u0008' || c === '\u007f') { value = value.slice(0, -1); continue; }
        if (c < ' ') continue; // ignore control characters (e.g. from Ctrl+V)
        value += c;
      }
    };
    stdin.on('data', onData);
  });
}

// Exchange the app's client ID + secret for an Admin API token (client credentials grant)
async function getToken() {
  if (TOKEN) return;
  const secret = process.env.SHOPIFY_CLIENT_SECRET || await askHidden('Paste the app\'s Client secret (hidden) and press Enter: ');
  console.log(`Secret received (${secret.length} characters). Connecting...`);
  const res = await fetch(`https://${STORE}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: CLIENT_ID, client_secret: secret }),
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch {}
  if (!res.ok || !json.access_token) {
    console.error(`Could not get an access token (HTTP ${res.status}). Check the client secret and that the app is installed on ${STORE}.`);
    console.error(text.slice(0, 300));
    process.exit(1);
  }
  TOKEN = json.access_token;
  console.log('Connected to', STORE);
}

async function gql(query, variables = {}) {
  const res = await fetch(`https://${STORE}/admin/api/${API}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': TOKEN },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors, null, 2));
  return json.data;
}
function userErrors(payload, label) {
  const errs = payload?.userErrors || [];
  if (errs.length) throw new Error(`${label}: ${errs.map((e) => `${(e.field || []).join('.')} ${e.message}`).join('; ')}`);
}

/* ---------------------------------------------------------------- data */

const PAGES = [
  { handle: 'about-us', title: 'About Us', template: 'about' },
  { handle: 'book-appointment', title: 'Book an Appointment', template: 'appointment' },
  { handle: 'custom-fitting', title: 'Custom Fitting', template: 'custom-fitting' },
  { handle: 'faq', title: 'FAQ', template: 'faq' },
  { handle: 'shipping', title: 'Shipping Policy', template: 'shipping' },
  { handle: 'returns', title: 'Returns & Exchanges', template: 'returns' },
  { handle: 'store-locator', title: 'Store Locator', template: 'stores' },
  { handle: 'size-guide', title: 'Size Guide', template: 'size-guide' },
  { handle: 'track-order', title: 'Track Order', template: 'track-order' },
  { handle: 'contact', title: 'Contact Us', template: 'contact' },
  { handle: 'wishlist', title: 'Wishlist', template: 'wishlist' },
];

const tagRule = (tag) => ({ column: 'TAG', relation: 'EQUALS', condition: tag });
const COLLECTIONS = [
  { handle: 'women', title: 'Women', template: 'women', rules: [tagRule('women')], description: 'Lehengas, sarees, anarkalis and festive sets — handcrafted for every celebration.' },
  { handle: 'men', title: 'Men', template: 'men', rules: [tagRule('men')], description: 'Sherwanis, kurta sets and indo-western silhouettes, tailored to fit.' },
  { handle: 'bridal', title: 'Bridal', template: 'bridal', rules: [tagRule('bridal')], description: 'Heirloom bridal couture, hand-embroidered by master artisans.' },
  { handle: 'groom', title: 'Groom', template: 'groom', rules: [tagRule('groom')], description: 'Sherwanis and accessories for the groom.' },
  { handle: 'sarees', title: 'Sarees', template: 'sarees', rules: [tagRule('sarees')], description: 'Banarasi silks, organzas and hand-embroidered sarees.' },
  { handle: 'jewellery', title: 'Jewellery', template: 'jewellery', rules: [tagRule('jewellery')], description: 'Kundan, polki and temple jewellery.' },
  { handle: 'lehengas', title: 'Lehengas', rules: [tagRule('lehengas')] },
  { handle: 'anarkalis', title: 'Anarkalis', rules: [tagRule('anarkalis')] },
  { handle: 'kurta-sets', title: 'Kurta Sets', rules: [tagRule('kurta-sets')] },
  { handle: 'sherwanis', title: 'Sherwanis', rules: [tagRule('sherwanis')] },
  { handle: 'indo-western', title: 'Indo Western', rules: [tagRule('indo-western')] },
  { handle: 'under-10k', title: 'Under 10K', rules: [{ column: 'VARIANT_PRICE', relation: 'LESS_THAN', condition: '10000' }] },
  { handle: 'under-5k', title: 'Under 5K — Exclusive Picks', rules: [{ column: 'VARIANT_PRICE', relation: 'LESS_THAN', condition: '5000' }] },
];

// Menus: c = collection handle, p = page handle, u = url
const MENUS = [
  { handle: 'main-menu', title: 'Main menu', items: [
    { title: 'Women', c: 'women', items: [{ title: 'Lehengas', c: 'lehengas' }, { title: 'Sarees', c: 'sarees' }, { title: 'Anarkalis', c: 'anarkalis' }, { title: 'Under 10K', c: 'under-10k' }] },
    { title: 'Men', c: 'men', items: [{ title: 'Kurta Sets', c: 'kurta-sets' }, { title: 'Sherwanis', c: 'sherwanis' }, { title: 'Indo Western', c: 'indo-western' }] },
    { title: 'Bridal', c: 'bridal' },
    { title: 'Groom', c: 'groom' },
    { title: 'Sarees', c: 'sarees' },
    { title: 'Jewellery', c: 'jewellery' },
  ]},
  { handle: 'footer-shop', title: 'Footer – Shop', items: [
    { title: 'Women', c: 'women' }, { title: 'Men', c: 'men' }, { title: 'Bridal Couture', c: 'bridal' }, { title: 'Under 10K', c: 'under-10k' }, { title: 'Jewellery', c: 'jewellery' },
  ]},
  { handle: 'footer-services', title: 'Footer – Services', items: [
    { title: 'Book an Appointment', p: 'book-appointment' }, { title: 'Custom Fitting', p: 'custom-fitting' }, { title: 'Size Guide', p: 'size-guide' },
    { title: 'Shipping Policy', p: 'shipping' }, { title: 'Returns & Exchanges', p: 'returns' }, { title: 'Track Order', p: 'track-order' },
  ]},
  { handle: 'footer-about', title: 'Footer – About', items: [
    { title: 'About Us', p: 'about-us' }, { title: 'Store Locator', p: 'store-locator' }, { title: 'FAQ', p: 'faq' }, { title: 'Contact Us', p: 'contact' },
  ]},
  { handle: 'footer-legal', title: 'Footer – Legal', items: [
    { title: 'Privacy Policy', u: '/policies/privacy-policy' }, { title: 'Terms of Service', u: '/policies/terms-of-service' },
  ]},
];

const DEMO_PRODUCTS = [
  {"title": "Sapphire Elegance Lehenga Set", "colour": "Blue", "price": "24990", "compare": "28990", "tags": ["women", "lehengas", "bridal"], "type": "Lehenga", "images": ["https://cdn.shopify.com/s/files/1/1758/3379/files/56.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/57.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/58.png"], "sizes": ["S", "M", "L", "XL"], "description": "<p>A stunning navy-blue lehenga set featuring a gold-embroidered sleeveless blouse with intricate detailing, paired with a flared skirt adorned with traditional gold motifs and delicate patterns. Complete with a matching dupatta featuring an elegant embroidered border, perfect for weddings, festive occasions, and evening celebrations.</p>"},
  {"title": "Golden Olive Glam Set", "colour": "Green", "price": "16990", "tags": ["women", "lehengas"], "type": "Lehenga", "images": ["https://cdn.shopify.com/s/files/1/1758/3379/files/53.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/54.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/55.png"], "sizes": ["S", "M", "L", "XL"], "description": "<p>A luxurious olive-green shimmer palazzo pant set featuring a richly embellished multi-colour blouse with intricate embroidery, paired with a flowy metallic-finish skirt and a matching draped dupatta. Perfect for weddings, festive celebrations, and elegant evening occasions.</p>"},
  {"title": "Navy Floral Lehenga Saree", "colour": "Blue", "price": "16990", "tags": ["women", "sarees"], "type": "Saree", "images": ["https://cdn.shopify.com/s/files/1/1758/3379/files/86.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/87.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/88.png"], "sizes": ["S", "M", "L", "XL"], "description": "<p>A stunning navy-blue skirt set featuring a floral embroidered crop top with a statement choker neckline and delicate cut-out detailing, paired with a flowy pleated skirt and a sheer matching dupatta. Perfect for cocktail parties, sangeet nights, and wedding celebrations.</p>"},
  {"title": "Blush Pink Satin Corset Gown", "colour": "Pink", "price": "14990", "tags": ["women", "anarkalis", "bridal"], "type": "Gown", "images": ["https://cdn.shopify.com/s/files/1/1758/3379/files/33.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/32.png", "https://cdn.shopify.com/s/files/1/1758/3379/files/34.png"], "sizes": ["XS", "S", "M", "L"], "description": "<p><span>A stunning blush-pink gown featuring a delicate lace corset bodice with thin straps, paired with a lustrous satin skirt adorned with elegant draping and cascading ruffle details. Perfect for cocktail parties, receptions, and special occasions.</span></p>"},
  {"title": "Floral Print Lehenga Choli", "colour": "Red", "price": "9490", "tags": ["women", "lehengas"], "type": "Lehenga", "images": ["product-lehenga-red.jpg"], "sizes": ["S", "M", "L", "XL"]},
  {"title": "Teal Pre-Draped Saree", "colour": "Teal", "price": "8990", "tags": ["women", "sarees"], "type": "Saree", "images": ["cat-sarees.jpg"]},
  {"title": "Pink Embroidered Saree Blouse", "colour": "Pink", "price": "3990", "tags": ["women", "sarees"], "type": "Blouse", "images": ["product-saree-red.jpg"], "sizes": ["34", "36", "38", "40"]},
  {"title": "Teal Embroidered Sharara Suit", "colour": "Teal", "price": "11990", "tags": ["women", "anarkalis"], "type": "Sharara Suit", "images": ["cat-anarkalis.jpg"], "sizes": ["S", "M", "L", "XL"]},
  {"title": "Printed Kaftan Co-ord Set", "colour": "Multicolour", "price": "4490", "tags": ["women"], "type": "Co-ord Set", "images": ["under5k-women.jpg"], "sizes": ["S", "M", "L"]},
  {"title": "Girls' Floral Lehenga Set", "colour": "Multicolour", "price": "4990", "tags": ["women", "lehengas"], "type": "Kids Lehenga", "images": ["rs-girls-lehenga.jpg"], "sizes": ["4-5Y", "6-7Y", "8-9Y", "10-11Y"]},
  {"title": "Sky Blue Embroidered Sherwani", "colour": "Blue", "price": "19990", "tags": ["men", "sherwanis", "groom"], "type": "Sherwani", "images": ["product-sherwani-ivory.jpg"], "sizes": ["38", "40", "42", "44"]},
  {"title": "Navy Velvet Sherwani", "colour": "Blue", "price": "21990", "tags": ["men", "sherwanis", "groom"], "type": "Sherwani", "images": ["cat-sherwanis.jpg"], "sizes": ["38", "40", "42", "44"]},
  {"title": "Wine Indo-Western Jacket Set", "colour": "Wine", "price": "12990", "tags": ["men", "indo-western", "groom"], "type": "Indo Western", "images": ["cat-indo-western.jpg"], "sizes": ["38", "40", "42", "44"]},
  {"title": "Blush Printed Kurta Set", "colour": "Pink", "price": "4490", "tags": ["men", "kurta-sets"], "type": "Kurta Set", "images": ["cat-kurta-sets.jpg"], "sizes": ["38", "40", "42", "44"]},
  {"title": "Pink Stone Bridal Necklace Set", "colour": "Pink", "price": "6990", "tags": ["jewellery", "bridal"], "type": "Jewellery", "images": ["jewel-necklace.jpg"]},
  {"title": "Silver Stone Necklace Set", "colour": "Silver", "price": "5490", "tags": ["jewellery"], "type": "Jewellery", "images": ["rs-necklace-silver.jpg"]},
  {"title": "Crystal Leaf Drop Earrings", "colour": "Silver", "price": "2490", "tags": ["jewellery"], "type": "Jewellery", "images": ["jewel-tikka.jpg"]},
  {"title": "Rose Gold Stone Bangles", "colour": "Rose Gold", "price": "2990", "tags": ["jewellery"], "type": "Jewellery", "images": ["jewel-bangles.jpg"]},
];

// Earlier sample products whose names no longer match the new photos: set to Draft (not deleted)
const OLD_DEMO_HANDLES = ['crimson-bridal-lehenga', 'ivory-zardozi-sherwani', 'blush-anarkali-gown', 'red-banarasi-silk-saree', 'champagne-organza-lehenga', 'pearl-brocade-sherwani', 'ruby-silk-lehenga-set', 'pistachio-kurta-set', 'midnight-indo-western-jacket', 'kundan-emerald-choker-set'];

/* ---------------------------------------------------------------- helpers */

async function onlineStorePublicationId() {
  const d = await gql(`{ publications(first: 20) { nodes { id name } } }`);
  const pub = d.publications.nodes.find((p) => /online store/i.test(p.name));
  if (!pub) console.warn('! Online Store publication not found — collections/products will need publishing manually.');
  return pub?.id;
}
async function publish(id, publicationId) {
  if (!publicationId) return;
  const d = await gql(`mutation($id: ID!, $input: [PublicationInput!]!) {
    publishablePublish(id: $id, input: $input) { userErrors { field message } } }`, { id, input: [{ publicationId }] });
  userErrors(d.publishablePublish, 'publish');
}

async function upsertPage(p) {
  const found = await gql(`query($q: String!) { pages(first: 1, query: $q) { nodes { id handle } } }`, { q: `handle:${p.handle}` });
  const existing = found.pages.nodes.find((n) => n.handle === p.handle);
  const page = { title: p.title, handle: p.handle, templateSuffix: p.template, isPublished: true };
  if (existing) {
    const d = await gql(`mutation($id: ID!, $page: PageUpdateInput!) { pageUpdate(id: $id, page: $page) { page { id } userErrors { field message } } }`, { id: existing.id, page });
    userErrors(d.pageUpdate, `page ${p.handle}`);
    console.log(`  ~ page    /pages/${p.handle}  (template page.${p.template})`);
    return existing.id;
  }
  const d = await gql(`mutation($page: PageCreateInput!) { pageCreate(page: $page) { page { id } userErrors { field message } } }`, { page: { ...page, body: '' } });
  userErrors(d.pageCreate, `page ${p.handle}`);
  console.log(`  + page    /pages/${p.handle}  (template page.${p.template})`);
  return d.pageCreate.page.id;
}

async function upsertCollection(c, publicationId) {
  const found = await gql(`query($q: String!) { collections(first: 1, query: $q) { nodes { id handle } } }`, { q: `handle:${c.handle}` });
  const existing = found.collections.nodes.find((n) => n.handle === c.handle);
  const input = {
    title: c.title, handle: c.handle,
    descriptionHtml: c.description ? `<p>${c.description}</p>` : undefined,
    templateSuffix: c.template || null,
    ruleSet: { appliedDisjunctively: false, rules: c.rules },
  };
  let id;
  if (existing) {
    const d = await gql(`mutation($input: CollectionInput!) { collectionUpdate(input: $input) { collection { id } userErrors { field message } } }`, { input: { id: existing.id, ...input } });
    userErrors(d.collectionUpdate, `collection ${c.handle}`);
    id = existing.id;
    console.log(`  ~ collection /collections/${c.handle}`);
  } else {
    const d = await gql(`mutation($input: CollectionInput!) { collectionCreate(input: $input) { collection { id } userErrors { field message } } }`, { input });
    userErrors(d.collectionCreate, `collection ${c.handle}`);
    id = d.collectionCreate.collection.id;
    console.log(`  + collection /collections/${c.handle}`);
  }
  await publish(id, publicationId);
  return id;
}

function menuItems(items, ids) {
  return items.map((it) => {
    const out = { title: it.title };
    if (it.c) Object.assign(out, { type: 'COLLECTION', resourceId: ids.collections[it.c], url: `/collections/${it.c}` });
    else if (it.p) Object.assign(out, { type: 'PAGE', resourceId: ids.pages[it.p], url: `/pages/${it.p}` });
    else Object.assign(out, { type: 'HTTP', url: it.u });
    if (it.items) out.items = menuItems(it.items, ids);
    return out;
  });
}
async function upsertMenu(m, ids) {
  const d0 = await gql(`{ menus(first: 50) { nodes { id handle } } }`);
  const existing = d0.menus.nodes.find((n) => n.handle === m.handle);
  const items = menuItems(m.items, ids);
  if (existing) {
    const d = await gql(`mutation($id: ID!, $title: String!, $handle: String, $items: [MenuItemUpdateInput!]!) {
      menuUpdate(id: $id, title: $title, handle: $handle, items: $items) { menu { id } userErrors { field message } } }`,
      { id: existing.id, title: m.title, handle: m.handle, items });
    userErrors(d.menuUpdate, `menu ${m.handle}`);
    console.log(`  ~ menu    ${m.handle}`);
  } else {
    const d = await gql(`mutation($title: String!, $handle: String!, $items: [MenuItemCreateInput!]!) {
      menuCreate(title: $title, handle: $handle, items: $items) { menu { id } userErrors { field message } } }`,
      { title: m.title, handle: m.handle, items });
    userErrors(d.menuCreate, `menu ${m.handle}`);
    console.log(`  + menu    ${m.handle}`);
  }
}

async function uploadImage(file) {
  const filePath = path.join(ASSETS, file);
  const bytes = fs.readFileSync(filePath);
  const d = await gql(`mutation($input: [StagedUploadInput!]!) { stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } } }`,
    { input: [{ filename: file, mimeType: 'image/jpeg', httpMethod: 'POST', resource: 'IMAGE', fileSize: String(bytes.length) }] });
  userErrors(d.stagedUploadsCreate, `upload ${file}`);
  const target = d.stagedUploadsCreate.stagedTargets[0];
  const form = new FormData();
  target.parameters.forEach((p) => form.append(p.name, p.value));
  form.append('file', new Blob([bytes], { type: 'image/jpeg' }), file);
  const res = await fetch(target.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`upload ${file} failed: ${res.status}`);
  return target.resourceUrl;
}

async function draftOldDemo() {
  for (const handle of OLD_DEMO_HANDLES) {
    const f = await gql(`query($q: String!) { products(first: 1, query: $q) { nodes { id handle status } } }`, { q: `handle:${handle}` });
    const node = f.products.nodes.find((n) => n.handle === handle);
    if (!node || node.status === 'DRAFT') continue;
    const d = await gql(`mutation($product: ProductUpdateInput!) { productUpdate(product: $product) { userErrors { field message } } }`,
      { product: { id: node.id, status: 'DRAFT' } });
    userErrors(d.productUpdate, `draft ${handle}`);
    console.log(`  - product ${handle} set to draft`);
  }
}

async function createDemoProduct(p, publicationId) {
  const handle = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const found = await gql(`query($q: String!) { products(first: 1, query: $q) { nodes { id handle } } }`, { q: `handle:${handle}` });
  if (found.products.nodes.some((n) => n.handle === handle)) { console.log(`  = product ${handle} (exists)`); return; }

  const media = [];
  for (const img of p.images) {
    // Remote photos are fetched by Shopify directly; theme asset files are uploaded first
    const source = /^https?:/.test(img) ? img : await uploadImage(img);
    media.push({ originalSource: source, mediaContentType: 'IMAGE', alt: p.title });
  }
  const product = {
    title: p.title, handle, vendor: 'Roop Sari', productType: p.type, tags: p.tags, status: 'ACTIVE',
    descriptionHtml: p.description || `<p>Handcrafted by our artisans with intricate hand embroidery. Dry clean only.</p>`,
  };
  if (p.sizes) product.productOptions = [{ name: 'Size', values: p.sizes.map((name) => ({ name })) }];
  const d = await gql(`mutation($product: ProductCreateInput!, $media: [CreateMediaInput!]) {
      productCreate(product: $product, media: $media) {
        product { id variants(first: 1) { nodes { id } } } userErrors { field message } } }`,
    { product, media });
  userErrors(d.productCreate, `product ${handle}`);
  const productId = d.productCreate.product.id;

  const variantInput = (extra) => ({ price: p.price, compareAtPrice: p.compare || null, inventoryPolicy: 'CONTINUE', ...extra });
  const first = d.productCreate.product.variants.nodes[0];
  const u = await gql(`mutation($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
      productVariantsBulkUpdate(productId: $productId, variants: $variants) { userErrors { field message } } }`,
    { productId, variants: [variantInput({ id: first.id })] });
  userErrors(u.productVariantsBulkUpdate, `price ${handle}`);
  if (p.sizes && p.sizes.length > 1) {
    const c = await gql(`mutation($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkCreate(productId: $productId, variants: $variants) { userErrors { field message } } }`,
      { productId, variants: p.sizes.slice(1).map((size) => variantInput({ optionValues: [{ optionName: 'Size', name: size }] })) });
    userErrors(c.productVariantsBulkCreate, `sizes ${handle}`);
  }
  await publish(productId, publicationId);
  console.log(`  + product ${handle}`);
}

/* Colour: a product metafield (custom.colour) that the Search & Discovery colour filter reads */
async function setColours() {
  const values = [...new Set(DEMO_PRODUCTS.map((p) => p.colour).filter(Boolean))];
  const existing = await gql(`{ metafieldDefinitions(first: 1, ownerType: PRODUCT, namespace: "custom", key: "colour") { nodes { id } } }`);
  if (!existing.metafieldDefinitions.nodes.length) {
    const d = await gql(`mutation($definition: MetafieldDefinitionInput!) {
      metafieldDefinitionCreate(definition: $definition) { createdDefinition { id } userErrors { field message } } }`, {
      definition: {
        name: 'Colour', namespace: 'custom', key: 'colour', ownerType: 'PRODUCT', type: 'single_line_text_field',
        description: 'Main colour, shown in the collection colour filter', pin: true,
      },
    });
    userErrors(d.metafieldDefinitionCreate, 'colour definition');
    console.log('  + metafield definition custom.colour');
  } else console.log('  = metafield definition custom.colour (exists)');
  for (const p of DEMO_PRODUCTS) {
    if (!p.colour) continue;
    const handle = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const f = await gql(`query($q: String!) { products(first: 1, query: $q) { nodes { id handle } } }`, { q: `handle:${handle}` });
    const prod = f.products.nodes.find((n) => n.handle === handle);
    if (!prod) { console.log(`  ! product ${handle} not found`); continue; }
    const d = await gql(`mutation($m: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $m) { userErrors { field message } } }`,
      { m: [{ ownerId: prod.id, namespace: 'custom', key: 'colour', type: 'single_line_text_field', value: p.colour }] });
    userErrors(d.metafieldsSet, `colour ${handle}`);
    console.log(`  + ${handle}: ${p.colour}`);
  }
  console.log(`  Colours used: ${values.join(', ')}`);
}

/* ---------------------------------------------------------------- run */

(async () => {
  await getToken();
  console.log(`Setting up ${STORE}\n`);
  if (ONLY_COLOURS) {
    console.log('Product colours');
    await setColours();
    console.log('\nDone.');
    return;
  }
  const publicationId = await onlineStorePublicationId();
  const ids = { pages: {}, collections: {} };

  console.log('Pages');
  for (const p of PAGES) ids.pages[p.handle] = await upsertPage(p);

  console.log('\nCollections');
  for (const c of COLLECTIONS) ids.collections[c.handle] = await upsertCollection(c, publicationId);

  console.log('\nMenus');
  for (const m of MENUS) await upsertMenu(m, ids);

  if (WITH_PRODUCTS) {
    console.log('\nDemo products');
    await draftOldDemo();
    for (const p of DEMO_PRODUCTS) await createDemoProduct(p, publicationId);
    console.log('\nProduct colours');
    await setColours();
  }
  console.log('\nDone. Open Online Store → Themes → Customize to review each page.');
})().catch((e) => { console.error('\nSetup failed:', e.message); process.exit(1); });
