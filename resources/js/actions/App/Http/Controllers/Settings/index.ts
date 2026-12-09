import LanguageController from './LanguageController'
import WidgetTokenController from './WidgetTokenController'
import ProfileController from './ProfileController'
import TwoFactorRequiredController from './TwoFactorRequiredController'
import SecurityController from './SecurityController'
import DeviceController from './DeviceController'
import McpController from './McpController'
import NotificationController from './NotificationController'
import NotificationDiagnosticsController from './NotificationDiagnosticsController'
import PushSubscriptionController from './PushSubscriptionController'
import FcmTokenController from './FcmTokenController'
import TeamController from './TeamController'
import TeamMemberController from './TeamMemberController'
import ApiTokenController from './ApiTokenController'
import TeamInvitationController from './TeamInvitationController'
import AcceptTeamInvitationController from './AcceptTeamInvitationController'

const Settings = {
    LanguageController: Object.assign(LanguageController, LanguageController),
    WidgetTokenController: Object.assign(WidgetTokenController, WidgetTokenController),
    ProfileController: Object.assign(ProfileController, ProfileController),
    TwoFactorRequiredController: Object.assign(TwoFactorRequiredController, TwoFactorRequiredController),
    SecurityController: Object.assign(SecurityController, SecurityController),
    DeviceController: Object.assign(DeviceController, DeviceController),
    McpController: Object.assign(McpController, McpController),
    NotificationController: Object.assign(NotificationController, NotificationController),
    NotificationDiagnosticsController: Object.assign(NotificationDiagnosticsController, NotificationDiagnosticsController),
    PushSubscriptionController: Object.assign(PushSubscriptionController, PushSubscriptionController),
    FcmTokenController: Object.assign(FcmTokenController, FcmTokenController),
    TeamController: Object.assign(TeamController, TeamController),
    TeamMemberController: Object.assign(TeamMemberController, TeamMemberController),
    ApiTokenController: Object.assign(ApiTokenController, ApiTokenController),
    TeamInvitationController: Object.assign(TeamInvitationController, TeamInvitationController),
    AcceptTeamInvitationController: Object.assign(AcceptTeamInvitationController, AcceptTeamInvitationController),
}

export default Settings