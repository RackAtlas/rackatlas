import Api from './Api'
import HomeController from './HomeController'
import PrivacyController from './PrivacyController'
import DemoController from './DemoController'
import ApiDocsController from './ApiDocsController'
import FeedbackController from './FeedbackController'
import PublicStatusPageController from './PublicStatusPageController'
import CrawlerController from './CrawlerController'
import Settings from './Settings'
import DashboardController from './DashboardController'
import CurrentTeamController from './CurrentTeamController'
import OtherTeamServersController from './OtherTeamServersController'
import AppFeedbackController from './AppFeedbackController'
import Servers from './Servers'
import DatabaseController from './DatabaseController'
import DatabaseProcessController from './DatabaseProcessController'
import RedisController from './RedisController'
import RedisKeyController from './RedisKeyController'
import ApplicationController from './ApplicationController'
import DockerController from './DockerController'
import FirewallController from './FirewallController'
import FileManagerController from './FileManagerController'
import CronController from './CronController'
import UpdateController from './UpdateController'
import ServerUserController from './ServerUserController'
import MetricsController from './MetricsController'
import MetricsProcessesController from './MetricsProcessesController'
import NetworkController from './NetworkController'
import IpInfoController from './IpInfoController'
import NginxController from './NginxController'
import BackupController from './BackupController'
import MonitorController from './MonitorController'
import StatusPageController from './StatusPageController'
import StatusPageDomainController from './StatusPageDomainController'
import DocumentController from './DocumentController'
import Admin from './Admin'

const Controllers = {
    Api: Object.assign(Api, Api),
    HomeController: Object.assign(HomeController, HomeController),
    PrivacyController: Object.assign(PrivacyController, PrivacyController),
    DemoController: Object.assign(DemoController, DemoController),
    ApiDocsController: Object.assign(ApiDocsController, ApiDocsController),
    FeedbackController: Object.assign(FeedbackController, FeedbackController),
    PublicStatusPageController: Object.assign(PublicStatusPageController, PublicStatusPageController),
    CrawlerController: Object.assign(CrawlerController, CrawlerController),
    Settings: Object.assign(Settings, Settings),
    DashboardController: Object.assign(DashboardController, DashboardController),
    CurrentTeamController: Object.assign(CurrentTeamController, CurrentTeamController),
    OtherTeamServersController: Object.assign(OtherTeamServersController, OtherTeamServersController),
    AppFeedbackController: Object.assign(AppFeedbackController, AppFeedbackController),
    Servers: Object.assign(Servers, Servers),
    DatabaseController: Object.assign(DatabaseController, DatabaseController),
    DatabaseProcessController: Object.assign(DatabaseProcessController, DatabaseProcessController),
    RedisController: Object.assign(RedisController, RedisController),
    RedisKeyController: Object.assign(RedisKeyController, RedisKeyController),
    ApplicationController: Object.assign(ApplicationController, ApplicationController),
    DockerController: Object.assign(DockerController, DockerController),
    FirewallController: Object.assign(FirewallController, FirewallController),
    FileManagerController: Object.assign(FileManagerController, FileManagerController),
    CronController: Object.assign(CronController, CronController),
    UpdateController: Object.assign(UpdateController, UpdateController),
    ServerUserController: Object.assign(ServerUserController, ServerUserController),
    MetricsController: Object.assign(MetricsController, MetricsController),
    MetricsProcessesController: Object.assign(MetricsProcessesController, MetricsProcessesController),
    NetworkController: Object.assign(NetworkController, NetworkController),
    IpInfoController: Object.assign(IpInfoController, IpInfoController),
    NginxController: Object.assign(NginxController, NginxController),
    BackupController: Object.assign(BackupController, BackupController),
    MonitorController: Object.assign(MonitorController, MonitorController),
    StatusPageController: Object.assign(StatusPageController, StatusPageController),
    StatusPageDomainController: Object.assign(StatusPageDomainController, StatusPageDomainController),
    DocumentController: Object.assign(DocumentController, DocumentController),
    Admin: Object.assign(Admin, Admin),
}

export default Controllers