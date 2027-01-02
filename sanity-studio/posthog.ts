import posthog from 'posthog-js'
import {useEffect} from 'react'
import {
  useDocumentStore,
  useWorkspace,
  type DocumentLayoutProps,
  type LayoutProps,
  type Workspace,
} from 'sanity'

// Replaced at build time; the Studio has no Node types
declare const process: {env: Record<string, string | undefined>}

// Sanity only exposes env vars prefixed with SANITY_STUDIO_, and only through direct access
const posthogKey = process.env.SANITY_STUDIO_POSTHOG_KEY
const posthogHost = process.env.SANITY_STUDIO_POSTHOG_HOST

// The Sanity CLI also loads the config outside the browser
if (typeof window !== 'undefined') {
  if (posthogKey && posthogHost) {
    posthog.init(posthogKey, {
      api_host: posthogHost,
      defaults: '2026-01-30',
      capture_exceptions: true,
      // Only posthog.logger calls are exported as logs, console output is not captured
      logs: {serviceName: 'sanity-studio', environment: process.env.NODE_ENV},
    })
  } else if (process.env.NODE_ENV !== 'production') {
    const missing = posthogKey ? 'SANITY_STUDIO_POSTHOG_HOST' : 'SANITY_STUDIO_POSTHOG_KEY'
    // Logged rather than thrown, so the Studio still boots
    console.error(
      new Error(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      ),
    )
  }
}

const watchedAuthStores = new WeakSet<Workspace['auth']>()

// Logging out unmounts the Studio layout, so the subscription deliberately outlives the component
function syncPostHogIdentity(auth: Workspace['auth']) {
  if (watchedAuthStores.has(auth)) return
  watchedAuthStores.add(auth)

  auth.state.subscribe(({authenticated, currentUser}) => {
    if (!posthog.__loaded) return
    const isIdentified = posthog.get_property('$user_state') === 'identified'

    if (currentUser) {
      // A previous session can end without a logout (expired token), so don't carry it over
      if (isIdentified && posthog.get_distinct_id() !== currentUser.id) posthog.reset()
      posthog.identify(currentUser.id, {email: currentUser.email, name: currentUser.name})
    } else if (!authenticated && isIdentified) {
      posthog.reset()
    }
  })
}

// Editing operations worth tracking. Autosave operations (patch, commit) are left out on purpose.
const documentOperationEvents: Record<string, string> = {
  publish: 'document_published',
  unpublish: 'document_unpublished',
  delete: 'document_deleted',
  duplicate: 'document_duplicated',
  discardChanges: 'document_changes_discarded',
  restore: 'document_restored',
}

// Document pane wrapper: captures operations once the Studio reports their outcome,
// so a cancelled confirmation dialog or a disabled button is never counted
export function PostHogDocumentEvents(props: DocumentLayoutProps) {
  const {documentId, documentType} = props
  const documentStore = useDocumentStore()

  useEffect(() => {
    const publishedId = documentId.replace(/^drafts\./, '')
    const subscription = documentStore.pair
      .operationEvents(publishedId, documentType)
      .subscribe((result) => {
        const event = documentOperationEvents[result.op]
        if (!event) return
        const properties = {document_id: publishedId, document_type: documentType}
        const logAttributes = {...properties, operation: result.op}
        if (result.type === 'success') {
          posthog.capture(event, properties)
          posthog.logger.info('document operation succeeded', logAttributes)
        } else {
          posthog.capture('document_operation_failed', {...properties, operation: result.op})
          // The error itself is left out, since its message can quote document content
          posthog.logger.error('document operation failed', logAttributes)
        }
      })
    return () => subscription.unsubscribe()
  }, [documentStore, documentId, documentType])

  return props.renderDefault(props)
}

// Studio layout wrapper, rendered only once a user is signed in
export function PostHogIdentity(props: LayoutProps) {
  const {auth} = useWorkspace()
  useEffect(() => syncPostHogIdentity(auth), [auth])
  return props.renderDefault(props)
}
