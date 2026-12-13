/**
 * États et logique d'installation pour ResaCoach.
 */

export const INSTALL_STEP_KEY = 'resa:install-step'

const STEP1_TITLE = 'Étape 1 · Télécharger'
const STEP1_SUBTITLE = 'Téléchargez l\'application pour commencer.'
const STEP1_ACTION = 'Télécharger l\'application (APK)'

const STEP3_TITLE = 'Étape 2 · Ouvrir l\'application'
const STEP3_SUBTITLE = 'L\'application est installée ! Cliquez ci-dessous pour rejoindre votre coach.'
const STEP3_ACTION = 'Ouvrir l\'application'

const INCOMPLETE_TITLE = 'Lien incomplet'
const INCOMPLETE_SUBTITLE = 'Ce lien est incomplet. Demandez à votre coach de vous renvoyer son lien d\'inscription.'

// Ne garde plus la mémoire du téléchargement, car c'est trompeur si l'installation échoue.
export function readRememberedStep(storage) { return 1 }
export function rememberDownload(storage) {}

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

export function resolveInstallView({ hasPayload, appInstalled = false, mobileOS = 'unknown', apkUrl = '', payload = '' }) {
  const compact = hasPayload ? toCompactCode(payload) : null

  if (!hasPayload) {
    return { kind: 'incomplete', title: INCOMPLETE_TITLE, subtitle: INCOMPLETE_SUBTITLE }
  }

  if (mobileOS === 'ios') {
    return { kind: 'ios', title: IOS_TITLE, subtitle: IOS_SUBTITLE }
  }

  // ÉTAT : App détectée
  if (appInstalled) {
    return {
      kind: 'step',
      title: STEP3_TITLE,
      subtitle: STEP3_SUBTITLE,
      actionLabel: STEP3_ACTION,
      actionHref: `resacoach://eleve?d=${encodeURIComponent(payload)}`,
      actionKind: 'open',
      badge: '✓ Application installée',
      compactCode: compact
    }
  }

  // ÉTAT par défaut : on propose le téléchargement
  return {
    kind: 'step',
    title: STEP1_TITLE,
    subtitle: STEP1_SUBTITLE,
    actionLabel: STEP1_ACTION,
    actionHref: apkUrl,
    actionKind: 'download',
    hint: 'Une fois téléchargé, ouvrez le fichier dans vos notifications pour installer.',
    compactCode: compact
  }
}

export async function detectInstalledApp(navigatorRef, timeoutMs = 1500) {
  if (typeof navigatorRef?.getInstalledRelatedApps !== 'function') return false
  try {
    const result = await Promise.race([
      navigatorRef.getInstalledRelatedApps(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ])
    return Array.isArray(result) && result.some(app => app.id === 'fr.resacoach.mobile')
  } catch {
    return false
  }
}
