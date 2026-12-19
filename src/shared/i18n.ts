export type Language = 'en' | 'hi';

export interface Translations {
  nav: {
    howItWorks: string;
    donor: string;
    rider: string;
    ngo: string;
    admin: string;
    signIn: string;
    switchRole: string;
  };
  hero: {
    kicker: string;
    headline: string;
    subheadline: string;
    donateCta: string;
    riderCta: string;
    mealsLabel: string;
    kgLabel: string;
    ridersLabel: string;
    avgTimeLabel: string;
  };
  howItWorks: {
    title: string;
    subtitle: string;
    steps: Array<{ num: string; title: string; desc: string }>;
  };
  features: {
    title: string;
    subtitle: string;
  };
  impactWall: {
    title: string;
    subtitle: string;
  };
  testimonials: {
    title: string;
    subtitle: string;
  };
  donor: {
    title: string;
    subtitle: string;
    quickFormTitle: string;
    eventModeLabel: string;
    submitBtn: string;
    trackingTitle: string;
    downloadCert: string;
  };
  rider: {
    title: string;
    online: string;
    offline: string;
    nearbyTitle: string;
    accept: string;
    decline: string;
    checklistTitle: string;
    confirmPickup: string;
    confirmDropoff: string;
    leaderboardTitle: string;
  };
  ngo: {
    title: string;
    subtitle: string;
    registerTitle: string;
    incomingTitle: string;
  };
  admin: {
    title: string;
    subtitle: string;
    heatmapTitle: string;
    approvalsTitle: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    nav: {
      howItWorks: 'How It Works',
      donor: 'Donate',
      rider: 'Riders',
      ngo: 'Shelters',
      admin: 'Admin',
      signIn: 'Sign In',
      switchRole: 'Switch',
    },
    hero: {
      kicker: 'Bengaluru Live Food Sharing · Fast Pickup',
      headline: 'Share extra wedding and hotel food before it goes bad.',
      subheadline:
        'AnnaDaan Rush finds a nearby rider in under 1 minute to pick up fresh extra food and take it straight to a shelter that needs it.',
      donateCta: 'Donate Food',
      riderCta: 'Become a Rider',
      mealsLabel: 'Meals Shared',
      kgLabel: 'Kg Food Saved',
      ridersLabel: 'Riders Online',
      avgTimeLabel: 'Avg Pickup Time',
    },
    howItWorks: {
      title: 'How AnnaDaan Rush Works',
      subtitle: 'Four simple steps from a kitchen to people who need a meal.',
      steps: [
        {
          num: '01.',
          title: 'Post Extra Food or a Wedding',
          desc: 'Add the food name, weight in kg, time cooked, and a photo. For big weddings, we send more than one rider automatically.',
        },
        {
          num: '02.',
          title: 'Find the Nearest Rider',
          desc: 'We check riders within 1 km, then 3 km, then 5 km. If a rider does not reply in 60 seconds, we ask the next rider.',
        },
        {
          num: '03.',
          title: 'Check Food Safety',
          desc: 'The rider checks heat, packing, smell, and the 3-hour time limit before pickup. Unsafe food goes to compost instead.',
        },
        {
          num: '04.',
          title: 'Deliver and Share Proof',
          desc: 'The rider drops the food at the shelter with the biggest need, uploads a photo, earns points, and gives the donor a PDF certificate.',
        },
      ],
    },
    features: {
      title: 'Fast, Safe, and Zero Waste',
      subtitle: 'Everything needed to move cooked food safely and help more people.',
    },
    impactWall: {
      title: 'Community Impact Wall',
      subtitle: 'Fresh food deliveries shared with shelters and orphanages in Bengaluru.',
    },
    testimonials: {
      title: 'Trusted by Donors, Shelters, and Riders',
      subtitle: 'Real stories from kitchens, homes, and riders using AnnaDaan Rush.',
    },
    donor: {
      title: 'Donor Dashboard',
      subtitle: 'Post extra restaurant food or book multiple riders for a wedding.',
      quickFormTitle: 'Post Extra Food',
      eventModeLabel: 'Wedding Mode',
      submitBtn: 'Find Riders Now',
      trackingTitle: 'Live Pickup Tracking',
      downloadCert: 'Download Certificate (PDF)',
    },
    rider: {
      title: 'Rider Dashboard',
      online: 'Online · Ready for Pickups',
      offline: 'Offline · Paused',
      nearbyTitle: 'Nearby Pickup Requests',
      accept: 'Accept Pickup',
      decline: 'Skip',
      checklistTitle: 'Food Safety Checklist',
      confirmPickup: 'Confirm Safe Pickup',
      confirmDropoff: 'Upload Photo & Finish Drop-Off',
      leaderboardTitle: 'Top Riders',
    },
    ngo: {
      title: 'Shelters & NGOs',
      subtitle: 'Update how many meals you need and reply to food deliveries on the way.',
      registerTitle: 'Add a Shelter, Orphanage, or Old-Age Home',
      incomingTitle: 'Food on the Way',
    },
    admin: {
      title: 'Admin Dashboard',
      subtitle: 'See live numbers, the city map, and partner requests in one place.',
      heatmapTitle: 'Food & Shelter Map',
      approvalsTitle: 'Approve Donors & Riders',
    },
  },
  hi: {
    nav: {
      howItWorks: 'यह कैसे काम करता है',
      donor: 'दाता',
      rider: 'राइडर',
      ngo: 'आश्रय स्थल',
      admin: 'प्रशासन',
      signIn: 'लॉग इन',
      switchRole: 'भूमिका बदलें',
    },
    hero: {
      kicker: 'बेंगलुरु अधिशेष भोजन बचाव नेटवर्क · लाइव डिस्पैच',
      headline: 'शादियों और रेस्तरां का ताज़ा बचा भोजन ज़रूरतमंदों तक मिनटों में पहुंचाएं।',
      subheadline:
        'अन्नदान रश होटल और विवाह आयोजकों को 60 सेकंड में नजदीकी राइडर्स से जोड़ता है, ताकि सुरक्षित भोजन सीधे आश्रय स्थलों तक पहुंचे।',
      donateCta: 'भोजन दान करें',
      riderCta: 'राइडर बनें',
      mealsLabel: 'बचाए गए भोजन',
      kgLabel: 'किग्रा भोजन बचा',
      ridersLabel: 'सक्रिय राइडर',
      avgTimeLabel: 'औसत बचाव समय',
    },
    howItWorks: {
      title: 'अन्नदान रश कैसे काम करता है',
      subtitle: 'रसोई से सामुदायिक भोजन कक्ष तक चार सुरक्षित और त्वरित चरण।',
      steps: [
        {
          num: '01.',
          title: 'भोजन पोस्ट करें या वेडिंग मोड चुनें',
          desc: 'भोजन का प्रकार, वजन, समय और फोटो दर्ज करें। बड़े विवाह आयोजनों के लिए एक से अधिक राइडर अपने आप जुड़ते हैं।',
        },
        {
          num: '02.',
          title: '1, 3 और 5 किमी दायरे में ऑटो-डिस्पैच',
          desc: 'मैचिंग इंजन दूरी, समय और क्षमता के आधार पर सर्वश्रेष्ठ राइडर को 60 सेकंड के भीतर अलर्ट भेजता है।',
        },
        {
          num: '03.',
          title: 'फूड सेफ्टी पासपोर्ट जांच',
          desc: 'राइडर तापमान, पैकेजिंग, गंध और 3 घंटे की समय-सीमा की जांच करता है; अनुपयोगी भोजन खाद केंद्र भेजा जाता है।',
        },
        {
          num: '04.',
          title: 'हंगर स्पॉट वितरण और प्रमाण पत्र',
          desc: 'नजदीकी एनजीओ तक डिलीवरी फोटो के साथ भोजन पहुंचता है और दाता को पीडीएफ प्रमाण पत्र मिलता है।',
        },
      ],
    },
    features: {
      title: 'गति, स्वच्छता और शून्य बर्बादी के लिए निर्मित',
      subtitle: 'शहर स्तर पर ताज़ा भोजन सुरक्षित रूप से पहुंचाने के लिए हर आवश्यक सुरक्षा।',
    },
    impactWall: {
      title: 'सार्वजनिक प्रभाव दीवार',
      subtitle: 'आश्रय गृहों और अनाथालयों में की गई सत्यापित डिलीवरी का लाइव रिकॉर्ड।',
    },
    testimonials: {
      title: 'दाताओं, आश्रय स्थलों और राइडर्स का विश्वास',
      subtitle: 'साझेदार रसोई और सामाजिक संगठनों के वास्तविक परिणाम।',
    },
    donor: {
      title: 'दाता सहायता केंद्र',
      subtitle: 'तत्काल भोजन दान करें या विवाह आयोजन के लिए मल्टी-राइडर पिकअप बुक करें।',
      quickFormTitle: 'अधिशेष भोजन पोस्ट करें',
      eventModeLabel: 'विवाह / इवेंट मोड',
      submitBtn: 'राइडर भेजें',
      trackingTitle: 'लाइव पिकअप ट्रैकिंग',
      downloadCert: 'प्रभाव प्रमाण पत्र डाउनलोड करें (PDF)',
    },
    rider: {
      title: 'राइडर डिस्पैच कंसोल',
      online: 'ऑनलाइन · अलर्ट सक्रिय',
      offline: 'ऑफ़लाइन · रुका हुआ',
      nearbyTitle: 'नजदीकी पिकअप अनुरोध',
      accept: 'पिकअप स्वीकार करें',
      decline: 'अस्वीकार करें',
      checklistTitle: 'खाद्य सुरक्षा जांच सूची',
      confirmPickup: 'सुरक्षित पिकअप की पुष्टि करें',
      confirmDropoff: 'वितरण फोटो अपलोड करें और पूरा करें',
      leaderboardTitle: 'सिटी रेस्क्यू लीडरबोर्ड',
    },
    ngo: {
      title: 'एनजीओ और हंगर स्पॉट पंजीकरण',
      subtitle: 'आश्रय क्षमता, आवश्यकता स्तर और आने वाली डिलीवरी प्रबंधित करें।',
      registerTitle: 'आश्रय गृह, अनाथालय या वृद्धाश्रम पंजीकृत करें',
      incomingTitle: 'आने वाली भोजन डिलीवरी',
    },
    admin: {
      title: 'केंद्रीय संचालन कंसोल',
      subtitle: 'लाइव आंकड़े, हीटमैप और दाता/राइडर अनुमोदन सूची।',
      heatmapTitle: 'दान स्रोत और हंगर स्पॉट हीटमैप',
      approvalsTitle: 'दाता और राइडर अनुमोदन कतार',
    },
  },
};
