/* =====================================================================
   RADIKAL — shared content data (identical in all three templates)
   ---------------------------------------------------------------------
   Source of truth: "Website Edits.pdf" (latest) and
   "RADIKAL SITE MAP + Layouts.pdf". Copy marked `verbatim: true` is
   RADIKAL's own wording. Anything marked `sample: true` or `pending`
   is a placeholder that RADIKAL must confirm or replace — see
   documentation/CONTENT_GAPS.md. Edit this one file to change content;
   copy it into each template's assets/js/ folder (or run the sync step
   described in README.md).
   ===================================================================== */
window.RK = window.RK || {};
window.RK.data = {
  meta: {
    brand: 'RADIKAL',
    tagline: 'Luxury products, RADIKAL-Y Produced', // verbatim (sitemap, home hero)
    prototypeNotice: 'Design prototype — products, prices, testimonials and contact details marked “sample” or “pending” await RADIKAL’s confirmation.',
    copyright: '© RADIKAL 2020', // verbatim request (Website Edits, footer)
    designer: { name: 'EN Consulting', linkedin: null }, // LinkedIn URL pending
    contact: { phone: 'Haiti +509 34 99 4400', address: '12 Rue Capois, Champs de Mars, Port-au-Prince, Ouest, Haiti', phoneUsa: null, email: null, phoneNote: 'US phone number pending (Google Voice recommended)', emailNote: 'Contact email pending' },
    social: [
      { id: 'instagram', label: 'Instagram', url: null }, // handle to be confirmed (passwords doc / emails / meeting notes)
      { id: 'facebook', label: 'Facebook', url: null },
      { id: 'linkedin', label: 'LinkedIn', url: null },
    ],
    sdgUrl: 'https://sdgs.un.org/goals',
    familyOfBrands: { title: 'Family of Brands', items: ['Saradi', '18•04 franchises', 'ka•ko•pik', 'kongo', 'ginen'] }, // client outline, top menu
  },

  /* ---------- Navigation (Website Edits: Our Story → Our Impact; Shop Singles hidden) ---------- */
  nav: [
    { key: 'home', label: 'Home', href: 'index.html', iconOnly: true },
    { key: 'bag', label: 'The Bag', href: 'index.html#get-the-bag' },
    { key: 'shop', label: 'Shop', href: 'pages/shop.html', mega: true },
    { key: 'impact', label: 'Our Impact', href: 'pages/our-impact.html', children: [
      { label: 'About Us', href: 'pages/about.html' },
      { label: 'Our Work', href: 'pages/our-work.html' },
      { label: 'Impact', href: 'pages/our-impact.html#impact' },
      { label: 'Team', href: 'pages/our-impact.html#squad' },
      { label: 'Get Involved', href: 'pages/get-involved.html' },
      { label: 'Resources', href: 'pages/resources.html' },
      { label: 'Invest', href: 'pages/invest.html' },
    ] },
    { key: 'voice', label: 'Our Voice', href: 'pages/our-voice.html', children: [
      { label: 'The Rooting Project', href: 'pages/our-voice.html?cat=rooting', icon: 'sprout' },
      { label: 'Blog', href: 'pages/our-voice.html?cat=blog', icon: 'pen' },
      { label: 'In the News', href: 'pages/our-voice.html?cat=news', icon: 'news' },
    ] },
  ],

  footer: {
    groups: [
      { title: 'Customer Care', links: [
        { label: 'Product Lookbook', href: 'pages/lookbook.html' },
        { label: 'FAQs', href: 'pages/faqs.html' },
        { label: 'Contact Us', href: 'pages/contact.html' },
        { label: 'Shipping', href: 'pages/shipping.html' },
        { label: 'Terms of Use', href: 'pages/terms.html' },
        { label: 'Privacy & Cookies', href: 'pages/privacy.html' },
        { label: 'Media Partners', href: 'pages/media-partners.html' },
      ] },
      { title: 'About Us', links: [
        { label: 'About Us', href: 'pages/about.html' },
        { label: 'Our Work', href: 'pages/our-work.html' },
        { label: 'Impact', href: 'pages/our-impact.html#impact' },
        { label: 'Get Involved', href: 'pages/get-involved.html' },
        { label: 'Resources', href: 'pages/resources.html' },
        { label: 'Invest', href: 'pages/invest.html' },
        { label: 'Careers', href: 'pages/careers.html' },
      ] },
      { title: 'The Bag', links: [
        { label: 'How it works', href: 'pages/the-bag.html#how-it-works' },
        { label: 'Subscribe now', href: 'pages/the-bag.html#subscribe' },
      ] },
      { title: 'My Account', href: 'pages/account.html', big: true, links: [] },
      { title: 'Our Voice', links: [
        { label: 'The Rooting Project', href: 'pages/our-voice.html?cat=rooting', icon: 'sprout' },
        { label: 'Blog', href: 'pages/our-voice.html?cat=blog', icon: 'pen' },
        { label: 'In The News', href: 'pages/our-voice.html?cat=news', icon: 'news' },
      ] },
    ],
    newsletter: { // verbatim (sitemap footer)
      title: 'Stay In The Loop!',
      body: ['RADIKAL is constantly releasing new products, deals, and innovations!', 'Be the first to know (and score some exclusive offers) by signing up NOW!'],
      placeholder: 'Enter your e-mail address', button: 'Subscribe',
    },
  },

  /* ---------- Home page copy (all verbatim from the sitemap) ---------- */
  home: {
    getTheBag: {
      title: 'Get the Bag',
      lead: 'Look good, smell good, AND feel good with our beauty bag subscription.',
      paragraphs: [
        'Every six weeks, get a bag full of your soon-to-be favorite products delivered straight to your door.',
        'We’re talking goodies like luscious 100% cocoa butter body bars, exhilarating rapadou scrubs, and purifying volcanic ash masks.',
      ],
      subtitle: 'Bye-bye delivery guilt, hello ethical indulgence!',
      paragraphs2: [
        'You can FEEL good knowing our products are produced with zero waste, filled in biodegradable paper packaging, sustainably shipped in reusable straw bags (hand-woven, of course), and kept snug in some good-ole dried banana leaves.',
        'And to top it all off, every item in your beauty bag is organic and produced by women-owned small business in Haiti.',
      ],
    },
    production: {
      title: 'Our RADIKAL Production',
      lead: 'RADIKAL is about feeling good from the inside out.',
      p1: 'Yes, our products will leave your skin glowing. Yes, you will get the pampering you deserve.',
      p2: 'But RADIKAL is about more than just you...',
      itsAbout: ['It’s about empowering women.', 'It’s about tackling the root causes of poverty.', 'It’s about building-up Haiti.', 'It’s about respecting the environment.'],
      p3: 'It’s about you, us, our communities, our earth, and our dreams.',
      close: 'That’s what makes us RADIKAL.',
      cta: 'Learn More',
    },
    social: { title: 'We’re All a Little RADIKAL', handle: null },
  },

  /* ---------- Subscription (reconciles sitemap Essential/Luxe with edits' 3/6/12-month cards) ---------- */
  plans: {
    cadence: 'every six weeks', // from "Get the Bag" copy
    exampleNote: 'Example pricing: pending RADIKAL confirmation.',
    tiers: [
      { id: 'essential', name: 'Essential', contents: '#–# medium-sized samples (#–#oz)', clutch: 'hand woven white and blue clutch', colors: ['#E1E8DA', '#445D4A'],
        prices: { 3: 15, 6: 14, 12: 13 } }, // example prices shown in Website Edits
      { id: 'luxe', name: 'Luxe', contents: '#–# deluxe samples (#–#oz)', clutch: 'hand woven white and gold clutch', colors: ['#E1E8DA', '#9DB39F'],
        prices: null }, // not supplied — UI shows "Price to be confirmed" + register-interest
    ],
    terms: [
      { months: 3, label: '3 Month Plan', billing: null, commitment: 'Committing to 3 months' },
      { months: 6, label: '6 Month Plan', billing: '(billed monthly)', commitment: 'Committing to 6 months' },
      { months: 12, label: '12 Month Plan', billing: '(billed monthly)', commitment: 'Committing to 12 months' },
    ],
    cta: 'Get Your Box',
  },

  /* ---------- Shop ---------- */
  categories: [ // RADIKAL to supply the final list ("beauty, health…")
    { id: 'beauty', label: 'Beauty' },
    { id: 'health', label: 'Health' },
    { id: 'wellness', label: 'Wellness' },
  ],
  brands: [ // partner enterprises — names pending
    { id: 'partner-a', label: 'Partner Brand A' },
    { id: 'partner-b', label: 'Partner Brand B' },
    { id: 'partner-c', label: 'Partner Brand C' },
    { id: 'partner-d', label: 'Partner Brand D' },
  ],
  products: [
    // Product types named in RADIKAL's own copy (descriptions are its words; prices, sizes, brands are samples)
    { id: 'cocoa-butter-body-bar', name: 'Cocoa Butter Body Bar', label: 'Cocoa Butter', category: 'beauty', brand: 'partner-a', price: 18, order: 1, featured: true,
      named: true, short: 'Luscious 100% cocoa butter body bar.', img: 'ingredients/cocoa-butter-p1410148.jpg', imgCaption: 'Cocoa butter, the ingredient. Product photo to come.', art: { shape: 'bar', tone: 0 }, photo: 'hands-sorting-basket', ingredientNote: '100% cocoa butter' },
    { id: 'rapadou-scrub', name: 'Rapadou Scrub', label: 'Rapadou', category: 'beauty', brand: 'partner-b', price: 22, order: 2, featured: true,
      named: true, short: 'An exhilarating rapadou scrub.', img: 'ingredients/panela.jpg', imgCaption: 'Unrefined cane sugar (rapadou), the ingredient. Product photo to come.', art: { shape: 'jar', tone: 1 }, photo: 'basket-sweet-potatoes' },
    { id: 'volcanic-ash-mask', name: 'Volcanic Ash Mask', label: 'Volcanic Ash', category: 'beauty', brand: 'partner-c', price: 26, order: 3, featured: true,
      named: true, short: 'A purifying volcanic ash mask.', img: 'ingredients/volcanic-ash-from-mount-st-helens-geodil.jpg', imgCaption: 'Volcanic ash, the ingredient. Product photo to come.', art: { shape: 'pouch', tone: 2 }, photo: 'green-hills' },
    { id: 'chocolate-powder-mask', name: 'Chocolate Powder Mask', label: 'Chocolate', category: 'beauty', brand: 'partner-a', price: 24, order: 4, featured: true,
      named: true, short: 'Description pending — RADIKAL to confirm (purifying? cleansing? hydrating? calming?).', img: 'ingredients/cocoa-powder.jpg', imgCaption: 'Cocoa powder, the ingredient. Product photo to come.', art: { shape: 'pouch', tone: 3 }, photo: 'market-smile-basket' },
    // Sample listings that demonstrate filtering/sorting density — NOT confirmed RADIKAL products
    { id: 'sample-body-oil', name: 'Body Oil', label: 'Body Oil', category: 'wellness', brand: 'partner-d', price: 28, order: 5, sample: true, img: 'ingredients/argan-oil-01.jpg', imgCaption: 'Plant oil. Sample listing; product photo to come.', art: { shape: 'bottle', tone: 4 }, photo: 'limes-hand-bangles' },
    { id: 'sample-lip-balm', name: 'Lip Balm', label: 'Lip Balm', category: 'beauty', brand: 'partner-b', price: 9, order: 6, sample: true, img: 'ingredients/various-colorful-lip-balm-sticks-40821280864.jpg', imgCaption: 'Lip balm. Sample listing; product photo to come.', art: { shape: 'tube', tone: 5 }, photo: 'market-stall-portrait' },
    { id: 'sample-herbal-blend', name: 'Herbal Blend', label: 'Herbal', category: 'health', brand: 'partner-c', price: 14, order: 7, sample: true, img: 'ingredients/local-herbs-and-dried-snail-shells.jpg', imgCaption: 'Dried herbs at a market. Sample listing; product photo to come.', art: { shape: 'pouch', tone: 6 }, photo: 'limes-basket' },
    { id: 'sample-bath-soak', name: 'Bath Soak', label: 'Bath Soak', category: 'wellness', brand: 'partner-a', price: 19, order: 8, sample: true, img: 'ingredients/korniges-salz.jpg', imgCaption: 'Coarse salt. Sample listing; product photo to come.', art: { shape: 'jar', tone: 7 }, photo: 'children-beach' },
    { id: 'sample-hair-butter', name: 'Hair Butter', label: 'Hair Butter', category: 'beauty', brand: 'partner-d', price: 21, order: 9, sample: true, img: 'ingredients/shea-butter-1.jpg', imgCaption: 'Shea nuts. Sample listing; product photo to come.', art: { shape: 'jar', tone: 2 }, photo: 'hair-braiding' },
    { id: 'sample-balm', name: 'Soothing Balm', label: 'Balm', category: 'health', brand: 'partner-b', price: 16, order: 10, sample: true, img: 'ingredients/melange-du-beurre-de-karite-et-huiles.jpg', imgCaption: 'Shea butter balm. Sample listing; product photo to come.', art: { shape: 'tin', tone: 1 }, photo: 'hands-guava-basket' },
    { id: 'sample-soap', name: 'Soap Bar', label: 'Soap', category: 'beauty', brand: 'partner-c', price: 11, order: 11, sample: true, img: 'ingredients/handmade-soap.jpg', imgCaption: 'Handmade soap. Sample listing; product photo to come.', art: { shape: 'bar', tone: 5 }, photo: 'vendor-avocados-smile' },
    { id: 'sample-candle', name: 'Candle', label: 'Candle', category: 'wellness', brand: 'partner-d', price: 32, order: 12, sample: true, img: 'ingredients/candle-light-projected-through-a-glass-orb.jpg', imgCaption: 'Candle. Sample listing; product photo to come.', art: { shape: 'candle', tone: 3 }, photo: 'city-sunset' },
  ],
  productDefaults: {
    sizePending: 'Size pending',
    descriptionPending: 'Full product description, ingredients and directions to be supplied by RADIKAL.',
    sampleListing: 'Sample listing — included only to show how the shop handles a full catalogue. Replace with a real RADIKAL product.',
    // Claims taken from RADIKAL's own "Get the Bag" copy
    promises: [
      { icon: 'leaf', text: 'Produced with zero waste' },
      { icon: 'box', text: 'Filled in biodegradable paper packaging' },
      { icon: 'bag', text: 'Shipped in reusable, hand-woven straw bags' },
      { icon: 'heart', text: 'Organic and produced by women-owned small business in Haiti' },
    ],
  },

  lookbooks: [ // concept copy is SAMPLE — RADIKAL to supply real lookbook stories
    { id: 'market-morning', title: 'Market Morning', photo: 'market-smile-basket', photo2: 'hands-sorting-basket', products: ['cocoa-butter-body-bar', 'rapadou-scrub', 'sample-lip-balm'],
      text: 'Sample lookbook story. Pair a short narrative written by RADIKAL with the products used in the look.' },
    { id: 'golden-hour', title: 'Golden Hour', photo: 'vendor-avocados-smile', photo2: 'limes-hand-bangles', products: ['sample-body-oil', 'volcanic-ash-mask', 'sample-candle'],
      text: 'Sample lookbook story. Each look links straight to the products it features.' },
    { id: 'rara-season', title: 'Rara Season', photo: 'rara-headdress', photo2: 'rara-dancer-blue', products: ['chocolate-powder-mask', 'sample-hair-butter', 'sample-bath-soak'],
      text: 'Sample lookbook story. Lookbooks can be seasonal, cultural or tied to a new bag.' },
  ],

  /* ---------- Testimonials: placeholders ONLY (no invented quotes) ---------- */
  testimonials: [ // design placeholders: real quotes to come from RADIKAL (never invented)
    { quote: '[Quote from a RADIKAL subscriber about her bag]', name: '[Name]', detail: '[City]', sample: true },
    { quote: '[Line from press coverage of RADIKAL]', name: '[Publication]', detail: 'In the News', sample: true },
    { quote: '[Quote from a Saradi in the RADIKAL network]', name: '[Name]', detail: '[Partner enterprise]', sample: true },
  ],

  /* ---------- Our Impact page (Our Story renamed; old Our Impact page merged) ---------- */
  impact: {
    whatMakesUs: { // S1 — "keep as is" (sitemap wording, verbatim)
      title: 'What Makes Us RADIKAL',
      paragraphs: [
        'RADIKAL is a beauty & wellness brand formed by a family of social franchises and brands that work together to contribute to the improvement of the lives of women, their families and their communities.',
        'With the millennium development goals in our sights, we have created an ecosystem that fosters the growth of wealth, the design of environmentally-friendly products and the development of economic sustainability.',
        'Our grassroots business model helps women invest in micro-, small and mid-sized enterprises, selling beauty, health and wellness services and products made in Haiti.',
      ],
    },
    identity: { // S2 — new text (Website Edits, verbatim)
      paragraphs: [
        'RADIKAL is a Haitian beauty & wellness company that is committed to creating a positive social and environmental impact.',
        'RADIKAL’s business model puts people and planet first. Our products are sourced exclusively from women-owned micro, small, and medium enterprises that create environmentally-friendly products.',
        'RADIKAL has created an ecosystem in Haiti that empowers women, contributes to community wealth-building and economic sustainability, and does no harm to the environment.',
      ],
      photo: 'market-smile-basket', // edit: "photo of women working and smiling"
    },
    pillarsTitle: 'Our Impact',
    pillars: [ // S3 — verbatim titles & text
      { id: 'gender-equity', title: 'Gender Equity', icon: 'equity', photo: 'market-stall-standing', text: 'We empower women to begin production businesses with investment, access to markets, marketing training, and support.' },
      { id: 'wealth-building', title: 'Wealth-building', icon: 'growth', photo: 'vendor-exchange', text: 'Through partnership with local microfinancing institutions, we facilitate ‘saradi’ access to financial products/services to help them generate wealth.' },
      { id: 'environmental-protection', title: 'Environmental Protection', icon: 'leaf', photo: 'green-hills', text: 'We utilize local, eco-friendly raw materials in manufacturing our products and containers.' },
      { id: 'responsible-consumption', title: 'Responsible Consumption', icon: 'cycle', photo: 'limes-basket', text: 'We encourage product container recycling amongst our consumers with a recycling program.' },
      { id: 'poverty-alleviation', title: 'Poverty Alleviation', icon: 'root', photo: 'market-smile-basket', text: 'We tackle poverty at the root and help eradicate its impact by investing in and encouraging underserved women to socioeconomically elevate themselves, their families, and communities.' },
      { id: 'reduce-inequalities', title: 'Reduce Inequalities', icon: 'phone', photo: 'vendor-yellow-portrait', text: 'We utilize mobile technology to transform the way micro-entrepreneurship can help create financial independence and wealth in marginalized communities.' },
      { id: 'supply-chains', title: 'Build Supply Chains', icon: 'chain', photo: 'hands-sorting-basket', text: 'We build sustainable supply chains through vertical integration that encompasses everything from raw materials to finished products to by-product composting.' },
      { id: 'artisanry', title: 'Promote Haitian Artisanry Worldwide', icon: 'globe', photo: 'bangles-pineapple', text: 'We spread Haitian artistry worldwide through the online sale of RADIKAL goods.' },
    ],
    mission: { // sitemap, verbatim
      title: 'Mission',
      text: 'Our RADIKAL mission is to tackle the root causes of gender inequity, economic disparity and poverty creating franchises and providing women with an opportunity to create wealth by investing in their own thriving micro-, small and mid-sized enterprises.',
      photo: 'rara-red',
    },
    principlesTitle: 'Guiding Principles',
    mapou: [ // sitemap, verbatim
      { letter: 'M', word: 'Mission', text: 'We put our mission to serve the vulnerable first.' },
      { letter: 'A', word: 'Authenticity', text: 'We are committed to seeking the real truth.' },
      { letter: 'P', word: 'People', text: 'We apply human-centered design to all goals.' },
      { letter: 'O', word: 'Origin', text: 'We respect and honor our roots and traditions.' },
      { letter: 'U', word: 'Unity', text: 'We strive to unite for the greater good.' },
    ],
    mapouPhoto: 'carnival-procession',
    goals: { // Site Map, Our Story: "Our Goals" — verbatim
      title: 'Our Goals',
      items: [
        'To tackle poverty by helping women become successful “Saradi”, providing them with the tools to help their micro-enterprises thrive.',
        'To utilize mobile technology to transform the way micro-entrepreneurship can help create financial independence and wealth in marginalized communities.',
        'To craft high-quality and organic products with local raw materials applying vertical integration which enables us to have direct impact on the supply chain.',
        'To serve hard to reach and marginalized end consumers with our products in-house made through our expanding network of Saradi.',
        'To promote Haitian artisanry worldwide by selling RADIKAL goods through our multifunctional website.',
      ],
    },
    model: { // Site Map: "Our Business Model Infographic". DRAFT: built only from RADIKAL's own wording; RADIKAL to confirm or replace.
      title: 'Our Business Model',
      note: 'Draft diagram built from RADIKAL’s own wording. RADIKAL to confirm or replace with the final infographic.',
      steps: [
        { h: 'Women invest', p: 'Our grassroots business model helps women invest in micro-, small and mid-sized enterprises.', icon: 'equity' },
        { h: 'Support to grow', p: 'Investment, access to markets, marketing training and support, with local microfinancing partners and mobile technology.', icon: 'growth' },
        { h: 'Made in Haiti', p: 'Local, eco-friendly raw materials and vertical integration, from raw materials to finished products to by-product composting.', icon: 'chain' },
        { h: 'Sold worldwide', p: 'RADIKAL goods sold online, spreading Haitian artistry worldwide.', icon: 'globe' },
        { h: 'Back to the root', p: 'A percentage of profit from each premium product sold is attributed to UPROOT, to help more women start their own ventures.', icon: 'root' },
      ],
    },
    saradi: { // client outline: earnings opportunity
      title: 'Earnings Opportunity: Saradi',
      text: 'Haiti’s most celebrated bird, the “Madan Sara”, is a noisy migrating bird whose back and forth flying pattern is associated with that of Haiti’s economic backbone, the women who travel back and forth from the provinces to the capital in order to sell goods. SARADI is a combination of the words “Madan Sara” and RADIKAL.',
      cta: 'Sponsor a Saradi', href: 'pages/contact.html?topic=uproot',
    },
    fairTrade: { // client outline: fair trade approach (infographic)
      title: 'Fair Trade Approach',
      groups: [
        { h: 'Local resources', items: ['Cacao', 'Packaging'] },
        { h: 'Production', items: ['Artisans: ceramic containers', 'Women’s cooperatives: cosmetics, food, weaving/sewing'] },
      ],
    },
    initiatives: { // Site Map: "Our initiatives carousel". DRAFT: initiatives named in RADIKAL's documents; RADIKAL to confirm and add detail.
      title: 'Our Initiatives',
      note: 'Draft: the programs named in RADIKAL’s documents. RADIKAL to confirm the list and supply details and photos of the people supported.',
      items: [
        { h: 'UPROOT', p: 'A program established to help underserved women start their micro- and small ventures (a percentage of profit from each premium product sold is attributed to this fund as well.)', photo: 'market-offering', href: 'pages/contact.html?topic=uproot', cta: 'Contribute' },
        { h: 'RADIKAL Fellows', p: 'Use your skills, talents, and passion to drive impact in Haiti as a RADIKAL Fellow.', photo: 'vendor-offering-avocado', href: 'pages/careers.html#fellowship', cta: 'Apply' },
        { h: 'Saradi Mentors', p: 'Directly support a Saradi (woman entrepreneur in Haiti) as a business mentor.', photo: 'vendor-exchange', href: 'pages/contact.html?topic=mentor', cta: 'Get Connected' },
        { h: 'Recycling', p: 'We encourage product container recycling amongst our consumers with a recycling program.', list: ['Packaging', 'Containers', 'Compost: sold to farmers', 'Re-used cooking oils for laundry detergent'], photo: 'hands-sorting-basket', href: 'pages/faqs.html', cta: 'Read the FAQ' },
        { h: 'Reforestation', p: 'Jardins créoles:', list: ['Cocoa', 'Coffee', 'Mango', 'Breadfruit', 'Yucca'], photo: 'green-hills', href: 'pages/get-involved.html', cta: 'Get Involved' },
        { h: 'Clean Cooking', p: 'Details pending from RADIKAL.', photo: 'limes-basket', href: 'pages/get-involved.html', cta: 'Get Involved' },
        { h: 'Hygiene and Sanitation', p: 'Programs include:', list: ['Cooking: ka.ko.pik Saradi training', 'Clean water', 'Composting toilets (SOIL)'], photo: 'misty-sunrise', href: 'pages/get-involved.html', cta: 'Get Involved' },
        { h: 'The Rooting Project', p: 'Stories from The Rooting Project. Details pending from RADIKAL.', photo: 'hillside-sunlight', href: 'pages/our-voice.html?cat=rooting', cta: 'Read the stories' },
      ],
    },
    squad: { // Site Map: "Our Squad". Name and title from the wireframe; bios and the other members are pending.
      title: 'Our Squad',
      members: [
        { name: 'Nora Jeanne Joseph', role: 'Chief Root Cultivator', initials: 'NJ', photo: null, bio: null },
        { name: 'Name pending', role: 'Collaborator: Haiti', initials: '?', photo: null, bio: null },
        { name: 'Name pending', role: 'Collaborator: International', initials: '?', photo: null, bio: null },
        { name: 'Name pending', role: 'Advisory Board Member', initials: '?', photo: null, bio: null },
      ],
    },
    sdg: { // Website Edits S5, verbatim
      title: 'Achieving the Sustainable Development Goals',
      body: 'RADIKAL and its partners are working to achieve the {link}. The SDGs, adopted by 193 countries in 2015, are the world’s shared plan to end extreme poverty, reduce inequality, and protect the planet by 2030. The RADIKAL family is proud to lead on achieving these goals in Haiti.',
      linkText: 'Sustainable Development Goals (SDGs)',
      goals: [ // official UN goal names & colours; tiles are drawn — swap for official UN icons per UN guidelines
        { n: 1, name: 'No Poverty', color: '#E5243B' },
        { n: 2, name: 'Zero Hunger', color: '#DDA63A' },
        { n: 5, name: 'Gender Equality', color: '#FF3A21' },
        { n: 8, name: 'Decent Work and Economic Growth', color: '#A21942' },
        { n: 9, name: 'Industry, Innovation and Infrastructure', color: '#FD6925' },
        { n: 10, name: 'Reduced Inequalities', color: '#DD1367' },
        { n: 11, name: 'Sustainable Cities and Communities', color: '#FD9D24' },
        { n: 12, name: 'Responsible Consumption and Production', color: '#BF8B2E' },
        { n: 17, name: 'Partnerships for the Goals', color: '#19486A' },
      ],
    },
    getInvolved: { // Website Edits, verbatim
      title: 'Get Involved',
      items: [
        { id: 'funds', title: 'Your Funds', text: 'Sponsor a woman to help her start her own venture by contributing to <strong>UPROOT</strong>, a program established to help underserved women start their micro- and small ventures (a percentage of profit from each premium product sold is attributed to this fund as well.)', cta: 'Contribute', href: 'pages/contact.html?topic=uproot', photo: 'market-offering' },
        { id: 'skills', title: 'Your Skills', text: 'Use your skills, talents, and passion to drive impact in Haiti as a RADIKAL Fellow.', cta: 'Apply', href: 'pages/careers.html#fellowship', photo: 'vendor-offering-avocado' },
        { id: 'presence', title: 'Your Presence', text: 'Join the RADIKAL team and our allies at events across the globe.', cta: 'View upcoming events', href: 'pages/contact.html?topic=events', photo: 'rara-dancer-blue' },
        { id: 'time', title: 'Your Time', text: 'Directly support a Saradi (woman entrepreneur in Haiti) as a business mentor.', cta: 'Get Connected', href: 'pages/contact.html?topic=mentor', photo: 'market-sweet-potato' },
      ],
    },
  },

  /* ---------- Our Voice (articles). Those built on RADIKAL copy are marked `basedOn`; others are sample ---------- */
  voiceCategories: [
    { id: 'blog', label: 'Blog', icon: 'pen' },
    { id: 'rooting', label: 'The Rooting Project', icon: 'sprout' },
    { id: 'news', label: 'In the News', icon: 'news' },
  ],
  articles: [
    { id: 'more-than-just-you', cat: 'blog', title: 'It’s About More Than Just You', date: '2020-10-12', read: 3, photo: 'market-pineapple-seated', featured: true,
      basedOn: 'RADIKAL’s “Our RADIKAL Production” copy',
      excerpt: 'Yes, our products will leave your skin glowing. But RADIKAL is about empowering women, tackling the root causes of poverty, and building-up Haiti.',
      body: ['RADIKAL is about feeling good from the inside out.', 'Yes, our products will leave your skin glowing. Yes, you will get the pampering you deserve. But RADIKAL is about more than just you...', '## What it’s about', 'It’s about empowering women. It’s about tackling the root causes of poverty. It’s about building-up Haiti. It’s about respecting the environment.', '> It’s about you, us, our communities, our earth, and our dreams.', 'That’s what makes us RADIKAL.'] },
    { id: 'inside-the-bag', cat: 'blog', title: 'Inside the Bag: Straw, Banana Leaves and Zero Waste', date: '2020-10-05', read: 3, photo: 'basket-sweet-potatoes',
      basedOn: 'RADIKAL’s “Get the Bag” copy',
      excerpt: 'Produced with zero waste, filled in biodegradable paper, shipped in hand-woven straw bags and kept snug in dried banana leaves.',
      body: ['Every six weeks, get a bag full of your soon-to-be favorite products delivered straight to your door.', 'We’re talking goodies like luscious 100% cocoa butter body bars, exhilarating rapadou scrubs, and purifying volcanic ash masks.', '## Bye-bye delivery guilt, hello ethical indulgence!', 'You can FEEL good knowing our products are produced with zero waste, filled in biodegradable paper packaging, sustainably shipped in reusable straw bags (hand-woven, of course), and kept snug in some good-ole dried banana leaves.', 'And to top it all off, every item in your beauty bag is organic and produced by women-owned small business in Haiti.'] },
    { id: 'mapou-principles', cat: 'blog', title: 'MAPOU: The Five Principles Behind Everything We Do', date: '2020-09-28', read: 2, photo: 'carnival-procession',
      basedOn: 'RADIKAL’s guiding principles (sitemap)',
      excerpt: 'Mission, Authenticity, People, Origin, Unity — the guiding principles of the RADIKAL family.',
      body: ['Our RADIKAL mission is to tackle the root causes of gender inequity, economic disparity and poverty creating franchises and providing women with an opportunity to create wealth by investing in their own thriving micro-, small and mid-sized enterprises.', '## Our guiding principles', '**M — Mission.** We put our mission to serve the vulnerable first.', '**A — Authenticity.** We are committed to seeking the real truth.', '**P — People.** We apply human-centered design to all goals.', '**O — Origin.** We respect and honor our roots and traditions.', '**U — Unity.** We strive to unite for the greater good.'] },
    { id: 'sdgs-shared-plan', cat: 'blog', title: 'The World’s Shared Plan, Led Locally in Haiti', date: '2020-09-14', read: 2, photo: 'children-beach',
      basedOn: 'RADIKAL’s SDG statement (Website Edits)',
      excerpt: 'The SDGs, adopted by 193 countries in 2015, are the world’s shared plan to end extreme poverty, reduce inequality, and protect the planet by 2030.',
      body: ['RADIKAL and its partners are working to achieve the Sustainable Development Goals (SDGs). The SDGs, adopted by 193 countries in 2015, are the world’s shared plan to end extreme poverty, reduce inequality, and protect the planet by 2030.', 'The RADIKAL family is proud to lead on achieving these goals in Haiti.', '## The goals we work toward', 'Goals 1, 2, 5, 8, 9, 10, 11, 12 and 17 — from No Poverty and Gender Equality to Responsible Consumption and Production and Partnerships for the Goals.'] },
    { id: 'meet-a-saradi', cat: 'blog', title: 'Meet a Saradi', date: '2020-08-30', read: 4, photo: 'vendor-avocados-smile', sample: true,
      excerpt: 'Sample article. A profile of a woman entrepreneur in the RADIKAL network — in her own words — will live here.',
      body: ['Sample article — placeholder content for layout review. RADIKAL to supply the profile, interview and photography credits.', 'A Saradi is a woman entrepreneur in Haiti. This story format introduces one of them: her business, her products and what the partnership has changed.', '## Suggested structure', 'Opening portrait · Her business in her words · The products she makes · How to support her work.'] },
    { id: 'rooting-episode-1', cat: 'rooting', title: 'The Rooting Project — Episode One', date: '2020-08-20', read: 6, photo: 'misty-sunrise', sample: true,
      excerpt: 'Sample entry. The Rooting Project’s first story or episode will appear here once RADIKAL supplies the content.',
      body: ['Sample article — placeholder for The Rooting Project. RADIKAL to confirm the format (stories, podcast or video) and supply the first entries.', '## About this series', 'The Rooting Project format, description and schedule are pending. This layout supports long-form text, embedded audio or video, and pull quotes.'] },
    { id: 'rooting-episode-2', cat: 'rooting', title: 'The Rooting Project — Episode Two', date: '2020-08-06', read: 5, photo: 'hillside-sunlight', sample: true,
      excerpt: 'Sample entry demonstrating how a second Rooting Project story sits in the masonry grid.',
      body: ['Sample article — placeholder for The Rooting Project.', 'Content pending from RADIKAL.'] },
    { id: 'news-placeholder-1', cat: 'news', title: 'Press Coverage Placeholder', date: '2020-07-22', read: 1, photo: 'cathedral', sample: true,
      excerpt: 'Sample entry. Past coverage of RADIKAL (publication, headline, date and link) will be listed here.',
      body: ['Sample entry — RADIKAL to supply past press coverage (publication, headline, date and link).', 'In the News entries can link out to the original article, which opens in a new window.'] },
    { id: 'news-placeholder-2', cat: 'news', title: 'Award or Feature Placeholder', date: '2020-07-01', read: 1, photo: 'tap-tap', sample: true,
      excerpt: 'Sample entry for an award, interview or feature about RADIKAL.',
      body: ['Sample entry — RADIKAL to supply details.'] },
  ],

  /* ---------- Customer care ---------- */
  faqs: [ // the first four groups are RADIKAL’s FAQ page copy (client document); the store groups after them are the earlier answers
    { q: "What is RADIKAL?", a: "RADIKAL is an impact oriented social franchising company based in  Haiti. We launched in response to the 2010 earthquake, and have since shifted our strategy to address food insecurity and build climate resilience in Haiti, as well as support Haitians forced into migration throughout Latin America.", group: "General" },
    { q: "Where does RADIKAL operate?", a: "RADIKAL operates in Haiti, with a focus on rural areas of the southern peninsula known as the Tiburon Peninsula. Rural areas of the Southern region were the most affected by the 2021 earthquake, which has worsened food security conditions. We are expanding our focus to support Haitians in migratory situations throughout Latin America as well as Haitians in Haiti. Currently, our focus is on supporting Haitian migrants in Mexico. ", group: "General" },
    { q: "What is RADIKAL’s social focus?", a: "Answer pending: RADIKAL to supply.", group: "General", pending: true },
    { q: "What is RADIKAL’s role?", a: "Both for Haitians in Haiti as well as Haitians forced into migratory situations, RADIKAL’s role is in economic empowerment. We seek to support individuals interested in entrepreneurship as a strategy for individuals to lift themselves out of poverty.  However, we understand that Haitians, both in Haiti and those who find themselves in migration, face a variety of challenges. For this reason, RADIKAL is also dedicated to connecting Haitians with partner organizations who provide support in other areas", group: "General" },
    { q: "How does RADIKAL’s integrated food supply chain model work?", a: "RADIKAL connects women street vendors, processing facilities, and smallholder farmers in an integrated supply chain to build food security and eliminate dependence on imported foods. RADIKAL sources produce from smallholder farmers through partner organizations, creating a win-win situation where farmers who have received capacity-building can find a stable market for their produce while women vendors gain access to fresher, more nutritious food at wholesale prices. Crops are then brought to processing facilities run by cooperatives where at least 90% of members are women. Use of biodigester systems and biodegradable packaging here promotes sustainable food processing strategies. Food is then sent to women street vendors, who are able to use this food to provide nutrition to their communities. ", group: "Our Model" },
    { q: "How does RADIKAL ensure sustainability in their supply chain?", a: "RADIKAL’s core strategies in employing sustainable practices in our food chain includes the use of clean cooking technologies and reducing and reusing waste materials. Firstly, we have introduced bio-digesters in the processing facilities we work with. These bio-digester systems convert waste produced in these facilities into fertilizer, which are then used by our smallholder farmers, eliminating waste. We have also created biodegradable packaging made from agricultural waste produced by our farmers, which is used by processing facilities to package food. This system highlights the importance we have placed in creating a circular economy. We have also installed clean cooking stoves, using gas as a cooking fuel, in the RADIKAL food carts offered to women vendors. Often street vendors in Haiti use charcoal, which is both harmful to the environment as well as to vendors, gas provides a safer and healthier alternative while also emitting less pollutants. ", group: "Our Model" },
    { q: "What resources are provided to women street vendors enrolled in RADIKAL’s economic empowerment program?", a: "Women vendors take part in workshops that are meant to maximize their ability to efficiently run their business as well as develop their own abilities. Courses include business acumen, food safety, clean cooking, business management, and more. Vendors are offered the opportunity to invest in a RADIKAL food cart, which serves the dual role of offering more advanced technology as well as access to microfinance to women vendors. Lastly, women vendors are provided a constant supply of affordable nutritious food for their clients, through our partnerships with smallholder farmers and processing facilities. ", group: "Our Model" },
    { q: "How does RADIKAL’s support address the Haitian diaspora?", a: "We are in the process of developing a program meant to support Haitian migrants in Latin America, particularly in Mexico. Ongoing discrimination makes it incredibly difficult for migrants to have access to basic necessities or secure employment. RADIKAL wants to provide a sense of security and stability to Haitian migrants by encouraging community through community forums, connecting migrants with important resources, and providing employment opportunities within our food chain.", group: "Our Model" },
    { q: "What type of entrepreneurs does RADIKAL support?", a: "RADIKAL works with women street vendors, primarily vendors selling food items.", group: "Our Entrepreneurs" },
    { q: "What is the profile of a RADIKAL client/entrepreneur?", a: "Most RADIKAL entrepreneurs share the following qualities:", list: ["Underserved and disadvantaged women who live in rural areas","Must show a limited access to our products","Between the ages of 18 and 36","Semi-literate to literate (high use of illustrations as well as simplified text in training material)."], group: "Our Entrepreneurs" },
    { q: "Are there any prerequisites to join RADIKAL?", a: "In order to join RADIKAL as a micro-entrepreneur, there are currently no specific prerequisites. However, we are looking for a certain profile in potential RADIKAL franchisees, which can be found in the above question.", group: "Our Entrepreneurs" },
    { q: "What are the needs of these entrepreneurs? What could add value to their lives?", a: "Given the potential limited education of our target consumer, initial and ongoing business skills training is likely to be necessary for their success as a micro-entrepreneur. Training would help them better run their micro-enterprises; they would come away with accounting skills, budgeting skills, inventory management skills, marketing tactics and so forth. RADIKAL would provide the initial and ongoing training to each active micro-entrepreneur in the distribution network. ", group: "Our Entrepreneurs" },
    { q: "Why provide training to entrepreneurs? How does this help Haitian women?", a: "Many Haitian women street vendors lack any formal schooling or training, it is often the reason they turn to this work, as it requires low education as well as low investment. It is often this lack of education that prevents them from adequately managing their money and going into debt. By providing training that develops women vendor’s ability to manage their business and finances we are maximizing their ability to make a living out of street food vending. ", group: "Our Entrepreneurs" },
    { q: "Does RADIKAL target both men and women, or only women?", a: "RADIKAL focuses on women to join our economic empowerment program.", group: "Our Entrepreneurs" },
    { q: "Will RADIKAL link participants to any MFIs or financial products?", a: "In our model, we are establishing two tiers of financial engagement for start-up capital; in the first tier, the entrepreneurs obtain funding for their businesses through our partnership with Kiva (for which we are applying); in the second tier, we link them with an MFI or they obtain micro-consignment through us. We are also looking to establish a partnership with MFIs to provide our micro-entrepreneurs with access to financial products that encourage wealth-building, even at the micro level; micro-savings, micro-investments, etc…", group: "Logistics" },
    { q: "What is the number and list of partner organizations that RADIKAL has engaged?", a: "We are currently working with a variety of partners to support our work in Haiti. These includes the following: ", list: ["Organization for the Rehabilitation of the Environment (ORE)","Clean Cooking Alliance","MonCash","World Central Kitchen"], after: "RADIKAL is also in talks with organizations throughout Mexico working with migrants and Haitian migrants, to support our work there.", group: "Logistics" },
    { q: "Does RADIKAL have any idea of donors interested in joining the project?", a: "RADIKAL is currently in talks with the Kellogg Foundation, who have shown an interest in our project.", group: "Logistics" },
    { q: 'What is in the bag?', a: 'Every six weeks you get a bag full of soon-to-be favorite products — goodies like luscious 100% cocoa butter body bars, exhilarating rapadou scrubs and purifying volcanic ash masks. Exact contents and sample sizes are pending confirmation.', group: 'The Bag' },
    { q: 'How often will I receive a bag?', a: 'Every six weeks, delivered straight to your door. (RADIKAL to confirm how the six-week cadence relates to monthly billing.)', group: 'The Bag' },
    { q: 'What do the plans cost?', a: 'Example pricing: $15/month on a 3-month plan, $14/month on a 6-month plan and $13/month on a 12-month plan, billed monthly. Final pricing and Luxe pricing are pending.', group: 'The Bag' },
    { q: 'What is the difference between Essential and Luxe?', a: 'Essential holds medium-sized samples in a hand-woven white and blue clutch; Luxe holds deluxe samples in a hand-woven white and gold clutch. Counts and sizes are pending.', group: 'The Bag' },
    { q: 'Does my subscription renew automatically?', a: 'Pending — RADIKAL to confirm renewal and cancellation terms (legal language is required here).', group: 'The Bag', pending: true },
    { q: 'How is my order packaged?', a: 'Products are produced with zero waste, filled in biodegradable paper packaging, shipped in reusable straw bags (hand-woven, of course) and kept snug in dried banana leaves.', group: 'Orders & Shipping' },
    { q: 'Where do you ship and how long does it take?', a: 'Pending — shipping regions, rates and delivery times to be supplied by RADIKAL.', group: 'Orders & Shipping', pending: true },
    { q: 'Who makes RADIKAL products?', a: 'Every item is organic and produced by women-owned small businesses in Haiti. Our products are sourced exclusively from women-owned micro, small and medium enterprises that create environmentally-friendly products.', group: 'Our Impact' },
    { q: 'What is UPROOT?', a: 'UPROOT is a program established to help underserved women start their micro- and small ventures. A percentage of profit from each premium product sold is attributed to this fund.', group: 'Our Impact' },
    { q: 'Who is a Saradi?', a: 'A Saradi is a woman entrepreneur in Haiti. You can directly support one as a business mentor through Get Involved.', group: 'Our Impact' },
    { q: 'Can I recycle my containers?', a: 'Yes — RADIKAL encourages product container recycling amongst consumers with a recycling program. Program details are pending.', group: 'Our Impact' },
    { q: 'How do I contact RADIKAL?', a: 'Use the contact form. A US phone number and contact email are pending.', group: 'Orders & Shipping' },
  ],
  shipping: [
    { h: 'Packaging', p: ['Our products are produced with zero waste, filled in biodegradable paper packaging, sustainably shipped in reusable straw bags (hand-woven, of course), and kept snug in some good-ole dried banana leaves.'] },
    { h: 'Where we ship', p: ['Pending — RADIKAL to list shipping countries and regions.'], pending: true },
    { h: 'Rates & delivery times', p: ['Pending — RADIKAL to supply rates, carriers and estimated delivery times.'], pending: true },
    { h: 'Subscription deliveries', p: ['Bags arrive every six weeks. Billing dates, skip and pause rules are pending.'], pending: true },
    { h: 'Returns & the recycling program', p: ['Pending — return policy and how to send containers back for recycling.'], pending: true },
  ],
  legal: {
    terms: { title: 'Terms of Use', intro: 'Legal copy pending. RADIKAL’s counsel to supply the full Terms of Use; the headings below show the expected structure only.',
      sections: ['Acceptance of these terms', 'Use of the website', 'Accounts', 'Orders, pricing and payment', 'Subscriptions, renewal and cancellation', 'Intellectual property', 'Limitation of liability', 'Governing law', 'Changes to these terms', 'Contact'] },
    privacy: { title: 'Privacy & Cookies', intro: 'Legal copy pending. RADIKAL’s counsel to supply the privacy and cookie policy; the headings below show the expected structure only.',
      sections: ['Information we collect', 'How we use information', 'Newsletter and marketing', 'Cookies and similar technologies', 'Sharing with partners', 'Your rights and choices', 'Data retention and security', 'Contact'] },
  },
  careers: {
    intro: 'Open roles will be listed here (blog-style posts or a link to an external jobs board).',
    roles: [],
    fellowship: { title: 'RADIKAL Fellows', text: 'Use your skills, talents, and passion to drive impact in Haiti as a RADIKAL Fellow.', cta: 'Apply' },
  },
  contactTopics: [
    { id: 'general', label: 'General question' },
    { id: 'order', label: 'An order or subscription' },
    { id: 'uproot', label: 'Contribute to UPROOT' },
    { id: 'fellowship', label: 'RADIKAL Fellowship application' },
    { id: 'events', label: 'Upcoming events' },
    { id: 'mentor', label: 'Mentor a Saradi' },
    { id: 'press', label: 'Press & media' },
    { id: 'wholesale', label: 'Partnerships' },
  ],

  /* Photo captions (client photography from RADIKAL's Dropbox "FOTO/website") */
  photos: {
    'market-smile-basket': 'Fruit seller at her stall, Pinchinat',
    'market-sweet-potato': 'Market stall, Pinchinat',
    'market-smile-reach': 'Market stall, Pinchinat',
    'market-pineapple-portrait': 'Pineapple season, Pinchinat',
    'market-pineapple-seated': 'Pineapple season, Pinchinat',
    'hands-sorting-basket': 'Sorting the morning’s harvest',
    'basket-sweet-potatoes': 'Hand-woven basket, Pinchinat',
    'market-reaching': 'Market stall, Pinchinat',
    'market-stall-standing': 'Market stall, Pinchinat',
    'market-stall-portrait': 'Market stall, Pinchinat',
    'market-full-length': 'Market stall, Pinchinat',
    'market-offering': 'Market stall, Pinchinat',
    'vendor-avocados-smile': 'Avocado seller',
    'vendor-offering-avocado': 'Avocado seller',
    'vendor-exchange': 'A sale, hand to hand',
    'limes-hand-bangles': 'Limes and hand-made bangles',
    'bangles-pineapple': 'Hand-made bangles',
    'limes-basket': 'Limes in a woven basket',
    'vendor-yellow-portrait': 'Avocado seller',
    'hands-guava-basket': 'Guavas in a woven basket',
    'hillside-sunlight': 'Hillside at sunrise',
    'children-beach': 'Children on the beach',
    'children-beach-2': 'Children on the beach',
    'hair-braiding': 'Braiding',
    'rara-dancer-blue': 'Rara procession',
    'rara-red': 'Rara procession',
    'rara-headdress': 'Rara procession',
    'carnival-procession': 'Carnival procession',
    'tap-tap': 'Tap-tap',
    'city-sunset': 'Port-au-Prince at dusk',
    'misty-sunrise': 'Sunrise',
    'green-hills': 'Green hills',
    'cathedral': 'Cathedral',
    'street-market-umbrella': 'Street market',
  },
};
