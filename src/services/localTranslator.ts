import type { TranslatorLang } from '../types';

export type ConcreteTranslatorLang = Exclude<TranslatorLang, 'auto'>;

export const MAX_TRANSLATE_CHARS = 5000;

export const SUPPORTED_TRANSLATOR_LANGS: ConcreteTranslatorLang[] = [
  'es',
  'en',
  'pt',
  'fr',
  'it',
  'de',
];

export const SPEECH_LOCALE_MAP: Record<ConcreteTranslatorLang, string> = {
  es: 'es-DO',
  en: 'en-US',
  pt: 'pt-BR',
  fr: 'fr-FR',
  it: 'it-IT',
  de: 'de-DE',
};

const LANG_HINTS: Record<ConcreteTranslatorLang, { chars: RegExp; words: string[] }> = {
  es: {
    chars: /[ñ¿¡áéíóú]/i,
    words: [
      'el', 'la', 'los', 'las', 'de', 'que', 'en', 'y', 'es', 'para', 'con', 'por',
      'una', 'un', 'tu', 'nuestro', 'hola', 'gracias', 'negocio', 'clientes', 'ventas',
      'esta', 'este', 'más', 'sin', 'sobre', 'quiero', 'podemos', 'buenos', 'días',
      'está', 'listo', 'vender', 'hoy', 'propuesta', 'comercial', 'reunión',
    ],
  },
  en: {
    chars: /\b(?:the|and|with|for|your|our|hello|thanks|ready|business)\b/i,
    words: [
      'the', 'and', 'for', 'with', 'your', 'our', 'is', 'are', 'to', 'of', 'in',
      'hello', 'hi', 'thanks', 'thank', 'business', 'clients', 'sales', 'campaign',
      'offer', 'today', 'growth', 'please', 'meeting', 'price', 'free', 'new', 'this',
      'ready', 'sell', 'proposal', 'week',
    ],
  },
  pt: {
    chars: /[ãõçêâô]/i,
    words: [
      'o', 'a', 'os', 'as', 'de', 'que', 'em', 'para', 'com', 'por', 'uma', 'um',
      'não', 'você', 'seu', 'sua', 'nosso', 'olá', 'obrigado', 'negócio', 'clientes',
      'vendas', 'mais', 'sem', 'está', 'pronto', 'vender', 'bom', 'dia', 'hoje', 'quero',
    ],
  },
  fr: {
    chars: /[œæçèêëîïôùûüà]/i,
    words: [
      'le', 'la', 'les', 'des', 'que', 'et', 'est', 'pour', 'avec', 'dans', 'une', 'un',
      'votre', 'notre', 'bonjour', 'merci', 'entreprise', 'clients', 'ventes', 'plus',
      'sans', 'sur', 'vous', 'nous', 'offre', 'prix', 'aujourd', 'nouveau', 'cette', 'prêt',
      'vendre',
    ],
  },
  it: {
    chars: /[ìòàèéù]/i,
    words: [
      'il', 'lo', 'la', 'gli', 'che', 'di', 'per', 'con', 'non', 'sono', 'siamo',
      'ciao', 'grazie', 'azienda', 'business', 'clienti', 'vendite', 'oggi', 'nostra',
      'nostro', 'nuovo', 'offerta', 'prezzo', 'riunione', 'pronto', 'vendere', 'tuo',
    ],
  },
  de: {
    chars: /[äöüß]/i,
    words: [
      'der', 'die', 'das', 'und', 'für', 'mit', 'nicht', 'ist', 'sind', 'hallo',
      'danke', 'geschäft', 'unternehmen', 'kunden', 'verkauf', 'angebot', 'heute',
      'neu', 'unser', 'unsere', 'ihre', 'dein', 'bitte', 'termin', 'preis', 'bereit',
    ],
  },
};

export function detectLanguage(text: string): ConcreteTranslatorLang {
  const clean = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .trim();
  if (!clean) return 'es';

  const tokens = clean.toLowerCase().match(/[\p{L}']+/gu) || [];
  let bestLang: ConcreteTranslatorLang = 'es';
  let bestScore = -1;

  for (const lang of SUPPORTED_TRANSLATOR_LANGS) {
    const hints = LANG_HINTS[lang];
    let score = 0;
    if (hints.chars.test(clean)) score += 2.5;
    const wordSet = new Set(hints.words);
    for (const tk of tokens) {
      if (wordSet.has(tk)) score += 1.2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestLang = lang;
    }
  }

  return bestLang;
}

type PhraseMap = Record<ConcreteTranslatorLang, string>;

// Rich business phrase table (matched longest-first before word fallback)
const PHRASE_TABLE: PhraseMap[] = [
  {
    es: 'tu negocio está listo para vender hoy',
    en: 'your business is ready to sell today',
    pt: 'seu negócio está pronto para vender hoje',
    fr: 'votre entreprise est prête à vendre aujourd’hui',
    it: 'il tuo business è pronto a vendere oggi',
    de: 'dein Geschäft ist heute bereit zu verkaufen',
  },
  {
    es: 'está listo para vender',
    en: 'is ready to sell',
    pt: 'está pronto para vender',
    fr: 'est prête à vendre',
    it: 'è pronto a vendere',
    de: 'ist bereit zu verkaufen',
  },
  {
    es: 'está lista para vender',
    en: 'is ready to sell',
    pt: 'está pronta para vender',
    fr: 'est prête à vendre',
    it: 'è pronta a vendere',
    de: 'ist bereit zu verkaufen',
  },
  {
    es: 'te comparto nuestra propuesta comercial',
    en: 'I am sharing our commercial proposal with you',
    pt: 'compartilho nossa proposta comercial com você',
    fr: 'je partage notre proposition commerciale avec vous',
    it: 'condivido con te la nostra proposta commerciale',
    de: 'ich teile unser Geschäftsangebot mit dir',
  },
  {
    es: 'incluye plan de marketing y resultados reales desde esta semana',
    en: 'it includes a marketing plan and real results starting this week',
    pt: 'inclui plano de marketing e resultados reais a partir desta semana',
    fr: 'elle inclut un plan marketing et des résultats concrets dès cette semaine',
    it: 'include un piano marketing e risultati reali già da questa settimana',
    de: 'es enthält einen Marketingplan und echte Ergebnisse ab dieser Woche',
  },
  {
    es: '¿agendamos una reunión rápida?',
    en: 'shall we schedule a quick meeting?',
    pt: 'agendamos uma reunião rápida?',
    fr: 'planifions-nous une réunion rapide ?',
    it: 'fissiamo una riunione veloce?',
    de: 'vereinbaren wir ein kurzes Treffen?',
  },
  {
    es: 'buenos días, muchas gracias por tu tiempo',
    en: 'good morning, thank you very much for your time',
    pt: 'bom dia, muito obrigado pelo seu tempo',
    fr: 'bonjour, merci beaucoup pour votre temps',
    it: 'buongiorno, grazie mille per il tuo tempo',
    de: 'guten Morgen, vielen Dank für deine Zeit',
  },
  {
    es: 'quedo atento a tu respuesta para enviar el seguimiento sin compromiso',
    en: 'I look forward to your reply to send the follow-up with no obligation',
    pt: 'fico atento à sua resposta para enviar o acompanhamento sem compromisso',
    fr: 'j’attends votre réponse pour envoyer le suivi sans engagement',
    it: 'resto in attesa della tua risposta per inviare il follow-up senza impegno',
    de: 'ich freue mich auf deine Antwort für ein unverbindliches Follow-up',
  },
  {
    es: '¡oferta especial esta semana!',
    en: 'special offer this week!',
    pt: 'oferta especial esta semana!',
    fr: 'offre spéciale cette semaine !',
    it: 'offerta speciale questa settimana!',
    de: 'Sonderangebot diese Woche!',
  },
  {
    es: 'ahorra tiempo y logra más ventas con inteligencia artificial',
    en: 'save time and achieve more sales with artificial intelligence',
    pt: 'economize tempo e conquiste mais vendas com inteligência artificial',
    fr: 'gagnez du temps et réalisez plus de ventes grâce à l’intelligence artificielle',
    it: 'risparmia tempo e ottieni più vendite con l’intelligenza artificiale',
    de: 'spare Zeit und erziele mehr Umsatz mit künstlicher Intelligenz',
  },
  {
    es: 'escríbenos hoy mismo',
    en: 'message us today',
    pt: 'escreva para nós hoje mesmo',
    fr: 'écrivez-nous dès aujourd’hui',
    it: 'scrivici oggi stesso',
    de: 'schreib uns noch heute',
  },
  {
    es: 'muchas gracias',
    en: 'thank you very much',
    pt: 'muito obrigado',
    fr: 'merci beaucoup',
    it: 'grazie mille',
    de: 'vielen Dank',
  },
  {
    es: 'buenos días',
    en: 'good morning',
    pt: 'bom dia',
    fr: 'bonjour',
    it: 'buongiorno',
    de: 'guten Morgen',
  },
  {
    es: 'buenas tardes',
    en: 'good afternoon',
    pt: 'boa tarde',
    fr: 'bon après-midi',
    it: 'buon pomeriggio',
    de: 'guten Tag',
  },
  {
    es: 'buenas noches',
    en: 'good evening',
    pt: 'boa noite',
    fr: 'bonsoir',
    it: 'buonasera',
    de: 'guten Abend',
  },
  {
    es: 'propuesta comercial',
    en: 'commercial proposal',
    pt: 'proposta comercial',
    fr: 'proposition commerciale',
    it: 'proposta commerciale',
    de: 'Geschäftsangebot',
  },
  {
    es: 'plan de marketing',
    en: 'marketing plan',
    pt: 'plano de marketing',
    fr: 'plan marketing',
    it: 'piano marketing',
    de: 'Marketingplan',
  },
  {
    es: 'inteligencia artificial',
    en: 'artificial intelligence',
    pt: 'inteligência artificial',
    fr: 'intelligence artificielle',
    it: 'intelligenza artificiale',
    de: 'künstliche Intelligenz',
  },
  {
    es: 'sin compromiso',
    en: 'with no obligation',
    pt: 'sem compromisso',
    fr: 'sans engagement',
    it: 'senza impegno',
    de: 'unverbindlich',
  },
  {
    es: 'prueba segura',
    en: 'safe test',
    pt: 'teste seguro',
    fr: 'test sécurisé',
    it: 'test sicuro',
    de: 'sicherer Test',
  },
  {
    es: 'texto plano',
    en: 'plain text',
    pt: 'texto simples',
    fr: 'texte brut',
    it: 'testo semplice',
    de: 'Klartext',
  },
  {
    es: 'sin gastar dinero',
    en: 'without spending money',
    pt: 'sem gastar dinheiro',
    fr: 'sans dépenser d’argent',
    it: 'senza spendere soldi',
    de: 'ohne Geld auszugeben',
  },
  {
    es: 'ganar más dinero',
    en: 'make more money',
    pt: 'ganhar mais dinheiro',
    fr: 'gagner plus d’argent',
    it: 'guadagnare più soldi',
    de: 'mehr Geld verdienen',
  },
  {
    es: 'esta semana',
    en: 'this week',
    pt: 'esta semana',
    fr: 'cette semaine',
    it: 'questa settimana',
    de: 'diese Woche',
  },
  {
    es: 'por favor',
    en: 'please',
    pt: 'por favor',
    fr: 's’il vous plaît',
    it: 'per favore',
    de: 'bitte',
  },
  {
    es: 'hasta pronto',
    en: 'see you soon',
    pt: 'até breve',
    fr: 'à bientôt',
    it: 'a presto',
    de: 'bis bald',
  },
  {
    es: 'más ventas',
    en: 'more sales',
    pt: 'mais vendas',
    fr: 'plus de ventes',
    it: 'più vendite',
    de: 'mehr Umsatz',
  },
  {
    es: 'nuestro equipo',
    en: 'our team',
    pt: 'nossa equipe',
    fr: 'notre équipe',
    it: 'il nostro team',
    de: 'unser Team',
  },
  {
    es: 'listo para',
    en: 'ready to',
    pt: 'pronto para',
    fr: 'prêt à',
    it: 'pronto a',
    de: 'bereit für',
  },
  {
    es: 'gracias por',
    en: 'thank you for',
    pt: 'obrigado por',
    fr: 'merci pour',
    it: 'grazie per',
    de: 'danke für',
  },
  {
    es: 'por tu tiempo',
    en: 'for your time',
    pt: 'pelo seu tempo',
    fr: 'pour votre temps',
    it: 'per il tuo tempo',
    de: 'für deine Zeit',
  },
  {
    es: 'por su tiempo',
    en: 'for your time',
    pt: 'pelo seu tempo',
    fr: 'pour votre temps',
    it: 'per il suo tempo',
    de: 'für Ihre Zeit',
  },
];

// Comprehensive business vocabulary across all 6 languages
const WORD_TABLE: PhraseMap[] = [
  { es: 'hola', en: 'hello', pt: 'olá', fr: 'bonjour', it: 'ciao', de: 'hallo' },
  { es: 'gracias', en: 'thanks', pt: 'obrigado', fr: 'merci', it: 'grazie', de: 'danke' },
  { es: 'negocio', en: 'business', pt: 'negócio', fr: 'entreprise', it: 'business', de: 'Geschäft' },
  { es: 'negocios', en: 'businesses', pt: 'negócios', fr: 'entreprises', it: 'attività', de: 'Unternehmen' },
  { es: 'empresa', en: 'company', pt: 'empresa', fr: 'entreprise', it: 'azienda', de: 'Unternehmen' },
  { es: 'tu', en: 'your', pt: 'seu', fr: 'votre', it: 'tuo', de: 'dein' },
  { es: 'tus', en: 'your', pt: 'seus', fr: 'vos', it: 'tuoi', de: 'deine' },
  { es: 'mi', en: 'my', pt: 'meu', fr: 'mon', it: 'mio', de: 'mein' },
  { es: 'mis', en: 'my', pt: 'meus', fr: 'mes', it: 'miei', de: 'meine' },
  { es: 'nuestro', en: 'our', pt: 'nosso', fr: 'notre', it: 'nostro', de: 'unser' },
  { es: 'nuestra', en: 'our', pt: 'nossa', fr: 'notre', it: 'nostra', de: 'unsere' },
  { es: 'está', en: 'is', pt: 'está', fr: 'est', it: 'è', de: 'ist' },
  { es: 'es', en: 'is', pt: 'é', fr: 'est', it: 'è', de: 'ist' },
  { es: 'son', en: 'are', pt: 'são', fr: 'sont', it: 'sono', de: 'sind' },
  { es: 'están', en: 'are', pt: 'estão', fr: 'sont', it: 'sono', de: 'sind' },
  { es: 'listo', en: 'ready', pt: 'pronto', fr: 'prêt', it: 'pronto', de: 'bereit' },
  { es: 'lista', en: 'ready', pt: 'pronta', fr: 'prête', it: 'pronta', de: 'bereit' },
  { es: 'vender', en: 'sell', pt: 'vender', fr: 'vendre', it: 'vendere', de: 'verkaufen' },
  { es: 'comprar', en: 'buy', pt: 'comprar', fr: 'acheter', it: 'comprare', de: 'kaufen' },
  { es: 'venta', en: 'sale', pt: 'venda', fr: 'vente', it: 'vendita', de: 'Verkauf' },
  { es: 'ventas', en: 'sales', pt: 'vendas', fr: 'ventes', it: 'vendite', de: 'Verkäufe' },
  { es: 'cliente', en: 'client', pt: 'cliente', fr: 'client', it: 'cliente', de: 'Kunde' },
  { es: 'clientes', en: 'clients', pt: 'clientes', fr: 'clients', it: 'clienti', de: 'Kunden' },
  { es: 'producto', en: 'product', pt: 'produto', fr: 'produit', it: 'prodotto', de: 'Produkt' },
  { es: 'productos', en: 'products', pt: 'produtos', fr: 'produits', it: 'prodotti', de: 'Produkte' },
  { es: 'servicio', en: 'service', pt: 'serviço', fr: 'service', it: 'servizio', de: 'Service' },
  { es: 'servicios', en: 'services', pt: 'serviços', fr: 'services', it: 'servizi', de: 'Services' },
  { es: 'precio', en: 'price', pt: 'preço', fr: 'prix', it: 'prezzo', de: 'Preis' },
  { es: 'precios', en: 'prices', pt: 'preços', fr: 'prix', it: 'prezzi', de: 'Preise' },
  { es: 'oferta', en: 'offer', pt: 'oferta', fr: 'offre', it: 'offerta', de: 'Angebot' },
  { es: 'campaña', en: 'campaign', pt: 'campanha', fr: 'campagne', it: 'campagna', de: 'Kampagne' },
  { es: 'propuesta', en: 'proposal', pt: 'proposta', fr: 'proposition', it: 'proposta', de: 'Vorschlag' },
  { es: 'comercial', en: 'commercial', pt: 'comercial', fr: 'commercial', it: 'commerciale', de: 'kommerziell' },
  { es: 'dinero', en: 'money', pt: 'dinheiro', fr: 'argent', it: 'denaro', de: 'Geld' },
  { es: 'ingresos', en: 'revenue', pt: 'receita', fr: 'revenus', it: 'ricavi', de: 'Umsatz' },
  { es: 'ganancia', en: 'profit', pt: 'lucro', fr: 'bénéfice', it: 'profitto', de: 'Gewinn' },
  { es: 'margen', en: 'margin', pt: 'margem', fr: 'marge', it: 'margine', de: 'Marge' },
  { es: 'costo', en: 'cost', pt: 'custo', fr: 'coût', it: 'costo', de: 'Kosten' },
  { es: 'presupuesto', en: 'budget', pt: 'orçamento', fr: 'budget', it: 'budget', de: 'Budget' },
  { es: 'hoy', en: 'today', pt: 'hoje', fr: 'aujourd’hui', it: 'oggi', de: 'heute' },
  { es: 'mañana', en: 'tomorrow', pt: 'amanhã', fr: 'demain', it: 'domani', de: 'morgen' },
  { es: 'semana', en: 'week', pt: 'semana', fr: 'semaine', it: 'settimana', de: 'Woche' },
  { es: 'mes', en: 'month', pt: 'mês', fr: 'mois', it: 'mese', de: 'Monat' },
  { es: 'año', en: 'year', pt: 'ano', fr: 'an', it: 'anno', de: 'Jahr' },
  { es: 'tiempo', en: 'time', pt: 'tempo', fr: 'temps', it: 'tempo', de: 'Zeit' },
  { es: 'nuevo', en: 'new', pt: 'novo', fr: 'nouveau', it: 'nuovo', de: 'neu' },
  { es: 'nueva', en: 'new', pt: 'nova', fr: 'nouvelle', it: 'nuova', de: 'neue' },
  { es: 'mejor', en: 'better', pt: 'melhor', fr: 'meilleur', it: 'migliore', de: 'besser' },
  { es: 'rápido', en: 'fast', pt: 'rápido', fr: 'rapide', it: 'veloce', de: 'schnell' },
  { es: 'fácil', en: 'easy', pt: 'fácil', fr: 'facile', it: 'facile', de: 'einfach' },
  { es: 'seguro', en: 'safe', pt: 'seguro', fr: 'sécurisé', it: 'sicuro', de: 'sicher' },
  { es: 'segura', en: 'safe', pt: 'segura', fr: 'sûre', it: 'sicura', de: 'sicher' },
  { es: 'gratis', en: 'free', pt: 'grátis', fr: 'gratuit', it: 'gratis', de: 'kostenlos' },
  { es: 'gratuito', en: 'free', pt: 'gratuito', fr: 'gratuit', it: 'gratuito', de: 'kostenlos' },
  { es: 'equipo', en: 'team', pt: 'equipe', fr: 'équipe', it: 'team', de: 'Team' },
  { es: 'ayuda', en: 'help', pt: 'ajuda', fr: 'aide', it: 'aiuto', de: 'Hilfe' },
  { es: 'plan', en: 'plan', pt: 'plano', fr: 'plan', it: 'piano', de: 'Plan' },
  { es: 'meta', en: 'goal', pt: 'meta', fr: 'objectif', it: 'obiettivo', de: 'Ziel' },
  { es: 'metas', en: 'goals', pt: 'metas', fr: 'objectifs', it: 'obiettivi', de: 'Ziele' },
  { es: 'crecimiento', en: 'growth', pt: 'crescimento', fr: 'croissance', it: 'crescita', de: 'Wachstum' },
  { es: 'estrategia', en: 'strategy', pt: 'estratégia', fr: 'stratégie', it: 'strategia', de: 'Strategie' },
  { es: 'contenido', en: 'content', pt: 'conteúdo', fr: 'contenu', it: 'contenuto', de: 'Inhalt' },
  { es: 'datos', en: 'data', pt: 'dados', fr: 'données', it: 'dati', de: 'Daten' },
  { es: 'aprobación', en: 'approval', pt: 'aprovação', fr: 'approbation', it: 'approvazione', de: 'Genehmigung' },
  { es: 'para', en: 'to', pt: 'para', fr: 'pour', it: 'per', de: 'für' },
  { es: 'con', en: 'with', pt: 'com', fr: 'avec', it: 'con', de: 'mit' },
  { es: 'sin', en: 'without', pt: 'sem', fr: 'sans', it: 'senza', de: 'ohne' },
  { es: 'por', en: 'for', pt: 'por', fr: 'pour', it: 'per', de: 'für' },
  { es: 'y', en: 'and', pt: 'e', fr: 'et', it: 'e', de: 'und' },
  { es: 'o', en: 'or', pt: 'ou', fr: 'ou', it: 'o', de: 'oder' },
  { es: 'en', en: 'in', pt: 'em', fr: 'dans', it: 'in', de: 'in' },
  { es: 'de', en: 'of', pt: 'de', fr: 'de', it: 'di', de: 'von' },
  { es: 'el', en: 'the', pt: 'o', fr: 'le', it: 'il', de: 'der' },
  { es: 'la', en: 'the', pt: 'a', fr: 'la', it: 'la', de: 'die' },
  { es: 'los', en: 'the', pt: 'os', fr: 'les', it: 'i', de: 'die' },
  { es: 'las', en: 'the', pt: 'as', fr: 'les', it: 'le', de: 'die' },
  { es: 'un', en: 'a', pt: 'um', fr: 'un', it: 'un', de: 'ein' },
  { es: 'una', en: 'a', pt: 'uma', fr: 'une', it: 'una', de: 'eine' },
  { es: 'más', en: 'more', pt: 'mais', fr: 'plus', it: 'più', de: 'mehr' },
  { es: 'sí', en: 'yes', pt: 'sim', fr: 'oui', it: 'sì', de: 'ja' },
  { es: 'no', en: 'no', pt: 'não', fr: 'non', it: 'no', de: 'nein' },
  { es: 'muy', en: 'very', pt: 'muito', fr: 'très', it: 'molto', de: 'sehr' },
  { es: 'bueno', en: 'good', pt: 'bom', fr: 'bon', it: 'buono', de: 'gut' },
  { es: 'excelente', en: 'excellent', pt: 'excelente', fr: 'excellent', it: 'eccellente', de: 'ausgezeichnet' },
  { es: 'mundo', en: 'world', pt: 'mundo', fr: 'monde', it: 'mondo', de: 'Welt' },
  { es: 'ahora', en: 'now', pt: 'agora', fr: 'maintenant', it: 'ora', de: 'jetzt' },
  { es: 'siempre', en: 'always', pt: 'sempre', fr: 'toujours', it: 'sempre', de: 'immer' },
  { es: 'bienvenido', en: 'welcome', pt: 'bem-vindo', fr: 'bienvenue', it: 'benvenuto', de: 'willkommen' },
  { es: 'descubre', en: 'discover', pt: 'descubra', fr: 'découvrez', it: 'scopri', de: 'entdecke' },
  { es: 'aumenta', en: 'boost', pt: 'aumente', fr: 'augmentez', it: 'aumenta', de: 'steigere' },
  { es: 'mejora', en: 'improve', pt: 'melhore', fr: 'améliorez', it: 'migliora', de: 'verbessere' },
  { es: 'automatiza', en: 'automate', pt: 'automatize', fr: 'automatisez', it: 'automatizza', de: 'automatisiere' },
  { es: 'solicita', en: 'request', pt: 'solicite', fr: 'demandez', it: 'richiedi', de: 'fordere an' },
  { es: 'prueba', en: 'test', pt: 'teste', fr: 'test', it: 'prova', de: 'Test' },
  { es: 'línea', en: 'line', pt: 'linha', fr: 'ligne', it: 'linea', de: 'Zeile' },
  { es: 'código', en: 'code', pt: 'código', fr: 'code', it: 'codice', de: 'Code' },
  { es: 'texto', en: 'text', pt: 'texto', fr: 'texte', it: 'testo', de: 'Text' },
  { es: 'resultado', en: 'result', pt: 'resultado', fr: 'résultat', it: 'risultato', de: 'Ergebnis' },
  { es: 'resultados', en: 'results', pt: 'resultados', fr: 'résultats', it: 'risultati', de: 'Ergebnisse' },
  { es: 'mensaje', en: 'message', pt: 'mensagem', fr: 'message', it: 'messaggio', de: 'Nachricht' },
  { es: 'reunión', en: 'meeting', pt: 'reunião', fr: 'réunion', it: 'riunione', de: 'Treffen' },
  { es: 'respuesta', en: 'reply', pt: 'resposta', fr: 'réponse', it: 'risposta', de: 'Antwort' },
  { es: 'seguimiento', en: 'follow-up', pt: 'acompanhamento', fr: 'suivi', it: 'follow-up', de: 'Follow-up' },
  { es: 'contactar', en: 'contact', pt: 'contatar', fr: 'contacter', it: 'contattare', de: 'kontaktieren' },
  { es: 'enviar', en: 'send', pt: 'enviar', fr: 'envoyer', it: 'inviare', de: 'senden' },
  { es: 'recibir', en: 'receive', pt: 'receber', fr: 'recevoir', it: 'ricevere', de: 'erhalten' },
  { es: 'ahorrar', en: 'save', pt: 'economizar', fr: 'économiser', it: 'risparmiare', de: 'sparen' },
  { es: 'ganar', en: 'earn', pt: 'ganhar', fr: 'gagner', it: 'guadagnare', de: 'verdienen' },
  { es: 'crecer', en: 'grow', pt: 'crescer', fr: 'grandir', it: 'crescere', de: 'wachsen' },
  { es: 'reales', en: 'real', pt: 'reais', fr: 'réels', it: 'reali', de: 'echt' },
  { es: 'especial', en: 'special', pt: 'especial', fr: 'spéciale', it: 'speciale', de: 'speziell' },
  { es: 'incluye', en: 'includes', pt: 'inclui', fr: 'inclut', it: 'include', de: 'enthält' },
  { es: 'comparto', en: 'share', pt: 'compartilho', fr: 'partage', it: 'condivido', de: 'teile' },
  { es: 'oportunidad', en: 'opportunity', pt: 'oportunidade', fr: 'opportunité', it: 'opportunità', de: 'Chance' },
  { es: 'oportunidades', en: 'opportunities', pt: 'oportunidades', fr: 'opportunités', it: 'opportunità', de: 'Chancen' },
  { es: 'proyecto', en: 'project', pt: 'projeto', fr: 'projet', it: 'progetto', de: 'Projekt' },
  { es: 'factura', en: 'invoice', pt: 'fatura', fr: 'facture', it: 'fattura', de: 'Rechnung' },
  { es: 'pago', en: 'payment', pt: 'pagamento', fr: 'paiement', it: 'pagamento', de: 'Zahlung' },
  { es: 'éxito', en: 'success', pt: 'sucesso', fr: 'succès', it: 'successo', de: 'Erfolg' },
  { es: 'futuro', en: 'future', pt: 'futuro', fr: 'futur', it: 'futuro', de: 'Zukunft' },
  { es: 'potencial', en: 'potential', pt: 'potencial', fr: 'potentiel', it: 'potenziale', de: 'Potenzial' },
  { es: 'calidad', en: 'quality', pt: 'qualidade', fr: 'qualité', it: 'qualità', de: 'Qualität' },
  { es: 'valor', en: 'value', pt: 'valor', fr: 'valeur', it: 'valore', de: 'Wert' },
  { es: 'rápida', en: 'quick', pt: 'rápida', fr: 'rapide', it: 'veloce', de: 'schnell' },
  { es: 'mismo', en: 'same', pt: 'mesmo', fr: 'même', it: 'stesso', de: 'selbe' },
  { es: 'este', en: 'this', pt: 'este', fr: 'ce', it: 'questo', de: 'dieser' },
  { es: 'esta', en: 'this', pt: 'esta', fr: 'cette', it: 'questa', de: 'diese' },
  { es: 'conseguir', en: 'get', pt: 'conseguir', fr: 'obtenir', it: 'ottenere', de: 'erreichen' },
  { es: 'lograr', en: 'achieve', pt: 'alcançar', fr: 'atteindre', it: 'raggiungere', de: 'erreichen' },
  { es: 'desde', en: 'from', pt: 'desde', fr: 'dès', it: 'da', de: 'ab' },
  { es: 'antes', en: 'before', pt: 'antes', fr: 'avant', it: 'prima', de: 'vor' },
  { es: 'después', en: 'after', pt: 'depois', fr: 'après', it: 'dopo', de: 'nach' },
];

function applyCase(source: string, replacement: string): string {
  if (!source) return replacement;
  if (source === source.toUpperCase() && source.length > 1) {
    return replacement.toUpperCase();
  }
  const first = source[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Masks HTML tags, scripts, URLs & handles verbatim as inert plain text, then translates phrases and words cleanly.
function translateSegment(
  segment: string,
  from: ConcreteTranslatorLang,
  to: ConcreteTranslatorLang
): string {
  if (!segment.trim() || from === to) return segment;

  const placeholders: string[] = [];
  const protect = (match: string) => {
    const token = `__NX_PH_${placeholders.length}__`;
    placeholders.push(match);
    return token;
  };

  let working = segment
    .replace(/<script[\s\S]*?<\/script>/gi, protect)
    .replace(/<[^>]*>/g, protect)
    .replace(/https?:\/\/[^\s]+/gi, protect);

  // 1) Multi-word phrases longest-first, storing matched output as protected tokens
  // so subsequent word substitution never corrupts already-translated phrases!
  const phrases = PHRASE_TABLE.slice().sort((a, b) => b[from].length - a[from].length);
  for (const entry of phrases) {
    const srcPhrase = entry[from];
    const dstPhrase = entry[to];
    if (!srcPhrase || srcPhrase.toLowerCase() === dstPhrase.toLowerCase()) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(srcPhrase)}(?![\\p{L}\\p{N}])`, 'giu');
    working = working.replace(re, (m) => protect(applyCase(m, dstPhrase)));
  }

  // 2) Single words via lookup map (never overwrites placeholders!)
  const wordMap = new Map<string, string>();
  for (const entry of WORD_TABLE) {
    const key = entry[from].toLowerCase();
    if (!wordMap.has(key)) {
      wordMap.set(key, entry[to]);
    }
  }

  working = working.replace(/[\p{L}']+/gu, (word) => {
    if (word.startsWith('__NX_PH_')) return word;
    const mapped = wordMap.get(word.toLowerCase());
    return mapped ? applyCase(word, mapped) : word;
  });

  // 3) Clean up Spanish inverted punctuation when translating out of Spanish
  if (from === 'es' && to !== 'es') {
    working = working.replace(/[¿¡]/g, '');
  }

  // 4) Restore protected inert tokens (HTML/scripts/URLs/translated phrases) verbatim
  return working.replace(/__NX_PH_(\d+)__/g, (_, idx) => placeholders[Number(idx)] ?? '');
}

export function translateLocally(
  text: string,
  sourceLang: TranslatorLang,
  targetLang: ConcreteTranslatorLang
): { translatedText: string; detectedLang: ConcreteTranslatorLang } {
  const detectedLang: ConcreteTranslatorLang =
    sourceLang === 'auto' ? detectLanguage(text) : sourceLang;

  if (!text) {
    return { translatedText: '', detectedLang };
  }

  const lines = text.split('\n');
  const translatedLines = lines.map((line) =>
    translateSegment(line, detectedLang, targetLang)
  );

  return {
    translatedText: translatedLines.join('\n'),
    detectedLang,
  };
}
