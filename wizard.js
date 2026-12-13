/**
 * États et logique d'installation pour ResaCoach.
 */

export const INSTALL_STEP_KEY = 'resa:install-step'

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

export function resolveInstallView({ hasPayload, apkUrl = '', payload = '' }) {
  const compact = hasPayload ? toCompactCode(payload) : null

  if (!hasPayload) {
    return {
      kind: 'incomplete',
      title: 'Lien incomplet',
      subtitle: 'Ce lien est incomplet. Demandez à votre coach de vous renvoyer son lien d\'inscription.',
    }
  }

  return {
    kind: 'step',
    title: 'Téléchargez ResaCoach',
    subtitle: 'Installez l\'application pour rejoindre le planning de votre coach.',
    actionLabel: 'Télécharger l\'application (APK)',
    actionHref: apkUrl,
    hint: 'Au téléchargement, le code d\'inscription de votre coach est copié automatiquement sur votre téléphone.',
    compactCode: compact,
  }
}

export async function detectInstalledApp() { return false }
export function readRememberedStep() { return 1 }
export function rememberDownload() {}
