// Services that follow or record visitors, by the addresses they call. Made from data/services.json.
const TRACKERS = [
  [
    "Google Analytics",
    "measures what visitors do",
    [
      "google-analytics\\.com",
      "analytics\\.google\\.com"
    ]
  ],
  [
    "Google Tag Manager",
    "loads other trackers on the page",
    [
      "googletagmanager\\.com/(?:gtm|ns)"
    ]
  ],
  [
    "Google Ads",
    "follows visitors for adverts",
    [
      "googleadservices\\.com",
      "doubleclick\\.net",
      "google\\.com/(?:ads|pagead)"
    ]
  ],
  [
    "Meta Pixel",
    "sends visits to Facebook and Instagram adverts",
    [
      "connect\\.facebook\\.net",
      "facebook\\.com/tr"
    ]
  ],
  [
    "TikTok Pixel",
    "sends visits to TikTok adverts",
    [
      "analytics\\.tiktok\\.com"
    ]
  ],
  [
    "Snap Pixel",
    "sends visits to Snapchat adverts",
    [
      "sc-static\\.net/scevent",
      "tr\\.snapchat\\.com"
    ]
  ],
  [
    "X Pixel",
    "sends visits to adverts on X",
    [
      "static\\.ads-twitter\\.com"
    ]
  ],
  [
    "LinkedIn Insight",
    "sends visits to LinkedIn adverts",
    [
      "snap\\.licdn\\.com",
      "px\\.ads\\.linkedin\\.com"
    ]
  ],
  [
    "Criteo",
    "follows visitors for adverts",
    [
      "static\\.criteo\\.net",
      "dynamic\\.criteo\\.com"
    ]
  ],
  [
    "Hotjar",
    "records how visitors move and click",
    [
      "hotjar\\.(?:com|io)"
    ]
  ],
  [
    "Microsoft Clarity",
    "records how visitors move and click",
    [
      "clarity\\.ms"
    ]
  ],
  [
    "Mixpanel",
    "measures what visitors do",
    [
      "cdn\\.mxpnl\\.com",
      "api.*\\.mixpanel\\.com"
    ]
  ],
  [
    "Segment",
    "collects visits and passes them to other services",
    [
      "cdn\\.segment\\.com/analytics"
    ]
  ],
  [
    "HubSpot",
    "links visits to customer records",
    [
      "js\\.hs-scripts\\.com",
      "js\\.hs-analytics\\.net"
    ]
  ],
  [
    "OneSignal",
    "sends push notifications",
    [
      "cdn\\.onesignal\\.com"
    ]
  ]
];
