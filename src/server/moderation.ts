export type ModerationAction = 'allow' | 'mask' | 'block';

export type ModerationCategory =
  | 'clean'
  | 'csam_or_explicit'
  | 'profanity_or_slur'
  | 'phishing_or_link'
  | 'contact_or_social';

export interface ModerationResult {
  action: ModerationAction;
  category: ModerationCategory;
  sanitizedText: string;
  severity: 0 | 1 | 2 | 3; // 0=clean, 1=mild/masked, 2=blocked/strike, 3=critical/immediate ban
  reason?: string;
}

// Critical zero-tolerance keywords (CSAM / severe sexual exploitation / extreme harm)
const CRITICAL_PATTERNS: RegExp[] = [
  /\b(cp|csam|child\s*porn|kiddie\s*porn|loli|shota|preteen\s*sex|underage\s*nude|minor\s*nude|jailbait)\b/i,
  /\b(send\s*nudes?\s*(?:kid|teen|minor)|rape\s*video|non[-\s]?consensual\s*nude)\b/i,
];

// Profanity & hate-speech slurs (masked before broadcast; severe hate slurs add strike)
const SEVERE_SLUR_PATTERNS: RegExp[] = [
  /\b(nigger|nigga|faggot|tranny|kike|chink|spic|wetback|paki|bhenchod|madarchod|randi|chutiya)\b/gi,
];

const MILD_PROFANITY_PATTERNS: RegExp[] = [
  /\b(fuck(?:ing|ed|er|s)?|shit(?:ty|ting|s)?|bitch(?:es|ing)?|asshole|bastard|cunt|dickhead|whore|slut|motherfucker)\b/gi,
];

// URLs, phishing links, IP-based links, shortened links, obfuscated domains
const LINK_PATTERNS: RegExp[] = [
  /https?:\/\/[^\s]+/i,
  /\bwww\.[a-z0-9-]+(?:\.[a-z]{2,})+(?:\/[^\s]*)?/i,
  /\b(?:bit\.ly|tinyurl\.com|t\.me|wa\.me|discord\.gg|onlyfans\.com|linktr\.ee|shorturl\.at|cutt\.ly|goo\.gl|rb\.gy)\/[^\s]*/i,
  /\b[a-z0-9-]+\s*(?:\.|\[dot\]|\(dot\))\s*(?:com|in|net|org|xyz|top|click|ru|tk|ml|ga|cf|io|co|gg|me)\b/i,
];

// Phone numbers (India 10-digit mobile 6-9xxxxxxxxx, +91, international) and unsolicited socials
const PHONE_PATTERN =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/;
const INDIAN_MOBILE_PATTERN = /(?:\+?91[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}\b/;
const SOCIAL_SOLICITATION_PATTERNS: RegExp[] = [
  /\b(?:snap(?:chat)?|insta(?:gram)?|ig|tele(?:gram)?|tg|whatsapp|wapp|kik|wickr|discord)\s*[:@\-=]?\s*[a-z0-9._]{3,30}\b/i,
  /(?:^|\s)@[a-z0-9._]{3,30}\b/i,
];

function maskMatch(match: string): string {
  if (match.length <= 2) return '**';
  return `${match[0]}${'*'.repeat(match.length - 2)}${match[match.length - 1]}`;
}

export function moderateMessage(rawText: string): ModerationResult {
  const trimmed = rawText.trim().slice(0, 2000);
  if (!trimmed) {
    return { action: 'allow', category: 'clean', sanitizedText: '', severity: 0 };
  }

  // Normalize zero-width characters & excessive diacritics used to evade filters
  const normalized = trimmed.replace(/[\u200B-\u200D\uFEFF]/g, '');

  // 1. Critical zero-tolerance check (CSAM / severe exploitation)
  for (const pattern of CRITICAL_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        action: 'block',
        category: 'csam_or_explicit',
        sanitizedText: '',
        severity: 3,
        reason:
          'Message blocked: zero-tolerance safety violation (explicit/minor safety policy). Your session has been flagged.',
      };
    }
  }

  // 2. Links / Phishing protection
  for (const pattern of LINK_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        action: 'block',
        category: 'phishing_or_link',
        sanitizedText: '',
        severity: 2,
        reason:
          'Links and external URLs are blocked to protect users from phishing and spam.',
      };
    }
  }

  // 3. Unsolicited phone numbers & social handles
  const digitCount = (normalized.match(/\d/g) || []).length;
  if (
    INDIAN_MOBILE_PATTERN.test(normalized) ||
    (digitCount >= 10 && PHONE_PATTERN.test(normalized))
  ) {
    return {
      action: 'block',
      category: 'contact_or_social',
      sanitizedText: '',
      severity: 2,
      reason:
        'Sharing phone numbers is blocked for user privacy and anti-harassment safety.',
    };
  }

  for (const pattern of SOCIAL_SOLICITATION_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        action: 'block',
        category: 'contact_or_social',
        sanitizedText: '',
        severity: 1,
        reason:
          'Sharing external social handles (Instagram, Snapchat, Telegram, WhatsApp, @handles) is blocked to prevent spam and off-platform abuse.',
      };
    }
  }

  // 4. Severe slurs -> hard block + strike
  for (const pattern of SEVERE_SLUR_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(normalized)) {
      return {
        action: 'block',
        category: 'profanity_or_slur',
        sanitizedText: '',
        severity: 2,
        reason: 'Message blocked due to abusive language or hate speech.',
      };
    }
  }

  // 5. Mild profanity -> mask in-place before broadcast
  let sanitized = normalized;
  let masked = false;
  for (const pattern of MILD_PROFANITY_PATTERNS) {
    pattern.lastIndex = 0;
    sanitized = sanitized.replace(pattern, (m) => {
      masked = true;
      return maskMatch(m);
    });
  }

  if (masked) {
    return {
      action: 'mask',
      category: 'profanity_or_slur',
      sanitizedText: sanitized,
      severity: 1,
      reason: 'Profanity was automatically masked.',
    };
  }

  return {
    action: 'allow',
    category: 'clean',
    sanitizedText: normalized,
    severity: 0,
  };
}
