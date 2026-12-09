import AgentIngestController from './AgentIngestController'
import BackupWebhookController from './BackupWebhookController'
import V1 from './V1'

const Api = {
    AgentIngestController: Object.assign(AgentIngestController, AgentIngestController),
    BackupWebhookController: Object.assign(BackupWebhookController, BackupWebhookController),
    V1: Object.assign(V1, V1),
}

export default Api