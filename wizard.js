/**
 * États et logique d'installation pour ResaCoach.
 * Module pur, testable sans DOM, sans navigateur.
 * Version statique (pas de side effects hors storage).
 */

export const INSTALL_STEP_KEY = 'resa:install-step'

const STEP1_TITLE = 'Étape 1 sur 2 · Installez l\'application'
const STEP1_SUBTITLE = 'Téléchargez le fichier ci-dessous, puis acceptez l\'installation si Android vous le demande.'
const STEP1_HINT = 'Au téléchargement, le code d\'inscription de votre coach est copié sur votre téléphone. À l\'ouverture de l\'application, confirmez simplement « Rejoindre le coach ».'
const STEP1_PROGRESS = 'Étape 1 sur 2'
const STEP2_TITLE = 'Étape 2 sur 2 · Ouvrez l\'application'
const STEP2_SUBTITLE = 'L\'application détecte le code de votre coach : confirmez « Rejoindre le coach » à l\'ouverture.'
const STEP2_DOWNLOADED_TITLE_DETECTED = 'Bon retour ! Ouvrez l\'application'
const STEP2_DOWNLOADED_BADGE = '✓ Application téléchargée'
const STEP2_DOWNLOADED_HINT = 'Rien ne se passe ? Attendez la fin de l\'installation, puis touchez à nouveau le bouton. Vous pouvez aussi ouvrir ResaCoach depuis votre écran d\'accueil.'
const STEP2_REMEMBERED_SUBTITLE = 'Elle s\'ouvre avec les informations de votre coach déjà remplies. Il ne vous reste qu\'à confirmer « Rejoindre le coach ».'
const INCOMPLETE_TITLE = 'Lien incomplet'
const INCOMPLETE_SUBTITLE = 'Ce lien est incomplet. Scannez à nouveau le QR fourni par votre coach, ou demandez-lui le lien d\'inscription.'

export function readRememberedStep(storage) {
  try {
    const val = storage.getItem(INSTALL_STEP_KEY)
    return val === '2' ? 2 : 1
  } catch {
    return 1
  }
}

export function rememberDownload(storage) {
  try {
    storage.setItem(INSTALL_STEP_KEY, '2')
  } catch {
    // silently ignore storage errors
  }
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
  let payload
  try {
    payload = JSON.parse(text)
  } catch {
    return null
  }
  if (!payload || !payload.p || !payload.e) return null
  let b64Name = ''
  if (payload.n) {
    try {
      b64Name = btoa(unescape(encodeURIComponent(String(payload.n))))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    } catch {
      b64Name = ''
    }
  }
  return `rc1.${payload.p}.${payload.e}.${b64Name}`
}

export function resolveInstallView({ hasPayload, rememberedStep = 1, appInstalled = false, apkUrl = '', payload = '' }) {
  const compact = hasPayload ? toCompactCode(payload) : null

  if (!hasPayload) {
    return {
      kind: 'incomplete',
      step: 0,
      title: INCOMPLETE_TITLE,
      subtitle: INCOMPLETE_SUBTITLE,
      actionLabel: null,
      actionHref: null,
      actionKind: null,
      secondaryLabel: null,
      secondaryHref: null,
      secondaryKind: null,
      hint: null,
      progressLabel: null,
      badge: null,
      compactCode: null,
    }
  }

  // When app is detected via getInstalledRelatedApps, the step is 2 (download completed)
  // and we show a special "return" message
  if (appInstalled) {
    return {
      kind: 'step',
      step: 2,
      title: STEP2_DOWNLOADED_TITLE_DETECTED,
      subtitle: STEP2_REMEMBERED_SUBTITLE,
      actionLabel: '2 · Ouvrir l\'application',
      actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
      actionKind: 'open',
      secondaryLabel: 'Re-télécharger l\'application (APK)',
      secondaryHref: apkUrl,
      secondaryKind: 'download',
      hint: STEP2_DOWNLOADED_HINT,
      progressLabel: 'Étape 2 sur 2',
      badge: '✓ Application installée',
      compactCode: compact,
    }
  }

  const step = rememberedStep

  // Step 1: download (action principale = télécharger ; ouvrir = secondaire)
  if (step === 1) {
    return {
      kind: 'step',
      step: 1,
      title: STEP1_TITLE,
      subtitle: STEP1_SUBTITLE,
      actionLabel: '1 · Télécharger l\'application (APK)',
      actionHref: apkUrl,
      actionKind: 'download',
      secondaryLabel: 'J\'ai déjà installé l\'application — l\'ouvrir',
      secondaryHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
      secondaryKind: 'open',
      hint: STEP1_HINT,
      progressLabel: STEP1_PROGRESS,
      badge: null,
      compactCode: compact,
    }
  }

  // Step 2: already downloaded (appInstalled = false, step === 2)
  // L'app est probablement installée : action principale = ouvrir ; télécharger = secours.
  return {
    kind: 'step',
    step: 2,
    title: STEP2_TITLE,
    subtitle: STEP2_SUBTITLE,
    actionLabel: '2 · Ouvrir l\'application',
    actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
    actionKind: 'open',
    secondaryLabel: 'Re-télécharger l\'application (APK)',
    secondaryHref: apkUrl,
    secondaryKind: 'download',
    hint: 'Si rien ne s\'ouvre, lancez ResaCoach depuis votre écran d\'accueil, puis collez le code reçu de votre coach.',
    progressLabel: 'Étape 2 sur 2',
    badge: STEP2_DOWNLOADED_BADGE,
    compactCode: compact,
  }
}

const STEP2_DOWNLOADED_SUBTITLE = 'Elle s\'ouvre avec les informations de votre coach déjà remplies. Il ne vous reste qu\'à créer votre compte.'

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
