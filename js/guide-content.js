// Smart Diet AI - user guide texts (uk and en). Rendered by js/guide.js.
// Inline markup: **bold**, {{i18nKey}} shows the live app label,
// [[sectionId]] or [[sectionId|text]] links to another section.

window.GUIDE_GROUPS = [
  { id: "start", uk: "Початок роботи", en: "Getting started" },
];

window.GUIDE_SECTIONS = [
  {
    id: "about",
    group: "start",
    icon: "🥑",
    keys: ["guideOpen"],
    uk: {
      title: "Про застосунок і цей посібник",
      summary: "Що вміє Smart Diet AI і як користуватися посібником.",
      blocks: [{ p: "Тест." }],
    },
    en: {
      title: "About the app and this guide",
      summary: "What Smart Diet AI does and how to use this guide.",
      blocks: [{ p: "Test." }],
    },
  },
];
