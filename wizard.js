/**
 * États et logique d'installation pour ResaCoach.
 * Module pur, testable sans DOM, sans navigateur.
 */

export const INSTALL_STEP_KEY = 'resa:install-step'

// Copies courtes, public adulte.
const STEP1_TITLE = 'Étape 1 · Télécharger'
const STEP1_SUBTITLE = 'Téléchargez le fichier APK, puis installez-le (Android vous demandera d\'autoriser cette source).'
const STEP1_ACTION = '1 · Télécharger l\'application (APK)'
const STEP1_HINT = 'Le code de votre coach est copié au clic : il servira à l\'ouverture de l\'application.'

const STEP2_TITLE = 'Étape 2 · Installer'
const STEP2_SUBTITLE = 'Le fichier est téléchargé mais pas encore installé. Ouvrez-le depuis vos téléchargements ou vos notifications pour lancer l\'installation.'
const STEP2_ACTION = '2 · J\'ai installé l\'application — l\'ouvrir'
const STEP2_HINT = 'Fichier introuvable ? Re-téléchargez-le, puis acceptez l\'ouverture du fichier à la fin du téléchargement.'

const STEP3_TITLE = 'Étape 3 · Rejoindre votre coach'
const STEP3_SUBTITLE = 'L\'application est installée. Ouvrez-la : elle vous proposera de confirmer l\'association à votre coach.'
const STEP3_ACTION = '3 · Ouvrir l\'application'
const STEP3_BADGE = '✓ Application installée'
const STEP2_BADGE = '✓ Fichier téléchargé'

const IOS_TITLE = 'Indisponible sur iPhone'
const IOS_SUBTITLE = 'ResaCoach est une application Android. Sur iPhone, elle ne peut pas être installée pour le moment.'

const INCOMPLETE_TITLE = 'Lien incomplet'
const INCOMPLETE_SUBTITLE = 'Ce lien est incomplet. Demandez à votre coach de vous renvoyer son lien d\'inscription.'

export function readRememberedStep(storage) {
  try {
    const val = storage.getItem(INSTALL_STEP_KEY)
    return val ? parseInt(val, 10) : 1
  } catch {
    return 1
  }
}

export function rememberStep(storage, step) {
  try {
    storage.setItem(INSTALL_STEP_KEY, String(step))
  } catch {}
}

/**
 * Convertit le payload d'inscription (JSON « ?d= » ou code compact rc1)
 * en code compact rc1.<p>.<e>.<nom_b64url> — le format copié dans le
 * presse-papiers au téléchargement, lu par l'application au premier lancement.
 */
export function toCompactCode(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return null
  if (text.startsWith('rc1.')) return text
  try {
    const payload = JSON.parse(text)
    if (!payload?.p || !payload?.e) return null
    let b64Name = ''
    if (payload.n) {
      b64Name = btoa(unescape(encodeURIComponent(String(payload.n))))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    return `rc1.${payload.p}.${payload.e}.${b64Name}`
  } catch {
    return null
  }
}

/** 'android' | 'ios' | 'unknown' — détection par user agent, pure et testable. */
export function detectMobileOS(navigatorRef) {
  const ua = String(navigatorRef?.userAgent || '')
  if (/iPhone|iPad|iOS/i.test(ua) && !/Android/i.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'unknown'
}

export function resolveInstallView({ hasPayload, rememberedStep = 1, appInstalled = false, mobileOS = 'unknown', apkUrl = '', payload = '' }) {
  const compact = hasPayload ? toCompactCode(payload) : null

  if (!hasPayload) {
    return { kind: 'incomplete', title: INCOMPLETE_TITLE, subtitle: INCOMPLETE_SUBTITLE }
  }

  // Sur iPhone : pas d'installation possible, message clair, aucun bouton de téléchargement.
  if (mobileOS === 'ios') {
    return {
      kind: 'ios',
      title: IOS_TITLE,
      subtitle: IOS_SUBTITLE,
    }
  }

  // ÉTAT 3 : app détectée sur le téléphone par le système → le deep link fonctionne.
  if (appInstalled) {
    return {
      kind: 'step',
      step: 3,
      title: STEP3_TITLE,
      subtitle: STEP3_SUBTITLE,
      actionLabel: STEP3_ACTION,
      actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
      actionKind: 'open',
      secondaryLabel: 'Télécharger à nouveau (APK)',
      secondaryHref: apkUrl,
      secondaryKind: 'download',
      badge: STEP3_BADGE,
      hint: null,
      compactCode: compact
    }
  }

  // ÉTAT 2 : téléchargement déjà cliqué → l'enjeu est l'INSTALLATION.
  if (rememberedStep >= 2) {
    return {
      kind: 'step',
      step: 2,
      title: STEP2_TITLE,
      subtitle: STEP2_SUBTITLE,
      actionLabel: STEP2_ACTION,
      actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
      actionKind: 'open',
      secondaryLabel: 'Re-télécharger l\'APK',
      secondaryHref: apkUrl,
      secondaryKind: 'download',
      badge: STEP2_BADGE,
      hint: STEP2_HINT,
      compactCode: compact
    }
  }

  // ÉTAT 1 : premier passage → télécharger (action principale).
  return {
    kind: 'step',
    step: 1,
    title: STEP1_TITLE,
    subtitle: STEP1_SUBTITLE,
    actionLabel: STEP1_ACTION,
    actionHref: apkUrl,
    actionKind: 'download',
    secondaryLabel: 'J\'ai déjà l\'application',
    secondaryHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
    secondaryKind: 'open',
    badge: null,
    hint: STEP1_HINT,
    compactCode: compact
  }
}

export async function detectInstalledApp(navigatorRef, timeoutMs = 1500) {
  if (typeof navigatorRef?.getInstalledRelatedApps !== 'function') {
    return false
  }
  try {
    const result = await Promise.race([
      navigatorRef.getInstalledRelatedApps(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ])
    if (Array.isArray(result)) {
      return result.some(app => app.id === 'fr.resacoach.mobile')
    }
    return false
  } catch {
    return false
  }
}
