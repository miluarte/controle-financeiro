import { AccountGroup } from '@/components/config/account-group'
import { AccountsGroup } from '@/components/config/accounts-group'
import { DataGroup } from '@/components/config/data-group'
import { AppearanceGroup, RegistryGroup } from '@/components/config/preferences-groups'
import { ProfileCard } from '@/components/config/profile-card'
import { SecurityGroup } from '@/components/config/security-group'
import { AutomationsGroup, FamilyGroup, NotificationsGroup } from '@/components/config/v2-groups'
import { LargeTitleHeader } from '@/components/ios/large-title-header'

// 5.15: estrutura de Config.
export default function ConfigPage() {
  return (
    <>
      <LargeTitleHeader title="Ajustes" />
      <div className="space-y-7 px-4 pt-2">
        <ProfileCard />
        <AppearanceGroup />
        <RegistryGroup />
        <FamilyGroup />
        <NotificationsGroup />
        <AutomationsGroup />
        <SecurityGroup />
        <DataGroup />
        <AccountsGroup />
        <AccountGroup />
      </div>
    </>
  )
}
