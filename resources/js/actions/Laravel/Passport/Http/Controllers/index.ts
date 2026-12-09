import AccessTokenController from './AccessTokenController'
import AuthorizationController from './AuthorizationController'
import TransientTokenController from './TransientTokenController'
import ApproveAuthorizationController from './ApproveAuthorizationController'
import DenyAuthorizationController from './DenyAuthorizationController'

const Controllers = {
    AccessTokenController: Object.assign(AccessTokenController, AccessTokenController),
    AuthorizationController: Object.assign(AuthorizationController, AuthorizationController),
    TransientTokenController: Object.assign(TransientTokenController, TransientTokenController),
    ApproveAuthorizationController: Object.assign(ApproveAuthorizationController, ApproveAuthorizationController),
    DenyAuthorizationController: Object.assign(DenyAuthorizationController, DenyAuthorizationController),
}

export default Controllers