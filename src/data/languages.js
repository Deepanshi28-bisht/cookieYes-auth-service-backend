// Languages a site's banner can be shown in. The model, the validators and
// the dashboard's language picker are all built from this list, so adding a
// language here (plus its starter text below) is enough to offer it.
//
// Codes are ISO 639-1 base codes. Regional codes from the visitor (fr-CA,
// de-AT) are matched to these by banner.js, so only base codes go here.
//
// Keep in step with client/src/data/languages.js.
const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'es', name: 'Spanish' },
  { code: 'hi', name: 'Hindi' },
];

const LANGUAGE_CODES = LANGUAGES.map((language) => language.code);
const LANGUAGE_NAMES = Object.fromEntries(LANGUAGES.map(({ code, name }) => [code, name]));

// Existing sites have no `languages` field: their text is English and it's
// the only language, so they behave exactly as before.
const DEFAULT_LANGUAGES = { default: 'en', enabled: ['en'] };

// ---------------------------------------------------------------------------
// Starter translations of OUR default English text (DEFAULT_CONTENT in
// bannerContent.js and defaultCategories.js). Used when an owner adds a
// language, for each field whose default-language text is still our English
// default — a translation of text they've rewritten would say the wrong thing.
//
// !! Machine-quality drafts. Each language must be reviewed by someone fluent
// !! before release. Legal wording (GDPR / opt-out) matters here.
//
// Only text fields (kind 'text' in CONTENT_FIELDS) are listed: on/off
// switches, the revisit position and the policy URL are shared by every language.
// ---------------------------------------------------------------------------
const STARTER_CONTENT = {
  fr: {
    notice: {
      title: 'Nous respectons votre vie privée',
      message:
        'Nous utilisons des cookies pour améliorer votre expérience de navigation, vous proposer des publicités ou des contenus personnalisés et analyser notre trafic. En cliquant sur « Tout accepter », vous consentez à notre utilisation des cookies.',
      privacyLinkText: 'Politique relative aux cookies',
      acceptLabel: 'Tout accepter',
      rejectLabel: 'Tout refuser',
      customiseLabel: 'Personnaliser',
    },
    preference: {
      title: 'Personnaliser les préférences de consentement',
      overview:
        'Nous utilisons des cookies pour vous aider à naviguer efficacement et à exécuter certaines fonctions. Vous trouverez des informations détaillées sur tous les cookies dans chaque catégorie de consentement ci-dessous. Les cookies classés comme « Nécessaires » sont stockés dans votre navigateur, car ils sont indispensables au fonctionnement de base du site. Nous utilisons également des cookies tiers qui nous aident à analyser la façon dont vous utilisez ce site, à mémoriser vos préférences et à vous proposer des contenus et des publicités pertinents. Ces cookies ne seront stockés dans votre navigateur qu’avec votre consentement préalable. Vous pouvez choisir d’activer ou de désactiver tout ou partie de ces cookies, mais la désactivation de certains d’entre eux peut affecter votre expérience de navigation.',
      saveLabel: 'Enregistrer mes préférences',
      showMoreLabel: 'Afficher plus',
      showLessLabel: 'Afficher moins',
    },
    cookieList: {
      cookieHeading: 'Cookie',
      durationHeading: 'Durée',
      descriptionHeading: 'Description',
      emptyText: 'Aucun cookie à afficher.',
    },
    optOut: {
      linkLabel: 'Ne pas vendre ni partager mes informations personnelles',
      title: 'Préférences de refus',
      description:
        'Nous utilisons des cookies tiers qui nous aident à analyser la façon dont vous utilisez ce site, à mémoriser vos préférences et à vous proposer des contenus et des publicités pertinents. Vous pouvez refuser la vente ou le partage de vos informations personnelles en cochant la case ci-dessous puis en enregistrant.',
      cancelLabel: 'Annuler',
    },
    revisit: { hoverText: 'Préférences de consentement' },
  },
  de: {
    notice: {
      title: 'Wir respektieren Ihre Privatsphäre',
      message:
        'Wir verwenden Cookies, um Ihr Browser-Erlebnis zu verbessern, personalisierte Werbung oder Inhalte anzuzeigen und unseren Datenverkehr zu analysieren. Wenn Sie auf „Alle akzeptieren“ klicken, stimmen Sie der Verwendung von Cookies zu.',
      privacyLinkText: 'Cookie-Richtlinie',
      acceptLabel: 'Alle akzeptieren',
      rejectLabel: 'Alle ablehnen',
      customiseLabel: 'Anpassen',
    },
    preference: {
      title: 'Einwilligungseinstellungen anpassen',
      overview:
        'Wir verwenden Cookies, damit Sie effizient navigieren und bestimmte Funktionen nutzen können. Ausführliche Informationen zu allen Cookies finden Sie unten in den einzelnen Einwilligungskategorien. Die als „Notwendig“ eingestuften Cookies werden in Ihrem Browser gespeichert, da sie für die grundlegenden Funktionen der Website unerlässlich sind. Außerdem verwenden wir Cookies von Drittanbietern, die uns helfen zu analysieren, wie Sie diese Website nutzen, Ihre Einstellungen zu speichern und Ihnen relevante Inhalte und Werbung bereitzustellen. Diese Cookies werden nur mit Ihrer vorherigen Einwilligung in Ihrem Browser gespeichert. Sie können einige oder alle dieser Cookies aktivieren oder deaktivieren, doch das Deaktivieren einiger Cookies kann Ihr Browser-Erlebnis beeinträchtigen.',
      saveLabel: 'Meine Einstellungen speichern',
      showMoreLabel: 'Mehr anzeigen',
      showLessLabel: 'Weniger anzeigen',
    },
    cookieList: {
      cookieHeading: 'Cookie',
      durationHeading: 'Dauer',
      descriptionHeading: 'Beschreibung',
      emptyText: 'Keine Cookies vorhanden.',
    },
    optOut: {
      linkLabel: 'Meine personenbezogenen Daten nicht verkaufen oder weitergeben',
      title: 'Widerspruchseinstellungen',
      description:
        'Wir verwenden Cookies von Drittanbietern, die uns helfen zu analysieren, wie Sie diese Website nutzen, Ihre Einstellungen zu speichern und Ihnen relevante Inhalte und Werbung bereitzustellen. Sie können dem Verkauf oder der Weitergabe Ihrer personenbezogenen Daten widersprechen, indem Sie das Kästchen unten ankreuzen und speichern.',
      cancelLabel: 'Abbrechen',
    },
    revisit: { hoverText: 'Einwilligungseinstellungen' },
  },
  es: {
    notice: {
      title: 'Valoramos tu privacidad',
      message:
        'Utilizamos cookies para mejorar tu experiencia de navegación, mostrarte anuncios o contenidos personalizados y analizar nuestro tráfico. Al hacer clic en «Aceptar todo», aceptas nuestro uso de las cookies.',
      privacyLinkText: 'Política de cookies',
      acceptLabel: 'Aceptar todo',
      rejectLabel: 'Rechazar todo',
      customiseLabel: 'Personalizar',
    },
    preference: {
      title: 'Personalizar las preferencias de consentimiento',
      overview:
        'Utilizamos cookies para ayudarte a navegar de forma eficiente y realizar determinadas funciones. Encontrarás información detallada sobre todas las cookies en cada categoría de consentimiento a continuación. Las cookies clasificadas como «Necesarias» se almacenan en tu navegador porque son esenciales para las funciones básicas del sitio. También utilizamos cookies de terceros que nos ayudan a analizar cómo usas este sitio web, guardar tus preferencias y ofrecerte contenidos y anuncios relevantes. Estas cookies solo se almacenarán en tu navegador con tu consentimiento previo. Puedes activar o desactivar algunas o todas estas cookies, pero desactivar algunas de ellas puede afectar a tu experiencia de navegación.',
      saveLabel: 'Guardar mis preferencias',
      showMoreLabel: 'Mostrar más',
      showLessLabel: 'Mostrar menos',
    },
    cookieList: {
      cookieHeading: 'Cookie',
      durationHeading: 'Duración',
      descriptionHeading: 'Descripción',
      emptyText: 'No hay cookies que mostrar.',
    },
    optOut: {
      linkLabel: 'No vender ni compartir mi información personal',
      title: 'Preferencias de exclusión',
      description:
        'Utilizamos cookies de terceros que nos ayudan a analizar cómo usas este sitio web, guardar tus preferencias y ofrecerte contenidos y anuncios relevantes. Puedes oponerte a la venta o el intercambio de tu información personal marcando la casilla de abajo y guardando.',
      cancelLabel: 'Cancelar',
    },
    revisit: { hoverText: 'Preferencias de consentimiento' },
  },
  hi: {
    notice: {
      title: 'हम आपकी निजता का सम्मान करते हैं',
      message:
        'हम आपके ब्राउज़िंग अनुभव को बेहतर बनाने, आपको व्यक्तिगत विज्ञापन या सामग्री दिखाने और अपने ट्रैफ़िक का विश्लेषण करने के लिए कुकीज़ का उपयोग करते हैं। "सभी स्वीकार करें" पर क्लिक करके, आप कुकीज़ के हमारे उपयोग के लिए सहमति देते हैं।',
      privacyLinkText: 'कुकी नीति',
      acceptLabel: 'सभी स्वीकार करें',
      rejectLabel: 'सभी अस्वीकार करें',
      customiseLabel: 'अनुकूलित करें',
    },
    preference: {
      title: 'सहमति प्राथमिकताएँ अनुकूलित करें',
      overview:
        'हम आपको कुशलतापूर्वक नेविगेट करने और कुछ कार्य करने में मदद के लिए कुकीज़ का उपयोग करते हैं। नीचे प्रत्येक सहमति श्रेणी में आपको सभी कुकीज़ के बारे में विस्तृत जानकारी मिलेगी। "आवश्यक" के रूप में वर्गीकृत कुकीज़ आपके ब्राउज़र में संग्रहीत की जाती हैं क्योंकि वे साइट की बुनियादी कार्यक्षमता के लिए ज़रूरी हैं। हम तृतीय-पक्ष कुकीज़ का भी उपयोग करते हैं जो हमें यह विश्लेषण करने में मदद करती हैं कि आप इस वेबसाइट का उपयोग कैसे करते हैं, आपकी प्राथमिकताएँ सहेजने में और आपको प्रासंगिक सामग्री और विज्ञापन दिखाने में मदद करती हैं। ये कुकीज़ आपकी पूर्व सहमति से ही आपके ब्राउज़र में संग्रहीत की जाएँगी। आप इनमें से कुछ या सभी कुकीज़ को चालू या बंद कर सकते हैं, लेकिन इनमें से कुछ को बंद करने से आपके ब्राउज़िंग अनुभव पर असर पड़ सकता है।',
      saveLabel: 'मेरी प्राथमिकताएँ सहेजें',
      showMoreLabel: 'और दिखाएँ',
      showLessLabel: 'कम दिखाएँ',
    },
    cookieList: {
      cookieHeading: 'कुकी',
      durationHeading: 'अवधि',
      descriptionHeading: 'विवरण',
      emptyText: 'दिखाने के लिए कोई कुकी नहीं है।',
    },
    optOut: {
      linkLabel: 'मेरी व्यक्तिगत जानकारी न बेचें और न साझा करें',
      title: 'ऑप्ट-आउट प्राथमिकताएँ',
      description:
        'हम तृतीय-पक्ष कुकीज़ का उपयोग करते हैं जो हमें यह विश्लेषण करने में मदद करती हैं कि आप इस वेबसाइट का उपयोग कैसे करते हैं, आपकी प्राथमिकताएँ सहेजने में और आपको प्रासंगिक सामग्री और विज्ञापन दिखाने में मदद करती हैं। नीचे दिए गए बॉक्स पर टिक करके और सहेजकर आप अपनी व्यक्तिगत जानकारी की बिक्री या साझाकरण से ऑप्ट-आउट कर सकते हैं।',
      cancelLabel: 'रद्द करें',
    },
    revisit: { hoverText: 'सहमति प्राथमिकताएँ' },
  },
};

// Same idea for the seeded categories, keyed by category key.
const STARTER_CATEGORIES = {
  fr: {
    necessary: {
      label: 'Nécessaires',
      description:
        'Ces cookies sont indispensables aux fonctions essentielles du site, comme la connexion sécurisée et la mémorisation de vos choix de consentement. Ils ne collectent aucune information permettant de vous identifier personnellement.',
    },
    functional: {
      label: 'Fonctionnels',
      description:
        'Ces cookies activent des fonctions supplémentaires, comme le partage sur les réseaux sociaux, les widgets de discussion en direct et la mémorisation des préférences que vous définissez pendant la navigation.',
    },
    analytics: {
      label: 'Analytiques',
      description:
        'Ces cookies aident à comprendre comment les visiteurs utilisent le site (pages consultées, temps passé et sources de trafic) afin d’améliorer l’expérience au fil du temps.',
    },
    performance: {
      label: 'Performance',
      description:
        'Ces cookies suivent les principaux indicateurs de performance du site et aident à repérer les pages lentes ou les erreurs qui nuisent à l’expérience des visiteurs.',
    },
    advertisement: {
      label: 'Publicité',
      description:
        'Ces cookies servent à montrer aux visiteurs des publicités plus pertinentes en fonction de leur navigation passée et à mesurer l’efficacité des campagnes publicitaires.',
    },
  },
  de: {
    necessary: {
      label: 'Notwendig',
      description:
        'Diese Cookies sind für die Kernfunktionen der Website unerlässlich, etwa für die sichere Anmeldung und das Speichern Ihrer Einwilligung. Sie erfassen keine personenbezogenen Daten.',
    },
    functional: {
      label: 'Funktional',
      description:
        'Diese Cookies ermöglichen zusätzliche Funktionen wie das Teilen in sozialen Netzwerken, Live-Chat-Widgets und das Speichern von Einstellungen, die Sie beim Surfen vornehmen.',
    },
    analytics: {
      label: 'Analyse',
      description:
        'Diese Cookies helfen zu verstehen, wie Besucher die Website nutzen – aufgerufene Seiten, Verweildauer und Zugriffsquellen –, damit das Erlebnis mit der Zeit verbessert werden kann.',
    },
    performance: {
      label: 'Leistung',
      description:
        'Diese Cookies erfassen wichtige Leistungskennzahlen der Website und helfen, langsame Seiten oder Fehler zu finden, die das Besuchererlebnis beeinträchtigen.',
    },
    advertisement: {
      label: 'Werbung',
      description:
        'Diese Cookies werden verwendet, um Besuchern anhand ihres bisherigen Surfverhaltens relevantere Werbung zu zeigen und die Wirksamkeit von Werbekampagnen zu messen.',
    },
  },
  es: {
    necessary: {
      label: 'Necesarias',
      description:
        'Estas cookies son esenciales para las funciones básicas del sitio, como el inicio de sesión seguro y recordar tus opciones de consentimiento. No recopilan ninguna información que te identifique personalmente.',
    },
    functional: {
      label: 'Funcionales',
      description:
        'Estas cookies permiten funciones adicionales, como compartir en redes sociales, los widgets de chat en directo y recordar las preferencias que estableces mientras navegas.',
    },
    analytics: {
      label: 'Analíticas',
      description:
        'Estas cookies ayudan a entender cómo usan el sitio los visitantes (páginas vistas, tiempo de permanencia y fuentes de tráfico) para poder mejorar la experiencia con el tiempo.',
    },
    performance: {
      label: 'Rendimiento',
      description:
        'Estas cookies registran los principales indicadores de rendimiento del sitio y ayudan a detectar páginas lentas o errores que afectan a la experiencia de los visitantes.',
    },
    advertisement: {
      label: 'Publicidad',
      description:
        'Estas cookies se utilizan para mostrar a los visitantes anuncios más relevantes según su actividad de navegación anterior y para medir la eficacia de las campañas publicitarias.',
    },
  },
  hi: {
    necessary: {
      label: 'आवश्यक',
      description:
        'ये कुकीज़ साइट की मुख्य कार्यक्षमता, जैसे सुरक्षित लॉगिन और आपकी सहमति के विकल्प याद रखने, के लिए ज़रूरी हैं। ये व्यक्तिगत रूप से पहचान योग्य कोई जानकारी एकत्र नहीं करतीं।',
    },
    functional: {
      label: 'कार्यात्मक',
      description:
        'ये कुकीज़ सोशल मीडिया पर शेयर करने, लाइव चैट विजेट और ब्राउज़ करते समय आपकी सेट की गई प्राथमिकताएँ याद रखने जैसी अतिरिक्त सुविधाएँ देती हैं।',
    },
    analytics: {
      label: 'विश्लेषण',
      description:
        'ये कुकीज़ यह समझने में मदद करती हैं कि विज़िटर साइट का उपयोग कैसे करते हैं — देखे गए पेज, बिताया गया समय और ट्रैफ़िक के स्रोत — ताकि समय के साथ अनुभव को बेहतर बनाया जा सके।',
    },
    performance: {
      label: 'प्रदर्शन',
      description:
        'ये कुकीज़ साइट के मुख्य प्रदर्शन मापदंडों पर नज़र रखती हैं और धीमे पेज या ऐसी त्रुटियाँ पहचानने में मदद करती हैं जो विज़िटर के अनुभव को प्रभावित करती हैं।',
    },
    advertisement: {
      label: 'विज्ञापन',
      description:
        'ये कुकीज़ विज़िटर को उनकी पिछली ब्राउज़िंग गतिविधि के आधार पर अधिक प्रासंगिक विज्ञापन दिखाने और विज्ञापन अभियानों की प्रभावशीलता मापने के लिए उपयोग की जाती हैं।',
    },
  },
};

module.exports = {
  LANGUAGES,
  LANGUAGE_CODES,
  LANGUAGE_NAMES,
  DEFAULT_LANGUAGES,
  STARTER_CONTENT,
  STARTER_CATEGORIES,
};
