/**
 * États et logique d'installation pour ResaCoach.
 * Module pur, testable sans DOM, sans navigateur.
 * Version statique (pas de side effects hors storage).
 */

export const INSTALL_STEP_KEY = 'resa:install-step'

const STEP1_TITLE = 'Installez l\'application'
const STEP1_SUBTITLE = 'Téléchargez-la, puis acceptez l\'installation si Android le demande.'
const STEP1_HINT = 'Sur Android, autorisez l\'installation depuis cette source si votre téléphone le demande.'
const STEP1_PROGRESS = 'Étape 1 sur 2'
const STEP2_DOWNLOADED_TITLE_SAME = 'Ouvrez l\'application'
const STEP2_DOWNLOADED_TITLE_DETECTED = 'Bon retour ! Ouvrez l\'application'
const STEP2_DOWNLOADED_BADGE = '✓ Application téléchargée'
const STEP2_DOWNLOADED_HINT = 'Rien ne se passe ? Attendez la fin de l\'installation, puis touchez à nouveau le bouton. Vous pouvez aussi ouvrir ResaCoach depuis votre écran d\'accueil.'
const STEP2_REMEMBERED_TITLE = 'Vous avez déjà téléchargé ResaCoach : ouvrez-la pour créer votre compte.'
const STEP2_REMEMBERED_SUBTITLE = 'Elle s\'ouvre avec les informations de votre coach déjà remplies. Il ne vous reste qu\'à créer votre compte.'
const INCOMPLETE_TITLE = 'Lien incomplet'
const INCOMPLETE_SUBTITLE = 'Ce lien est incomplet. Scannez à nouveau le QR fourni par votre coach.'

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

export function resolveInstallView({ hasPayload, rememberedStep = 1, appInstalled = false, apkUrl = '', payload = '' }) {
  if (!hasPayload) {
    return {
      kind: 'incomplete',
      step: 0,
      title: INCOMPLETE_TITLE,
      subtitle: INCOMPLETE_SUBTITLE,
      actionLabel: null,
      actionHref: null,
      actionKind: null,
      hint: null,
      progressLabel: null,
      badge: null,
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
      hint: STEP2_DOWNLOADED_HINT,
      progressLabel: STEP1_PROGRESS,
      badge: null,
    }
  }

  const step = rememberedStep

  // Step 1: download
  if (step === 1) {
    return {
      kind: 'step',
      step: 1,
      title: STEP1_TITLE,
      subtitle: STEP1_SUBTITLE,
      actionLabel: 'Ouvrir l\'application (une fois installée)',
      actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
      actionKind: 'open',
      downloadLabel: '1 · Télécharger l\'application (APK)',
      downloadHref: apkUrl,
      hint: STEP1_HINT,
      progressLabel: STEP1_PROGRESS,
      badge: null,
    }
  }

  // Step 2: already downloaded (appInstalled = false, step === 2)
  // User clicked download before, returning later
  return {
    kind: 'step',
    step: 2,
    title: 'Finalisez votre inscription',
    subtitle: 'Si vous avez installé l\'application, ouvrez-la. Sinon, téléchargez d\'abord le fichier APK ci-dessous.',
    actionLabel: 'Ouvrir l\'application (étape finale)',
    actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
    actionKind: 'open',
    downloadLabel: 'Télécharger le fichier APK de l\'application',
    downloadHref: apkUrl,
    hint: 'Si "Ouvrir l\'application" ne réagit pas, c\'est que l\'application n\'est pas encore installée : cliquez sur le bouton de téléchargement ci-dessus.',
    progressLabel: STEP1_PROGRESS,
    badge: null,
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
