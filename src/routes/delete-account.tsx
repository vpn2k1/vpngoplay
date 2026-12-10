import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '../components/LegalPage'

export const Route = createFileRoute('/delete-account')({
  component: () => <LegalPage slug="delete-account" />,
})
