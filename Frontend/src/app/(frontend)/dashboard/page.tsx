import SpotifyAnalyticsApp from '@/components/spotify/SpotifyAnalyticsApp'
import DashboardGate from '@/components/spotify/DashboardGate'

export default function DashboardPage() {
  return (
    <DashboardGate>
      <SpotifyAnalyticsApp />
    </DashboardGate>
  )
}
